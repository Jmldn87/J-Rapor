import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  Printer,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
import type {
  AcademicSemester,
  ClassProgressSummary,
  ERaporState,
  NavSection,
  Semester,
  UserProfile,
  UserRole,
} from '../types';
import { DEFAULT_SCHOOL_NAME } from '../data/seed';
import {
  formatDateId,
  getBioCompletenessSummary,
  getGradeCompletion,
  getMetaCompletion,
  getP5Completion,
  getPklCompletion,
  toRoman,
} from '../utils/format';

interface DashboardViewProps {
  state: ERaporState;
  userRole?: UserRole;
  allowedSemesters?: Semester[];
  allClassesProgress?: ClassProgressSummary[];
  allUsers?: UserProfile[];
  activeClassId?: string;
  onSelectClass?: (classId: string) => void;
  onUpdateTitiMangsa?: (tempat: string, tanggal: string) => void;
  onChangeActiveSemester: (sem: Semester) => void;
  onNavigate: (section: NavSection) => void;
  onNavigateStudentsIncomplete?: () => void;
  onQuickPrint: (studentId: string, semester: Semester) => void;
  onExportJson: () => void;
  onImportJsonClick: () => void;
  onResetDemoClick: () => void;
}

const ALL_SEMESTERS: Semester[] = [1, 2, 3, 4, 5, 6];

function ProgressBar({ percent }: { percent: number }) {
  const color =
    percent >= 100
      ? 'bg-emerald-600 dark:bg-emerald-500'
      : percent > 0
        ? 'bg-amber-500 dark:bg-amber-400'
        : 'bg-slate-300 dark:bg-slate-600';
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/70">
      <div
        className={`h-full transition-all duration-200 ${color}`}
        style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
      />
    </div>
  );
}

function StatusText({ percent }: { percent: number }) {
  if (percent >= 100) {
    return <span className="font-medium text-emerald-700 dark:text-emerald-400">Lengkap</span>;
  }
  if (percent > 0) {
    return <span className="font-medium text-amber-700 dark:text-amber-300">Sebagian</span>;
  }
  return <span className="text-slate-500 dark:text-slate-400">Belum diisi</span>;
}

