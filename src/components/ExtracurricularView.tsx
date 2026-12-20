import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ChevronsDownUp,
  ChevronsUpDown,
  MessageSquarePlus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { AcademicSemester, ERaporState, StudentSemesterMeta } from '../types';
import { createEmptySemesterMeta, EKSKUL_SUGGESTIONS } from '../data/curriculum';
import { toRoman } from '../utils/format';

interface ExtracurricularViewProps {
  state: ERaporState;
  initialSemester: AcademicSemester;
  allowedSemesters?: AcademicSemester[];
  onUpdateMeta: (
    semester: AcademicSemester,
    studentId: string,
    meta: StudentSemesterMeta
  ) => void;
  onBatchUpdateMeta?: (
    semester: AcademicSemester,
    updates: Record<string, StudentSemesterMeta>
  ) => void;
  onNotify?: (message: string) => void;
}

const ACADEMIC_SEMESTERS: AcademicSemester[] = [1, 2, 3, 4, 5];

function isMetaComplete(meta: StudentSemesterMeta): boolean {
  const filledSlots = meta.ekskul.filter((e) => e.nama.trim() !== '');
  if (filledSlots.length === 0) return false;
  return filledSlots.every((e) => e.predikat.trim() !== '');
}

function getIncompleteTooltip(meta: StudentSemesterMeta): string {
  const parts: string[] = [];
  const filledSlots = meta.ekskul.filter((e) => e.nama.trim() !== '');
  if (filledSlots.length === 0) {
    parts.push('Minimal 1 kegiatan ekskul belum diisi');
  } else {
    const missingPredikat = filledSlots
      .filter((e) => e.predikat.trim() === '')
      .map((e) => e.nama.trim());
    if (missingPredikat.length > 0) {
      parts.push(`Predikat belum dipilih untuk: ${missingPredikat.join(', ')}`);
    }
  }
  if (meta.catatanWaliKelas.trim() === '') {
    parts.push('Catatan Wali Kelas masih kosong (opsional)');
  }
  return parts.join('; ');
}

function AutoResizeNoteTextarea({
  value,
  onChange,
  placeholder,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(56, el.scrollHeight)}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={2}
      spellCheck={false}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className="min-h-[56px] w-full resize-none overflow-hidden rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:py-1.5 sm:text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
    />
  );
}

