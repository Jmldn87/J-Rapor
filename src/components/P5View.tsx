import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ChevronsDownUp,
  ChevronsUpDown,
  MessageSquarePlus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AcademicSemester,
  ERaporState,
  P5Predicate,
  P5ProjectConfig,
  P5StudentAssessment,
} from '../types';
import {
  getActiveP5Dimensions,
  P5_DIMENSIONS,
  P5_PREDICATE_INFO,
} from '../data/curriculum';
import { toRoman } from '../utils/format';

interface P5ViewProps {
  state: ERaporState;
  initialSemester: AcademicSemester;
  allowedSemesters?: AcademicSemester[];
  onUpdateProject: (
    semester: AcademicSemester,
    projectId: 'p1' | 'p2',
    patch: Partial<P5ProjectConfig>
  ) => void;
  onUpdateAssessment: (
    semester: AcademicSemester,
    projectId: 'p1' | 'p2',
    studentId: string,
    assessment: P5StudentAssessment
  ) => void;
  onBatchUpdateAssessments: (
    semester: AcademicSemester,
    projectId: 'p1' | 'p2',
    updates: Record<string, P5StudentAssessment>
  ) => void;
  onNotify?: (message: string) => void;
}

const ACADEMIC_SEMESTERS: AcademicSemester[] = [1, 2, 3, 4, 5];
const PREDICATES: Exclude<P5Predicate, ''>[] = ['BB', 'MB', 'BSH', 'SB'];

