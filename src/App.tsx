import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  Briefcase,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FolderEdit,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import type {
  AcademicSemester,
  ClassProgressSummary,
  ClassRoom,
  ERaporState,
  GradeEntry,
  NavSection,
  P5ProjectConfig,
  P5StudentAssessment,
  PklRecord,
  SchoolProfile,
  Semester,
  Student,
  StudentSemesterMeta,
  SubjectDefinition,
  UserProfile,
} from './types';
import { auth, testConnection } from './firebase';
import {
  batchAddStudents,
  deleteClassSubjectsDoc,
  ensureInitialSchoolAndClasses,
  fetchAllClassesBackupPayload,
  fetchAllClassesProgress,
  fetchClassWorkspace,
  fetchSchoolProfile,
  fetchUserProfile,
  getAllowedSemestersForGrade,
  listAllUsers,
  listClasses,
  replaceClassStudents,
  saveAcademicRecordDoc,
  saveClassRoom,
  saveClassSubjectsDoc,
  saveP5ProjectDoc,
  savePklRecordDoc,
  saveSchoolProfile,
  saveStudentDoc,
  deleteStudentDoc,
  updateClassTitiMangsaAndSemester,
  upsertUserProfile,
} from './services/firestoreRepo';
import { createEmptySemesterMeta } from './data/curriculum';
import { createSeedState, DEFAULT_SCHOOL_NAME } from './data/seed';
import { formatTimeClock, toRoman, type ReportMissingTarget } from './utils/format';
import { ConfirmModal } from './components/ConfirmModal';
import { LoginView } from './components/LoginView';
import { ClassesUsersView } from './components/ClassesUsersView';
import { DashboardView } from './components/DashboardView';
import { SchoolSettingsView } from './components/SchoolSettingsView';
import { StudentsView, type StudentFilterOption } from './components/StudentsView';
import { GradesView } from './components/GradesView';
import { ExtracurricularView } from './components/ExtracurricularView';
import { P5View } from './components/P5View';
import { PklView } from './components/PklView';
import { PrintReportView } from './components/PrintReportView';

interface NavItem {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  meta?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
  { id: 'school', label: 'Biodata Sekolah', shortLabel: 'Biodata Sekolah', icon: Building2 },
  {
    id: 'classes_users',
    label: 'Manajemen Kelas & Akun',
    shortLabel: 'Kelas & Akun',
    icon: ShieldCheck,
  },
  { id: 'students', label: 'Data Induk Siswa', shortLabel: 'Data Siswa', icon: Users },
  { id: 'grades', label: 'Input Nilai Akademik', shortLabel: 'Nilai Akademik', icon: BookOpenCheck, meta: 'I–V' },
  { id: 'extracurricular', label: 'Ekskul & Kehadiran', shortLabel: 'Ekskul & Kehadiran', icon: ClipboardList, meta: 'I–V' },
  { id: 'p5', label: 'Penilaian P5', shortLabel: 'Penilaian P5', icon: Award, meta: 'I–V' },
  { id: 'pkl', label: 'Rapor PKL', shortLabel: 'Rapor PKL', icon: Briefcase, meta: 'VI' },
  { id: 'print', label: 'Cetak & Pratinjau', shortLabel: 'Cetak Rapor', icon: Printer },
];

