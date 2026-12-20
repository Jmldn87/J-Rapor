import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  ChevronLeft,
  ChevronRight,
  CopyCheck,
  Download,
  FileSpreadsheet,
  Search,
  Settings2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AcademicSemester,
  ERaporState,
  GradeEntry,
  SubjectDefinition,
} from '../types';
import { resolveSubjectsForSemester, SUBJECT_GROUPS } from '../data/curriculum';
import { getScoreLabel, toRoman } from '../utils/format';
import { SubjectManagerModal } from './SubjectManagerModal';

interface GradesViewProps {
  state: ERaporState;
  initialSemester: AcademicSemester;
  allowedSemesters?: AcademicSemester[];
  onUpdateGrade: (
    semester: AcademicSemester,
    studentId: string,
    subjectCode: string,
    patch: Partial<GradeEntry>
  ) => void;
  onBatchUpdateGrades: (
    semester: AcademicSemester,
    subjectCode: string,
    updates: Record<string, GradeEntry>
  ) => void;
  onSaveClassSubjects?: (
    semester: AcademicSemester,
    subjects: SubjectDefinition[]
  ) => Promise<void>;
  onResetClassSubjects?: (semester: AcademicSemester) => Promise<void>;
  onNotify: (message: string) => void;
}

type CompletionFilter = 'all' | 'incomplete' | 'complete';

const ACADEMIC_SEMESTERS: AcademicSemester[] = [1, 2, 3, 4, 5];

function isValidScore(val: unknown): val is number {
  return typeof val === 'number' && !Number.isNaN(val);
}

function isRowComplete(entry: GradeEntry | undefined): boolean {
  if (!entry) return false;
  return (
    isValidScore(entry.nilai) &&
    entry.cp.trim() !== '' &&
    entry.saran.trim() !== ''
  );
}

interface AutoResizeTextareaProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  highlightEmpty?: boolean;
}

function AutoResizeTextarea({
  value,
  onChange,
  placeholder,
  ariaLabel,
  highlightEmpty = false,
}: AutoResizeTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(88, el.scrollHeight)}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={3}
      spellCheck={false}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className={`min-h-[88px] w-full resize-none overflow-hidden rounded-md border px-2.5 py-2 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 sm:text-xs dark:text-slate-100 dark:placeholder:text-slate-400 ${
        highlightEmpty
          ? 'border-amber-300 bg-amber-50/50 focus:border-amber-600 focus:bg-white focus:ring-amber-500 dark:border-amber-600/60 dark:bg-amber-950/35 dark:focus:border-amber-400 dark:focus:bg-slate-800'
          : 'border-slate-300 bg-white focus:border-emerald-600 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:focus:border-emerald-500 dark:focus:ring-emerald-500'
      }`}
    />
  );
}