export function DashboardView({
  state,
  userRole = 'admin',
  allowedSemesters,
  allClassesProgress,
  allUsers,
  activeClassId,
  onSelectClass,
  onUpdateTitiMangsa,
  onChangeActiveSemester,
  onNavigate,
  onNavigateStudentsIncomplete,
  onQuickPrint,
  onExportJson,
  onImportJsonClick,
  onResetDemoClick,
}: DashboardViewProps) {
  const [studentQuery, setStudentQuery] = useState('');

  useEffect(() => {
    setStudentQuery('');
  }, [activeClassId]);

  const visibleSemesters = useMemo(
    () =>
      allowedSemesters && allowedSemesters.length > 0
        ? ALL_SEMESTERS.filter((s) => allowedSemesters.includes(s))
        : ALL_SEMESTERS,
    [allowedSemesters]
  );

  const totalStudents = state.students.length;
  const maleCount = state.students.filter((s) => s.jenisKelamin === 'L').length;
  const femaleCount = state.students.filter((s) => s.jenisKelamin === 'P').length;
  const activeSetting = state.semesterSettings[state.activeSemester];
  const isPklActive = state.activeSemester === 6;

  const activeMainCompletion = isPklActive
    ? getPklCompletion(state)
    : getGradeCompletion(state, state.activeSemester as AcademicSemester);

  const activeSecondaryCompletion = isPklActive
    ? null
    : getP5Completion(state, state.activeSemester as AcademicSemester);

  const activeEkskulCompletion = isPklActive
    ? null
    : getMetaCompletion(state, state.activeSemester as AcademicSemester);

  const bioSummary = useMemo(
    () => getBioCompletenessSummary(state.students),
    [state.students]
  );

  const p5NeedsAttention = !isPklActive && (activeSecondaryCompletion?.percent ?? 0) < 100;

  const waliTitiMangsaReady =
    activeSetting.namaWaliKelas.trim() !== '' &&
    activeSetting.tempatTitiMangsa.trim() !== '' &&
    activeSetting.tanggalTitiMangsa.trim() !== '';

  const pklAttendanceNotesReady = useMemo(() => {
    if (!isPklActive || totalStudents === 0) return { filled: 0, total: totalStudents, ready: false };
    let filled = 0;
    for (const s of state.students) {
      const rec = state.pklRecords[s.id];
      if (rec && rec.tempatPkl.trim() !== '' && rec.catatan.trim() !== '') filled++;
    }
    return { filled, total: totalStudents, ready: filled === totalStudents };
  }, [isPklActive, state.pklRecords, state.students, totalStudents]);

  const sortedStudents = useMemo(
    () => state.students.slice().sort((a, b) => a.noUrut - b.noUrut),
    [state.students]
  );

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return sortedStudents;
    return sortedStudents.filter(
      (s) =>
        s.namaLengkap.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q)
    );
  }, [sortedStudents, studentQuery]);

  const activeWaliInfo = useMemo(() => {
    const classList = allClassesProgress ?? [];
    const activeSummary = classList.find((c) => c.classRoom.id === activeClassId);
    const usersList = allUsers ?? [];
    const matchedAccount =
      usersList.find(
        (u) => u.role === 'wali_kelas' && activeClassId && u.assignedClassId === activeClassId
      ) ??
      (activeSummary?.classRoom.waliKelasUid
        ? usersList.find((u) => u.uid === activeSummary.classRoom.waliKelasUid)
        : undefined);
    return {
      name:
        activeSetting.namaWaliKelas?.trim() ||
        activeSummary?.classRoom.waliKelasName?.trim() ||
        matchedAccount?.name?.trim() ||
        '',
      account: matchedAccount ?? null,
    };
  }, [allClassesProgress, allUsers, activeClassId, activeSetting.namaWaliKelas]);

  const syncedAllClassesProgress = useMemo(() => {
    const classList = allClassesProgress ?? [];
    if (!activeClassId) return classList;
    return classList.map((item) => {
      if (item.classRoom.id !== activeClassId) return item;
      const isSem6 = state.activeSemester === 6;
      const pklSummary = isSem6 || item.isKelasXII ? getPklCompletion(state) : null;
      const mainComp = isSem6
        ? pklSummary ?? { filled: 0, total: totalStudents, percent: 0 }
        : getGradeCompletion(state, state.activeSemester as AcademicSemester);
      const metaComp = isSem6
        ? null
        : getMetaCompletion(state, state.activeSemester as AcademicSemester);
      const p5Comp = isSem6
        ? null
        : getP5Completion(state, state.activeSemester as AcademicSemester);
      return {
        ...item,
        classRoom: {
          ...item.classRoom,
          name: activeSetting.kelas || item.classRoom.name,
          fase: activeSetting.fase,
          activeSemester: state.activeSemester,
          waliKelasName: activeSetting.namaWaliKelas || item.classRoom.waliKelasName,
        },
        studentCount: totalStudents,
        maleCount,
        femaleCount,
        completionPercent: mainComp.percent,
        completionDetail:
          totalStudents === 0
            ? 'Belum ada siswa'
            : isSem6
              ? `${mainComp.filled}/${mainComp.total} siswa PKL`
              : `${mainComp.filled}/${mainComp.total} nilai Sem ${state.activeSemester}`,
        ekskulPercent: metaComp?.percent,
        p5Percent: p5Comp ? (p5Comp.total > 0 ? p5Comp.percent : null) : null,
        pklPercent: pklSummary ? pklSummary.percent : item.pklPercent,
      };
    });
  }, [allClassesProgress, activeClassId, activeSetting, state, totalStudents, maleCount, femaleCount]);

  const globalStats = useMemo(() => {
    const classList = syncedAllClassesProgress;
    const totalGlobalStudents = classList.reduce((sum, c) => sum + c.studentCount, 0);
    const totalGlobalMale = classList.reduce((sum, c) => sum + c.maleCount, 0);
    const totalGlobalFemale = classList.reduce((sum, c) => sum + c.femaleCount, 0);
    const totalClasses = classList.length;
    const avgCompletionPercent =
      totalClasses > 0
        ? Math.round(
            classList.reduce((sum, c) => sum + c.completionPercent, 0) / totalClasses
          )
        : 0;
    const completedClassesCount = classList.filter((c) => c.completionPercent >= 100).length;

    const usersList = allUsers ?? [];
    const waliAccounts = usersList.filter((u) => u.role === 'wali_kelas');
    const activeWaliAccounts = waliAccounts.filter((u) => u.isActive).length;
    const adminAccounts = usersList.filter((u) => u.role === 'admin').length;
    const missingWaliAccounts = Math.max(0, totalClasses - activeWaliAccounts);

    return {
      totalStudents: totalClasses > 0 ? totalGlobalStudents : totalStudents,
      maleCount: totalClasses > 0 ? totalGlobalMale : maleCount,
      femaleCount: totalClasses > 0 ? totalGlobalFemale : femaleCount,
      totalClasses,
      avgCompletionPercent,
      completedClassesCount,
      totalWaliAccounts: waliAccounts.length,
      activeWaliAccounts,
      adminAccounts,
      missingWaliAccounts,
    };
  }, [syncedAllClassesProgress, allUsers, totalStudents, maleCount, femaleCount]);

  const schoolDisplayName = state.school.namaSekolah?.trim() || DEFAULT_SCHOOL_NAME;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header & Active Semester Switcher */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:pb-6 lg:flex-row lg:items-end dark:border-slate-700/80">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {schoolDisplayName} · NPSN {state.school.npsn || '-'}
            {userRole === 'admin' && activeSetting.kelas && (
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                {' · '}Kelas {activeSetting.kelas} (Fase {activeSetting.fase})
              </span>
            )}
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
            Dashboard J-Rapor
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            {userRole === 'admin'
              ? `Ringkasan data kelas ${activeSetting.kelas || '-'}, kelengkapan nilai Kurikulum Merdeka, dan pintasan cetak rapor.`
              : 'Ringkasan data peserta didik, kelengkapan nilai Kurikulum Merdeka, dan pintasan cetak rapor.'}
          </p>
        </div>
        {visibleSemesters.length > 0 && (
          <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-slate-200/80 p-1 self-start lg:self-auto dark:border-slate-700/80 dark:bg-slate-800/80">
            {visibleSemesters.map((sem) => {
              const active = state.activeSemester === sem;
              return (
                <button
                  key={sem}
                  type="button"
                  onClick={() => onChangeActiveSemester(sem)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  Sem {toRoman(sem)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* KPI Strip — Active Class KPIs (with concise school-wide reference for Admin) */}
      {userRole === 'admin' ? (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-5 dark:border-slate-700/80 dark:bg-slate-900">
            <p className="truncate text-[11px] font-medium leading-tight text-slate-500 sm:text-xs dark:text-slate-400">
              Siswa {activeSetting.kelas || 'Kelas'}
            </p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:mt-2 sm:text-3xl dark:text-slate-100">
              {totalStudents}
            </p>
            <p className="mt-1 text-[11px] leading-snug text-slate-600 tabular-nums sm:mt-1.5 sm:text-xs dark:text-slate-400">
              <span className="sm:hidden">
                {maleCount} L · {femaleCount} P
              </span>
              <span className="hidden sm:inline">
                {maleCount} Laki-laki · {femaleCount} Perempuan
              </span>
            </p>
            <p className="mt-1 text-[10px] leading-tight text-slate-400 tabular-nums sm:text-[11px] dark:text-slate-500">
              Total sekolah: {globalStats.totalStudents} siswa
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-5 dark:border-slate-700/80 dark:bg-slate-900">
            <p className="text-[11px] font-medium leading-tight text-slate-500 sm:text-xs dark:text-slate-400">
              Kelas & Fase Aktif
            </p>
            <p className="mt-1.5 break-words text-xl font-bold leading-tight tracking-tight text-slate-900 sm:mt-2 sm:text-3xl dark:text-slate-100">
              {activeSetting.kelas || '-'}
            </p>
            <p className="mt-1 text-[11px] leading-snug text-slate-600 sm:mt-1.5 sm:text-xs dark:text-slate-400">
              Fase {activeSetting.fase} · Sem {toRoman(state.activeSemester)} · {activeSetting.tahunPelajaran}
            </p>
            <p className="mt-1 text-[10px] leading-tight text-slate-400 tabular-nums sm:text-[11px] dark:text-slate-500">
              {globalStats.totalClasses} kelas terdaftar
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('classes_users')}
            className="group min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition-colors hover:border-emerald-300 hover:bg-emerald-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:p-5 dark:border-slate-700/80 dark:bg-slate-900 dark:hover:border-emerald-500/60 dark:hover:bg-slate-800/80"
          >
            <div className="flex items-start justify-between gap-1">
              <p className="truncate text-[11px] font-medium leading-tight text-slate-500 sm:text-xs dark:text-slate-400">
                Wali Kelas ({activeSetting.kelas || '-'})
              </p>
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-medium text-slate-400 transition-colors group-hover:text-emerald-700 sm:text-[11px] dark:text-slate-500 dark:group-hover:text-emerald-400">
                <span className="hidden sm:inline">Kelola</span>
                <ArrowRight className="h-3 w-3" />
              </span>
            </div>
            <p className="mt-1.5 line-clamp-2 text-sm font-bold leading-snug tracking-tight text-slate-900 sm:mt-2 sm:text-base dark:text-slate-100">
              {activeWaliInfo.name || 'Belum ditetapkan'}
            </p>
            {activeWaliInfo.account ? (
              <p
                className={`mt-1 flex items-center gap-1 text-[11px] font-medium leading-tight sm:text-xs ${
                  activeWaliInfo.account.isActive
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {activeWaliInfo.account.isActive ? (
                  <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span>{activeWaliInfo.account.isActive ? 'Akun aktif' : 'Akun nonaktif'}</span>
              </p>
            ) : (
              <p className="mt-1 flex items-start gap-1 text-[11px] font-medium leading-tight text-amber-700 sm:items-center sm:text-xs dark:text-amber-300">
                <AlertCircle className="mt-0.5 h-3 w-3 shrink-0 text-amber-600 sm:mt-0 dark:text-amber-400" aria-hidden="true" />
                <span>Belum punya akun</span>
              </p>
            )}
            <p className="mt-1 text-[10px] leading-tight text-slate-400 tabular-nums sm:text-[11px] dark:text-slate-500">
              {globalStats.activeWaliAccounts}/{globalStats.totalClasses} berakun · {globalStats.adminAccounts} admin
            </p>
          </button>

          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-5 dark:border-slate-700/80 dark:bg-slate-900">
            <p className="truncate text-[11px] font-medium leading-tight text-slate-500 sm:text-xs dark:text-slate-400">
              {isPklActive ? 'Kelengkapan PKL' : `Nilai Sem ${toRoman(state.activeSemester)}`}
            </p>
            <p
              className={`mt-1.5 text-2xl font-bold tracking-tight tabular-nums sm:mt-2 sm:text-3xl ${
                activeMainCompletion.percent >= 100
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : activeMainCompletion.percent > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {activeMainCompletion.percent}%
            </p>
            <p className="mt-1 text-[11px] leading-snug text-slate-600 tabular-nums sm:mt-1.5 sm:text-xs dark:text-slate-400">
              {activeMainCompletion.filled}/{activeMainCompletion.total}{' '}
              {isPklActive ? 'siswa selesai' : 'entri nilai terisi'}
            </p>
            <p className="mt-1 truncate text-[10px] leading-tight text-slate-400 tabular-nums sm:text-[11px] dark:text-slate-500">
              {isPklActive
                ? `Rata-rata sekolah: ${globalStats.avgCompletionPercent}%`
                : `Ekskul ${activeEkskulCompletion?.percent ?? 0}% · P5 ${
                    activeSecondaryCompletion?.total ? `${activeSecondaryCompletion.percent}%` : '-'
                  }`}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-5 dark:border-slate-700/80 dark:bg-slate-900">
              <p className="text-[11px] font-medium leading-tight text-slate-500 sm:text-xs dark:text-slate-400">
                Total Peserta Didik
              </p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:mt-2 sm:text-3xl dark:text-slate-100">
                {totalStudents}
              </p>
              <p className="mt-1 text-[11px] leading-snug text-slate-600 tabular-nums sm:mt-1.5 sm:text-xs dark:text-slate-400">
                {maleCount} L · {femaleCount} P
              </p>
            </div>

            <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-5 dark:border-slate-700/80 dark:bg-slate-900">
              <p className="text-[11px] font-medium leading-tight text-slate-500 sm:text-xs dark:text-slate-400">
                Kelas & Fase Aktif
              </p>
              <p className="mt-1.5 break-words text-xl font-bold leading-tight tracking-tight text-slate-900 sm:mt-2 sm:text-3xl dark:text-slate-100">
                {activeSetting.kelas || '-'}
              </p>
              <p className="mt-1 text-[11px] leading-snug text-slate-600 sm:mt-1.5 sm:text-xs dark:text-slate-400">
                Fase {activeSetting.fase} · Sem {toRoman(state.activeSemester)} · {activeSetting.tahunPelajaran}
              </p>
            </div>

            <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-5 dark:border-slate-700/80 dark:bg-slate-900">
              <p className="text-[11px] font-medium leading-tight text-slate-500 sm:text-xs dark:text-slate-400">
                {isPklActive ? 'Kelengkapan PKL' : `Nilai Sem ${toRoman(state.activeSemester)}`}
              </p>
              <p
                className={`mt-1.5 text-2xl font-bold tracking-tight tabular-nums sm:mt-2 sm:text-3xl ${
                  activeMainCompletion.percent >= 100
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {activeMainCompletion.percent}%
              </p>
              <p className="mt-1 text-[11px] leading-snug text-slate-600 tabular-nums sm:mt-1.5 sm:text-xs dark:text-slate-400">
                {activeMainCompletion.filled}/{activeMainCompletion.total}{' '}
                {isPklActive ? 'siswa selesai' : 'entri nilai terisi'}
              </p>
            </div>

            <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-5 dark:border-slate-700/80 dark:bg-slate-900">
              <p className="text-[11px] font-medium leading-tight text-slate-500 sm:text-xs dark:text-slate-400">
                {isPklActive ? 'Titi Mangsa Rapor' : `Capaian P5 Sem ${toRoman(state.activeSemester)}`}
              </p>
              {isPklActive ? (
                <>
                  <p className="mt-1.5 text-base font-bold leading-snug tracking-tight text-slate-900 sm:mt-2 sm:text-xl dark:text-slate-100">
                    {formatDateId(activeSetting.tanggalTitiMangsa)}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-600 sm:mt-2 sm:text-xs dark:text-slate-400">
                    Wali: {activeSetting.namaWaliKelas || '-'}
                  </p>
                </>
              ) : (
                <>
                  <p
                    className={`mt-1.5 text-2xl font-bold tracking-tight tabular-nums sm:mt-2 sm:text-3xl ${
                      (activeSecondaryCompletion?.percent ?? 0) >= 100
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {activeSecondaryCompletion?.percent ?? 0}%
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-slate-600 tabular-nums sm:mt-1.5 sm:text-xs dark:text-slate-400">
                    {(activeSecondaryCompletion?.total ?? 0) === 0
                      ? 'Belum ada proyek aktif'
                      : `${activeSecondaryCompletion?.filled ?? 0}/${activeSecondaryCompletion?.total ?? 0} dimensi · ${activeSecondaryCompletion?.activeProjects ?? 0} proyek`}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Indikator Kesiapan Cetak Rapor Semester Aktif */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm sm:px-5 md:flex-row md:items-center dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex flex-col items-start gap-2.5 text-xs sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-2">
              <button
                type="button"
                onClick={() => {
                  document.getElementById('wali-titi-mangsa-card')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="inline-flex items-start gap-1.5 text-left leading-snug transition-colors hover:underline sm:items-center"
              >
                {waliTitiMangsaReady ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 sm:mt-0 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 sm:mt-0 dark:text-amber-400" aria-hidden="true" />
                )}
                <span>
                  <span className="text-slate-600 dark:text-slate-400">Wali Kelas & Titi Mangsa:</span>{' '}
                  <span
                    className={
                      waliTitiMangsaReady
                        ? 'font-medium text-emerald-700 dark:text-emerald-400'
                        : 'font-medium text-amber-700 dark:text-amber-300'
                    }
                  >
                    {waliTitiMangsaReady
                      ? `Siap (${activeSetting.namaWaliKelas})`
                      : 'Belum lengkap'}
                  </span>
                </span>
              </button>

              {isPklActive ? (
                <button
                  type="button"
                  onClick={() => onNavigate('pkl')}
                  className="inline-flex items-start gap-1.5 text-left leading-snug transition-colors hover:underline sm:items-center"
                >
                  {pklAttendanceNotesReady.ready ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 sm:mt-0 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 sm:mt-0 dark:text-amber-400" aria-hidden="true" />
                  )}
                  <span>
                    <span className="text-slate-600 dark:text-slate-400">Penempatan & Catatan PKL:</span>{' '}
                    <span
                      className={`tabular-nums font-medium ${
                        pklAttendanceNotesReady.ready
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {pklAttendanceNotesReady.filled}/{pklAttendanceNotesReady.total} siswa lengkap
                    </span>
                  </span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('extracurricular')}
                    className="inline-flex items-start gap-1.5 text-left leading-snug transition-colors hover:underline sm:items-center"
                  >
                    {(activeEkskulCompletion?.percent ?? 0) >= 100 ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 sm:mt-0 dark:text-emerald-400" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 sm:mt-0 dark:text-amber-400" aria-hidden="true" />
                    )}
                    <span>
                      <span className="text-slate-600 dark:text-slate-400">Ekskul & Kehadiran:</span>{' '}
                      <span
                        className={`tabular-nums font-medium ${
                          (activeEkskulCompletion?.percent ?? 0) >= 100
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {activeEkskulCompletion?.filled ?? 0}/{activeEkskulCompletion?.total ?? 0} siswa (
                        {activeEkskulCompletion?.percent ?? 0}%)
                      </span>
                    </span>
                  </button>

                  {p5NeedsAttention && (
                    <button
                      type="button"
                      onClick={() => onNavigate('p5')}
                      className="inline-flex items-start gap-1.5 text-left leading-snug transition-colors hover:underline sm:items-center"
                    >
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 sm:mt-0 dark:text-amber-400" aria-hidden="true" />
                      <span>
                        <span className="text-slate-600 dark:text-slate-400">Penilaian P5:</span>{' '}
                        <span className="tabular-nums font-medium text-amber-700 dark:text-amber-300">
                          {activeSecondaryCompletion?.total === 0
                            ? 'Belum ada proyek aktif'
                            : `${activeSecondaryCompletion?.percent ?? 0}% selesai`}
                        </span>
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => onQuickPrint(sortedStudents[0]?.id ?? '', state.activeSemester)}
              className="inline-flex w-full items-center justify-between gap-1.5 border-t border-slate-200 pt-2.5 text-xs font-medium text-slate-900 hover:text-emerald-700 whitespace-nowrap shrink-0 md:w-auto md:justify-start md:border-t-0 md:pt-0 dark:border-slate-700 dark:text-slate-100 dark:hover:text-emerald-400"
            >
              <span>Buka pratinjau cetak</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Admin: All-Classes Progress Summary */}
      {userRole === 'admin' && syncedAllClassesProgress.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Ringkasan Progres Semua Kelas
              </h2>
              <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {globalStats.totalClasses} kelas · {globalStats.totalStudents} siswa ({globalStats.maleCount} L · {globalStats.femaleCount} P) · rata-rata {globalStats.avgCompletionPercent}% · {globalStats.completedClassesCount}/{globalStats.totalClasses} kelas tuntas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('classes_users')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-900 hover:text-emerald-700 whitespace-nowrap shrink-0 self-start sm:self-auto dark:text-slate-200 dark:hover:text-emerald-400"
            >
              Kelola kelas & akun
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Mobile separated cards */}
          <div className="space-y-3 md:hidden">
            {syncedAllClassesProgress.map((item) => {
              const isCurrentCls = item.classRoom.id === activeClassId;
              const isEmptyClass = item.studentCount === 0;
              const isSem6 = item.classRoom.activeSemester === 6;
              return (
                <div
                  key={item.classRoom.id}
                  onClick={() => onSelectClass?.(item.classRoom.id)}
                  className={`cursor-pointer rounded-xl border p-3.5 shadow-sm transition-colors ${
                    isCurrentCls
                      ? 'border-emerald-300 bg-emerald-50/40 dark:border-emerald-600/60 dark:bg-emerald-950/30'
                      : 'border-slate-200/90 bg-white hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.classRoom.name}
                        {isCurrentCls && (
                          <span className="ml-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            · Aktif
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                        Fase {item.classRoom.fase} · Sem {toRoman(item.classRoom.activeSemester)} ·{' '}
                        {item.studentCount} siswa
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800 tabular-nums dark:bg-slate-800 dark:text-slate-100">
                      {item.completionPercent}%
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[11px] text-slate-600 dark:text-slate-400">
                    Wali: <span className="font-medium text-slate-800 dark:text-slate-200">{item.classRoom.waliKelasName || 'Belum ditetapkan'}</span>
                  </p>
                  <div className="mt-2.5 space-y-2">
                    <ProgressBar percent={item.completionPercent} />
                    {isEmptyClass ? (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Belum ada siswa terdaftar
                      </p>
                    ) : isSem6 ? (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          PKL <span className="font-semibold">{item.pklPercent ?? item.completionPercent}%</span>
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {item.completionDetail}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          Nilai <span className="font-semibold">{item.completionPercent}%</span>
                        </span>
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          Ekskul <span className="font-semibold">{item.ekskulPercent ?? 0}%</span>
                        </span>
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          P5{' '}
                          <span className="font-semibold">
                            {item.p5Percent !== null && item.p5Percent !== undefined
                              ? `${item.p5Percent}%`
                              : '-'}
                          </span>
                        </span>
                        {item.isKelasXII &&
                          item.pklPercent !== null &&
                          item.pklPercent !== undefined &&
                          item.pklPercent > 0 && (
                            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              PKL <span className="font-semibold">{item.pklPercent}%</span>
                            </span>
                          )}
                      </div>
                    )}
                  </div>
                  <div className="mt-3 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectClass?.(item.classRoom.id);
                      }}
                      className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        isCurrentCls
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-emerald-500 dark:bg-emerald-600'
                          : 'border-slate-300 bg-white text-slate-700 hover:border-slate-900 hover:bg-slate-900 hover:text-white dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:bg-emerald-600 dark:hover:text-white'
                      }`}
                    >
                      {isEmptyClass ? (
                        <>
                          <ArrowRight className="h-3.5 w-3.5" />
                          Pilih / Kelola
                        </>
                      ) : (
                        <>
                          <Printer className="h-3.5 w-3.5" />
                          Lihat / Cetak
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tablet/Desktop table */}
          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm md:block dark:border-slate-700/80 dark:bg-slate-900">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300">
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Wali Kelas</th>
                  <th className="px-4 py-3 text-center">Siswa</th>
                  <th className="px-4 py-3 w-44">Progres Rapor</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {syncedAllClassesProgress.map((item) => {
                  const isCurrentCls = item.classRoom.id === activeClassId;
                  const isEmptyClass = item.studentCount === 0;
                  const isSem6 = item.classRoom.activeSemester === 6;
                  return (
                    <tr
                      key={item.classRoom.id}
                      onClick={() => onSelectClass?.(item.classRoom.id)}
                      className={`cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                        isCurrentCls ? 'bg-emerald-50/40 dark:bg-emerald-950/25' : ''
                      }`}
                    >
                      <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap dark:text-slate-100">
                        {item.classRoom.name}
                        <span className="ml-2 font-normal text-xs text-slate-500 dark:text-slate-400">
                          Fase {item.classRoom.fase} · Sem {toRoman(item.classRoom.activeSemester)}
                        </span>
                        {isCurrentCls && (
                          <span className="ml-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            · Aktif
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap dark:text-slate-300">
                        {item.classRoom.waliKelasName || '-'}
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                        {item.studentCount}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <ProgressBar percent={item.completionPercent} />
                          <span className="w-9 text-right text-xs font-medium text-slate-700 tabular-nums dark:text-slate-200">
                            {item.completionPercent}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 tabular-nums whitespace-nowrap dark:text-slate-400">
                        {isEmptyClass ? (
                          <span className="text-slate-400 dark:text-slate-500">Belum ada siswa</span>
                        ) : isSem6 ? (
                          <span>
                            PKL <span className="font-medium text-slate-800 dark:text-slate-200">{item.pklPercent ?? item.completionPercent}%</span>
                            <span className="ml-1.5 text-[11px] text-slate-400 dark:text-slate-500">({item.completionDetail})</span>
                          </span>
                        ) : (
                          <span>
                            Nilai <span className="font-medium text-slate-800 dark:text-slate-200">{item.completionPercent}%</span>
                            {' · '}
                            Ekskul <span className="font-medium text-slate-800 dark:text-slate-200">{item.ekskulPercent ?? 0}%</span>
                            {' · '}
                            P5{' '}
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {item.p5Percent !== null && item.p5Percent !== undefined
                                ? `${item.p5Percent}%`
                                : '-'}
                            </span>
                            {item.isKelasXII &&
                              item.pklPercent !== null &&
                              item.pklPercent !== undefined &&
                              item.pklPercent > 0 && (
                                <>
                                  {' · '}
                                  PKL <span className="font-medium text-slate-800 dark:text-slate-200">{item.pklPercent}%</span>
                                </>
                              )}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectClass?.(item.classRoom.id);
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                            isCurrentCls
                              ? 'border-slate-900 bg-slate-900 text-white dark:border-emerald-500 dark:bg-emerald-600'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-slate-900 hover:bg-slate-900 hover:text-white dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:bg-emerald-600 dark:hover:text-white'
                          }`}
                        >
                          {isEmptyClass ? (
                            <>
                              <ArrowRight className="h-3 w-3" />
                              Pilih / Kelola
                            </>
                          ) : (
                            <>
                              <Printer className="h-3 w-3" />
                              Lihat / Cetak
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Wali Kelas: Titi Mangsa Quick Card */}
      {userRole === 'wali_kelas' && onUpdateTitiMangsa && (
        <section
          id="wali-titi-mangsa-card"
          className="scroll-mt-20 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-700/80 dark:bg-slate-900"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Pengaturan Titi Mangsa Rapor ({activeSetting.kelas})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Tempat dan tanggal penandatanganan rapor oleh Wali Kelas ({activeSetting.namaWaliKelas || '-'}).
              </p>
            </div>
            <div className="w-full space-y-2 sm:w-auto sm:min-w-[320px]">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block min-w-0">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Tempat</span>
                  <input
                    type="text"
                    value={activeSetting.tempatTitiMangsa}
                    onChange={(e) =>
                      onUpdateTitiMangsa(e.target.value, activeSetting.tanggalTitiMangsa)
                    }
                    placeholder="Cirebon"
                    className="mt-1 block w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                  />
                </label>
                <label className="block min-w-0">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Tanggal Rapor</span>
                  <input
                    type="date"
                    value={activeSetting.tanggalTitiMangsa}
                    onChange={(e) =>
                      onUpdateTitiMangsa(activeSetting.tempatTitiMangsa, e.target.value)
                    }
                    className="mt-1 block w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                  />
                </label>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Pratinjau:{' '}
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {activeSetting.tempatTitiMangsa || 'Cirebon'},{' '}
                  {formatDateId(activeSetting.tanggalTitiMangsa)}
                </span>
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Main 2-column content: Compact for Admin, Full for Wali Kelas */}
      {userRole === 'admin' ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          {/* Compact Kelengkapan Input per Semester (Kelas Terpilih) */}
          <section className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm xl:col-span-6 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-700/80">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Kelengkapan Input per Semester
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Kelas terpilih: <span className="font-medium text-slate-700 dark:text-slate-200">{activeSetting.kelas || '-'}</span> · Fase {activeSetting.fase} · Wali: {activeSetting.namaWaliKelas || '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(state.activeSemester === 6 ? 'pkl' : 'grades')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-900 hover:text-emerald-700 whitespace-nowrap shrink-0 dark:text-slate-200 dark:hover:text-emerald-400"
              >
                Lanjut input
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-200 bg-slate-50 px-4 py-2 text-[11px] dark:border-slate-700/80 dark:bg-slate-800/60">
              <span className="inline-flex items-center gap-1">
                {waliTitiMangsaReady ? (
                  <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                )}
                <span className={waliTitiMangsaReady ? 'font-medium text-emerald-700 dark:text-emerald-400' : 'font-medium text-amber-700 dark:text-amber-300'}>
                  Titi Mangsa {waliTitiMangsaReady ? 'Siap' : 'Belum lengkap'}
                </span>
              </span>

              <button
                type="button"
                onClick={() => {
                  if (bioSummary.incompleteCount > 0 && onNavigateStudentsIncomplete) {
                    onNavigateStudentsIncomplete();
                  } else {
                    onNavigate('students');
                  }
                }}
                className="inline-flex items-center gap-1 text-left transition-colors hover:underline"
              >
                {bioSummary.incompleteCount === 0 ? (
                  <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                )}
                <span
                  className={`font-medium tabular-nums ${
                    bioSummary.incompleteCount === 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {bioSummary.incompleteCount === 0
                    ? `Biodata Lengkap (${bioSummary.completeCount}/${bioSummary.total})`
                    : `Biodata: ${bioSummary.incompleteCount} belum lengkap`}
                </span>
              </button>

              {isPklActive ? (
                <button
                  type="button"
                  onClick={() => onNavigate('pkl')}
                  className="inline-flex items-center gap-1 text-left transition-colors hover:underline"
                >
                  {pklAttendanceNotesReady.ready ? (
                    <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  )}
                  <span
                    className={`font-medium tabular-nums ${
                      pklAttendanceNotesReady.ready
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    PKL: {pklAttendanceNotesReady.filled}/{pklAttendanceNotesReady.total} lengkap
                  </span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('extracurricular')}
                    className="inline-flex items-center gap-1 text-left transition-colors hover:underline"
                  >
                    {(activeEkskulCompletion?.percent ?? 0) >= 100 ? (
                      <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    )}
                    <span
                      className={`font-medium tabular-nums ${
                        (activeEkskulCompletion?.percent ?? 0) >= 100
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      Ekskul: {activeEkskulCompletion?.percent ?? 0}%
                    </span>
                  </button>

                  {p5NeedsAttention && (
                    <button
                      type="button"
                      onClick={() => onNavigate('p5')}
                      className="inline-flex items-center gap-1 font-medium text-amber-700 transition-colors hover:underline tabular-nums dark:text-amber-300"
                    >
                      <AlertCircle className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                      P5: {activeSecondaryCompletion?.total === 0 ? 'Belum aktif' : `${activeSecondaryCompletion?.percent ?? 0}%`}
                    </button>
                  )}
                </>
              )}
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {visibleSemesters.map((sem) => {
                const isCurrent = sem === state.activeSemester;
                if (sem === 6) {
                  const pkl = getPklCompletion(state);
                  return (
                    <button
                      key={sem}
                      type="button"
                      onClick={() => onChangeActiveSemester(sem)}
                      className={`flex w-full flex-col gap-1.5 px-4 py-2.5 text-left text-xs transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:gap-3 dark:hover:bg-slate-800/60 ${
                        isCurrent ? 'bg-emerald-50/40 dark:bg-emerald-950/25' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 sm:justify-start">
                        <span className="font-medium text-slate-900 whitespace-nowrap dark:text-slate-100">
                          Sem VI (PKL)
                          {isCurrent && (
                            <span className="ml-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                              · Aktif
                            </span>
                          )}
                        </span>
                        <span className="text-[11px] text-slate-500 tabular-nums whitespace-nowrap sm:hidden dark:text-slate-400">
                          {pkl.filled}/{pkl.total} siswa
                        </span>
                      </div>
                      <div className="flex w-full items-center gap-2 sm:max-w-[140px] sm:flex-1">
                        <ProgressBar percent={pkl.percent} />
                        <span className="w-8 shrink-0 text-right font-medium text-slate-700 tabular-nums dark:text-slate-200">
                          {pkl.percent}%
                        </span>
                      </div>
                      <span className="hidden text-[11px] text-slate-500 tabular-nums whitespace-nowrap sm:inline dark:text-slate-400">
                        {pkl.filled}/{pkl.total} siswa
                      </span>
                    </button>
                  );
                }
                const g = getGradeCompletion(state, sem);
                const m = getMetaCompletion(state, sem);
                const p = getP5Completion(state, sem);
                return (
                  <button
                    key={sem}
                    type="button"
                    onClick={() => onChangeActiveSemester(sem)}
                    className={`flex w-full flex-col gap-1.5 px-4 py-2.5 text-left text-xs transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:gap-3 dark:hover:bg-slate-800/60 ${
                      isCurrent ? 'bg-emerald-50/40 dark:bg-emerald-950/25' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 sm:justify-start">
                      <span className="font-medium text-slate-900 whitespace-nowrap dark:text-slate-100">
                        Sem {toRoman(sem)}
                        {isCurrent && (
                          <span className="ml-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                            · Aktif
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] text-slate-500 tabular-nums whitespace-nowrap sm:hidden dark:text-slate-400">
                        Ekskul {m.percent}% · P5 {p.total > 0 ? `${p.percent}%` : '-'}
                      </span>
                    </div>
                    <div className="flex w-full items-center gap-2 sm:max-w-[140px] sm:flex-1">
                      <ProgressBar percent={g.percent} />
                      <span className="w-8 shrink-0 text-right font-medium text-slate-700 tabular-nums dark:text-slate-200">
                        {g.percent}%
                      </span>
                    </div>
                    <span className="hidden text-[11px] text-slate-500 tabular-nums whitespace-nowrap sm:inline dark:text-slate-400">
                      Ekskul {m.percent}% · P5 {p.total > 0 ? `${p.percent}%` : '-'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Compact Pintasan Cetak Rapor (Kelas Terpilih) */}
          <section className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm xl:col-span-6 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-700/80">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Pintasan Cetak Rapor
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Pratinjau F4 Sem {toRoman(state.activeSemester)} ({activeSetting.kelas || '-'}).
                </p>
              </div>
              <button
                type="button"
                onClick={() => onQuickPrint(sortedStudents[0]?.id ?? '', state.activeSemester)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-900 hover:text-emerald-700 whitespace-nowrap shrink-0 dark:text-slate-200 dark:hover:text-emerald-400"
              >
                Buka cetak
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            {sortedStudents.length > 0 && (
              <div className="border-b border-slate-200 px-3 py-2 dark:border-slate-700/80">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={studentQuery}
                    onChange={(e) => setStudentQuery(e.target.value)}
                    placeholder="Cari nama / NIS..."
                    aria-label="Cari siswa untuk pratinjau cetak rapor"
                    className="w-full rounded-md border border-slate-300 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
                  />
                </div>
              </div>
            )}

            {sortedStudents.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center p-5 text-center">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Belum ada data peserta didik pada kelas ini.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('students')}
                  className="mt-2.5 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  Tambah / Import Siswa
                </button>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400">
                Tidak ada siswa yang cocok dengan &ldquo;{studentQuery}&rdquo;.
              </div>
            ) : (
              <ul className="max-h-[188px] divide-y divide-slate-200 overflow-y-auto dark:divide-slate-800">
                {filteredStudents.map((student) => (
                  <li
                    key={student.id}
                    className="flex items-center justify-between gap-2 px-4 py-2 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium uppercase text-slate-900 dark:text-slate-100">
                        <span className="mr-1.5 font-mono text-[11px] font-normal text-slate-400 tabular-nums dark:text-slate-500">
                          {String(student.noUrut).padStart(2, '0')}
                        </span>
                        {student.namaLengkap}
                      </p>
                      <p className="truncate font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        NIS {student.nis || '-'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onQuickPrint(student.id, state.activeSemester)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-900 hover:bg-slate-900 hover:text-white whitespace-nowrap shrink-0 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:bg-emerald-600 dark:hover:text-white"
                    >
                      <Printer className="h-3 w-3" />
                      Pratinjau
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:gap-8 xl:grid-cols-12">
          {/* Status Kelengkapan per Semester (Wali Kelas) */}
          <section className="xl:col-span-7">
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Kelengkapan Input per Semester
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Klik baris semester untuk mengganti semester aktif.
                  {visibleSemesters.includes(6) && ' Semester VI khusus PKL.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 self-start sm:self-auto shrink-0">
                {p5NeedsAttention && (
                  <button
                    type="button"
                    onClick={() => onNavigate('p5')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 hover:text-amber-900 whitespace-nowrap shrink-0 dark:text-amber-300 dark:hover:text-amber-200"
                  >
                    Penilaian P5 ({activeSecondaryCompletion?.percent ?? 0}%)
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate(state.activeSemester === 6 ? 'pkl' : 'grades')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-900 hover:text-emerald-700 whitespace-nowrap shrink-0 dark:text-slate-200 dark:hover:text-emerald-400"
                >
                  Lanjut input nilai
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Mobile separated semester cards */}
            <div className="space-y-3 md:hidden">
              {visibleSemesters.map((sem) => {
                const setting = state.semesterSettings[sem];
                const isCurrent = sem === state.activeSemester;

                if (sem === 6) {
                  const pkl = getPklCompletion(state);
                  return (
                    <button
                      key={sem}
                      type="button"
                      onClick={() => onChangeActiveSemester(sem)}
                      className={`block w-full rounded-xl border p-4 text-left shadow-sm transition-colors ${
                        isCurrent
                          ? 'border-emerald-300 bg-emerald-50/40 dark:border-emerald-600/60 dark:bg-emerald-950/30'
                          : 'border-slate-200/90 bg-white hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          Semester VI (PKL)
                          {isCurrent && (
                            <span className="ml-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                              · Aktif
                            </span>
                          )}
                        </span>
                        <span className="text-xs">
                          <StatusText percent={pkl.percent} />
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {setting.kelas} · Fase {setting.fase} · {pkl.filled}/{pkl.total} siswa PKL
                      </p>
                      <div className="mt-2.5 flex items-center gap-2.5">
                        <ProgressBar percent={pkl.percent} />
                        <span className="w-9 text-right text-xs font-medium text-slate-700 tabular-nums dark:text-slate-200">
                          {pkl.percent}%
                        </span>
                      </div>
                    </button>
                  );
                }

                const g = getGradeCompletion(state, sem);
                const m = getMetaCompletion(state, sem);
                const p = getP5Completion(state, sem);
                return (
                  <button
                    key={sem}
                    type="button"
                    onClick={() => onChangeActiveSemester(sem)}
                    className={`block w-full rounded-xl border p-4 text-left shadow-sm transition-colors ${
                      isCurrent
                        ? 'border-emerald-300 bg-emerald-50/40 dark:border-emerald-600/60 dark:bg-emerald-950/30'
                        : 'border-slate-200/90 bg-white hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Semester {toRoman(sem)}
                        {isCurrent && (
                          <span className="ml-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            · Aktif
                          </span>
                        )}
                      </span>
                      <span className="text-xs">
                        <StatusText percent={g.percent} />
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {setting.kelas} · Fase {setting.fase} · Ekskul {m.percent}% · P5{' '}
                      {p.total > 0 ? `${p.percent}%` : '-'}
                    </p>
                    <div className="mt-2.5 flex items-center gap-2.5">
                      <ProgressBar percent={g.percent} />
                      <span className="w-9 text-right text-xs font-medium text-slate-700 tabular-nums dark:text-slate-200">
                        {g.percent}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Tablet/Desktop Semester Table */}
            <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm md:block dark:border-slate-700/80 dark:bg-slate-900">
              <table className="w-full min-w-[580px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300">
                    <th className="px-4 py-3">Semester</th>
                    <th className="px-4 py-3">Kelas / Fase</th>
                    <th className="px-4 py-3 w-44">Progres Utama</th>
                    <th className="px-4 py-3">Ekskul & P5</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {visibleSemesters.map((sem) => {
                    const setting = state.semesterSettings[sem];
                    const isCurrent = sem === state.activeSemester;
                    const rowKeyDown = (e: React.KeyboardEvent<HTMLTableRowElement>) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onChangeActiveSemester(sem);
                      }
                    };

                    if (sem === 6) {
                      const pkl = getPklCompletion(state);
                      return (
                        <tr
                          key={sem}
                          role="button"
                          tabIndex={0}
                          aria-current={isCurrent ? 'true' : undefined}
                          onClick={() => onChangeActiveSemester(sem)}
                          onKeyDown={rowKeyDown}
                          className={`cursor-pointer transition-colors hover:bg-slate-50 focus-visible:outline-none dark:hover:bg-slate-800/60 ${
                            isCurrent ? 'bg-emerald-50/40 dark:bg-emerald-950/25' : ''
                          }`}
                        >
                          <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap dark:text-slate-100">
                            Semester VI (PKL)
                            {isCurrent && (
                              <span className="ml-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                · Aktif
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap dark:text-slate-400">
                            {setting.kelas} · Fase {setting.fase}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <ProgressBar percent={pkl.percent} />
                              <span className="w-9 text-right text-xs font-medium text-slate-700 tabular-nums dark:text-slate-200">
                                {pkl.percent}%
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap dark:text-slate-400">
                            {pkl.filled}/{pkl.total} siswa PKL
                          </td>
                          <td className="px-4 py-3 text-right text-xs whitespace-nowrap">
                            <StatusText percent={pkl.percent} />
                          </td>
                        </tr>
                      );
                    }

                    const g = getGradeCompletion(state, sem);
                    const m = getMetaCompletion(state, sem);
                    const p = getP5Completion(state, sem);

                    return (
                      <tr
                        key={sem}
                        role="button"
                        tabIndex={0}
                        aria-current={isCurrent ? 'true' : undefined}
                        onClick={() => onChangeActiveSemester(sem)}
                        onKeyDown={rowKeyDown}
                        className={`cursor-pointer transition-colors hover:bg-slate-50 focus-visible:outline-none dark:hover:bg-slate-800/60 ${
                          isCurrent ? 'bg-emerald-50/40 dark:bg-emerald-950/25' : ''
                        }`}
                      >
                        <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap dark:text-slate-100">
                          Semester {toRoman(sem)}
                          {isCurrent && (
                            <span className="ml-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                              · Aktif
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap dark:text-slate-400">
                          {setting.kelas} · Fase {setting.fase}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <ProgressBar percent={g.percent} />
                            <span className="w-9 text-right text-xs font-medium text-slate-700 tabular-nums dark:text-slate-200">
                              {g.percent}%
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 tabular-nums whitespace-nowrap dark:text-slate-400">
                          Ekskul {m.percent}% · P5 {p.total > 0 ? `${p.percent}%` : '-'}
                        </td>
                        <td className="px-4 py-3 text-right text-xs whitespace-nowrap">
                          <StatusText percent={g.percent} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Pintasan Cepat Cetak Rapor (Wali Kelas) */}
          <section className="xl:col-span-5">
            <div className="mb-3 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Pintasan Cetak Rapor
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Buka pratinjau F4 Semester {toRoman(state.activeSemester)} ({activeSetting.kelas}).
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('students')}
                className="text-xs font-medium text-slate-900 hover:text-emerald-700 whitespace-nowrap shrink-0 self-start sm:self-auto dark:text-slate-200 dark:hover:text-emerald-400"
              >
                Kelola siswa
              </button>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700/80 dark:bg-slate-900">
              {sortedStudents.length > 0 && (
                <div className="border-b border-slate-200 px-3 py-2.5 dark:border-slate-700/80">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={studentQuery}
                      onChange={(e) => setStudentQuery(e.target.value)}
                      placeholder="Cari nama / NIS..."
                      aria-label="Cari siswa untuk pratinjau cetak rapor"
                      className="w-full rounded-md border border-slate-300 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
                    />
                  </div>
                </div>
              )}

              {sortedStudents.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Belum ada data peserta didik.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('students')}
                    className="mt-3 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    Tambah Siswa Pertama
                  </button>
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Tidak ada siswa yang cocok dengan &ldquo;{studentQuery}&rdquo;.
                </div>
              ) : (
                <ul className="max-h-[340px] divide-y divide-slate-200 overflow-y-auto dark:divide-slate-800">
                  {filteredStudents.map((student) => (
                    <li
                      key={student.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium uppercase text-slate-900 dark:text-slate-100">
                          <span className="mr-2 font-mono text-xs font-normal text-slate-400 tabular-nums dark:text-slate-500">
                            {String(student.noUrut).padStart(2, '0')}
                          </span>
                          {student.namaLengkap}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500 font-mono tabular-nums dark:text-slate-400">
                          NIS {student.nis || '-'} · {student.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onQuickPrint(student.id, state.activeSemester)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-900 hover:bg-slate-900 hover:text-white whitespace-nowrap shrink-0 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:bg-emerald-600 dark:hover:text-white"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Pratinjau
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Backup & Manajemen Data */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 space-y-4 dark:border-slate-700/80 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {userRole === 'admin'
              ? 'Cadangan & Pemulihan Data'
              : 'Arsip & Cadangan Data Kelas'}
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {userRole === 'admin'
              ? `Seluruh perubahan tersinkronisasi otomatis ke Cloud Firestore. Backup JSON mencakup seluruh kelas, sedangkan Import JSON dan Reset Data hanya berlaku untuk kelas terpilih (${activeSetting.kelas || '-'}).`
              : 'Seluruh perubahan tersinkronisasi otomatis ke Cloud Firestore. Ekspor berkas JSON secara berkala sebagai arsip cadangan kelas.'}
          </p>
        </div>
        <div className="flex flex-col justify-between gap-2.5 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:gap-3 dark:border-slate-700/80">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex w-full max-w-full items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2.5 text-center text-xs font-medium leading-tight text-white transition-colors hover:bg-slate-800 sm:w-auto sm:whitespace-nowrap sm:py-2 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{userRole === 'admin' ? 'Backup Semua Kelas' : 'Export Backup JSON'}</span>
            </button>
            {userRole === 'admin' && (
              <button
                type="button"
                onClick={onImportJsonClick}
                className="inline-flex w-full max-w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-center text-xs font-medium leading-tight text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto sm:whitespace-nowrap sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Upload className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Import Kelas: {activeSetting.kelas || '-'}</span>
              </button>
            )}
          </div>
          {userRole === 'admin' && (
            <button
              type="button"
              onClick={onResetDemoClick}
              className="inline-flex w-full max-w-full items-center justify-center gap-1.5 rounded-md border border-rose-200 bg-white px-3.5 py-2.5 text-center text-xs font-medium leading-tight text-rose-700 transition-colors hover:bg-rose-50 sm:w-auto sm:whitespace-nowrap sm:py-2 dark:border-rose-700/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/80"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Reset Kelas: {activeSetting.kelas || '-'}</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