export function ExtracurricularView({
  state,
  initialSemester,
  allowedSemesters,
  onUpdateMeta,
  onBatchUpdateMeta,
  onNotify,
}: ExtracurricularViewProps) {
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

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'incomplete'>('all');
  // All student cards start collapsed by default.
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Bulk mandatory extracurricular modal
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkNama, setBulkNama] = useState('Pramuka');
  const [bulkPredikat, setBulkPredikat] = useState('Baik');
  const [bulkKeterangan, setBulkKeterangan] = useState(
    'Aktif mengikuti kegiatan kepramukaan dan latihan kepemimpinan rutin.'
  );

  // Bulk default homeroom note modal (fills only empty notes)
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [bulkNoteText, setBulkNoteText] = useState(
    'Pertahankan semangat belajar, tingkatkan keaktifan di kelas, serta jaga sikap disiplin dan tanggung jawab dalam setiap kegiatan sekolah.'
  );

  useEffect(() => {
    if (!visibleSemesters.includes(semester)) {
      setSemester(visibleSemesters[0]);
    }
  }, [visibleSemesters, semester]);

  useEffect(() => {
    if (!bulkModalOpen && !noteModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBulkModalOpen(false);
        setNoteModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bulkModalOpen, noteModalOpen]);

  const sortedStudents = useMemo(
    () => state.students.slice().sort((a, b) => a.noUrut - b.noUrut),
    [state.students]
  );

  const setting = state.semesterSettings[semester];

  const getMeta = (studentId: string): StudentSemesterMeta => {
    const existing = state.semesterMeta[semester]?.[studentId];
    if (existing) return existing;
    return createEmptySemesterMeta();
  };

  const incompleteCount = useMemo(() => {
    let count = 0;
    for (const s of sortedStudents) {
      const m = state.semesterMeta[semester]?.[s.id] ?? createEmptySemesterMeta();
      if (!isMetaComplete(m)) count++;
    }
    return count;
  }, [sortedStudents, state.semesterMeta, semester]);

  const emptyNoteCount = useMemo(() => {
    let count = 0;
    for (const s of sortedStudents) {
      const m = state.semesterMeta[semester]?.[s.id] ?? createEmptySemesterMeta();
      if (m.catatanWaliKelas.trim() === '') count++;
    }
    return count;
  }, [sortedStudents, state.semesterMeta, semester]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedStudents.filter((student) => {
      if (q) {
        const match =
          student.namaLengkap.toLowerCase().includes(q) ||
          student.nis.toLowerCase().includes(q) ||
          student.nisn.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (statusFilter === 'incomplete') {
        const meta = state.semesterMeta[semester]?.[student.id] ?? createEmptySemesterMeta();
        if (isMetaComplete(meta)) return false;
      }
      return true;
    });
  }, [sortedStudents, searchQuery, statusFilter, state.semesterMeta, semester]);

  const allFilteredCollapsed =
    filteredStudents.length > 0 && filteredStudents.every((s) => !expandedIds.has(s.id));

  const toggleCollapseOne = (studentId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) {
        next.delete(studentId);
      } else {
        next.add(studentId);
      }
      return next;
    });
  };

  const handleToggleCollapseAll = () => {
    if (allFilteredCollapsed) {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        for (const s of filteredStudents) next.add(s.id);
        return next;
      });
    } else {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        for (const s of filteredStudents) next.delete(s.id);
        return next;
      });
    }
  };

  const updateEkskul = (
    studentId: string,
    slot: 0 | 1 | 2,
    field: 'nama' | 'predikat' | 'keterangan',
    value: string
  ) => {
    const current = getMeta(studentId);
    const nextEkskul: StudentSemesterMeta['ekskul'] = [
      { ...current.ekskul[0] },
      { ...current.ekskul[1] },
      { ...current.ekskul[2] },
    ];
    nextEkskul[slot][field] = value;
    onUpdateMeta(semester, studentId, { ...current, ekskul: nextEkskul });
  };

  const handleAttendanceKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E' || e.key === '.') {
      e.preventDefault();
    }
  };

  const updateAttendance = (
    studentId: string,
    field: 'sakit' | 'izin' | 'tanpaKeterangan',
    raw: string
  ) => {
    const current = getMeta(studentId);
    const num = Number(raw);
    const parsed = Number.isNaN(num) ? 0 : Math.max(0, Math.min(200, Math.floor(num)));
    onUpdateMeta(semester, studentId, {
      ...current,
      kehadiran: { ...current.kehadiran, [field]: parsed },
    });
  };

  const updateNote = (studentId: string, value: string) => {
    const current = getMeta(studentId);
    onUpdateMeta(semester, studentId, { ...current, catatanWaliKelas: value });
  };

  const handleApplyMandatoryEkskul = (e: React.FormEvent) => {
    e.preventDefault();
    const targetName = bulkNama.trim();
    if (!targetName) {
      onNotify?.('Nama kegiatan ekstrakurikuler wajib diisi.');
      return;
    }

    const updates: Record<string, StudentSemesterMeta> = {};
    let appliedCount = 0;

    for (const student of sortedStudents) {
      const current = getMeta(student.id);
      const alreadyHas = current.ekskul.some(
        (item) => item.nama.trim().toLowerCase() === targetName.toLowerCase()
      );
      if (alreadyHas) continue;

      const emptySlotIdx = current.ekskul.findIndex((item) => item.nama.trim() === '');
      if (emptySlotIdx === -1) continue;

      const nextEkskul: StudentSemesterMeta['ekskul'] = [
        { ...current.ekskul[0] },
        { ...current.ekskul[1] },
        { ...current.ekskul[2] },
      ];
      nextEkskul[emptySlotIdx] = {
        nama: targetName,
        predikat: bulkPredikat,
        keterangan: bulkKeterangan.trim(),
      };
      updates[student.id] = { ...current, ekskul: nextEkskul };
      appliedCount++;
    }

    setBulkModalOpen(false);
    if (appliedCount === 0) {
      onNotify?.(
        `Seluruh siswa sudah memiliki kegiatan "${targetName}" atau slot ekstrakurikuler penuh.`
      );
      return;
    }

    if (onBatchUpdateMeta) {
      onBatchUpdateMeta(semester, updates);
    } else {
      for (const [sid, meta] of Object.entries(updates)) {
        onUpdateMeta(semester, sid, meta);
      }
    }
    onNotify?.(
      `Ekstrakurikuler "${targetName}" diterapkan ke ${appliedCount} siswa pada Semester ${toRoman(semester)}.`
    );
  };

  const handleApplyDefaultNote = (e: React.FormEvent) => {
    e.preventDefault();
    const note = bulkNoteText.trim();
    if (!note) {
      onNotify?.('Isi catatan wali kelas terlebih dahulu.');
      return;
    }

    const updates: Record<string, StudentSemesterMeta> = {};
    let appliedCount = 0;

    for (const student of sortedStudents) {
      const current = getMeta(student.id);
      if (current.catatanWaliKelas.trim() !== '') continue;
      updates[student.id] = { ...current, catatanWaliKelas: note };
      appliedCount++;
    }

    setNoteModalOpen(false);
    if (appliedCount === 0) {
      onNotify?.(
        `Seluruh siswa pada Semester ${toRoman(semester)} sudah memiliki Catatan Wali Kelas.`
      );
      return;
    }

    if (onBatchUpdateMeta) {
      onBatchUpdateMeta(semester, updates);
    } else {
      for (const [sid, meta] of Object.entries(updates)) {
        onUpdateMeta(semester, sid, meta);
      }
    }
    onNotify?.(
      `Catatan Wali Kelas diterapkan ke ${appliedCount} siswa yang masih kosong pada Semester ${toRoman(semester)}.`
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:pb-6 lg:flex-row lg:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {setting.kelas} · Fase {setting.fase} · Tahun Pelajaran {setting.tahunPelajaran}
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
            Ekstrakurikuler & Kehadiran
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Catat maksimal 3 kegiatan ekstrakurikuler, rekap ketidakhadiran (hari), dan catatan wali kelas per siswa.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 self-start rounded-lg border border-slate-200 bg-slate-200/75 p-1 lg:self-auto dark:border-slate-700/80 dark:bg-slate-800/90">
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

      <datalist id="ekskul-suggestions">
        {EKSKUL_SUGGESTIONS.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>

      {/* Search, Filter, Collapse & Mandatory Ekskul Toolbar */}
      {sortedStudents.length > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm lg:flex-row lg:items-center dark:border-slate-700/80 dark:bg-slate-900">
          <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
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
                aria-label="Cari siswa pada halaman ekstrakurikuler"
                className="w-full rounded-md border border-slate-300 bg-slate-50/70 py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:bg-slate-800 dark:focus:ring-emerald-500"
              />
            </div>

            <div className="grid w-full grid-cols-2 items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 sm:flex sm:w-auto dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`truncate rounded-md px-2 py-2 text-center text-[11px] font-medium transition-colors tabular-nums whitespace-nowrap sm:px-3 sm:py-1 sm:text-xs ${
                  statusFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Semua ({sortedStudents.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('incomplete')}
                className={`truncate rounded-md px-2 py-2 text-center text-[11px] font-medium transition-colors tabular-nums whitespace-nowrap sm:px-3 sm:py-1 sm:text-xs ${
                  statusFilter === 'incomplete'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Belum Lengkap ({incompleteCount})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={handleToggleCollapseAll}
              className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap sm:px-3 sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {allFilteredCollapsed ? (
                <>
                  <ChevronsUpDown className="h-3.5 w-3.5 shrink-0" />
                  Buka Semua
                </>
              ) : (
                <>
                  <ChevronsDownUp className="h-3.5 w-3.5 shrink-0" />
                  Lipat Semua
                </>
              )}
            </button>
            <button
              type="button"
              disabled={emptyNoteCount === 0}
              onClick={() => setNoteModalOpen(true)}
              title={
                emptyNoteCount === 0
                  ? 'Seluruh siswa sudah memiliki Catatan Wali Kelas'
                  : `Isi Catatan Wali Kelas standar untuk ${emptyNoteCount} siswa yang catatannya masih kosong`
              }
              className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 whitespace-nowrap tabular-nums sm:px-3 sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:disabled:bg-slate-800/60 dark:disabled:text-slate-500"
            >
              <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate sm:hidden">
                {emptyNoteCount === 0 ? 'Catatan Terisi' : `Catatan (${emptyNoteCount})`}
              </span>
              <span className="hidden sm:inline">
                {emptyNoteCount === 0
                  ? 'Semua Catatan Terisi'
                  : `Terapkan Catatan (${emptyNoteCount} kosong)`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setBulkModalOpen(true)}
              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap sm:col-span-1 sm:py-1.5 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              Terapkan Ekskul Wajib
            </button>
          </div>
        </div>
      )}

      {sortedStudents.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-600 shadow-sm sm:p-10 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-400">
          Belum ada data peserta didik.
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-600 shadow-sm sm:p-10 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-400">
          Tidak ada peserta didik yang cocok dengan pencarian atau filter saat ini.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredStudents.map((student) => {
            const meta = getMeta(student.id);
            const totalAbsent =
              meta.kehadiran.sakit + meta.kehadiran.izin + meta.kehadiran.tanpaKeterangan;
            const highAlpha = meta.kehadiran.tanpaKeterangan >= 3;
            const isCollapsed = !expandedIds.has(student.id);
            const filledEkskulCount = meta.ekskul.filter((e) => e.nama.trim() !== '').length;
            const hasNote = meta.catatanWaliKelas.trim() !== '';
            const complete = isMetaComplete(meta);
            const incompleteTooltip = !complete ? getIncompleteTooltip(meta) : '';

            return (
              <div
                key={student.id}
                className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-sm sm:p-5 dark:border-slate-700/80 dark:bg-slate-900"
              >
                <div
                  className={`flex flex-col justify-between gap-2 sm:flex-row sm:items-center ${
                    isCollapsed ? '' : 'border-b border-slate-100 pb-4 dark:border-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleCollapseOne(student.id)}
                    className="flex w-full min-w-0 items-start gap-2 text-left group sm:w-auto sm:gap-2.5"
                    aria-expanded={!isCollapsed}
                  >
                    <span className="mt-0.5 shrink-0 rounded p-0.5 text-slate-400 group-hover:bg-slate-100 group-hover:text-slate-700 dark:group-hover:bg-slate-800 dark:group-hover:text-slate-200">
                      {isCollapsed ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronUp className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2 sm:justify-start sm:flex-wrap">
                        <h2 className="min-w-0 break-words text-sm font-semibold uppercase leading-snug text-slate-900 dark:text-slate-100">
                          <span className="mr-1.5 font-mono text-[11px] font-normal text-slate-400 tabular-nums sm:mr-2 sm:text-xs dark:text-slate-500">
                            {String(student.noUrut).padStart(2, '0')}
                          </span>
                          {student.namaLengkap}
                        </h2>
                        {!complete && (
                          <span
                            title={incompleteTooltip}
                            className="mt-0.5 shrink-0 cursor-help rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 whitespace-nowrap sm:mt-0 dark:border-amber-700/50 dark:bg-amber-950/60 dark:text-amber-300"
                          >
                            Belum lengkap
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums sm:text-xs dark:text-slate-400">
                        NIS {student.nis || '-'} ·{' '}
                        {student.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'}
                      </p>
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pl-7 text-xs sm:justify-end sm:pl-0">
                    {isCollapsed ? (
                      <>
                        <span className="inline-flex flex-wrap items-center gap-1.5 tabular-nums text-slate-600 dark:text-slate-400">
                          <span
                            className={
                              filledEkskulCount > 0
                                ? 'font-medium text-slate-700 dark:text-slate-200'
                                : 'font-medium text-amber-700 dark:text-amber-300'
                            }
                          >
                            {filledEkskulCount} ekskul
                          </span>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={
                              hasNote
                                ? 'font-medium text-emerald-700 dark:text-emerald-400'
                                : 'font-medium text-amber-700 dark:text-amber-300'
                            }
                          >
                            {hasNote ? 'Catatan ✓' : 'Catatan kosong'}
                          </span>
                          {totalAbsent > 0 && (
                            <>
                              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                                ·
                              </span>
                              <span
                                className={
                                  highAlpha
                                    ? 'font-semibold text-rose-700 dark:text-rose-300'
                                    : 'text-slate-600 dark:text-slate-300'
                                }
                              >
                                {totalAbsent} hari absen
                              </span>
                            </>
                          )}
                        </span>
                        {highAlpha && (
                          <span className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 tabular-nums dark:border-rose-700/60 dark:bg-rose-950/60 dark:text-rose-300">
                            Alpha: {meta.kehadiran.tanpaKeterangan} hari
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        {highAlpha && (
                          <span className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 tabular-nums dark:border-rose-700/60 dark:bg-rose-950/60 dark:text-rose-300">
                            Alpha: {meta.kehadiran.tanpaKeterangan} hari
                          </span>
                        )}
                        <p
                          className={`text-xs tabular-nums ${
                            highAlpha
                              ? 'font-semibold text-rose-700 dark:text-rose-300'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          Total ketidakhadiran:{' '}
                          <span
                            className={`font-semibold ${
                              highAlpha
                                ? 'text-rose-700 dark:text-rose-300'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {totalAbsent} hari
                          </span>
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {!isCollapsed && (
                  <div className="pt-4">
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                      {/* Extracurricular slots (max 3) */}
                      <div className="space-y-3 lg:col-span-8 xl:col-span-9">
                        <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Kegiatan Ekstrakurikuler (maks. 3)
                        </p>
                        {([0, 1, 2] as const).map((slot) => (
                          <div
                            key={slot}
                            className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 sm:grid sm:grid-cols-[minmax(0,1.35fr)_124px_minmax(0,1.65fr)] sm:items-start sm:gap-2 sm:space-y-0 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 dark:border-slate-700 dark:bg-slate-800/60 sm:dark:bg-transparent"
                          >
                            <p className="text-[11px] font-medium text-slate-500 sm:hidden dark:text-slate-400">
                              Kegiatan {slot + 1}
                            </p>
                            <input
                              type="text"
                              list="ekskul-suggestions"
                              value={meta.ekskul[slot].nama}
                              onChange={(e) =>
                                updateEkskul(student.id, slot, 'nama', e.target.value)
                              }
                              placeholder={`Kegiatan ${slot + 1} (mis. Pramuka)`}
                              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:py-2 sm:text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                            />
                            <select
                              value={meta.ekskul[slot].predikat}
                              onChange={(e) =>
                                updateEkskul(student.id, slot, 'predikat', e.target.value)
                              }
                              aria-label={`Predikat kegiatan ${slot + 1}`}
                              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:px-2 sm:py-2 sm:text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                            >
                              <option value="">Predikat...</option>
                              <option value="Sangat Baik">Sangat Baik</option>
                              <option value="Baik">Baik</option>
                              <option value="Cukup">Cukup</option>
                              <option value="Kurang">Kurang</option>
                            </select>
                            <AutoResizeNoteTextarea
                              value={meta.ekskul[slot].keterangan}
                              onChange={(val) =>
                                updateEkskul(student.id, slot, 'keterangan', val)
                              }
                              placeholder="Keterangan keaktifan dan pencapaian siswa..."
                              ariaLabel={`Keterangan kegiatan ${slot + 1} ${student.namaLengkap}`}
                            />
                          </div>
                        ))}
                      </div>

                      {/* Attendance */}
                      <div className="lg:col-span-4 xl:col-span-3">
                        <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Rekap Ketidakhadiran (hari)
                        </p>
                        <div className="mt-2.5 grid grid-cols-3 gap-2.5">
                          <label className="block">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              Sakit
                            </span>
                            <input
                              type="number"
                              min="0"
                              max="200"
                              inputMode="numeric"
                              value={meta.kehadiran.sakit}
                              onKeyDown={handleAttendanceKeyDown}
                              onChange={(e) =>
                                updateAttendance(student.id, 'sakit', e.target.value)
                              }
                              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-center font-mono text-sm font-medium text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              Izin
                            </span>
                            <input
                              type="number"
                              min="0"
                              max="200"
                              inputMode="numeric"
                              value={meta.kehadiran.izin}
                              onKeyDown={handleAttendanceKeyDown}
                              onChange={(e) =>
                                updateAttendance(student.id, 'izin', e.target.value)
                              }
                              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-center font-mono text-sm font-medium text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                            />
                          </label>
                          <label className="block">
                            <span
                              className={`text-[11px] ${
                                highAlpha
                                  ? 'font-semibold text-rose-700 dark:text-rose-300'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              Alpha
                            </span>
                            <input
                              type="number"
                              min="0"
                              max="200"
                              inputMode="numeric"
                              value={meta.kehadiran.tanpaKeterangan}
                              onKeyDown={handleAttendanceKeyDown}
                              onChange={(e) =>
                                updateAttendance(student.id, 'tanpaKeterangan', e.target.value)
                              }
                              className={`mt-1 w-full rounded-md border px-2.5 py-2 text-center font-mono text-sm font-medium tabular-nums focus:outline-none focus:ring-1 sm:py-1.5 ${
                                highAlpha
                                  ? 'border-rose-300 bg-rose-50/70 text-rose-700 focus:border-rose-600 focus:ring-rose-600 dark:border-rose-700/60 dark:bg-rose-950/60 dark:text-rose-300 dark:focus:border-rose-500 dark:focus:ring-rose-500'
                                  : 'border-slate-300 bg-white text-slate-900 focus:border-emerald-600 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500'
                              }`}
                            />
                          </label>
                        </div>
                        {highAlpha && (
                          <p className="mt-2 text-[11px] font-medium text-rose-700 dark:text-rose-300">
                            Perhatian: Alpha mencapai {meta.kehadiran.tanpaKeterangan} hari.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Catatan Wali Kelas */}
                    <div className="mt-4">
                      <label className="block">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Catatan Wali Kelas (opsional, tampil di rapor)
                        </span>
                        <textarea
                          rows={2}
                          spellCheck={false}
                          value={meta.catatanWaliKelas}
                          onChange={(e) => updateNote(student.id, e.target.value)}
                          placeholder="Tuliskan apresiasi dan arahan pembinaan untuk peserta didik..."
                          className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Terapkan Ekskul Wajib */}
      {bulkModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[1px] sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-ekskul-title"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="bulk-ekskul-title"
                  className="text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  Terapkan Ekskul Wajib ke Semua Siswa
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Mengisi otomatis baris ekstrakurikuler yang masih kosong pada Semester{' '}
                  {toRoman(semester)} tanpa menimpa kegiatan yang sudah diisi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Tutup dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleApplyMandatoryEkskul} className="mt-4 space-y-3.5">
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nama Kegiatan
                </span>
                <input
                  type="text"
                  required
                  list="ekskul-suggestions"
                  value={bulkNama}
                  onChange={(e) => setBulkNama(e.target.value)}
                  placeholder="Pramuka"
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Predikat Default
                </span>
                <select
                  value={bulkPredikat}
                  onChange={(e) => setBulkPredikat(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                >
                  <option value="Sangat Baik">Sangat Baik</option>
                  <option value="Baik">Baik</option>
                  <option value="Cukup">Cukup</option>
                  <option value="Kurang">Kurang</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Keterangan Default (opsional)
                </span>
                <textarea
                  rows={2}
                  spellCheck={false}
                  value={bulkKeterangan}
                  onChange={(e) => setBulkKeterangan(e.target.value)}
                  placeholder="Tuliskan keterangan default keaktifan..."
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5 border-t border-slate-200 pt-4 sm:flex sm:justify-end dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setBulkModalOpen(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-slate-900 px-3 py-2.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap sm:px-4 sm:py-2 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  Terapkan ke Siswa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Terapkan Catatan Wali Kelas ke Baris Kosong */}
      {noteModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[1px] sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-note-title"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="bulk-note-title"
                  className="text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  Terapkan Catatan ke Baris Kosong
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Mengisi otomatis Catatan Wali Kelas standar pada Semester{' '}
                  {toRoman(semester)} hanya untuk siswa yang catatannya masih kosong, tanpa
                  menimpa catatan manual.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Tutup dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleApplyDefaultNote} className="mt-4 space-y-3.5">
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Catatan Wali Kelas Default
                </span>
                <textarea
                  rows={3}
                  required
                  spellCheck={false}
                  value={bulkNoteText}
                  onChange={(e) => setBulkNoteText(e.target.value)}
                  placeholder="Tuliskan apresiasi dan arahan pembinaan standar..."
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5 border-t border-slate-200 pt-4 sm:flex sm:justify-end dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setNoteModalOpen(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-slate-900 px-3 py-2.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap sm:px-4 sm:py-2 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  Terapkan ke Siswa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