export function P5View({
  state,
  initialSemester,
  allowedSemesters,
  onUpdateProject,
  onUpdateAssessment,
  onBatchUpdateAssessments,
  onNotify,
}: P5ViewProps) {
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
  const [tab, setTab] = useState<'assess' | 'config'>('assess');
  const [activeProjectId, setActiveProjectId] = useState<'p1' | 'p2'>('p1');

  // Search, filter & collapse state for student assessment cards (all collapsed by default)
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'incomplete' | 'empty_note'>('all');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Quick-fill default predicate state
  const [defaultPredicate, setDefaultPredicate] = useState<Exclude<P5Predicate, ''>>('BSH');

  // Bulk Catatan Proses modal state
  const [bulkNoteModal, setBulkNoteModal] = useState<{
    open: boolean;
    text: string;
    sourceName: string;
  }>({ open: false, text: '', sourceName: '' });

  useEffect(() => {
    if (!visibleSemesters.includes(semester)) {
      setSemester(visibleSemesters[0]);
    }
  }, [visibleSemesters, semester]);

  useEffect(() => {
    if (!bulkNoteModal.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBulkNoteModal({ open: false, text: '', sourceName: '' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bulkNoteModal.open]);

  const config = state.p5Config[semester];
  const project1 = config.projects[0];
  const project2 = config.projects[1];
  const effectiveProjectId: 'p1' | 'p2' =
    activeProjectId === 'p2' && !project2.aktif ? 'p1' : activeProjectId;
  const activeProject = effectiveProjectId === 'p1' ? project1 : project2;
  const activeDimensions = useMemo(
    () => getActiveP5Dimensions(activeProject.activeDimensi),
    [activeProject.activeDimensi]
  );

  const sortedStudents = useMemo(
    () => state.students.slice().sort((a, b) => a.noUrut - b.noUrut),
    [state.students]
  );

  const setting = state.semesterSettings[semester];

  const getAssessment = (studentId: string): P5StudentAssessment => {
    return (
      state.p5Assessments[semester]?.[effectiveProjectId]?.[studentId] ?? {
        dimensi: {},
        catatanProses: '',
      }
    );
  };

  const countFilledDimensions = (assess: P5StudentAssessment) =>
    activeDimensions.filter((d) => Boolean(assess.dimensi[d.id])).length;

  const incompleteCount = useMemo(
    () =>
      sortedStudents.filter((s) => {
        const assess =
          state.p5Assessments[semester]?.[effectiveProjectId]?.[s.id] ?? {
            dimensi: {},
            catatanProses: '',
          };
        return (
          activeDimensions.filter((d) => Boolean(assess.dimensi[d.id])).length <
          activeDimensions.length
        );
      }).length,
    [sortedStudents, state.p5Assessments, semester, effectiveProjectId, activeDimensions]
  );

  const emptyNoteCount = useMemo(
    () =>
      sortedStudents.filter((s) => {
        const assess = state.p5Assessments[semester]?.[effectiveProjectId]?.[s.id];
        return !(assess?.catatanProses ?? '').trim();
      }).length,
    [sortedStudents, state.p5Assessments, semester, effectiveProjectId]
  );

  const firstNonEmptyNote = useMemo(() => {
    for (const s of sortedStudents) {
      const text = state.p5Assessments[semester]?.[effectiveProjectId]?.[s.id]?.catatanProses ?? '';
      if (text.trim()) {
        return { text, sourceName: s.namaLengkap };
      }
    }
    return null;
  }, [sortedStudents, state.p5Assessments, semester, effectiveProjectId]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedStudents.filter((student) => {
      if (q) {
        const matchName = student.namaLengkap.toLowerCase().includes(q);
        const matchNis = (student.nis || '').toLowerCase().includes(q);
        if (!matchName && !matchNis) return false;
      }
      if (statusFilter === 'incomplete') {
        const assess =
          state.p5Assessments[semester]?.[effectiveProjectId]?.[student.id] ?? {
            dimensi: {},
            catatanProses: '',
          };
        const filled = activeDimensions.filter((d) => Boolean(assess.dimensi[d.id])).length;
        if (filled >= activeDimensions.length) return false;
      } else if (statusFilter === 'empty_note') {
        const assess = state.p5Assessments[semester]?.[effectiveProjectId]?.[student.id];
        if ((assess?.catatanProses ?? '').trim() !== '') return false;
      }
      return true;
    });
  }, [
    sortedStudents,
    searchQuery,
    statusFilter,
    state.p5Assessments,
    semester,
    effectiveProjectId,
    activeDimensions,
  ]);

  const allVisibleCollapsed =
    filteredStudents.length > 0 && filteredStudents.every((s) => !expandedIds.has(s.id));

  const toggleAllCollapsed = () => {
    if (allVisibleCollapsed) {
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

  const toggleStudentCard = (studentId: string) => {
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

  const setDimensionPredicate = (
    studentId: string,
    dimId: string,
    pred: Exclude<P5Predicate, ''>
  ) => {
    const current = getAssessment(studentId);
    const nextVal: P5Predicate = current.dimensi[dimId] === pred ? '' : pred;
    onUpdateAssessment(semester, effectiveProjectId, studentId, {
      ...current,
      dimensi: { ...current.dimensi, [dimId]: nextVal },
    });
  };

  const setCatatan = (studentId: string, value: string) => {
    const current = getAssessment(studentId);
    onUpdateAssessment(semester, effectiveProjectId, studentId, {
      ...current,
      catatanProses: value,
    });
  };

  const handleFillEmptyDimensions = () => {
    if (sortedStudents.length === 0) return;
    const updates: Record<string, P5StudentAssessment> = {};
    let filledCells = 0;
    let affectedStudents = 0;

    for (const student of sortedStudents) {
      const current = getAssessment(student.id);
      let changed = false;
      const nextDimensi = { ...current.dimensi };
      for (const dim of activeDimensions) {
        if (!nextDimensi[dim.id]) {
          nextDimensi[dim.id] = defaultPredicate;
          filledCells++;
          changed = true;
        }
      }
      if (changed) {
        affectedStudents++;
        updates[student.id] = {
          ...current,
          dimensi: nextDimensi,
        };
      }
    }

    if (filledCells === 0) {
      onNotify?.('Seluruh dimensi aktif siswa pada proyek ini sudah terisi.');
      return;
    }

    onBatchUpdateAssessments(semester, effectiveProjectId, updates);
    onNotify?.(
      `Berhasil mengisi ${filledCells} dimensi kosong (${affectedStudents} siswa) dengan predikat ${defaultPredicate}.`
    );
  };

  const handleApplyBulkCatatan = (mode: 'empty_only' | 'overwrite_all') => {
    const text = bulkNoteModal.text.trim();
    if (!text) {
      onNotify?.('Catatan proses belum diisi.');
      return;
    }

    const updates: Record<string, P5StudentAssessment> = {};
    let affected = 0;
    for (const student of sortedStudents) {
      const current = getAssessment(student.id);
      if (mode === 'empty_only' && current.catatanProses.trim() !== '') {
        continue;
      }
      updates[student.id] = {
        ...current,
        catatanProses: bulkNoteModal.text,
      };
      affected++;
    }

    setBulkNoteModal({ open: false, text: '', sourceName: '' });

    if (affected === 0) {
      onNotify?.('Semua siswa sudah memiliki Catatan Proses.');
      return;
    }

    onBatchUpdateAssessments(semester, effectiveProjectId, updates);
    onNotify?.(
      mode === 'empty_only'
        ? `Catatan proses diterapkan ke ${affected} siswa yang masih kosong.`
        : `Catatan proses diterapkan ke seluruh ${affected} siswa.`
    );
  };

  const handleToggleProjectDimension = (
    proj: P5ProjectConfig,
    dimId: string
  ) => {
    const currentIds = getActiveP5Dimensions(proj.activeDimensi).map((d) => d.id);
    const exists = currentIds.includes(dimId);
    if (exists) {
      if (currentIds.length <= 1) {
        onNotify?.('Minimal 1 dimensi P5 harus aktif untuk setiap proyek.');
        return;
      }
      const nextIds = currentIds.filter((id) => id !== dimId);
      onUpdateProject(semester, proj.id, { activeDimensi: nextIds });
    } else {
      const nextSet = new Set([...currentIds, dimId]);
      const orderedIds = P5_DIMENSIONS.filter((d) => nextSet.has(d.id)).map((d) => d.id);
      onUpdateProject(semester, proj.id, { activeDimensi: orderedIds });
    }
  };

  const handleSelectAllDimensions = (proj: P5ProjectConfig) => {
    onUpdateProject(semester, proj.id, {
      activeDimensi: P5_DIMENSIONS.map((d) => d.id),
    });
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:pb-5 lg:flex-row lg:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {setting.kelas} · Fase {setting.fase} · Tahun Pelajaran {setting.tahunPelajaran}
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
            Penilaian P5
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Projek Penguatan Profil Pelajar Pancasila — atur proyek per semester dan nilai capaian dimensi peserta didik.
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

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
        <div className="grid w-full grid-cols-2 items-center gap-1 rounded-lg border border-slate-200 bg-slate-200/75 p-1 sm:flex sm:w-auto dark:border-slate-700/80 dark:bg-slate-800/90">
          <button
            type="button"
            onClick={() => setTab('assess')}
            className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap sm:px-3.5 sm:py-1.5 ${
              tab === 'assess'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            Penilaian Siswa
          </button>
          <button
            type="button"
            onClick={() => setTab('config')}
            className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap sm:px-3.5 sm:py-1.5 ${
              tab === 'config'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            Pengaturan Proyek
          </button>
        </div>

        {tab === 'assess' && (
          <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start">
            <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
              Pilih proyek:
            </span>
            <div className="grid flex-1 grid-cols-2 items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-xs sm:flex sm:flex-initial dark:border-slate-700/80 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setActiveProjectId('p1')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:py-1 ${
                  effectiveProjectId === 'p1'
                    ? 'bg-slate-900 text-white dark:bg-emerald-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Proyek 1
              </button>
              <button
                type="button"
                disabled={!project2.aktif}
                onClick={() => setActiveProjectId('p2')}
                title={
                  project2.aktif
                    ? 'Pilih Proyek 2'
                    : 'Proyek 2 dinonaktifkan di Pengaturan Proyek'
                }
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-40 sm:py-1 ${
                  effectiveProjectId === 'p2'
                    ? 'bg-slate-900 text-white dark:bg-emerald-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Proyek 2
              </button>
            </div>
          </div>
        )}
      </div>

      {tab === 'config' ? (
        <div className="space-y-6">
          {[project1, project2].map((proj, idx) => {
            const projDims = getActiveP5Dimensions(proj.activeDimensi);
            const projDimIds = new Set(projDims.map((d) => d.id));
            return (
              <section
                key={proj.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700/80 dark:bg-slate-900"
              >
                <div className="flex flex-col items-start justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4 sm:px-6 sm:py-4 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Proyek {idx + 1} {idx === 1 ? '(Opsional)' : ''}
                      </h2>
                      {idx === 1 && (
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                            proj.aktif
                              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700/50 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {proj.aktif ? 'Aktif' : 'Nonaktif'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Semester {toRoman(semester)} · Tahun Pelajaran {setting.tahunPelajaran}
                    </p>
                  </div>
                  {idx === 1 && (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={proj.aktif}
                      onClick={() =>
                        onUpdateProject(semester, 'p2', { aktif: !proj.aktif })
                      }
                      className="inline-flex cursor-pointer select-none items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      <span
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          proj.aktif
                            ? 'bg-slate-900 dark:bg-emerald-600'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            proj.aktif ? 'translate-x-4.5' : 'translate-x-1'
                          }`}
                        />
                      </span>
                      <span>Aktifkan Proyek 2</span>
                    </button>
                  )}
                </div>

                {idx === 1 && !proj.aktif ? (
                  <div className="px-4 py-4 text-xs text-slate-500 sm:px-6 dark:text-slate-400">
                    Proyek 2 sedang dinonaktifkan untuk Semester {toRoman(semester)}. Proyek yang tidak dijalankan tidak mengurangi persentase kelengkapan P5 dan tidak ikut tercetak pada halaman rapor.
                  </div>
                ) : (
                  <div className="space-y-5 p-4 sm:p-6">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      <label className="block md:col-span-2">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Judul Proyek
                        </span>
                        <input
                          type="text"
                          value={proj.judul}
                          onChange={(e) =>
                            onUpdateProject(semester, proj.id, { judul: e.target.value })
                          }
                          placeholder="Contoh: Poster Digital Kearifan Lokal Cirebon"
                          className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Tema P5
                        </span>
                        <input
                          type="text"
                          value={proj.tema}
                          onChange={(e) =>
                            onUpdateProject(semester, proj.id, { tema: e.target.value })
                          }
                          placeholder="Kearifan Lokal / Kebekerjaan"
                          className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                        />
                      </label>
                      <label className="block md:col-span-3">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Deskripsi Singkat Proyek
                        </span>
                        <textarea
                          rows={3}
                          spellCheck={false}
                          value={proj.deskripsi}
                          onChange={(e) =>
                            onUpdateProject(semester, proj.id, { deskripsi: e.target.value })
                          }
                          placeholder="Jelaskan tujuan, kegiatan utama, dan produk akhir proyek..."
                          className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                        />
                      </label>
                    </div>

                    {/* Active dimensions selector */}
                    <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            Dimensi P5 yang Dinilai ({projDims.length}/{P5_DIMENSIONS.length} aktif)
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Pilih dimensi yang relevan dengan proyek ini (minimal 1 dimensi). Hanya dimensi terpilih yang dinilai dan dicetak di rapor.
                          </p>
                        </div>
                        {projDims.length < P5_DIMENSIONS.length && (
                          <button
                            type="button"
                            onClick={() => handleSelectAllDimensions(proj)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            Pilih Semua (6)
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                        {P5_DIMENSIONS.map((dim) => {
                          const checked = projDimIds.has(dim.id);
                          const isLastChecked = checked && projDims.length === 1;
                          return (
                            <label
                              key={dim.id}
                              className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 transition-colors ${
                                checked
                                  ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-600/60 dark:bg-emerald-950/35'
                                  : 'border-slate-200 bg-white hover:bg-slate-50/70 dark:border-slate-700/80 dark:bg-slate-800/40 dark:hover:bg-slate-800/70'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleProjectDimension(proj, dim.id)}
                                title={
                                  isLastChecked
                                    ? 'Minimal 1 dimensi harus tetap aktif'
                                    : undefined
                                }
                                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800"
                              />
                              <span className="min-w-0">
                                <span className="block text-xs font-medium text-slate-800 dark:text-slate-100">
                                  {dim.label}
                                </span>
                                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                                  {dim.subLabel}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Search, Filter, Collapse & Quick-Fill Toolbar */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:px-4 sm:py-3 dark:border-slate-700/80 dark:bg-slate-900">
            {/* Row 1: Search & Filter */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama / NIS..."
                  className="w-full rounded-md border border-slate-300 bg-slate-50/70 py-2 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:bg-slate-800 dark:focus:ring-emerald-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="grid w-full grid-cols-2 items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-0.5 sm:inline-flex sm:w-auto shrink-0 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`rounded px-2.5 py-2 text-center text-[11px] font-medium transition-colors tabular-nums whitespace-nowrap sm:py-1 sm:text-xs ${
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
                  className={`rounded px-2.5 py-2 text-center text-[11px] font-medium transition-colors tabular-nums whitespace-nowrap sm:py-1 sm:text-xs ${
                    statusFilter === 'incomplete'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  Belum Lengkap ({incompleteCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('empty_note')}
                  className={`col-span-2 rounded px-2.5 py-2 text-center text-[11px] font-medium transition-colors tabular-nums whitespace-nowrap sm:col-span-1 sm:py-1 sm:text-xs ${
                    statusFilter === 'empty_note'
                      ? emptyNoteCount > 0
                        ? 'bg-white text-amber-800 shadow-xs dark:bg-amber-600 dark:text-white'
                        : 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                      : emptyNoteCount > 0
                      ? 'text-amber-800 hover:bg-amber-50/70 dark:text-amber-300 dark:hover:bg-amber-950/60'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  Catatan Kosong ({emptyNoteCount})
                </button>
              </div>
            </div>

            {/* Row 2: Collapse & Quick Actions */}
            <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-2.5 sm:flex sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
              <button
                type="button"
                onClick={toggleAllCollapsed}
                disabled={filteredStudents.length === 0}
                className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap sm:px-3 sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {allVisibleCollapsed ? (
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
                disabled={sortedStudents.length === 0 || emptyNoteCount === 0}
                onClick={() =>
                  setBulkNoteModal({
                    open: true,
                    text: '',
                    sourceName: '',
                  })
                }
                title={
                  emptyNoteCount === 0
                    ? 'Seluruh siswa sudah memiliki Catatan Proses pada proyek ini'
                    : `Isi Catatan Proses massal untuk ${emptyNoteCount} siswa yang masih kosong`
                }
                className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 whitespace-nowrap tabular-nums sm:hidden dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:disabled:bg-slate-800/60 dark:disabled:text-slate-500"
              >
                <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {emptyNoteCount === 0 ? 'Catatan Terisi' : `Catatan (${emptyNoteCount})`}
                </span>
              </button>

              <div className="col-span-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
                <button
                  type="button"
                  disabled={sortedStudents.length === 0 || emptyNoteCount === 0}
                  onClick={() =>
                    setBulkNoteModal({
                      open: true,
                      text: '',
                      sourceName: '',
                    })
                  }
                  title={
                    emptyNoteCount === 0
                      ? 'Seluruh siswa sudah memiliki Catatan Proses pada proyek ini'
                      : `Isi Catatan Proses massal untuk ${emptyNoteCount} siswa yang masih kosong`
                  }
                  className="hidden items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 whitespace-nowrap tabular-nums sm:inline-flex dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:disabled:bg-slate-800/60 dark:disabled:text-slate-500"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" />
                  {emptyNoteCount === 0
                    ? 'Semua Catatan Terisi'
                    : `Terapkan Catatan (${emptyNoteCount} kosong)`}
                </button>
                <div className="inline-flex w-full items-center justify-between rounded-md border border-slate-300 bg-slate-50/70 p-0.5 sm:w-auto dark:border-slate-600 dark:bg-slate-800">
                  <select
                    aria-label="Pilih predikat default"
                    value={defaultPredicate}
                    onChange={(e) =>
                      setDefaultPredicate(e.target.value as Exclude<P5Predicate, ''>)
                    }
                    className="bg-transparent px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none sm:px-2.5 sm:py-1 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {PREDICATES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleFillEmptyDimensions}
                    disabled={sortedStudents.length === 0}
                    title="Mengisi seluruh dimensi yang masih kosong tanpa menimpa pilihan manual"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap sm:flex-initial sm:py-1 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    Isi Default ({defaultPredicate})
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Active Project Summary */}
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-sm sm:px-5 sm:py-3.5 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {effectiveProjectId === 'p1' ? 'Proyek 1' : 'Proyek 2'}
                {activeProject.tema ? ` · Tema: ${activeProject.tema}` : ''}
              </p>
              <span className="text-[11px] font-medium text-slate-600 tabular-nums dark:text-slate-300">
                {activeDimensions.length} dimensi dinilai
              </span>
            </div>
            <h2 className="mt-0.5 break-words text-sm font-semibold leading-snug text-slate-900 sm:text-base dark:text-slate-100">
              {activeProject.judul || 'Belum ada judul proyek — atur di tab Pengaturan Proyek'}
            </h2>
            {activeProject.deskripsi && (
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {activeProject.deskripsi}
              </p>
            )}
            <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-slate-200 pt-2 text-[11px] text-slate-600 sm:gap-x-4 dark:border-slate-800 dark:text-slate-400">
              {PREDICATES.map((p) => (
                <span key={p}>
                  <strong className="font-semibold text-slate-900 dark:text-slate-100">{p}</strong>{' '}
                  = {P5_PREDICATE_INFO[p].title}
                </span>
              ))}
            </div>
          </div>

          {/* Per-student matrix */}
          {sortedStudents.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-600 shadow-sm sm:p-10 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-400">
              Belum ada data peserta didik.
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-600 shadow-sm dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-400">
              {statusFilter === 'empty_note' && !searchQuery.trim() && emptyNoteCount === 0
                ? 'Seluruh siswa sudah memiliki Catatan Proses pada proyek ini.'
                : 'Tidak ada siswa yang sesuai dengan pencarian atau filter.'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredStudents.map((student) => {
                const assess = getAssessment(student.id);
                const filledCount = countFilledDimensions(assess);
                const isComplete = filledCount === activeDimensions.length;
                const isNoteEmpty = assess.catatanProses.trim() === '';
                const isCollapsed = !expandedIds.has(student.id);

                return (
                  <div
                    key={student.id}
                    className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-700/80 dark:bg-slate-900"
                  >
                    <button
                      type="button"
                      onClick={() => toggleStudentCard(student.id)}
                      aria-expanded={!isCollapsed}
                      className="flex w-full flex-col items-start gap-2 px-3.5 py-3 text-left transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 dark:hover:bg-slate-800/50"
                    >
                      <div className="flex w-full min-w-0 items-start gap-2 sm:w-auto sm:items-center sm:gap-2.5">
                        {isCollapsed ? (
                          <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 sm:mt-0" />
                        ) : (
                          <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-500 sm:mt-0 dark:text-slate-400" />
                        )}
                        <div className="min-w-0 flex-1">
                          <h3 className="break-words text-sm font-semibold uppercase leading-snug text-slate-900 sm:truncate dark:text-slate-100">
                            <span className="mr-1.5 font-mono text-[11px] font-normal text-slate-400 tabular-nums sm:mr-2 sm:text-xs dark:text-slate-500">
                              {String(student.noUrut).padStart(2, '0')}
                            </span>
                            {student.namaLengkap}
                          </h3>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                            NIS {student.nis || '-'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pl-6 sm:justify-end sm:pl-0 shrink-0">
                        {isComplete && isNoteEmpty && (
                          <span
                            title="Seluruh dimensi aktif sudah terisi, tetapi Catatan Proses masih kosong. Lengkapi sebelum mencetak rapor."
                            className="cursor-help inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 whitespace-nowrap dark:border-amber-700/50 dark:bg-amber-950/60 dark:text-amber-300"
                          >
                            Catatan kosong
                          </span>
                        )}
                        <span
                          title={
                            !isComplete
                              ? `${activeDimensions.length - filledCount} dimensi aktif belum dinilai`
                              : isNoteEmpty
                              ? 'Seluruh dimensi sudah dinilai, lengkapi Catatan Proses sebelum mencetak rapor'
                              : 'Penilaian dimensi dan Catatan Proses lengkap'
                          }
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium tabular-nums whitespace-nowrap ${
                            isComplete
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700/50 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-700/50 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}
                        >
                          {isComplete && <Check className="h-3 w-3" />}
                          {filledCount}/{activeDimensions.length} dimensi
                        </span>
                      </div>
                    </button>

                    {!isCollapsed && (
                      <div className="border-t border-slate-200 px-3.5 pb-4 pt-3 sm:px-5 dark:border-slate-800">
                        <div className="grid grid-cols-1 gap-x-6 gap-y-2 md:grid-cols-2">
                          {activeDimensions.map((dim) => {
                            const selected = assess.dimensi[dim.id] ?? '';
                            return (
                              <div
                                key={dim.id}
                                className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:py-2 dark:border-slate-700 dark:bg-slate-800/60"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-medium leading-snug text-slate-800 dark:text-slate-100">
                                    {dim.label}
                                  </p>
                                  <p className="line-clamp-2 text-[11px] leading-snug text-slate-500 sm:truncate dark:text-slate-400">
                                    {dim.subLabel}
                                  </p>
                                </div>
                                <div className="grid grid-cols-4 gap-0.5 rounded-md border border-slate-200 bg-slate-200/70 p-0.5 sm:inline-flex sm:items-center sm:shrink-0 dark:border-slate-600 dark:bg-slate-900">
                                  {PREDICATES.map((pred) => {
                                    const isActive = selected === pred;
                                    const activeStyle =
                                      pred === 'SB' || pred === 'BSH'
                                        ? 'bg-emerald-600 text-white'
                                        : pred === 'MB'
                                        ? 'bg-amber-600 text-white'
                                        : 'bg-rose-600 text-white';
                                    return (
                                      <button
                                        key={pred}
                                        type="button"
                                        onClick={() =>
                                          setDimensionPredicate(student.id, dim.id, pred)
                                        }
                                        title={P5_PREDICATE_INFO[pred].title}
                                        className={`rounded py-2 text-[11px] font-semibold transition-colors sm:w-9 sm:py-1 ${
                                          isActive
                                            ? activeStyle
                                            : 'text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                                        }`}
                                      >
                                        {pred}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="mt-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label
                              htmlFor={`catatan-${student.id}`}
                              className="text-xs font-medium text-slate-700 dark:text-slate-300"
                            >
                              Catatan Proses
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setBulkNoteModal({
                                  open: true,
                                  text: assess.catatanProses,
                                  sourceName: student.namaLengkap,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 sm:py-0.5 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                            >
                              <Copy className="h-3 w-3" />
                              Terapkan ke Semua
                            </button>
                          </div>
                          <textarea
                            id={`catatan-${student.id}`}
                            rows={2}
                            spellCheck={false}
                            value={assess.catatanProses}
                            onChange={(e) => setCatatan(student.id, e.target.value)}
                            placeholder="Tuliskan perkembangan sikap dan kontribusi peserta didik selama proyek..."
                            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Bulk Catatan Proses Modal */}
      {bulkNoteModal.open && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[1px] sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-p5-note-title"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-3.5 dark:border-slate-800">
              <div>
                <h2
                  id="bulk-p5-note-title"
                  className="text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  Terapkan Catatan Proses ke Semua Siswa
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {effectiveProjectId === 'p1' ? 'Proyek 1' : 'Proyek 2'} · Semester{' '}
                  {toRoman(semester)}
                  {bulkNoteModal.sourceName ? (
                    <>
                      {' · Sumber: '}
                      <span className="uppercase">{bulkNoteModal.sourceName}</span>
                    </>
                  ) : null}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setBulkNoteModal({ open: false, text: '', sourceName: '' })
                }
                aria-label="Tutup modal"
                className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 sm:p-1 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-4 sm:p-5">
              <div>
                <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                  <label
                    htmlFor="bulk-p5-note-textarea"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Teks Catatan Proses
                  </label>
                  {firstNonEmptyNote && (
                    <button
                      type="button"
                      onClick={() =>
                        setBulkNoteModal((prev) => ({
                          ...prev,
                          text: firstNonEmptyNote.text,
                          sourceName: firstNonEmptyNote.sourceName,
                        }))
                      }
                      className="text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:underline dark:text-emerald-400 dark:hover:text-emerald-300"
                    >
                      Ambil dari catatan terisi
                    </button>
                  )}
                </div>
                <textarea
                  id="bulk-p5-note-textarea"
                  rows={4}
                  spellCheck={false}
                  value={bulkNoteModal.text}
                  onChange={(e) =>
                    setBulkNoteModal((prev) => ({ ...prev, text: e.target.value }))
                  }
                  placeholder="Tuliskan catatan proses yang ingin diterapkan ke siswa pada proyek aktif..."
                  className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Pilih mode penerapan ke {sortedStudents.length} siswa pada proyek aktif (
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {emptyNoteCount} kosong
                </span>
                ):
              </p>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:px-5 dark:border-slate-800 dark:bg-slate-900/70">
              <button
                type="button"
                onClick={() =>
                  setBulkNoteModal({ open: false, text: '', sourceName: '' })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 sm:w-auto sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={emptyNoteCount === 0}
                onClick={() => handleApplyBulkCatatan('empty_only')}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 tabular-nums sm:w-auto sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                Isi baris kosong saja ({emptyNoteCount})
              </button>
              <button
                type="button"
                onClick={() => handleApplyBulkCatatan('overwrite_all')}
                className="w-full rounded-md bg-slate-900 px-3 py-2.5 text-xs font-medium text-white hover:bg-slate-800 sm:w-auto sm:py-1.5 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                Timpa semua siswa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