export function GradesView({
  state,
  initialSemester,
  allowedSemesters,
  onUpdateGrade,
  onBatchUpdateGrades,
  onSaveClassSubjects,
  onResetClassSubjects,
  onNotify,
}: GradesViewProps) {
  const visibleSemesters = useMemo(
    () =>
      allowedSemesters && allowedSemesters.length > 0
        ? ACADEMIC_SEMESTERS.filter((s) => allowedSemesters.includes(s))
        : ACADEMIC_SEMESTERS,
    [allowedSemesters]
  );

  const [semester, setSemester] = useState<AcademicSemester>(
    visibleSemesters.includes(initialSemester) ? initialSemester : visibleSemesters[0]
  );

  useEffect(() => {
    if (!visibleSemesters.includes(semester)) {
      setSemester(visibleSemesters[0]);
    }
  }, [visibleSemesters, semester]);

  const customSubjects = state.classSubjects?.[semester];
  const isCustomSubjects = Array.isArray(customSubjects) && customSubjects.length > 0;
  const subjects = useMemo(
    () => resolveSubjectsForSemester(semester, customSubjects),
    [semester, customSubjects]
  );
  const [subjectCode, setSubjectCode] = useState<string>(subjects[0]?.code ?? '');

  // Search & filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CompletionFilter>('all');

  // Modals
  const [importGuideOpen, setImportGuideOpen] = useState(false);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [bulkTextModal, setBulkTextModal] = useState<{
    field: 'cp' | 'saran';
    text: string;
  } | null>(null);

  // Keep subjectCode valid when switching semester
  useEffect(() => {
    if (!subjects.some((s) => s.code === subjectCode)) {
      setSubjectCode(subjects[0]?.code ?? '');
    }
  }, [subjects, subjectCode]);

  useEffect(() => {
    if (!importGuideOpen && !bulkTextModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setImportGuideOpen(false);
        setBulkTextModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [importGuideOpen, bulkTextModal]);

  const activeSubject = subjects.find((s) => s.code === subjectCode) ?? subjects[0];
  const activeSubjectIdx = subjects.findIndex((s) => s.code === activeSubject?.code);

  const sortedStudents = useMemo(
    () => state.students.slice().sort((a, b) => a.noUrut - b.noUrut),
    [state.students]
  );

  const scoreRefs = useRef<(HTMLInputElement | null)[]>([]);
  const excelInputRef = useRef<HTMLInputElement>(null);

  const subjectCompletionMap = useMemo(() => {
    const map: Record<string, number> = {};
    const semGrades = state.grades[semester] ?? {};
    for (const subj of subjects) {
      let count = 0;
      for (const s of sortedStudents) {
        const val = semGrades[s.id]?.[subj.code]?.nilai;
        if (isValidScore(val)) {
          count++;
        }
      }
      map[subj.code] = count;
    }
    return map;
  }, [subjects, sortedStudents, state.grades, semester]);

  const stats = useMemo(() => {
    if (!activeSubject) {
      return { filled: 0, completeCount: 0, incompleteCount: 0, avg: null as number | null };
    }
    let sum = 0;
    let filled = 0;
    let completeCount = 0;
    for (const s of sortedStudents) {
      const entry = state.grades[semester]?.[s.id]?.[activeSubject.code];
      if (isValidScore(entry?.nilai)) {
        sum += entry.nilai;
        filled++;
      }
      if (isRowComplete(entry)) {
        completeCount++;
      }
    }
    return {
      filled,
      completeCount,
      incompleteCount: sortedStudents.length - completeCount,
      avg: filled > 0 ? sum / filled : null,
    };
  }, [sortedStudents, state.grades, semester, activeSubject]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedStudents.filter((student) => {
      if (q) {
        const matchName = student.namaLengkap.toLowerCase().includes(q);
        const matchNis = student.nis.toLowerCase().includes(q);
        const matchNisn = student.nisn.toLowerCase().includes(q);
        if (!matchName && !matchNis && !matchNisn) return false;
      }
      if (statusFilter !== 'all' && activeSubject) {
        const entry = state.grades[semester]?.[student.id]?.[activeSubject.code];
        const complete = isRowComplete(entry);
        if (statusFilter === 'complete' && !complete) return false;
        if (statusFilter === 'incomplete' && complete) return false;
      }
      return true;
    });
  }, [sortedStudents, searchQuery, statusFilter, activeSubject, state.grades, semester]);

  const handleScoreKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, rowIdx: number) => {
    if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') {
      e.preventDefault();
      return;
    }
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = scoreRefs.current[rowIdx + 1];
      if (next) {
        next.focus();
        next.select();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = scoreRefs.current[rowIdx - 1];
      if (prev) {
        prev.focus();
        prev.select();
      }
    }
  };

  const handleScoreChange = (studentId: string, raw: string) => {
    if (!activeSubject) return;
    if (raw.trim() === '') {
      onUpdateGrade(semester, studentId, activeSubject.code, { nilai: null });
      return;
    }
    const parsed = Number(raw);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.max(0, Math.min(100, Math.round(parsed)));
    onUpdateGrade(semester, studentId, activeSubject.code, { nilai: clamped });
  };

  const handleOpenBulkModal = (field: 'cp' | 'saran') => {
    setBulkTextModal({ field, text: '' });
  };

  const handleCopyFromFirstStudent = () => {
    if (!bulkTextModal || !activeSubject || sortedStudents.length === 0) return;
    const firstStudent = sortedStudents[0];
    const firstEntry = state.grades[semester]?.[firstStudent.id]?.[activeSubject.code];
    const copied = bulkTextModal.field === 'cp' ? firstEntry?.cp ?? '' : firstEntry?.saran ?? '';
    if (!copied.trim()) {
      onNotify(`Kolom ${bulkTextModal.field === 'cp' ? 'CP' : 'Saran'} siswa ke-1 masih kosong.`);
      return;
    }
    setBulkTextModal({ ...bulkTextModal, text: copied });
  };

  const handleApplyBulkText = (mode: 'empty-only' | 'overwrite') => {
    if (!bulkTextModal || !activeSubject) return;
    const { field, text } = bulkTextModal;
    const trimmed = text.trim();
    if (!trimmed) {
      onNotify('Tuliskan teks terlebih dahulu sebelum menerapkan ke siswa.');
      return;
    }

    const updates: Record<string, GradeEntry> = {};
    let updatedCount = 0;

    for (const student of sortedStudents) {
      const existing = state.grades[semester]?.[student.id]?.[activeSubject.code] ?? {
        nilai: null,
        cp: '',
        saran: '',
      };

      const currentFieldVal = field === 'cp' ? existing.cp : existing.saran;
      if (mode === 'empty-only' && currentFieldVal.trim() !== '') {
        continue;
      }

      updates[student.id] = {
        nilai: isValidScore(existing.nilai) ? existing.nilai : null,
        cp: field === 'cp' ? text : existing.cp,
        saran: field === 'saran' ? text : existing.saran,
      };
      updatedCount++;
    }

    setBulkTextModal(null);

    if (updatedCount === 0) {
      onNotify(
        `Semua baris pada kolom ${field === 'cp' ? 'Capaian Pembelajaran' : 'Saran / Deskripsi'} sudah terisi.`
      );
      return;
    }

    onBatchUpdateGrades(semester, activeSubject.code, updates);
    onNotify(
      `Teks ${field === 'cp' ? 'Capaian Pembelajaran' : 'Saran / Deskripsi'} diterapkan ke ${updatedCount} siswa.`
    );
  };

  const handleExportSubjectExcel = () => {
    if (!activeSubject) return;
    const rows = sortedStudents.map((student) => {
      const entry = state.grades[semester]?.[student.id]?.[activeSubject.code];
      return {
        NIS: student.nis || '',
        Nama: student.namaLengkap.toUpperCase(),
        Nilai: isValidScore(entry?.nilai) ? entry.nilai : '',
        CP: entry?.cp ?? '',
        Saran: entry?.saran ?? '',
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [{ wch: 16 }, { wch: 30 }, { wch: 10 }, { wch: 42 }, { wch: 42 }];
    // Keep NIS column text-formatted so Excel preserves leading zeros
    for (let r = 1; r <= rows.length; r++) {
      const addr = XLSX.utils.encode_cell({ r, c: 0 });
      const cell = ws[addr];
      if (cell) {
        cell.t = 's';
        cell.v = String(cell.v ?? '');
        cell.z = '@';
      }
    }
    const wb = XLSX.utils.book_new();
    const sheetName = activeSubject.code.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Nilai';
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    const safeCode = activeSubject.code.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    XLSX.writeFile(wb, `nilai-sem${semester}-${safeCode}.xlsx`, { bookType: 'xlsx' });
    onNotify(`Nilai ${activeSubject.shortName} berhasil diekspor ke Excel (.xlsx).`);
  };

  const handleImportSubjectExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeSubject) return;

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) {
        onNotify('Berkas Excel kosong atau tidak valid.');
        return;
      }
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheet], {
        defval: '',
      });

      const normalizeKey = (k: string) => k.toLowerCase().replace(/[^a-z0-9]/g, '');
      const updates: Record<string, GradeEntry> = {};
      let matchedCount = 0;

      for (const raw of rawRows) {
        const map: Record<string, string> = {};
        for (const [k, v] of Object.entries(raw)) {
          map[normalizeKey(k)] = String(v ?? '').trim();
        }
        const nisVal = (map['nis'] || '').trim();
        const namaVal = (map['nama'] || map['namalengkap'] || map['namasiswa'] || '').toLowerCase();

        const student = sortedStudents.find(
          (s) =>
            (nisVal !== '' && s.nis.trim() === nisVal) ||
            (namaVal !== '' && s.namaLengkap.trim().toLowerCase() === namaVal)
        );
        if (!student) continue;

        const existing = state.grades[semester]?.[student.id]?.[activeSubject.code] ?? {
          nilai: null,
          cp: '',
          saran: '',
        };

        const rawNilai = map['nilai'] ?? map['nilaiakhir'] ?? map['angka'] ?? '';
        let parsedNilai: number | null = isValidScore(existing.nilai) ? existing.nilai : null;
        if (rawNilai === '') {
          parsedNilai = null;
        } else {
          const num = Number(rawNilai);
          if (!Number.isNaN(num)) {
            parsedNilai = Math.max(0, Math.min(100, Math.round(num)));
          }
        }

        const cpVal = map['cp'] ?? map['capaianpembelajaran'] ?? existing.cp;
        const saranVal = map['saran'] ?? map['deskripsi'] ?? map['sarandeskripsi'] ?? existing.saran;

        updates[student.id] = {
          nilai: parsedNilai,
          cp: cpVal,
          saran: saranVal,
        };
        matchedCount++;
      }

      setImportGuideOpen(false);
      if (matchedCount === 0) {
        onNotify('Tidak ada baris yang cocok dengan NIS atau Nama siswa pada kelas ini.');
        return;
      }

      onBatchUpdateGrades(semester, activeSubject.code, updates);
      onNotify(
        `${matchedCount} nilai siswa untuk ${activeSubject.shortName} berhasil diimpor.`
      );
    } catch {
      onNotify('Gagal membaca berkas Excel. Pastikan format kolom NIS, Nama, Nilai, CP, Saran valid.');
    }
  };

  const groupASubjects = subjects.filter((s) => s.group === 'A');
  const groupBSubjects = subjects.filter((s) => s.group === 'B');
  const setting = state.semesterSettings[semester];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Page Title & Semester Switcher */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:pb-5 lg:flex-row lg:items-end dark:border-slate-700/80">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {setting.kelas} · Fase {setting.fase} · Tahun Pelajaran {setting.tahunPelajaran}
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
            Input Nilai Akademik
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Gunakan tombol Enter atau panah atas/bawah untuk berpindah baris nilai, dan Tab untuk pindah ke kolom deskripsi.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-200/80 p-1 self-start lg:self-auto dark:border-slate-700/80 dark:bg-slate-800/80">
          {visibleSemesters.map((sem) => (
            <button
              key={sem}
              type="button"
              onClick={() => setSemester(sem)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                semester === sem
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Sem {toRoman(sem)}
            </button>
          ))}
        </div>
      </div>

      {/* Hidden Excel Input */}
      <input
        ref={excelInputRef}
        type="file"
        accept=".xlsx,.xls"
        className="hidden"
        onChange={handleImportSubjectExcel}
      />

      {/* Sticky Subject Picker + Filter Bar (sticky on tablet/desktop only so mobile keeps viewport space) */}
      <div className="md:sticky md:top-16 z-10 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4 space-y-3.5 dark:border-slate-700/80 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-3.5 xl:flex-row xl:items-end xl:gap-4">
          <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-end sm:gap-3">
            <div className="min-w-0 flex-1 sm:max-w-md">
              <label htmlFor="subject-select" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Mata Pelajaran ({subjects.length} mapel · Sem {toRoman(semester)})
              </label>
              <div className="mt-1 flex items-center gap-1.5">
                <select
                  id="subject-select"
                  value={activeSubject?.code ?? ''}
                  onChange={(e) => setSubjectCode(e.target.value)}
                  className="block min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                >
                  <optgroup label={`A. ${SUBJECT_GROUPS.A}`}>
                    {groupASubjects.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name} ({subjectCompletionMap[s.code] ?? 0}/{sortedStudents.length})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={`B. ${SUBJECT_GROUPS.B}`}>
                    {groupBSubjects.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name} ({subjectCompletionMap[s.code] ?? 0}/{sortedStudents.length})
                      </option>
                    ))}
                  </optgroup>
                </select>

                <div className="flex shrink-0 items-center gap-1 sm:hidden">
                  <button
                    type="button"
                    disabled={activeSubjectIdx <= 0}
                    onClick={() => {
                      if (activeSubjectIdx > 0) setSubjectCode(subjects[activeSubjectIdx - 1].code);
                    }}
                    className="rounded-md border border-slate-300 bg-white p-2.5 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    aria-label="Mata pelajaran sebelumnya"
                    title="Mata pelajaran sebelumnya"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={activeSubjectIdx >= subjects.length - 1}
                    onClick={() => {
                      if (activeSubjectIdx < subjects.length - 1) {
                        setSubjectCode(subjects[activeSubjectIdx + 1].code);
                      }
                    }}
                    className="rounded-md border border-slate-300 bg-white p-2.5 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    aria-label="Mata pelajaran berikutnya"
                    title="Mata pelajaran berikutnya"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="hidden items-center gap-1 sm:flex sm:self-end">
              <button
                type="button"
                disabled={activeSubjectIdx <= 0}
                onClick={() => {
                  if (activeSubjectIdx > 0) setSubjectCode(subjects[activeSubjectIdx - 1].code);
                }}
                className="rounded-md border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                aria-label="Mata pelajaran sebelumnya"
                title="Mata pelajaran sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={activeSubjectIdx >= subjects.length - 1}
                onClick={() => {
                  if (activeSubjectIdx < subjects.length - 1) {
                    setSubjectCode(subjects[activeSubjectIdx + 1].code);
                  }
                }}
                className="rounded-md border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                aria-label="Mata pelajaran berikutnya"
                title="Mata pelajaran berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="text-xs text-slate-600 tabular-nums sm:pl-2 sm:pb-2.5 dark:text-slate-400">
              <span
                className={
                  stats.filled === sortedStudents.length && sortedStudents.length > 0
                    ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                    : 'font-medium text-slate-900 dark:text-slate-100'
                }
              >
                {stats.filled}/{sortedStudents.length} terisi
              </span>
              {stats.avg !== null && (
                <>
                  <span className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
                  <span>Rata-rata {stats.avg.toFixed(1).replace('.', ',')}</span>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
            {onSaveClassSubjects && onResetClassSubjects && (
              <button
                type="button"
                onClick={() => setSubjectModalOpen(true)}
                className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 sm:col-span-1 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                title="Tambah, ubah, urutkan, atau hapus mata pelajaran kelas ini"
              >
                <Settings2 className="h-3.5 w-3.5 shrink-0" />
                Kelola Mapel
              </button>
            )}
            <button
              type="button"
              onClick={() => setImportGuideOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              title="Import nilai mapel aktif dari file Excel (.xlsx)"
            >
              <Upload className="h-3.5 w-3.5 shrink-0" />
              Import Excel
            </button>
            <button
              type="button"
              onClick={handleExportSubjectExcel}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              title="Export nilai mapel aktif ke file Excel (.xlsx)"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              Export Excel
            </button>
          </div>
        </div>

        {/* Search & Completion Status Filter */}
        <div className="flex flex-col justify-between gap-2.5 border-t border-slate-200 pt-3 sm:flex-row sm:items-center sm:gap-3 dark:border-slate-700/80">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama / NIS..."
              aria-label="Cari siswa pada mata pelajaran ini"
              className="w-full rounded-md border border-slate-300 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
            />
          </div>

          <div className="grid w-full grid-cols-3 items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 sm:flex sm:w-auto dark:border-slate-700 dark:bg-slate-800">
            {(
              [
                {
                  id: 'all',
                  label: `Semua (${sortedStudents.length})`,
                  mobileLabel: `Semua (${sortedStudents.length})`,
                },
                {
                  id: 'incomplete',
                  label: `Belum Dinilai (${stats.incompleteCount})`,
                  mobileLabel: `Belum (${stats.incompleteCount})`,
                },
                {
                  id: 'complete',
                  label: `Sudah Dinilai (${stats.completeCount})`,
                  mobileLabel: `Sudah (${stats.completeCount})`,
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`truncate rounded-md px-1.5 py-2 text-center text-[11px] font-medium transition-colors tabular-nums whitespace-nowrap sm:px-3 sm:py-1 sm:text-xs ${
                  statusFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <span className="sm:hidden">{opt.mobileLabel}</span>
                <span className="hidden sm:inline">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile Bulk Actions Shortcut */}
      {filteredStudents.length > 0 && (
        <div className="grid grid-cols-2 gap-2 md:hidden">
          <button
            type="button"
            onClick={() => handleOpenBulkModal('cp')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 shadow-xs transition-colors active:bg-slate-100 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <CopyCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            Samakan CP
          </button>
          <button
            type="button"
            onClick={() => handleOpenBulkModal('saran')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 shadow-xs transition-colors active:bg-slate-100 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <CopyCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            Samakan Saran
          </button>
        </div>
      )}

      {/* Bulk Entry Separated Cards (Mobile) & Sticky Table (Tablet/Desktop) */}
      <div>
        {sortedStudents.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-600 shadow-sm sm:p-10 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-400">
            Belum ada data peserta didik. Tambahkan siswa terlebih dahulu di menu Data Induk Peserta Didik.
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-600 shadow-sm sm:p-10 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-400">
            Tidak ada peserta didik yang sesuai dengan filter pencarian saat ini.
          </div>
        ) : (
          <>
            {/* Mobile Separated Card Entry */}
            <div className="space-y-3 md:hidden">
              {filteredStudents.map((student) => {
                const rawEntry = state.grades[semester]?.[student.id]?.[activeSubject?.code ?? ''];
                const normalizedNilai = isValidScore(rawEntry?.nilai) ? rawEntry.nilai : null;
                const entry: GradeEntry = {
                  nilai: normalizedNilai,
                  cp: rawEntry?.cp ?? '',
                  saran: rawEntry?.saran ?? '',
                };

                const label = getScoreLabel(entry.nilai);
                const toneClass =
                  label.tone === 'emerald'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : label.tone === 'amber'
                    ? 'text-amber-700 dark:text-amber-300'
                    : label.tone === 'rose'
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-slate-400 dark:text-slate-500';

                const isEmptyScore = entry.nilai === null;
                const isLowScore = !isEmptyScore && (entry.nilai as number) < 70;
                const missingCp = !isEmptyScore && entry.cp.trim() === '';
                const missingSaran = !isEmptyScore && entry.saran.trim() === '';
                const hasIncompleteDesc = missingCp || missingSaran;
                const scoreBoxClass = isEmptyScore
                  ? 'border-slate-300 bg-slate-50 text-slate-500 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:text-slate-900 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:focus:border-emerald-500 dark:focus:text-slate-100'
                  : isLowScore
                  ? 'border-rose-300 bg-rose-50/70 text-rose-700 focus:border-rose-600 focus:ring-rose-600 dark:border-rose-700/60 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'border-slate-300 bg-white text-slate-900 focus:border-emerald-600 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500';

                return (
                  <div
                    key={student.id}
                    className="space-y-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-sm sm:p-4 dark:border-slate-700/80 dark:bg-slate-900"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-1.5">
                          <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                            {String(student.noUrut).padStart(2, '0')}
                          </span>
                          <p className="min-w-0 break-words text-sm font-semibold uppercase leading-snug text-slate-900 dark:text-slate-100">
                            {student.namaLengkap}
                          </p>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <p className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                            NIS {student.nis || '-'}
                          </p>
                          {hasIncompleteDesc && (
                            <span
                              title={`Nilai sudah diisi, lengkapi: ${[
                                missingCp ? 'CP' : '',
                                missingSaran ? 'Saran' : '',
                              ]
                                .filter(Boolean)
                                .join(' & ')}`}
                              className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 whitespace-nowrap dark:border-amber-700/50 dark:bg-amber-950/60 dark:text-amber-300"
                            >
                              Belum lengkap
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="w-[84px] shrink-0 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          inputMode="numeric"
                          value={entry.nilai === null ? '' : entry.nilai}
                          onChange={(e) => handleScoreChange(student.id, e.target.value)}
                          onBlur={(e) => handleScoreChange(student.id, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') {
                              e.preventDefault();
                            }
                          }}
                          placeholder="-"
                          aria-label={`Nilai ${student.namaLengkap}`}
                          className={`w-full rounded-md border px-2 py-2 text-center font-mono text-base font-semibold tabular-nums focus:outline-none focus:ring-1 ${scoreBoxClass}`}
                        />
                        <p className={`mt-1 text-[11px] font-medium leading-tight ${toneClass}`}>
                          {label.text}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <div>
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                            Capaian Pembelajaran (CP)
                          </span>
                          {missingCp && (
                            <span className="text-[10px] font-medium text-amber-700 whitespace-nowrap dark:text-amber-300">
                              Belum lengkap
                            </span>
                          )}
                        </div>
                        <AutoResizeTextarea
                          value={entry.cp}
                          highlightEmpty={missingCp}
                          onChange={(val) =>
                            activeSubject &&
                            onUpdateGrade(semester, student.id, activeSubject.code, { cp: val })
                          }
                          placeholder="Ringkasan capaian kompetensi yang sudah dikuasai..."
                          ariaLabel={`Capaian Pembelajaran ${student.namaLengkap}`}
                        />
                      </div>
                      <div>
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                            Saran / Deskripsi
                          </span>
                          {missingSaran && (
                            <span className="text-[10px] font-medium text-amber-700 whitespace-nowrap dark:text-amber-300">
                              Belum lengkap
                            </span>
                          )}
                        </div>
                        <AutoResizeTextarea
                          value={entry.saran}
                          highlightEmpty={missingSaran}
                          onChange={(val) =>
                            activeSubject &&
                            onUpdateGrade(semester, student.id, activeSubject.code, { saran: val })
                          }
                          placeholder="Saran atau materi yang perlu ditingkatkan..."
                          ariaLabel={`Saran dan Deskripsi ${student.namaLengkap}`}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tablet/Desktop Table */}
            <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm md:block md:max-h-[calc(100vh-14rem)] md:overflow-auto dark:border-slate-700/80 dark:bg-slate-900">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                  <tr className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    <th className="w-12 bg-slate-50 px-3 py-3 text-center dark:bg-slate-800">No</th>
                    <th className="w-52 bg-slate-50 px-3 py-3 dark:bg-slate-800">Peserta Didik</th>
                    <th className="w-32 bg-slate-50 px-3 py-3 text-center dark:bg-slate-800">Nilai (0–100)</th>
                    <th className="bg-slate-50 px-3 py-3 dark:bg-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <span>Capaian Pembelajaran (CP)</span>
                        <button
                          type="button"
                          onClick={() => handleOpenBulkModal('cp')}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-900 hover:bg-slate-900 hover:text-white whitespace-nowrap shrink-0 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:hover:border-emerald-500 dark:hover:bg-emerald-600"
                        >
                          <CopyCheck className="h-3 w-3" />
                          Terapkan ke Semua
                        </button>
                      </div>
                    </th>
                    <th className="bg-slate-50 px-3 py-3 dark:bg-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <span>Saran / Deskripsi</span>
                        <button
                          type="button"
                          onClick={() => handleOpenBulkModal('saran')}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-900 hover:bg-slate-900 hover:text-white whitespace-nowrap shrink-0 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:hover:border-emerald-500 dark:hover:bg-emerald-600"
                        >
                          <CopyCheck className="h-3 w-3" />
                          Terapkan ke Semua
                        </button>
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredStudents.map((student, idx) => {
                    const rawEntry = state.grades[semester]?.[student.id]?.[activeSubject?.code ?? ''];
                    const normalizedNilai = isValidScore(rawEntry?.nilai) ? rawEntry.nilai : null;
                    const entry: GradeEntry = {
                      nilai: normalizedNilai,
                      cp: rawEntry?.cp ?? '',
                      saran: rawEntry?.saran ?? '',
                    };

                    const label = getScoreLabel(entry.nilai);
                    const toneClass =
                      label.tone === 'emerald'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : label.tone === 'amber'
                        ? 'text-amber-700 dark:text-amber-300'
                        : label.tone === 'rose'
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-slate-400 dark:text-slate-500';

                    const isEmptyScore = entry.nilai === null;
                    const isLowScore = !isEmptyScore && (entry.nilai as number) < 70;
                    const missingCp = !isEmptyScore && entry.cp.trim() === '';
                    const missingSaran = !isEmptyScore && entry.saran.trim() === '';
                    const hasIncompleteDesc = missingCp || missingSaran;
                    const scoreBoxClass = isEmptyScore
                      ? 'border-slate-300 bg-slate-50 text-slate-500 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:text-slate-900 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:focus:border-emerald-500 dark:focus:text-slate-100'
                      : isLowScore
                      ? 'border-rose-300 bg-rose-50/70 text-rose-700 focus:border-rose-600 focus:ring-rose-600 dark:border-rose-700/60 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'border-slate-300 bg-white text-slate-900 focus:border-emerald-600 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500';

                    return (
                      <tr key={student.id} className="align-top transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                        <td className="px-3 py-3.5 text-center font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {student.noUrut}
                        </td>
                        <td className="px-3 py-3.5">
                          <p className="font-medium uppercase text-slate-900 dark:text-slate-100">
                            {student.namaLengkap}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            {student.nis || '-'}
                          </p>
                          {hasIncompleteDesc && (
                            <span
                              title={`Nilai sudah diisi, lengkapi: ${[
                                missingCp ? 'Capaian Pembelajaran (CP)' : '',
                                missingSaran ? 'Saran / Deskripsi' : '',
                              ]
                                .filter(Boolean)
                                .join(' & ')}`}
                              className="mt-1.5 inline-flex items-center rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:border-amber-700/50 dark:bg-amber-950/60 dark:text-amber-300"
                            >
                              Belum lengkap
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <input
                            ref={(el) => {
                              scoreRefs.current[idx] = el;
                            }}
                            type="number"
                            min={0}
                            max={100}
                            inputMode="numeric"
                            value={entry.nilai === null ? '' : entry.nilai}
                            onChange={(e) => handleScoreChange(student.id, e.target.value)}
                            onBlur={(e) => handleScoreChange(student.id, e.target.value)}
                            onKeyDown={(e) => handleScoreKeyDown(e, idx)}
                            placeholder="-"
                            aria-label={`Nilai ${student.namaLengkap}`}
                            className={`w-full rounded-md border px-2.5 py-2 text-center font-mono text-base font-semibold tabular-nums focus:outline-none focus:ring-1 ${scoreBoxClass}`}
                          />
                          <p className={`mt-1 text-center text-[11px] font-medium ${toneClass}`}>
                            {label.text}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <AutoResizeTextarea
                            value={entry.cp}
                            highlightEmpty={missingCp}
                            onChange={(val) =>
                              activeSubject &&
                              onUpdateGrade(semester, student.id, activeSubject.code, { cp: val })
                            }
                            placeholder="Ringkasan capaian kompetensi yang sudah dikuasai..."
                            ariaLabel={`Capaian Pembelajaran ${student.namaLengkap}`}
                          />
                          {missingCp && (
                            <p className="mt-1 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                              CP belum diisi
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <AutoResizeTextarea
                            value={entry.saran}
                            highlightEmpty={missingSaran}
                            onChange={(val) =>
                              activeSubject &&
                              onUpdateGrade(semester, student.id, activeSubject.code, { saran: val })
                            }
                            placeholder="Saran atau materi yang perlu ditingkatkan..."
                            ariaLabel={`Saran dan Deskripsi ${student.namaLengkap}`}
                          />
                          {missingSaran && (
                            <p className="mt-1 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                              Saran belum diisi
                            </p>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Legend */}
      <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
        Aturan predikat otomatis: ≥ 90 Sangat Baik · 80–89 Baik · 70–79 Cukup · &lt; 70 Perlu Bimbingan. Kosongkan angka nilai jika siswa belum dinilai.
      </p>

      {/* Modal: Apply CP or Saran to All Students */}
      {bulkTextModal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-[1px] sm:p-4 dark:bg-slate-950/75"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-text-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="bulk-text-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Terapkan{' '}
                  {bulkTextModal.field === 'cp'
                    ? 'Capaian Pembelajaran (CP)'
                    : 'Saran / Deskripsi'}{' '}
                  ke Siswa
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Mata pelajaran:{' '}
                  <span className="font-medium text-slate-900 dark:text-slate-100">{activeSubject?.name}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkTextModal(null)}
                className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Tutup dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                <label
                  htmlFor="bulk-text-input"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Teks yang akan diseragamkan
                </label>
                {sortedStudents.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCopyFromFirstStudent}
                    className="text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:underline dark:text-emerald-400 dark:hover:text-emerald-300"
                  >
                    Ambil dari baris siswa ke-1
                  </button>
                )}
              </div>
              <textarea
                id="bulk-text-input"
                rows={4}
                spellCheck={false}
                value={bulkTextModal.text}
                onChange={(e) =>
                  setBulkTextModal({ ...bulkTextModal, text: e.target.value })
                }
                placeholder={
                  bulkTextModal.field === 'cp'
                    ? 'Tuliskan ringkasan Capaian Pembelajaran (CP) yang sama untuk kelas ini...'
                    : 'Tuliskan Saran / Deskripsi pembelajaran yang ingin diterapkan...'
                }
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400"
              />
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700/80">
              <button
                type="button"
                onClick={() => setBulkTextModal(null)}
                className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:w-auto sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Batal
              </button>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
                <button
                  type="button"
                  onClick={() => handleApplyBulkText('empty-only')}
                  className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 sm:w-auto sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Isi Baris yang Kosong Saja
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyBulkText('overwrite')}
                  className="w-full rounded-md bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-white hover:bg-slate-800 sm:w-auto sm:py-2 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  Terapkan ke Semua Siswa
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Import Excel Format Guide */}
      {importGuideOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-[1px] sm:p-4 dark:bg-slate-950/75"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-excel-guide-title"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <div>
                  <h2
                    id="import-excel-guide-title"
                    className="text-base font-semibold text-slate-900 dark:text-slate-100"
                  >
                    Panduan Format Import Nilai Excel (.xlsx)
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Pastikan baris pertama berkas menggunakan susunan nama kolom berikut agar nilai dan deskripsi untuk{' '}
                    <span className="font-medium text-slate-900 dark:text-slate-100">{activeSubject?.shortName}</span>{' '}
                    terbaca akurat:
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setImportGuideOpen(false)}
                className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Tutup panduan impor"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <th className="px-3 py-2">NIS</th>
                    <th className="px-3 py-2">Nama</th>
                    <th className="px-3 py-2 text-center">Nilai</th>
                    <th className="px-3 py-2">CP</th>
                    <th className="px-3 py-2">Saran</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                    <td className="px-3 py-2 font-mono tabular-nums whitespace-nowrap">
                      {sortedStudents[0]?.nis || '2425.10.001'}
                    </td>
                    <td className="px-3 py-2 uppercase whitespace-nowrap">
                      {sortedStudents[0]?.namaLengkap || 'Ahmad Rifqi Maulana'}
                    </td>
                    <td className="px-3 py-2 text-center font-mono tabular-nums">88</td>
                    <td className="px-3 py-2">
                      Mampu memahami konsep dasar desain grafis dan tipografi.
                    </td>
                    <td className="px-3 py-2">
                      Tingkatkan ketelitian dalam komposisi warna poster.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
              Sistem mencocokkan baris berdasarkan <strong>NIS</strong> atau{' '}
              <strong>Nama</strong> siswa. Gunakan tombol <strong>Export Excel</strong> jika ingin mengunduh templat Excel (`.xlsx`) daftar siswa kelas ini secara langsung.
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-slate-200 pt-4 sm:flex sm:items-center sm:justify-end dark:border-slate-700/80">
              <button
                type="button"
                onClick={() => setImportGuideOpen(false)}
                className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => excelInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 py-2.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap sm:px-4 sm:py-2 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <Upload className="h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">Pilih Excel</span>
                <span className="hidden sm:inline">Pilih Berkas Excel (.xlsx)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {onSaveClassSubjects && onResetClassSubjects && (
        <SubjectManagerModal
          open={subjectModalOpen}
          className={setting.kelas}
          semester={semester}
          allowedSemesters={visibleSemesters}
          subjects={subjects}
          isCustom={isCustomSubjects}
          allCustomSubjects={state.classSubjects}
          semesterGrades={state.grades[semester] ?? {}}
          onClose={() => setSubjectModalOpen(false)}
          onSave={onSaveClassSubjects}
          onResetToDefault={onResetClassSubjects}
        />
      )}
    </div>
  );
}