const BOOTSTRAP_ADMIN_EMAIL = 'jmldn87@gmail.com';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Terjadi kesalahan pada aplikasi.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6 dark:bg-slate-950">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-700/80 dark:bg-slate-900">
            <AlertTriangle className="mx-auto h-10 w-10 text-amber-600 dark:text-amber-400" />
            <h1 className="mt-3 text-base font-bold text-slate-900 dark:text-slate-100">
              Terjadi Gangguan Koneksi atau Akses Data
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Sistem mengalami kendala saat memproses data Cloud Firestore. Silakan muat ulang halaman atau periksa hak akses akun Anda.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ERaporApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const googleLoginAttemptRef = useRef(false);

  const [schoolProfile, setSchoolProfile] = useState<SchoolProfile>(() => createSeedState().school);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [activeClassId, setActiveClassId] = useState<string>('');
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [allClassesProgress, setAllClassesProgress] = useState<ClassProgressSummary[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

  const [state, setState] = useState<ERaporState>(createSeedState);
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [adminInputGroupOpen, setAdminInputGroupOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('jrapor_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('jrapor_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [lastSavedAt, setLastSavedAt] = useState<Date>(() => new Date());
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('jrapor_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('jrapor_sidebar_collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [pendingImportState, setPendingImportState] = useState<ERaporState | null>(null);

  const [printTarget, setPrintTarget] = useState<{ studentId: string; semester: Semester }>({
    studentId: '',
    semester: 1,
  });
  const [studentNavIntent, setStudentNavIntent] = useState<{
    filter?: StudentFilterOption;
    editStudentId?: string;
    token: number;
  }>({ token: 0 });

  const jsonInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Refs for debounced Firestore writes
  const stateRef = useRef(state);
  stateRef.current = state;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const classesRef = useRef(classes);
  classesRef.current = classes;
  const activeClassIdRef = useRef(activeClassId);
  activeClassIdRef.current = activeClassId;

  const syncTimerRef = useRef<number | null>(null);
  const dirtySchoolRef = useRef(false);
  const dirtyClassMetaRef = useRef(false);
  const dirtyAcademicRef = useRef<Set<string>>(new Set());
  const dirtyP5Ref = useRef<Set<AcademicSemester>>(new Set());
  const dirtyPklRef = useRef<Set<string>>(new Set());
  const workspaceRequestIdRef = useRef(0);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === activeClassId) ?? null,
    [classes, activeClassId]
  );

  const flushPendingWrites = useCallback(async () => {
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }

    const user = currentUserRef.current;
    const classId = activeClassIdRef.current;
    const latestState = stateRef.current;
    if (!user || !classId) return;

    const hasSchool = dirtySchoolRef.current && user.role === 'admin';
    const hasClassMeta = dirtyClassMetaRef.current;
    const acadKeys = Array.from(dirtyAcademicRef.current);
    const p5Sems = Array.from(dirtyP5Ref.current);
    const pklStudentIds = Array.from(dirtyPklRef.current);

    if (
      !hasSchool &&
      !hasClassMeta &&
      acadKeys.length === 0 &&
      p5Sems.length === 0 &&
      pklStudentIds.length === 0
    ) {
      return;
    }

    dirtySchoolRef.current = false;
    dirtyClassMetaRef.current = false;
    dirtyAcademicRef.current.clear();
    dirtyP5Ref.current.clear();
    dirtyPklRef.current.clear();

    setSaveStatus('saving');
    try {
      const tasks: Promise<void>[] = [];

      if (hasSchool) {
        tasks.push(saveSchoolProfile(latestState.school));
      }

      if (hasClassMeta) {
        const cls = classesRef.current.find((c) => c.id === classId);
        const activeSemSetting = latestState.semesterSettings[latestState.activeSemester];
        if (cls) {
          if (user.role === 'admin') {
            tasks.push(
              saveClassRoom({
                ...cls,
                activeSemester: latestState.activeSemester,
                academicYear: activeSemSetting.tahunPelajaran,
                name: activeSemSetting.kelas || cls.name,
                fase: activeSemSetting.fase,
                waliKelasName: activeSemSetting.namaWaliKelas,
                waliKelasNip: activeSemSetting.nipWaliKelas || '-',
                titiMangsaTempat: activeSemSetting.tempatTitiMangsa || 'Cirebon',
                titiMangsaTanggal: activeSemSetting.tanggalTitiMangsa,
              })
            );
          } else {
            tasks.push(
              updateClassTitiMangsaAndSemester(classId, {
                activeSemester: latestState.activeSemester,
                titiMangsaTempat: activeSemSetting.tempatTitiMangsa || 'Cirebon',
                titiMangsaTanggal: activeSemSetting.tanggalTitiMangsa,
              })
            );
          }
        }
      }

      for (const key of acadKeys) {
        const [studentId, semStr] = key.split('__');
        const sem = Number(semStr) as AcademicSemester;
        if (!studentId || !sem) continue;
        const grades = latestState.grades[sem]?.[studentId] ?? {};
        const meta = latestState.semesterMeta[sem]?.[studentId] ?? createEmptySemesterMeta();
        tasks.push(saveAcademicRecordDoc(classId, studentId, sem, grades, meta));
      }

      for (const sem of p5Sems) {
        const cfg = latestState.p5Config[sem];
        const s1 = latestState.p5Assessments[sem]?.p1 ?? {};
        const s2 = latestState.p5Assessments[sem]?.p2 ?? {};
        tasks.push(saveP5ProjectDoc(classId, sem, cfg.projects, s1, s2));
      }

      for (const studentId of pklStudentIds) {
        const rec = latestState.pklRecords[studentId];
        if (rec) {
          tasks.push(savePklRecordDoc(classId, studentId, rec));
        }
      }

      await Promise.all(tasks);
      setLastSavedAt(new Date());
      setSaveStatus('saved');

      if (user.role === 'admin') {
        fetchAllClassesProgress(classesRef.current)
          .then(setAllClassesProgress)
          .catch(() => {});
      }
    } catch {
      setSaveStatus('error');
      notify('Gagal menyinkronkan perubahan ke Cloud Firestore.');
    }
  }, [notify]);

  const scheduleSync = useCallback(() => {
    setSaveStatus('saving');
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      flushPendingWrites();
    }, 700);
  }, [flushPendingWrites]);

  // Initial Firestore connection check
  useEffect(() => {
    testConnection();
  }, []);

  // Load workspace whenever active class changes
  const loadWorkspaceForClass = useCallback(
    async (cls: ClassRoom, school: SchoolProfile, allClasses: ClassRoom[], user: UserProfile) => {
      const requestId = ++workspaceRequestIdRef.current;
      setWorkspaceLoading(true);
      try {
        const loadedState = await fetchClassWorkspace(cls, school);
        if (requestId !== workspaceRequestIdRef.current) return;
        const validSemesters = getAllowedSemestersForGrade(cls.gradeLevel);
        const normalizedState = validSemesters.includes(loadedState.activeSemester)
          ? loadedState
          : { ...loadedState, activeSemester: validSemesters[0] };
        setState(normalizedState);
        setLastSavedAt(new Date());
        setSaveStatus('saved');
        if (user.role === 'admin') {
          const [progress, usersList] = await Promise.all([
            fetchAllClassesProgress(allClasses),
            listAllUsers().catch(() => [] as UserProfile[]),
          ]);
          if (requestId !== workspaceRequestIdRef.current) return;
          setAllClassesProgress(progress);
          setAllUsers(usersList);
        }
      } catch {
        if (requestId === workspaceRequestIdRef.current) {
          notify('Gagal memuat data ruang kerja kelas dari Firestore.');
        }
      } finally {
        if (requestId === workspaceRequestIdRef.current) {
          setWorkspaceLoading(false);
        }
      }
    },
    [notify]
  );

  // Firebase Auth listener & Session bootstrap
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setCurrentUser(null);
        setClasses([]);
        setActiveClassId('');
        setAllClassesProgress([]);
        setAllUsers([]);
        setAuthReady(true);
        return;
      }

      setAuthReady(false);
      try {
        let profile = await fetchUserProfile(fbUser.uid);

        // Bootstrap primary Admin email on very first login
        if (
          !profile &&
          fbUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL &&
          fbUser.emailVerified
        ) {
          profile = {
            uid: fbUser.uid,
            name: fbUser.displayName || 'Admin Operator',
            email: fbUser.email,
            nip: '-',
            role: 'admin',
            assignedClassId: null,
            isActive: true,
          };
          await upsertUserProfile(profile);
          await ensureInitialSchoolAndClasses(fbUser.uid);
        }

        const isGoogleAttempt = googleLoginAttemptRef.current;
        const isGoogleOnly =
          fbUser.providerData.length > 0 &&
          fbUser.providerData.every((p) => p.providerId === 'google.com');
        googleLoginAttemptRef.current = false;

        if (!profile) {
          setAuthError(
            isGoogleAttempt || isGoogleOnly
              ? 'Akun Google ini tidak terdaftar sebagai Admin.'
              : 'Akun Anda belum terdaftar di sistem J-Rapor. Hubungi Admin Operator untuk mendaftarkan profil dan penugasan kelas.'
          );
          await signOut(auth);
          setAuthReady(true);
          return;
        }

        if (!profile.isActive) {
          setAuthError(
            isGoogleAttempt
              ? 'Akun Google ini sedang dinonaktifkan oleh Admin Operator.'
              : 'Akun Anda sedang dinonaktifkan oleh Admin Operator.'
          );
          await signOut(auth);
          setAuthReady(true);
          return;
        }

        if (isGoogleAttempt && profile.role !== 'admin') {
          setAuthError('Akun Google ini tidak terdaftar sebagai Admin.');
          await signOut(auth);
          setAuthReady(true);
          return;
        }

        setAuthError(null);
        setCurrentUser(profile);

        let loadedSchool = await fetchSchoolProfile();
        let loadedClasses = await listClasses(profile);

        if (profile.role === 'admin' && (!loadedSchool || loadedClasses.length === 0)) {
          await ensureInitialSchoolAndClasses(profile.uid);
          loadedSchool = await fetchSchoolProfile();
          loadedClasses = await listClasses(profile);
        }

        const resolvedSchool = loadedSchool ?? createSeedState().school;
        setSchoolProfile(resolvedSchool);
        setClasses(loadedClasses);

        const targetClass =
          profile.role === 'wali_kelas'
            ? loadedClasses.find((c) => c.id === profile.assignedClassId) ?? loadedClasses[0]
            : loadedClasses[0];

        if (targetClass) {
          setActiveClassId(targetClass.id);
          await loadWorkspaceForClass(targetClass, resolvedSchool, loadedClasses, profile);
        } else {
          setActiveClassId('');
        }
      } catch {
        setAuthError('Gagal memuat profil sesi. Periksa koneksi internet atau aturan Firestore.');
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [loadWorkspaceForClass]);

  const handleRefreshClassesAndSchool = useCallback(async () => {
    if (!currentUser) return;
    const [freshSchool, freshClasses] = await Promise.all([
      fetchSchoolProfile(),
      listClasses(currentUser),
    ]);
    const resolvedSchool = freshSchool ?? schoolProfile;
    setSchoolProfile(resolvedSchool);
    setClasses(freshClasses);

    const nextActive =
      freshClasses.find((c) => c.id === activeClassId) ?? freshClasses[0] ?? null;
    if (nextActive) {
      setActiveClassId(nextActive.id);
      await loadWorkspaceForClass(nextActive, resolvedSchool, freshClasses, currentUser);
    }
  }, [currentUser, schoolProfile, activeClassId, loadWorkspaceForClass]);

  const handleSelectClass = useCallback(
    async (nextClassId: string) => {
      if (!currentUser || currentUser.role !== 'admin' || nextClassId === activeClassId) return;
      await flushPendingWrites();
      const target = classes.find((c) => c.id === nextClassId);
      if (!target) return;
      const validSemesters = getAllowedSemestersForGrade(target.gradeLevel);
      setPrintTarget((prev) => ({
        studentId: '',
        semester: validSemesters.includes(prev.semester) ? prev.semester : validSemesters[0],
      }));
      setActiveClassId(target.id);
      await loadWorkspaceForClass(target, schoolProfile, classes, currentUser);
    },
    [currentUser, activeClassId, flushPendingWrites, classes, loadWorkspaceForClass, schoolProfile]
  );

  // Role & grade-based permissions
  const isAdmin = currentUser?.role === 'admin';
  const allowedSemesters: Semester[] = useMemo(() => {
    if (!activeClass) return [1, 2, 3, 4, 5, 6];
    return getAllowedSemestersForGrade(activeClass.gradeLevel);
  }, [activeClass]);

  const dashboardAllowedSemesters: Semester[] = useMemo(() => {
    if (!activeClass) return [1, 2, 3, 4, 5, 6];
    return getAllowedSemestersForGrade(activeClass.gradeLevel);
  }, [activeClass]);

  const allowedAcademicSemesters: AcademicSemester[] = useMemo(
    () => allowedSemesters.filter((s): s is AcademicSemester => s !== 6),
    [allowedSemesters]
  );

  const academicBadge = useMemo(() => {
    if (!activeClass) return 'I–V';
    if (activeClass.gradeLevel === 10) return 'I–II';
    if (activeClass.gradeLevel === 11) return 'III–IV';
    return 'V';
  }, [activeClass]);

  const visibleNavItems = useMemo(() => {
    return NAV_ITEMS.filter((item) => {
      if (!isAdmin) {
        if (item.id === 'school' || item.id === 'classes_users') return false;
        if (item.id === 'pkl' && activeClass?.gradeLevel !== 12) return false;
      }
      return true;
    }).map((item) => {
      if (item.id === 'grades' || item.id === 'extracurricular' || item.id === 'p5') {
        return { ...item, meta: academicBadge };
      }
      return item;
    });
  }, [isAdmin, activeClass, academicBadge]);

  useEffect(() => {
    if (!visibleNavItems.some((n) => n.id === activeNav)) {
      setActiveNav('dashboard');
    }
  }, [visibleNavItems, activeNav]);

  useEffect(() => {
    if (activeClass && !allowedSemesters.includes(state.activeSemester)) {
      setState((prev) => ({ ...prev, activeSemester: allowedSemesters[0] }));
    }
  }, [activeClass, allowedSemesters, state.activeSemester]);

  const adminPrimaryNavIds: NavSection[] = [
    'dashboard',
    'school',
    'classes_users',
    'students',
    'print',
  ];
  const adminInputNavIds: NavSection[] = ['grades', 'extracurricular', 'p5', 'pkl'];
  const adminPrimaryNavItems = useMemo(
    () => visibleNavItems.filter((item) => adminPrimaryNavIds.includes(item.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleNavItems]
  );
  const adminInputNavItems = useMemo(
    () => visibleNavItems.filter((item) => adminInputNavIds.includes(item.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleNavItems]
  );
  const isAdminInputNavActive = adminInputNavIds.includes(activeNav);

  const schoolDisplayName = state.school.namaSekolah?.trim() || DEFAULT_SCHOOL_NAME;

  useEffect(() => {
    document.title = `J-Rapor · ${schoolDisplayName}`;
  }, [schoolDisplayName]);

  // State Updaters (sync to Firestore with debounce or immediate)
  const handleChangeActiveSemester = useCallback(
    (semester: Semester) => {
      if (!allowedSemesters.includes(semester)) return;
      setState((prev) => ({ ...prev, activeSemester: semester }));
      setClasses((prev) =>
        prev.map((c) => (c.id === activeClassId ? { ...c, activeSemester: semester } : c))
      );
      dirtyClassMetaRef.current = true;
      scheduleSync();
    },
    [allowedSemesters, activeClassId, scheduleSync]
  );

  const handleUpdateSchool = useCallback(
    (patch: Partial<SchoolProfile>) => {
      if (!isAdmin) return;
      setState((prev) => {
        const nextSchool = { ...prev.school, ...patch };
        setSchoolProfile(nextSchool);
        return { ...prev, school: nextSchool };
      });
      dirtySchoolRef.current = true;
      scheduleSync();
    },
    [isAdmin, scheduleSync]
  );

  const handleApplyTitiMangsaToAllClasses = useCallback(
    async (tempat: string, tanggal: string) => {
      if (!isAdmin || classes.length === 0) return;
      const patch: { titiMangsaTempat: string; titiMangsaTanggal?: string } = {
        titiMangsaTempat: tempat.trim() || 'Cirebon',
      };
      if (tanggal.trim() !== '') {
        patch.titiMangsaTanggal = tanggal.trim();
      }

      setSaveStatus('saving');
      try {
        await Promise.all(
          classes.map((cls) => updateClassTitiMangsaAndSemester(cls.id, patch))
        );
        setClasses((prev) =>
          prev.map((cls) => ({
            ...cls,
            titiMangsaTempat: patch.titiMangsaTempat,
            titiMangsaTanggal: patch.titiMangsaTanggal ?? cls.titiMangsaTanggal,
          }))
        );
        setAllClassesProgress((prev) =>
          prev.map((item) => ({
            ...item,
            classRoom: {
              ...item.classRoom,
              titiMangsaTempat: patch.titiMangsaTempat,
              titiMangsaTanggal: patch.titiMangsaTanggal ?? item.classRoom.titiMangsaTanggal,
            },
          }))
        );
        setState((prev) => {
          const nextSettings = { ...prev.semesterSettings };
          ([1, 2, 3, 4, 5, 6] as Semester[]).forEach((sem) => {
            nextSettings[sem] = {
              ...nextSettings[sem],
              tempatTitiMangsa: patch.titiMangsaTempat,
              tanggalTitiMangsa: patch.titiMangsaTanggal ?? nextSettings[sem].tanggalTitiMangsa,
            };
          });
          return { ...prev, semesterSettings: nextSettings };
        });
        setSaveStatus('saved');
        setLastSavedAt(new Date());
        notify(`Titi mangsa berhasil diterapkan ke ${classes.length} kelas.`);
      } catch {
        setSaveStatus('error');
        notify('Gagal menerapkan titi mangsa ke seluruh kelas.');
      }
    },
    [isAdmin, classes, notify]
  );

  const handleUpdateTitiMangsa = useCallback(
    (tempat: string, tanggal: string) => {
      setState((prev) => {
        const nextSettings = { ...prev.semesterSettings };
        ([1, 2, 3, 4, 5, 6] as Semester[]).forEach((sem) => {
          nextSettings[sem] = {
            ...nextSettings[sem],
            tempatTitiMangsa: tempat,
            tanggalTitiMangsa: tanggal,
          };
        });
        return { ...prev, semesterSettings: nextSettings };
      });
      setClasses((prev) =>
        prev.map((c) =>
          c.id === activeClassId
            ? { ...c, titiMangsaTempat: tempat, titiMangsaTanggal: tanggal }
            : c
        )
      );
      dirtyClassMetaRef.current = true;
      scheduleSync();
    },
    [activeClassId, scheduleSync]
  );

  const handleSaveStudent = useCallback(
    (student: Student, isNew: boolean) => {
      if (!activeClassId) return;
      const withClass: Student = { ...student, classId: activeClassId };
      setState((prev) => ({
        ...prev,
        students: isNew
          ? [...prev.students, withClass]
          : prev.students.map((s) => (s.id === withClass.id ? withClass : s)),
      }));
      setSaveStatus('saving');
      saveStudentDoc(activeClassId, withClass)
        .then(() => {
          setLastSavedAt(new Date());
          setSaveStatus('saved');
          if (currentUserRef.current?.role === 'admin') {
            fetchAllClassesProgress(classesRef.current)
              .then(setAllClassesProgress)
              .catch(() => {});
          }
        })
        .catch(() => {
          setSaveStatus('error');
          notify('Gagal menyimpan data siswa ke Firestore.');
        });
    },
    [activeClassId, notify]
  );

  const handleDeleteStudent = useCallback(
    (studentId: string) => {
      setState((prev) => {
        const nextGrades = { ...prev.grades };
        const nextMeta = { ...prev.semesterMeta };
        const nextP5 = { ...prev.p5Assessments };
        ([1, 2, 3, 4, 5] as AcademicSemester[]).forEach((sem) => {
          const g = { ...nextGrades[sem] };
          delete g[studentId];
          nextGrades[sem] = g;

          const m = { ...nextMeta[sem] };
          delete m[studentId];
          nextMeta[sem] = m;

          const p1 = { ...nextP5[sem].p1 };
          const p2 = { ...nextP5[sem].p2 };
          delete p1[studentId];
          delete p2[studentId];
          nextP5[sem] = { p1, p2 };
        });
        const nextPkl = { ...prev.pklRecords };
        delete nextPkl[studentId];

        return {
          ...prev,
          students: prev.students.filter((s) => s.id !== studentId),
          grades: nextGrades,
          semesterMeta: nextMeta,
          p5Assessments: nextP5,
          pklRecords: nextPkl,
        };
      });
      setSaveStatus('saving');
      deleteStudentDoc(studentId)
        .then(() => {
          setLastSavedAt(new Date());
          setSaveStatus('saved');
          if (currentUserRef.current?.role === 'admin') {
            fetchAllClassesProgress(classesRef.current)
              .then(setAllClassesProgress)
              .catch(() => {});
          }
        })
        .catch(() => {
          setSaveStatus('error');
          notify('Gagal menghapus data siswa dari Firestore.');
        });
    },
    [notify]
  );

  const handleImportStudents = useCallback(
    (imported: Student[], mode: 'append' | 'replace') => {
      if (!activeClassId) return;
      const oldIds = stateRef.current.students.map((s) => s.id);
      const tagged = imported.map((s) => ({ ...s, classId: activeClassId }));

      setState((prev) => {
        if (mode === 'append') {
          return { ...prev, students: [...prev.students, ...tagged] };
        }
        return {
          ...prev,
          students: tagged,
          grades: { 1: {}, 2: {}, 3: {}, 4: {}, 5: {} },
          semesterMeta: { 1: {}, 2: {}, 3: {}, 4: {}, 5: {} },
          p5Assessments: {
            1: { p1: {}, p2: {} },
            2: { p1: {}, p2: {} },
            3: { p1: {}, p2: {} },
            4: { p1: {}, p2: {} },
            5: { p1: {}, p2: {} },
          },
          pklRecords: {},
        };
      });

      setSaveStatus('saving');
      const op =
        mode === 'append'
          ? batchAddStudents(activeClassId, tagged)
          : replaceClassStudents(activeClassId, oldIds, tagged);

      op.then(() => {
        setLastSavedAt(new Date());
        setSaveStatus('saved');
        if (currentUserRef.current?.role === 'admin') {
          fetchAllClassesProgress(classesRef.current)
            .then(setAllClassesProgress)
            .catch(() => {});
        }
      }).catch(() => {
        setSaveStatus('error');
        notify('Gagal menyimpan hasil impor siswa ke Firestore.');
      });
    },
    [activeClassId, notify]
  );

  const handleUpdateGrade = useCallback(
    (
      semester: AcademicSemester,
      studentId: string,
      subjectCode: string,
      patch: Partial<GradeEntry>
    ) => {
      setState((prev) => {
        const semMap = prev.grades[semester] ?? {};
        const studentMap = semMap[studentId] ?? {};
        const existing = studentMap[subjectCode] ?? { nilai: null, cp: '', saran: '' };
        return {
          ...prev,
          grades: {
            ...prev.grades,
            [semester]: {
              ...semMap,
              [studentId]: {
                ...studentMap,
                [subjectCode]: { ...existing, ...patch },
              },
            },
          },
        };
      });
      dirtyAcademicRef.current.add(`${studentId}__${semester}`);
      scheduleSync();
    },
    [scheduleSync]
  );

  const handleBatchUpdateGrades = useCallback(
    (semester: AcademicSemester, subjectCode: string, updates: Record<string, GradeEntry>) => {
      setState((prev) => {
        const semMap = { ...(prev.grades[semester] ?? {}) };
        for (const [studentId, entry] of Object.entries(updates)) {
          semMap[studentId] = {
            ...(semMap[studentId] ?? {}),
            [subjectCode]: entry,
          };
          dirtyAcademicRef.current.add(`${studentId}__${semester}`);
        }
        return {
          ...prev,
          grades: { ...prev.grades, [semester]: semMap },
        };
      });
      scheduleSync();
    },
    [scheduleSync]
  );

  const handleUpdateMeta = useCallback(
    (semester: AcademicSemester, studentId: string, meta: StudentSemesterMeta) => {
      setState((prev) => ({
        ...prev,
        semesterMeta: {
          ...prev.semesterMeta,
          [semester]: {
            ...(prev.semesterMeta[semester] ?? {}),
            [studentId]: meta,
          },
        },
      }));
      dirtyAcademicRef.current.add(`${studentId}__${semester}`);
      scheduleSync();
    },
    [scheduleSync]
  );

  const handleBatchUpdateMeta = useCallback(
    (semester: AcademicSemester, updates: Record<string, StudentSemesterMeta>) => {
      setState((prev) => {
        const semMeta = { ...(prev.semesterMeta[semester] ?? {}) };
        for (const [studentId, meta] of Object.entries(updates)) {
          semMeta[studentId] = meta;
          dirtyAcademicRef.current.add(`${studentId}__${semester}`);
        }
        return {
          ...prev,
          semesterMeta: { ...prev.semesterMeta, [semester]: semMeta },
        };
      });
      scheduleSync();
    },
    [scheduleSync]
  );

  const handleUpdateP5Project = useCallback(
    (semester: AcademicSemester, projectId: 'p1' | 'p2', patch: Partial<P5ProjectConfig>) => {
      setState((prev) => {
        const current = prev.p5Config[semester];
        const projects: [P5ProjectConfig, P5ProjectConfig] = [
          projectId === 'p1' ? { ...current.projects[0], ...patch } : current.projects[0],
          projectId === 'p2' ? { ...current.projects[1], ...patch } : current.projects[1],
        ];
        return {
          ...prev,
          p5Config: { ...prev.p5Config, [semester]: { projects } },
        };
      });
      dirtyP5Ref.current.add(semester);
      scheduleSync();
    },
    [scheduleSync]
  );

  const handleUpdateP5Assessment = useCallback(
    (
      semester: AcademicSemester,
      projectId: 'p1' | 'p2',
      studentId: string,
      assessment: P5StudentAssessment
    ) => {
      setState((prev) => ({
        ...prev,
        p5Assessments: {
          ...prev.p5Assessments,
          [semester]: {
            ...prev.p5Assessments[semester],
            [projectId]: {
              ...(prev.p5Assessments[semester]?.[projectId] ?? {}),
              [studentId]: assessment,
            },
          },
        },
      }));
      dirtyP5Ref.current.add(semester);
      scheduleSync();
    },
    [scheduleSync]
  );

  const handleBatchUpdateP5Assessments = useCallback(
    (
      semester: AcademicSemester,
      projectId: 'p1' | 'p2',
      updates: Record<string, P5StudentAssessment>
    ) => {
      setState((prev) => ({
        ...prev,
        p5Assessments: {
          ...prev.p5Assessments,
          [semester]: {
            ...prev.p5Assessments[semester],
            [projectId]: {
              ...(prev.p5Assessments[semester]?.[projectId] ?? {}),
              ...updates,
            },
          },
        },
      }));
      dirtyP5Ref.current.add(semester);
      scheduleSync();
    },
    [scheduleSync]
  );

  const handleUpdatePkl = useCallback(
    (studentId: string, record: PklRecord) => {
      setState((prev) => ({
        ...prev,
        pklRecords: { ...prev.pklRecords, [studentId]: record },
      }));
      dirtyPklRef.current.add(studentId);
      scheduleSync();
    },
    [scheduleSync]
  );

  const handleSaveClassSubjects = useCallback(
    async (semester: AcademicSemester, subjects: SubjectDefinition[]) => {
      if (!activeClassId) return;
      setSaveStatus('saving');
      try {
        await saveClassSubjectsDoc(activeClassId, semester, subjects);
        setState((prev) => ({
          ...prev,
          classSubjects: {
            ...(prev.classSubjects ?? {}),
            [semester]: subjects,
          },
        }));
        setSaveStatus('saved');
        setLastSavedAt(new Date());
        notify(`Daftar mata pelajaran Semester ${toRoman(semester)} (${subjects.length} mapel) berhasil disimpan.`);
      } catch (err) {
        setSaveStatus('error');
        throw err;
      }
    },
    [activeClassId, notify]
  );

  const handleResetClassSubjects = useCallback(
    async (semester: AcademicSemester) => {
      if (!activeClassId) return;
      setSaveStatus('saving');
      try {
        await deleteClassSubjectsDoc(activeClassId, semester);
        setState((prev) => {
          const next = { ...(prev.classSubjects ?? {}) };
          delete next[semester];
          return { ...prev, classSubjects: next };
        });
        setSaveStatus('saved');
        setLastSavedAt(new Date());
        notify(`Daftar mata pelajaran Semester ${toRoman(semester)} dikembalikan ke default kurikulum.`);
      } catch (err) {
        setSaveStatus('error');
        throw err;
      }
    },
    [activeClassId, notify]
  );

  // Backup & Restore JSON
  const handleExportJson = async () => {
    if (isAdmin) {
      try {
        notify('Menyiapkan Backup Semua Kelas...');
        const payload = await fetchAllClassesBackupPayload();
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const dateStamp = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `backup-jrapor-semua-kelas-${dateStamp}.json`;
        a.click();
        URL.revokeObjectURL(url);
        notify('Backup Semua Kelas (JSON) berhasil diunduh.');
      } catch {
        notify('Gagal menyiapkan Backup Semua Kelas.');
      }
      return;
    }

    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    const classSlug = (activeClass?.name || 'kelas').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.href = url;
    a.download = `backup-erapor-${classSlug}-${dateStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup JSON berhasil diunduh.');
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<ERaporState> & {
          backupScope?: string;
        };
        if (parsed && typeof parsed === 'object' && parsed.backupScope === 'all_classes') {
          notify(
            'Berkas ini adalah arsip Backup Semua Kelas. Gunakan berkas backup per kelas untuk fitur Import Kelas.'
          );
          return;
        }
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.students) || !parsed.school) {
          notify('Format berkas JSON tidak valid untuk J-Rapor.');
          return;
        }
        const seed = createSeedState();
        setPendingImportState({
          ...seed,
          ...parsed,
          school: { ...seed.school, ...parsed.school },
          semesterSettings: { ...seed.semesterSettings, ...(parsed.semesterSettings ?? {}) },
          grades: { ...seed.grades, ...(parsed.grades ?? {}) },
          semesterMeta: { ...seed.semesterMeta, ...(parsed.semesterMeta ?? {}) },
          p5Config: { ...seed.p5Config, ...(parsed.p5Config ?? {}) },
          p5Assessments: { ...seed.p5Assessments, ...(parsed.p5Assessments ?? {}) },
          pklRecords: parsed.pklRecords ?? seed.pklRecords,
          classSubjects: parsed.classSubjects ?? {},
        });
      } catch {
        notify('Gagal membaca berkas JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const applyImportedStateToFirestore = async (next: ERaporState) => {
    if (!activeClassId || !isAdmin) return;
    setSaveStatus('saving');
    try {
      const oldIds = stateRef.current.students.map((s) => s.id);
      const taggedStudents = next.students.map((s, idx) => ({
        ...s,
        id: s.id && /^[a-zA-Z0-9_-]+$/.test(s.id) ? s.id : `std_${Date.now()}_${idx}`,
        classId: activeClassId,
      }));

      await saveSchoolProfile(next.school);
      setSchoolProfile(next.school);
      await replaceClassStudents(activeClassId, oldIds, taggedStudents);

      const tasks: Promise<void>[] = [];
      for (const sem of [1, 2, 3, 4, 5] as AcademicSemester[]) {
        for (const s of taggedStudents) {
          const grades = next.grades[sem]?.[s.id] ?? {};
          const meta = next.semesterMeta[sem]?.[s.id] ?? createEmptySemesterMeta();
          tasks.push(saveAcademicRecordDoc(activeClassId, s.id, sem, grades, meta));
        }
        const cfg = next.p5Config[sem];
        tasks.push(
          saveP5ProjectDoc(
            activeClassId,
            sem,
            cfg.projects,
            next.p5Assessments[sem]?.p1 ?? {},
            next.p5Assessments[sem]?.p2 ?? {}
          )
        );
      }
      for (const s of taggedStudents) {
        if (next.pklRecords[s.id]) {
          tasks.push(savePklRecordDoc(activeClassId, s.id, next.pklRecords[s.id]));
        }
      }
      await Promise.all(tasks);
      setState({ ...next, students: taggedStudents });
      setLastSavedAt(new Date());
      setSaveStatus('saved');
      if (currentUser) {
        fetchAllClassesProgress(classes).then(setAllClassesProgress).catch(() => {});
      }
      notify(`Backup berhasil dipulihkan ke kelas ${activeClass?.name ?? ''} (${taggedStudents.length} siswa).`);
    } catch {
      setSaveStatus('error');
      notify('Gagal memulihkan backup ke Firestore.');
    }
  };

  const handleConfirmResetDemo = async () => {
    setResetModalOpen(false);
    if (!activeClassId || !isAdmin) return;
    const seed = createSeedState();
    await applyImportedStateToFirestore(seed);
  };

  const handleConfirmLogout = async () => {
    setLogoutModalOpen(false);
    await flushPendingWrites();
    await signOut(auth);
  };

  const handleQuickPrint = (studentId: string, semester: Semester) => {
    const validSem = allowedSemesters.includes(semester) ? semester : allowedSemesters[0];
    setPrintTarget({ studentId, semester: validSem });
    setActiveNav('print');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateStudentsIncomplete = () => {
    setStudentNavIntent({ filter: 'INCOMPLETE', token: Date.now() });
    setActiveNav('students');
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleNavigateFromPrintMissing = (
    target: ReportMissingTarget,
    studentId: string,
    semester: Semester
  ) => {
    if (allowedSemesters.includes(semester) && semester !== state.activeSemester) {
      handleChangeActiveSemester(semester);
    }
    if (target === 'students') {
      setStudentNavIntent({ editStudentId: studentId, token: Date.now() });
      setActiveNav('students');
      setSidebarOpen(false);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }
    if (target === 'dashboard') {
      setActiveNav('dashboard');
      setSidebarOpen(false);
      window.setTimeout(() => {
        const el = document.getElementById('wali-titi-mangsa-card');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 100);
      return;
    }
    if (isAdmin && adminInputNavIds.includes(target)) {
      setAdminInputGroupOpen(true);
    }
    setActiveNav(target);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const navigate = (section: NavSection) => {
    if (section === 'students') {
      setStudentNavIntent({ token: 0 });
    }
    setActiveNav(section);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  // Loading state while resolving Auth & Profile
  if (!authReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-900 text-slate-200">
        <img
          src="/assets/aistudio/logo_2479db13.png"
          alt={`Logo ${DEFAULT_SCHOOL_NAME}`}
          className="h-14 w-14 rounded-lg bg-white p-1 object-contain"
        />
        <div className="mt-4 flex items-center gap-2 text-sm font-medium">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
          <span>Memuat sesi J-Rapor · {schoolDisplayName}...</span>
        </div>
      </div>
    );
  }

  // Unauthenticated -> Login View
  if (!firebaseUser || !currentUser) {
    return (
      <LoginView
        externalError={authError}
        onClearExternalError={() => setAuthError(null)}
        onGoogleLoginStart={() => {
          googleLoginAttemptRef.current = true;
        }}
        onGoogleLoginError={() => {
          googleLoginAttemptRef.current = false;
        }}
      />
    );
  }

  // Wali kelas without assigned class fallback
  if (!activeClass && !workspaceLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6 dark:bg-slate-950">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-700/80 dark:bg-slate-900">
          <img
            src="/assets/aistudio/logo_2479db13.png"
            alt={`Logo ${schoolDisplayName}`}
            className="mx-auto h-14 w-14 rounded-lg bg-white object-contain p-1"
          />
          <h1 className="mt-3 text-base font-bold text-slate-900 dark:text-slate-100">
            Kelas Belum Ditugaskan
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Akun Anda ({currentUser.email}) belum terhubung ke kelas mana pun. Hubungi Admin Operator untuk menugaskan kelas pada menu Manajemen Kelas & Akun.
          </p>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="mt-5 inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar dari Akun
          </button>
        </div>
      </div>
    );
  }

  const activeNavItem = visibleNavItems.find((n) => n.id === activeNav) ?? visibleNavItems[0];
  const defaultAcademicSem: AcademicSemester =
    allowedAcademicSemesters.includes(state.activeSemester as AcademicSemester)
      ? (state.activeSemester as AcademicSemester)
      : allowedAcademicSemesters[0] ?? 1;

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Hidden JSON import input */}
      <input
        ref={jsonInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleImportJsonFile}
      />

      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="no-print fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-[272px] max-w-[85vw] flex-col bg-slate-900 text-slate-100 transition-[transform,width] duration-200 lg:sticky lg:top-0 lg:h-screen lg:max-w-none lg:shrink-0 lg:overflow-y-auto lg:translate-x-0 ${
          sidebarCollapsed ? 'lg:w-20' : 'lg:w-[264px]'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {/* Brand */}
        <div
          className={`flex h-16 items-center border-b border-slate-800 ${
            sidebarCollapsed ? 'px-5 lg:justify-center lg:gap-1.5 lg:px-2.5' : 'justify-between px-5'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={state.school.logoDataUrl || '/assets/aistudio/logo_2479db13.png'}
              alt={`Logo ${schoolDisplayName}`}
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded bg-white object-contain p-0.5 shrink-0"
            />
            <div className={`min-w-0 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
              <p className="truncate text-sm font-bold tracking-tight text-white">
                J-Rapor
              </p>
              <p className="truncate text-[11px] text-slate-400">{schoolDisplayName}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            title={sidebarCollapsed ? 'Buka Sidebar' : 'Lipat Sidebar'}
            aria-label={sidebarCollapsed ? 'Buka Sidebar' : 'Lipat Sidebar'}
            className="hidden rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white lg:inline-flex shrink-0"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Tutup menu navigasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Menu utama">
          {!isAdmin ? (
            visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              const tooltip = item.meta ? `${item.label} (${item.meta})` : item.label;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  title={sidebarCollapsed ? tooltip : undefined}
                  aria-label={item.label}
                  className={`flex w-full items-center rounded-md px-3 py-2.5 text-left text-sm transition-colors ${
                    sidebarCollapsed ? 'justify-between lg:justify-center lg:px-2' : 'justify-between'
                  } ${
                    active
                      ? 'bg-slate-800 font-semibold text-white'
                      : 'font-medium text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    />
                    <span className={`truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                      {item.label}
                    </span>
                  </span>
                  {item.meta && (
                    <span
                      className={`ml-2 font-mono text-[11px] tabular-nums shrink-0 ${
                        sidebarCollapsed ? 'lg:hidden' : ''
                      } ${active ? 'text-emerald-300' : 'text-slate-500'}`}
                    >
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })
          ) : (
            <>
              {adminPrimaryNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    title={sidebarCollapsed ? item.label : undefined}
                    aria-label={item.label}
                    className={`flex w-full items-center rounded-md px-3 py-2.5 text-left text-sm transition-colors ${
                      sidebarCollapsed
                        ? 'justify-between lg:justify-center lg:px-2'
                        : 'justify-between'
                    } ${
                      active
                        ? 'bg-slate-800 font-semibold text-white'
                        : 'font-medium text-slate-300 hover:bg-slate-800/60 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-emerald-400' : 'text-slate-400'
                        }`}
                      />
                      <span className={`truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                        {item.label}
                      </span>
                    </span>
                  </button>
                );
              })}

              {/* Collapsible Group: Bantu Input Nilai */}
              <div className="mt-2 border-t border-slate-800/80 pt-2">
                <button
                  type="button"
                  onClick={() => setAdminInputGroupOpen((prev) => !prev)}
                  title={sidebarCollapsed ? 'Bantu Input Nilai' : undefined}
                  aria-expanded={adminInputGroupOpen}
                  className={`flex w-full items-center rounded-md px-3 py-2.5 text-left text-sm transition-colors ${
                    sidebarCollapsed
                      ? 'justify-between lg:justify-center lg:px-2'
                      : 'justify-between'
                  } ${
                    isAdminInputNavActive
                      ? 'bg-slate-800/70 font-semibold text-white'
                      : 'font-medium text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <FolderEdit
                      className={`h-4 w-4 shrink-0 ${
                        isAdminInputNavActive ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    />
                    <span className={`truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                      Bantu Input Nilai
                    </span>
                  </span>
                  <span className={`ml-2 shrink-0 text-slate-400 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                    {adminInputGroupOpen ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </span>
                </button>

                {adminInputGroupOpen && (
                  <div
                    className={`mt-1 space-y-1 ${
                      sidebarCollapsed
                        ? 'pl-3 lg:pl-0'
                        : 'ml-3 border-l border-slate-800 pl-2.5'
                    }`}
                  >
                    {adminInputNavItems.map((item) => {
                      const Icon = item.icon;
                      const active = activeNav === item.id;
                      const tooltip = item.meta ? `${item.label} (${item.meta})` : item.label;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigate(item.id)}
                          title={sidebarCollapsed ? tooltip : undefined}
                          aria-label={item.label}
                          className={`flex w-full items-center rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                            sidebarCollapsed
                              ? 'justify-between lg:justify-center lg:px-2'
                              : 'justify-between'
                          } ${
                            active
                              ? 'bg-slate-800 font-semibold text-white'
                              : 'font-medium text-slate-300 hover:bg-slate-800/60 hover:text-white'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`h-3.5 w-3.5 shrink-0 ${
                                active ? 'text-emerald-400' : 'text-slate-400'
                              }`}
                            />
                            <span className={`truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                              {item.label}
                            </span>
                          </span>
                          {item.meta && (
                            <span
                              className={`ml-2 font-mono text-[10px] tabular-nums shrink-0 ${
                                sidebarCollapsed ? 'lg:hidden' : ''
                              } ${active ? 'text-emerald-300' : 'text-slate-500'}`}
                            >
                              {item.meta}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </nav>

        {/* Sidebar Footer: Active user, class/semester info & Logout */}
        <div
          className={`border-t border-slate-800 py-4 space-y-3 ${
            sidebarCollapsed ? 'px-4 lg:px-3' : 'px-4'
          }`}
        >
          <div className={`px-1 text-xs ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
            <p className="truncate font-semibold text-white">{currentUser.name}</p>
            <p className="mt-0.5 truncate text-[11px] text-emerald-400">
              {isAdmin ? 'Admin Operator' : `Wali Kelas · ${activeClass?.name ?? '-'}`}
            </p>
            {activeClass && (
              <p className="mt-1.5 text-[11px] text-slate-400 tabular-nums">
                Semester {toRoman(state.activeSemester)} · {activeClass.name} · TP{' '}
                {activeClass.academicYear}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            title={sidebarCollapsed ? 'Keluar (Logout)' : undefined}
            aria-label="Keluar (Logout)"
            className={`flex w-full items-center justify-center gap-2 rounded-md border border-slate-700 bg-slate-800/60 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-rose-500/50 hover:bg-rose-950/50 hover:text-rose-200 ${
              sidebarCollapsed ? 'px-3 lg:px-2' : 'px-3'
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span className={sidebarCollapsed ? 'lg:hidden' : ''}>Keluar (Logout)</span>
          </button>

          <p
            className={`pt-1 text-center text-xs font-medium tracking-wide text-slate-200 ${
              sidebarCollapsed ? 'lg:hidden' : ''
            }`}
          >
            Crafted by{' '}
            <span className="font-semibold text-white">Jamaludin, S.Kom</span>
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip print:overflow-visible">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 flex h-14 w-full items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 shadow-xs sm:h-16 sm:gap-4 sm:px-6 lg:px-8 dark:border-slate-700/80 dark:bg-slate-900 dark:shadow-none">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden shrink-0 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-500 md:inline whitespace-nowrap dark:text-slate-400">
                J-Rapor · {schoolDisplayName}
              </span>
              <span className="hidden text-slate-300 md:inline dark:text-slate-600" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                {activeNavItem.shortLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Compact mobile save status */}
            <span className="inline-flex items-center sm:hidden" aria-live="polite">
              {saveStatus === 'saving' && (
                <Loader2
                  className="h-4 w-4 animate-spin text-slate-500 dark:text-slate-400"
                  aria-label="Menyimpan..."
                />
              )}
              {saveStatus === 'error' && (
                <AlertTriangle
                  className="h-4 w-4 text-rose-600 dark:text-rose-400"
                  aria-label="Gagal menyimpan"
                />
              )}
            </span>

            {/* Admin Class Switcher */}
            {isAdmin && classes.length > 0 && (
              <div className="flex items-center gap-2">
                <label
                  htmlFor="admin-class-switcher"
                  className="hidden text-xs text-slate-500 md:inline dark:text-slate-400"
                >
                  Kelas:
                </label>
                <select
                  id="admin-class-switcher"
                  value={activeClassId}
                  onChange={(e) => handleSelectClass(e.target.value)}
                  className="max-w-[116px] truncate rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:max-w-[200px] sm:px-2.5 md:max-w-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                >
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name} (Fase {cls.fase})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <span
              className="hidden items-center gap-1.5 text-xs text-slate-500 tabular-nums sm:inline-flex whitespace-nowrap dark:text-slate-400"
              aria-live="polite"
            >
              {saveStatus === 'saved' && (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  Tersimpan · {formatTimeClock(lastSavedAt)}
                </>
              )}
              {saveStatus === 'saving' && (
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  Menyimpan...
                </span>
              )}
              {saveStatus === 'error' && (
                <span className="inline-flex items-center gap-1.5 font-medium text-rose-600 dark:text-rose-400">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Gagal menyimpan (cek koneksi)
                </span>
              )}
            </span>

            {/* Global Light / Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
              aria-label={theme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
              aria-pressed={theme === 'dark'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 shrink-0 dark:border-slate-600 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700 dark:hover:text-amber-200"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {activeNav !== 'print' && (
              <button
                type="button"
                onClick={() =>
                  handleQuickPrint(state.students[0]?.id ?? '', state.activeSemester)
                }
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-2.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 sm:px-3.5 whitespace-nowrap shrink-0 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <Printer className="h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">Cetak</span>
                <span className="hidden sm:inline">Cetak Rapor</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-3 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8 print:p-0">
          <div className="mx-auto w-full max-w-6xl print:max-w-none">
            {workspaceLoading ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-600 shadow-sm dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-300">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-600 dark:text-emerald-400" />
                Memuat data kelas {activeClass?.name ?? ''}...
              </div>
            ) : (
              <>
                {activeNav === 'dashboard' && (
                  <DashboardView
                    state={state}
                    userRole={currentUser.role}
                    allowedSemesters={dashboardAllowedSemesters}
                    allClassesProgress={isAdmin ? allClassesProgress : undefined}
                    allUsers={isAdmin ? allUsers : undefined}
                    activeClassId={activeClassId}
                    onSelectClass={isAdmin ? handleSelectClass : undefined}
                    onUpdateTitiMangsa={!isAdmin ? handleUpdateTitiMangsa : undefined}
                    onChangeActiveSemester={handleChangeActiveSemester}
                    onNavigate={navigate}
                    onNavigateStudentsIncomplete={handleNavigateStudentsIncomplete}
                    onQuickPrint={handleQuickPrint}
                    onExportJson={handleExportJson}
                    onImportJsonClick={() => jsonInputRef.current?.click()}
                    onResetDemoClick={() => setResetModalOpen(true)}
                  />
                )}
                {activeNav === 'school' && isAdmin && (
                  <SchoolSettingsView
                    state={state}
                    classCount={classes.length}
                    onUpdateSchool={handleUpdateSchool}
                    onApplyTitiMangsaToAllClasses={handleApplyTitiMangsaToAllClasses}
                    onNotify={notify}
                  />
                )}
                {activeNav === 'classes_users' && isAdmin && (
                  <ClassesUsersView
                    currentUser={currentUser}
                    classes={classes}
                    activeClassId={activeClassId}
                    classStudentCounts={Object.fromEntries(
                      allClassesProgress.map((item) => [item.classRoom.id, item.studentCount])
                    )}
                    onRefreshData={handleRefreshClassesAndSchool}
                    onSelectClass={handleSelectClass}
                    onNotify={notify}
                  />
                )}
                {activeNav === 'students' && (
                  <StudentsView
                    students={state.students}
                    userRole={currentUser.role}
                    className={activeClass?.name}
                    initialFilter={studentNavIntent.filter}
                    initialEditStudentId={studentNavIntent.editStudentId}
                    navigationToken={studentNavIntent.token}
                    onSaveStudent={handleSaveStudent}
                    onDeleteStudent={handleDeleteStudent}
                    onImportStudents={handleImportStudents}
                    onPrintStudent={(id) => handleQuickPrint(id, state.activeSemester)}
                    onNotify={notify}
                  />
                )}
                {activeNav === 'grades' && (
                  <GradesView
                    state={state}
                    initialSemester={defaultAcademicSem}
                    allowedSemesters={allowedAcademicSemesters}
                    onUpdateGrade={handleUpdateGrade}
                    onBatchUpdateGrades={handleBatchUpdateGrades}
                    onSaveClassSubjects={handleSaveClassSubjects}
                    onResetClassSubjects={handleResetClassSubjects}
                    onNotify={notify}
                  />
                )}
                {activeNav === 'extracurricular' && (
                  <ExtracurricularView
                    state={state}
                    initialSemester={defaultAcademicSem}
                    allowedSemesters={allowedAcademicSemesters}
                    onUpdateMeta={handleUpdateMeta}
                    onBatchUpdateMeta={handleBatchUpdateMeta}
                    onNotify={notify}
                  />
                )}
                {activeNav === 'p5' && (
                  <P5View
                    state={state}
                    initialSemester={defaultAcademicSem}
                    allowedSemesters={allowedAcademicSemesters}
                    onUpdateProject={handleUpdateP5Project}
                    onUpdateAssessment={handleUpdateP5Assessment}
                    onBatchUpdateAssessments={handleBatchUpdateP5Assessments}
                    onNotify={notify}
                  />
                )}
                {activeNav === 'pkl' && (isAdmin || activeClass?.gradeLevel === 12) && (
                  <PklView
                    state={state}
                    onUpdatePkl={handleUpdatePkl}
                    onPrintPkl={(id) => handleQuickPrint(id, 6)}
                    onNotify={notify}
                  />
                )}
                {activeNav === 'print' && (
                  <PrintReportView
                    state={state}
                    initialStudentId={printTarget.studentId || state.students[0]?.id || ''}
                    initialSemester={
                      dashboardAllowedSemesters.includes(printTarget.semester || state.activeSemester)
                        ? printTarget.semester || state.activeSemester
                        : dashboardAllowedSemesters[0]
                    }
                    allowedSemesters={dashboardAllowedSemesters}
                    onNavigateToMissing={handleNavigateFromPrintMissing}
                    onNotify={notify}
                  />
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-4 left-3 right-3 z-50 flex items-center justify-between gap-3 rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-lg sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm dark:border-emerald-500/40 dark:bg-slate-800"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white shrink-0"
            aria-label="Tutup notifikasi"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Logout Confirmation */}
      <ConfirmModal
        open={logoutModalOpen}
        title="Keluar dari Sistem?"
        message="Apakah Anda yakin ingin mengakhiri sesi J-Rapor saat ini? Semua perubahan telah tersinkronisasi ke Cloud Firestore."
        confirmLabel="Ya, Keluar"
        tone="danger"
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
      />

      {/* Reset Data Confirmation (Admin only) */}
      <ConfirmModal
        open={resetModalOpen}
        title={`Reset Kelas Terpilih: ${activeClass?.name ?? ''}?`}
        message={`Apakah Anda yakin ingin menghapus dan mereset seluruh data pada kelas ${activeClass?.name ?? ''} di Cloud Firestore? Pastikan Anda sudah mengunduh Backup Semua Kelas terlebih dahulu. Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Ya, Reset Kelas"
        tone="danger"
        confirmTexts={activeClass?.name ? [activeClass.name, 'HAPUS'] : ['HAPUS']}
        confirmInputLabel={
          activeClass?.name
            ? `Ketik "${activeClass.name}" atau "HAPUS" untuk mengonfirmasi:`
            : 'Ketik "HAPUS" untuk mengonfirmasi:'
        }
        confirmInputPlaceholder={activeClass?.name ? `${activeClass.name} atau HAPUS` : 'HAPUS'}
        onCancel={() => setResetModalOpen(false)}
        onConfirm={handleConfirmResetDemo}
      />

      {/* Import JSON Confirmation (Admin only) */}
      <ConfirmModal
        open={Boolean(pendingImportState)}
        title="Impor Backup JSON?"
        message={
          pendingImportState
            ? `Data dari berkas (${pendingImportState.school.namaSekolah}, ${pendingImportState.students.length} siswa) akan menggantikan data pada kelas ${activeClass?.name ?? ''} di Cloud Firestore.`
            : ''
        }
        confirmLabel="Ganti & Impor"
        onCancel={() => setPendingImportState(null)}
        onConfirm={() => {
          const target = pendingImportState;
          setPendingImportState(null);
          if (target) {
            applyImportedStateToFirestore(target);
          }
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ERaporApp />
    </ErrorBoundary>
  );
}
