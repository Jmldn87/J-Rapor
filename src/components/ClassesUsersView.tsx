import { useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
} from 'firebase/auth';
import {
  AlertTriangle,
  Building,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import { auth, getSecondaryAuth } from '../firebase';
import {
  deleteClassRoom,
  deleteUserProfile,
  getAllowedSemestersForGrade,
  listAllUsers,
  saveClassRoom,
  upsertUserProfile,
} from '../services/firestoreRepo';
import type {
  ClassRoom,
  Fase,
  GradeLevel,
  Semester,
  UserProfile,
  UserRole,
} from '../types';
import { toRoman } from '../utils/format';
import { ConfirmModal } from './ConfirmModal';

interface ClassesUsersViewProps {
  currentUser: UserProfile;
  classes: ClassRoom[];
  activeClassId: string;
  classStudentCounts?: Record<string, number>;
  onRefreshData: () => Promise<void>;
  onSelectClass: (classId: string) => void;
  onNotify: (message: string) => void;
}

const inputClass =
  'mt-1.5 block w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:ring-emerald-500';

function createSafeClassId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return `cls_${slug || 'kelas'}_${Date.now().toString(36)}`;
}

export function ClassesUsersView({
  currentUser,
  classes,
  activeClassId,
  classStudentCounts,
  onRefreshData,
  onSelectClass,
  onNotify,
}: ClassesUsersViewProps) {
  const [tab, setTab] = useState<'classes' | 'users'>('classes');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);

  // Class modal state
  const [classModal, setClassModal] = useState<{
    isNew: boolean;
    data: ClassRoom;
  } | null>(null);
  const [classSaving, setClassSaving] = useState(false);
  const [deleteClassTarget, setDeleteClassTarget] = useState<ClassRoom | null>(null);

  // User modal state
  const [userModal, setUserModal] = useState<{
    isNew: boolean;
    uid: string;
    name: string;
    email: string;
    password: string;
    nip: string;
    role: UserRole;
    assignedClassId: string;
    isActive: boolean;
  } | null>(null);
  const [showUserPassword, setShowUserPassword] = useState(false);
  const [userSaving, setUserSaving] = useState(false);
  const [resetSending, setResetSending] = useState(false);
  const [userFormError, setUserFormError] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | UserRole>('all');
  const [deleteUserTarget, setDeleteUserTarget] = useState<UserProfile | null>(null);

  const loadUsers = async () => {
    setLoadingUsers(true);
    try {
      const list = await listAllUsers();
      setUsers(
        list.sort((a, b) => {
          if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
          return a.name.localeCompare(b.name, 'id');
        })
      );
    } catch {
      onNotify('Gagal memuat daftar akun pengguna.');
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const classMap = new Map(classes.map((c) => [c.id, c]));

  const classesWithoutWali = useMemo(
    () =>
      classes.filter(
        (cls) =>
          !users.some(
            (u) => u.role === 'wali_kelas' && u.isActive && u.assignedClassId === cls.id
          )
      ),
    [classes, users]
  );

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [users, userQuery, userRoleFilter]);

  const openNewClassModal = () => {
    setClassModal({
      isNew: true,
      data: {
        id: '',
        name: '',
        gradeLevel: 10,
        fase: 'E',
        academicYear: '2024/2025',
        activeSemester: 1,
        waliKelasUid: null,
        waliKelasName: '',
        waliKelasNip: '-',
        titiMangsaTempat: 'Cirebon',
        titiMangsaTanggal: new Date().toISOString().slice(0, 10),
        programKeahlian: '',
        konsentrasiKeahlian: '',
      },
    });
  };

  const openEditClassModal = (cls: ClassRoom) => {
    setClassModal({
      isNew: false,
      data: {
        ...cls,
        programKeahlian: cls.programKeahlian ?? '',
        konsentrasiKeahlian: cls.konsentrasiKeahlian ?? '',
      },
    });
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classModal) return;
    const d = classModal.data;
    if (!d.name.trim()) {
      onNotify('Nama kelas wajib diisi.');
      return;
    }

    setClassSaving(true);
    try {
      const finalId = classModal.isNew ? createSafeClassId(d.name) : d.id;
      const allowed = getAllowedSemestersForGrade(d.gradeLevel);
      const validSemester = allowed.includes(d.activeSemester) ? d.activeSemester : allowed[0];
      const fase: Fase = d.gradeLevel === 10 ? 'E' : 'F';

      const payload: ClassRoom = {
        ...d,
        id: finalId,
        name: d.name.trim(),
        fase,
        activeSemester: validSemester,
        academicYear: d.academicYear.trim() || '2024/2025',
        waliKelasNip: d.waliKelasNip.trim() || '-',
        titiMangsaTempat: d.titiMangsaTempat.trim() || 'Cirebon',
        programKeahlian: d.programKeahlian?.trim() ?? '',
        konsentrasiKeahlian: d.konsentrasiKeahlian?.trim() ?? '',
      };

      await saveClassRoom(payload);

      // Sync assignedClassId on the chosen Wali Kelas user if applicable
      if (payload.waliKelasUid) {
        const targetUser = users.find((u) => u.uid === payload.waliKelasUid);
        if (targetUser && targetUser.assignedClassId !== finalId) {
          await upsertUserProfile({ ...targetUser, assignedClassId: finalId });
        }
      }

      await Promise.all([onRefreshData(), loadUsers()]);
      setClassModal(null);
      onNotify(
        classModal.isNew
          ? `Kelas ${payload.name} berhasil ditambahkan.`
          : `Data kelas ${payload.name} berhasil diperbarui.`
      );
    } catch {
      onNotify('Gagal menyimpan data kelas.');
    } finally {
      setClassSaving(false);
    }
  };

  const handleConfirmDeleteClass = async () => {
    if (!deleteClassTarget) return;
    if (classes.length <= 1) {
      onNotify('Minimal harus ada satu kelas aktif di sistem.');
      setDeleteClassTarget(null);
      return;
    }
    try {
      await deleteClassRoom(deleteClassTarget.id);
      await onRefreshData();
      onNotify(`Kelas ${deleteClassTarget.name} telah dihapus.`);
    } catch {
      onNotify('Gagal menghapus kelas.');
    } finally {
      setDeleteClassTarget(null);
    }
  };

  const openNewUserModal = () => {
    setUserFormError('');
    setShowUserPassword(false);
    setUserModal({
      isNew: true,
      uid: '',
      name: '',
      email: '',
      password: '',
      nip: '-',
      role: 'wali_kelas',
      assignedClassId: classes[0]?.id ?? '',
      isActive: true,
    });
  };

  const openEditUserModal = (u: UserProfile) => {
    setUserFormError('');
    setUserModal({
      isNew: false,
      uid: u.uid,
      name: u.name,
      email: u.email,
      password: '',
      nip: u.nip || '-',
      role: u.role,
      assignedClassId: u.assignedClassId ?? '',
      isActive: u.isActive,
    });
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userModal) return;
    setUserFormError('');

    const trimmedName = userModal.name.trim();
    const trimmedEmail = userModal.email.trim();
    if (!trimmedName) {
      setUserFormError('Nama lengkap wajib diisi.');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setUserFormError('Alamat email tidak valid.');
      return;
    }
    if (userModal.role === 'wali_kelas' && !userModal.assignedClassId) {
      setUserFormError('Wali Kelas wajib ditugaskan ke salah satu kelas.');
      return;
    }
    if (userModal.isNew && userModal.password.length < 6) {
      setUserFormError('Kata sandi minimal 6 karakter.');
      return;
    }

    setUserSaving(true);
    try {
      let uid = userModal.uid;
      if (userModal.isNew) {
        const secondaryAuth = getSecondaryAuth();
        const cred = await createUserWithEmailAndPassword(
          secondaryAuth,
          trimmedEmail,
          userModal.password
        );
        uid = cred.user.uid;
        await signOut(secondaryAuth);
      }

      const assignedClassId =
        userModal.role === 'wali_kelas' ? userModal.assignedClassId || null : null;

      const profile: UserProfile = {
        uid,
        name: trimmedName,
        email: trimmedEmail,
        nip: userModal.nip.trim() || '-',
        role: userModal.role,
        assignedClassId,
        isActive: userModal.isActive,
      };

      await upsertUserProfile(profile);

      // Update assigned ClassRoom waliKelas metadata automatically
      if (assignedClassId) {
        const targetClass = classMap.get(assignedClassId);
        if (targetClass) {
          await saveClassRoom({
            ...targetClass,
            waliKelasUid: uid,
            waliKelasName: trimmedName,
            waliKelasNip: userModal.nip.trim() || '-',
          });
        }
      }

      await Promise.all([loadUsers(), onRefreshData()]);
      setUserModal(null);
      onNotify(
        userModal.isNew
          ? `Akun ${trimmedName} berhasil dibuat.`
          : `Data akun ${trimmedName} berhasil diperbarui.`
      );
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/email-already-in-use') {
        setUserFormError('Email ini sudah terdaftar di Firebase Authentication.');
      } else if (code === 'auth/weak-password') {
        setUserFormError('Kata sandi terlalu lemah. Gunakan minimal 6 karakter.');
      } else if (code === 'auth/invalid-email') {
        setUserFormError('Format alamat email tidak valid.');
      } else if (code === 'auth/operation-not-allowed') {
        setUserFormError(
          'Provider Email/Password belum diaktifkan di Firebase Console (Authentication → Sign-in method).'
        );
      } else {
        setUserFormError('Gagal menyimpan akun pengguna. Periksa koneksi atau hak akses Admin.');
      }
    } finally {
      setUserSaving(false);
    }
  };

  const handleToggleActive = async (u: UserProfile) => {
    if (u.uid === currentUser.uid) {
      onNotify('Anda tidak dapat menonaktifkan akun Anda sendiri.');
      return;
    }
    try {
      await upsertUserProfile({ ...u, isActive: !u.isActive });
      await loadUsers();
      onNotify(
        `Akun ${u.name} ${!u.isActive ? 'diaktifkan kembali' : 'dinonaktifkan'}.`
      );
    } catch {
      onNotify('Gagal memperbarui status akun.');
    }
  };

  const handleSendPasswordReset = async () => {
    if (!userModal || userModal.isNew || !userModal.email) return;
    setResetSending(true);
    try {
      await sendPasswordResetEmail(auth, userModal.email);
      onNotify(`Email reset kata sandi berhasil dikirim ke ${userModal.email}.`);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/user-not-found') {
        onNotify('Email akun tidak ditemukan di Firebase Authentication.');
      } else if (code === 'auth/invalid-email') {
        onNotify('Format alamat email tidak valid.');
      } else if (code === 'auth/too-many-requests') {
        onNotify('Terlalu banyak permintaan reset. Silakan coba beberapa saat lagi.');
      } else {
        onNotify('Gagal mengirim email reset kata sandi. Periksa koneksi internet Anda.');
      }
    } finally {
      setResetSending(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteUserTarget) return;
    if (deleteUserTarget.uid === currentUser.uid) {
      onNotify('Anda tidak dapat menghapus akun yang sedang digunakan.');
      setDeleteUserTarget(null);
      return;
    }
    try {
      await deleteUserProfile(deleteUserTarget.uid);
      await loadUsers();
      onNotify(`Profil akun ${deleteUserTarget.name} dihapus dari sistem.`);
    } catch {
      onNotify('Gagal menghapus akun.');
    } finally {
      setDeleteUserTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:pb-6 lg:flex-row lg:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Panel Admin Operator
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
            Manajemen Kelas & Akun
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Kelola rombongan belajar (X, XI, XII), tahun pelajaran, serta akun login dan penugasan Wali Kelas.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center lg:w-auto">
          <div className="grid w-full grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-200/75 p-1 sm:flex sm:w-auto dark:border-slate-700/80 dark:bg-slate-800/90">
            <button
              type="button"
              onClick={() => setTab('classes')}
              className={`rounded-md px-2.5 py-2 text-center text-xs font-medium transition-colors sm:px-3.5 sm:py-1.5 whitespace-nowrap ${
                tab === 'classes'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Daftar Kelas ({classes.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`rounded-md px-2.5 py-2 text-center text-xs font-medium transition-colors sm:px-3.5 sm:py-1.5 whitespace-nowrap ${
                tab === 'users'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Akun ({users.length})
            </button>
          </div>

          {tab === 'classes' ? (
            <button
              type="button"
              onClick={openNewClassModal}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 sm:w-auto sm:py-2 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Kelas
            </button>
          ) : (
            <button
              type="button"
              onClick={openNewUserModal}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 sm:w-auto sm:py-2 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Tambah Akun
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: DAFTAR KELAS */}
      {tab === 'classes' && (
        <>
          {/* Mobile Class Cards */}
          <div className="space-y-3 md:hidden">
            {classes.map((cls) => {
              const isSelected = cls.id === activeClassId;
              const studentCount = classStudentCounts?.[cls.id] ?? 0;
              const majorLabel =
                cls.konsentrasiKeahlian?.trim() || cls.programKeahlian?.trim() || '';
              const validNip =
                cls.waliKelasNip && cls.waliKelasNip.trim() !== '-' && cls.waliKelasNip.trim() !== '';
              return (
                <div
                  key={cls.id}
                  className={`space-y-2.5 rounded-xl border p-4 shadow-sm ${
                    isSelected
                      ? 'border-emerald-300 bg-emerald-50/40 dark:border-emerald-600/70 dark:bg-emerald-950/25'
                      : 'border-slate-200/90 bg-white dark:border-slate-700/80 dark:bg-slate-900'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <Building className="h-4 w-4 shrink-0 text-slate-400" />
                        <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                          {cls.name}
                        </span>
                        {isSelected && (
                          <span className="shrink-0 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                            · Aktif
                          </span>
                        )}
                      </div>
                      {majorLabel && (
                        <p className="mt-0.5 pl-6 text-[11px] text-slate-500 dark:text-slate-400">
                          {majorLabel}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-xs font-medium text-slate-700 dark:text-slate-300">
                      Sem {toRoman(cls.activeSemester)}
                      {cls.activeSemester === 6 ? ' (PKL)' : ''}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 tabular-nums dark:text-slate-400">
                    Kelas {cls.gradeLevel} · Fase {cls.fase} · TP {cls.academicYear} · {studentCount} siswa
                  </p>
                  <div className="text-xs text-slate-700 dark:text-slate-300">
                    <span>
                      Wali Kelas:{' '}
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {cls.waliKelasName || 'Belum ditetapkan'}
                      </span>
                    </span>
                    {validNip && (
                      <p className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        NIP/NIY: {cls.waliKelasNip.trim()}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                    {!isSelected && (
                      <button
                        type="button"
                        onClick={() => onSelectClass(cls.id)}
                        className="inline-flex min-h-[36px] flex-1 items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-900 hover:text-white dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-emerald-600 dark:hover:border-emerald-600 dark:hover:text-white"
                      >
                        Pilih Kelas
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditClassModal(cls)}
                      title="Edit Kelas"
                      aria-label={`Edit ${cls.name}`}
                      className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 ${
                        isSelected ? 'flex-1' : ''
                      }`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteClassTarget(cls)}
                      disabled={classes.length <= 1}
                      title="Hapus Kelas"
                      aria-label={`Hapus ${cls.name}`}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-300 text-slate-500 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm md:block dark:border-slate-700/80 dark:bg-slate-900">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <th className="px-4 py-3">Nama Kelas</th>
                  <th className="px-4 py-3">Tingkat &amp; Fase</th>
                  <th className="px-4 py-3 text-center">Siswa</th>
                  <th className="px-4 py-3">Tahun Pelajaran</th>
                  <th className="px-4 py-3">Semester Aktif</th>
                  <th className="px-4 py-3">Wali Kelas</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {classes.map((cls) => {
                  const isSelected = cls.id === activeClassId;
                  const studentCount = classStudentCounts?.[cls.id] ?? 0;
                  const majorLabel =
                    cls.konsentrasiKeahlian?.trim() || cls.programKeahlian?.trim() || '';
                  const validNip =
                    cls.waliKelasNip &&
                    cls.waliKelasNip.trim() !== '-' &&
                    cls.waliKelasNip.trim() !== '';
                  return (
                    <tr
                      key={cls.id}
                      className={`transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                        isSelected ? 'bg-emerald-50/40 dark:bg-emerald-950/20' : ''
                      }`}
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-start gap-2">
                          <Building className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {cls.name}
                            </p>
                            {majorLabel && (
                              <p className="mt-0.5 text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                {majorLabel}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700 tabular-nums whitespace-nowrap dark:text-slate-300">
                        Kelas {cls.gradeLevel} · Fase {cls.fase}
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono text-xs font-medium text-slate-800 tabular-nums dark:text-slate-200">
                        {studentCount}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap dark:text-slate-300">
                        {cls.academicYear}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-800 whitespace-nowrap dark:text-slate-200">
                        Semester {toRoman(cls.activeSemester)}
                        {cls.activeSemester === 6 ? ' (PKL)' : ''}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                          {cls.waliKelasName || 'Belum ditetapkan'}
                        </p>
                        {validNip && (
                          <p className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                            NIP/NIY: {cls.waliKelasNip.trim()}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          {isSelected ? (
                            <span className="inline-flex min-w-[60px] items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-700/50 dark:bg-emerald-950/60 dark:text-emerald-300">
                              Aktif
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onSelectClass(cls.id)}
                              className="inline-flex min-w-[60px] items-center justify-center rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-slate-900 hover:bg-slate-900 hover:text-white dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-600 dark:hover:bg-emerald-600 dark:hover:text-white"
                            >
                              Pilih
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditClassModal(cls)}
                            title="Edit Kelas"
                            aria-label={`Edit ${cls.name}`}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteClassTarget(cls)}
                            disabled={classes.length <= 1}
                            title="Hapus Kelas"
                            aria-label={`Hapus ${cls.name}`}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* TAB 2: AKUN PENGGUNA */}
      {tab === 'users' && (
        <div className="space-y-4">
          {/* Peringatan Kelas Tanpa Akun Wali Kelas */}
          {!loadingUsers && classesWithoutWali.length > 0 && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900 shadow-xs dark:border-amber-700/50 dark:bg-amber-950/60 dark:text-amber-200"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <p>
                <span className="font-semibold">Perhatian:</span> Kelas{' '}
                <span className="font-semibold">
                  {classesWithoutWali.map((c) => c.name).join(', ')}
                </span>{' '}
                belum terhubung ke akun login Wali Kelas aktif.
              </p>
            </div>
          )}

          {/* Filter & Pencarian Akun */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-4 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="Cari nama atau email..."
                aria-label="Cari akun pengguna"
                className="w-full rounded-md border border-slate-300 bg-slate-50/70 py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:bg-slate-800 dark:focus:ring-emerald-500"
              />
            </div>

            <div className="grid w-full grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 sm:inline-flex sm:w-auto dark:border-slate-700 dark:bg-slate-800">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'admin', label: 'Admin' },
                  { id: 'wali_kelas', label: 'Wali Kelas' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setUserRoleFilter(opt.id)}
                  className={`rounded-md px-2.5 py-1.5 text-center text-xs font-medium transition-colors whitespace-nowrap sm:px-3 sm:py-1 ${
                    userRoleFilter === opt.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {loadingUsers ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-10 text-xs text-slate-500 shadow-sm dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              Memuat daftar pengguna...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 shadow-sm dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-400">
              {users.length === 0
                ? 'Belum ada akun pengguna terdaftar.'
                : 'Tidak ada akun pengguna yang sesuai dengan pencarian atau filter peran.'}
            </div>
          ) : (
            <>
              {/* Mobile User Cards */}
              <div className="space-y-3 md:hidden">
                {filteredUsers.map((u) => {
                  const assignedCls = u.assignedClassId ? classMap.get(u.assignedClassId) : null;
                  const isSelf = u.uid === currentUser.uid;
                  const validNip = u.nip && u.nip.trim() !== '' && u.nip.trim() !== '-';
                  const toggleTitle = isSelf
                    ? 'Tidak dapat menonaktifkan/menghapus akun sendiri'
                    : u.isActive
                    ? 'Nonaktifkan Akun'
                    : 'Aktifkan Akun';
                  const deleteTitle = isSelf
                    ? 'Tidak dapat menonaktifkan/menghapus akun sendiri'
                    : 'Hapus Akun';
                  return (
                    <div
                      key={u.uid}
                      className="space-y-2 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-700/80 dark:bg-slate-900"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                            {u.name}
                            {isSelf && (
                              <span className="ml-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                (Anda)
                              </span>
                            )}
                          </p>
                          {validNip && (
                            <p className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                              NIP/NIY: {u.nip.trim()}
                            </p>
                          )}
                          <p className="break-all font-mono text-[11px] text-slate-600 sm:text-xs dark:text-slate-300">
                            {u.email}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                            u.isActive
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700/50 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-700/60 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}
                        >
                          {u.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {u.role === 'admin'
                          ? 'Admin Operator · Semua Kelas'
                          : `Wali Kelas · ${
                              assignedCls
                                ? `${assignedCls.name} (Kelas ${assignedCls.gradeLevel})`
                                : 'Belum ditugaskan'
                            }`}
                      </p>
                      <div className="flex items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => openEditUserModal(u)}
                          title="Edit Akun"
                          aria-label={`Edit ${u.name}`}
                          className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit Akun
                        </button>
                        <span title={toggleTitle} className="inline-flex">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleToggleActive(u)}
                            title={toggleTitle}
                            aria-label={toggleTitle}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            {u.isActive ? (
                              <UserX className="h-4 w-4" />
                            ) : (
                              <UserCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                            )}
                          </button>
                        </span>
                        <span title={deleteTitle} className="inline-flex">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setDeleteUserTarget(u)}
                            title={deleteTitle}
                            aria-label={deleteTitle}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 text-slate-500 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm md:block dark:border-slate-700/80 dark:bg-slate-900">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                      <th className="px-4 py-3">Nama &amp; NIP/NIY</th>
                      <th className="px-4 py-3">Email Login</th>
                      <th className="px-4 py-3">Peran</th>
                      <th className="px-4 py-3">Kelas Ditugaskan</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredUsers.map((u) => {
                      const assignedCls = u.assignedClassId
                        ? classMap.get(u.assignedClassId)
                        : null;
                      const isSelf = u.uid === currentUser.uid;
                      const validNip = u.nip && u.nip.trim() !== '' && u.nip.trim() !== '-';
                      const toggleTitle = isSelf
                        ? 'Tidak dapat menonaktifkan/menghapus akun sendiri'
                        : u.isActive
                        ? 'Nonaktifkan Akun'
                        : 'Aktifkan Akun';
                      const deleteTitle = isSelf
                        ? 'Tidak dapat menonaktifkan/menghapus akun sendiri'
                        : 'Hapus Akun';
                      return (
                        <tr
                          key={u.uid}
                          className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {u.name}
                              {isSelf && (
                                <span className="ml-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                  (Anda)
                                </span>
                              )}
                            </p>
                            {validNip && (
                              <p className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                                NIP/NIY: {u.nip.trim()}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs text-slate-700 dark:text-slate-300">
                            {u.email}
                          </td>
                          <td className="px-4 py-3.5 text-xs font-medium">
                            {u.role === 'admin' ? (
                              <span className="text-slate-900 dark:text-slate-100">
                                Admin Operator
                              </span>
                            ) : (
                              <span className="text-slate-700 dark:text-slate-300">
                                Wali Kelas
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-700 dark:text-slate-300">
                            {u.role === 'admin'
                              ? 'Semua Kelas'
                              : assignedCls
                              ? `${assignedCls.name} (Kelas ${assignedCls.gradeLevel})`
                              : 'Belum ditugaskan'}
                          </td>
                          <td className="px-4 py-3.5 text-xs font-medium">
                            {u.isActive ? (
                              <span className="text-emerald-700 dark:text-emerald-400">Aktif</span>
                            ) : (
                              <span className="text-rose-700 dark:text-rose-400">Nonaktif</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditUserModal(u)}
                                title="Edit Akun"
                                aria-label={`Edit ${u.name}`}
                                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <span title={toggleTitle} className="inline-flex">
                                <button
                                  type="button"
                                  disabled={isSelf}
                                  onClick={() => handleToggleActive(u)}
                                  title={toggleTitle}
                                  aria-label={toggleTitle}
                                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                                >
                                  {u.isActive ? (
                                    <UserX className="h-4 w-4" />
                                  ) : (
                                    <UserCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                                  )}
                                </button>
                              </span>
                              <span title={deleteTitle} className="inline-flex">
                                <button
                                  type="button"
                                  disabled={isSelf}
                                  onClick={() => setDeleteUserTarget(u)}
                                  title={deleteTitle}
                                  aria-label={deleteTitle}
                                  className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </span>
                            </div>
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
      )}

      {/* Modal Add / Edit Class */}
      {classModal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[1px] sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-slate-800">
              <h2 className="truncate pr-2 text-base font-semibold text-slate-900 dark:text-slate-100">
                {classModal.isNew ? 'Tambah Kelas Baru' : `Edit Kelas ${classModal.data.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setClassModal(null)}
                className="shrink-0 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveClass} className="flex-1 overflow-y-auto px-4 pb-4 pt-4 sm:px-6 sm:pb-6 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Nama Kelas
                  </span>
                  <input
                    type="text"
                    required
                    value={classModal.data.name}
                    onChange={(e) =>
                      setClassModal({
                        ...classModal,
                        data: { ...classModal.data, name: e.target.value },
                      })
                    }
                    placeholder="Contoh: X DKV"
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Tingkat / Fase
                  </span>
                  <select
                    value={classModal.data.gradeLevel}
                    onChange={(e) => {
                      const gradeLevel = Number(e.target.value) as GradeLevel;
                      const fase: Fase = gradeLevel === 10 ? 'E' : 'F';
                      const allowed = getAllowedSemestersForGrade(gradeLevel);
                      setClassModal({
                        ...classModal,
                        data: {
                          ...classModal.data,
                          gradeLevel,
                          fase,
                          activeSemester: allowed[0],
                        },
                      });
                    }}
                    className={inputClass}
                  >
                    <option value={10}>Kelas X (Fase E · Sem I–II)</option>
                    <option value={11}>Kelas XI (Fase F · Sem III–IV)</option>
                    <option value={12}>Kelas XII (Fase F · Sem V–VI/PKL)</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Tahun Pelajaran
                  </span>
                  <input
                    type="text"
                    value={classModal.data.academicYear}
                    onChange={(e) =>
                      setClassModal({
                        ...classModal,
                        data: { ...classModal.data, academicYear: e.target.value },
                      })
                    }
                    placeholder="2024/2025"
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Semester Aktif
                  </span>
                  <select
                    value={classModal.data.activeSemester}
                    onChange={(e) =>
                      setClassModal({
                        ...classModal,
                        data: {
                          ...classModal.data,
                          activeSemester: Number(e.target.value) as Semester,
                        },
                      })
                    }
                    className={inputClass}
                  >
                    {getAllowedSemestersForGrade(classModal.data.gradeLevel).map((sem) => (
                      <option key={sem} value={sem}>
                        Semester {toRoman(sem)} {sem === 6 ? '(PKL)' : ''}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Program Keahlian
                  </span>
                  <input
                    type="text"
                    value={classModal.data.programKeahlian ?? ''}
                    onChange={(e) =>
                      setClassModal({
                        ...classModal,
                        data: { ...classModal.data, programKeahlian: e.target.value },
                      })
                    }
                    placeholder="Contoh: Desain Komunikasi Visual"
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Konsentrasi Keahlian
                  </span>
                  <input
                    type="text"
                    value={classModal.data.konsentrasiKeahlian ?? ''}
                    onChange={(e) =>
                      setClassModal({
                        ...classModal,
                        data: { ...classModal.data, konsentrasiKeahlian: e.target.value },
                      })
                    }
                    placeholder="Contoh: Teknik dan Bisnis Sepeda Motor"
                    className={inputClass}
                  />
                </label>
              </div>
              <p className="-mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                Jika Program atau Konsentrasi Keahlian dikosongkan, rapor F4 akan memakai nilai default dari Biodata Sekolah.
              </p>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Pilih Akun Wali Kelas
                </span>
                <select
                  value={classModal.data.waliKelasUid ?? ''}
                  onChange={(e) => {
                    const uid = e.target.value || null;
                    const chosen = users.find((u) => u.uid === uid);
                    setClassModal({
                      ...classModal,
                      data: {
                        ...classModal.data,
                        waliKelasUid: uid,
                        waliKelasName: chosen ? chosen.name : classModal.data.waliKelasName,
                        waliKelasNip: chosen ? chosen.nip : classModal.data.waliKelasNip,
                      },
                    });
                  }}
                  className={inputClass}
                >
                  <option value="">-- Pilih dari akun terdaftar (opsional) --</option>
                  {users
                    .filter((u) => u.isActive)
                    .map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.name} ({u.role === 'admin' ? 'Admin' : 'Wali Kelas'})
                      </option>
                    ))}
                </select>
              </label>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Nama Wali Kelas (Tercetak di Rapor)
                  </span>
                  <input
                    type="text"
                    value={classModal.data.waliKelasName}
                    onChange={(e) =>
                      setClassModal({
                        ...classModal,
                        data: { ...classModal.data, waliKelasName: e.target.value },
                      })
                    }
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    NIP / NUPTK / NIY Wali Kelas
                  </span>
                  <input
                    type="text"
                    value={classModal.data.waliKelasNip}
                    onChange={(e) =>
                      setClassModal({
                        ...classModal,
                        data: { ...classModal.data, waliKelasNip: e.target.value },
                      })
                    }
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Tempat Titi Mangsa
                  </span>
                  <input
                    type="text"
                    value={classModal.data.titiMangsaTempat}
                    onChange={(e) =>
                      setClassModal({
                        ...classModal,
                        data: { ...classModal.data, titiMangsaTempat: e.target.value },
                      })
                    }
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Tanggal Titi Mangsa
                  </span>
                  <input
                    type="date"
                    value={classModal.data.titiMangsaTanggal}
                    onChange={(e) =>
                      setClassModal({
                        ...classModal,
                        data: { ...classModal.data, titiMangsaTanggal: e.target.value },
                      })
                    }
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </label>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end sm:gap-2.5 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setClassModal(null)}
                  className="inline-flex w-full items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:w-auto sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={classSaving}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 sm:w-auto sm:py-2 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  {classSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Simpan Kelas
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add / Edit User */}
      {userModal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[1px] sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-slate-800">
              <h2 className="truncate pr-2 text-base font-semibold text-slate-900 dark:text-slate-100">
                {userModal.isNew ? 'Tambah Akun Pengguna Baru' : `Edit Akun: ${userModal.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setUserModal(null)}
                className="shrink-0 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="flex-1 overflow-y-auto px-4 pb-4 pt-4 sm:px-6 sm:pb-6 space-y-4">
              {userFormError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-700/60 dark:bg-rose-950/60 dark:text-rose-300">
                  {userFormError}
                </div>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Nama Lengkap & Gelar
                  </span>
                  <input
                    type="text"
                    required
                    value={userModal.name}
                    onChange={(e) => setUserModal({ ...userModal, name: e.target.value })}
                    placeholder="Contoh: Siti Rahmah, S.Pd."
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Email Login
                  </span>
                  <input
                    type="email"
                    required
                    disabled={!userModal.isNew}
                    value={userModal.email}
                    onChange={(e) => setUserModal({ ...userModal, email: e.target.value })}
                    placeholder="walikelas@smkannahdliyah.sch.id"
                    className={`${inputClass} disabled:bg-slate-100 dark:disabled:bg-slate-800/50 dark:disabled:text-slate-400`}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    NIP / NUPTK / NIY
                  </span>
                  <input
                    type="text"
                    value={userModal.nip}
                    onChange={(e) => setUserModal({ ...userModal, nip: e.target.value })}
                    placeholder="-"
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </label>

                {userModal.isNew && (
                  <label className="block sm:col-span-2">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Kata Sandi Awal (min. 6 karakter)
                    </span>
                    <div className="relative mt-1.5">
                      <input
                        type={showUserPassword ? 'text' : 'password'}
                        required
                        value={userModal.password}
                        onChange={(e) => setUserModal({ ...userModal, password: e.target.value })}
                        placeholder="Minimal 6 karakter"
                        className="block w-full rounded-md border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowUserPassword((p) => !p)}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        {showUserPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </label>
                )}

                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Peran Pengguna
                  </span>
                  <select
                    value={userModal.role}
                    onChange={(e) =>
                      setUserModal({
                        ...userModal,
                        role: e.target.value as UserRole,
                      })
                    }
                    className={inputClass}
                  >
                    <option value="wali_kelas">Wali Kelas</option>
                    <option value="admin">Admin Operator</option>
                  </select>
                </label>

                {userModal.role === 'wali_kelas' && (
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Kelas Ditugaskan
                    </span>
                    <select
                      value={userModal.assignedClassId}
                      onChange={(e) =>
                        setUserModal({ ...userModal, assignedClassId: e.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="">-- Pilih Kelas --</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} (Kelas {c.gradeLevel} · Fase {c.fase})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={userModal.isActive}
                  onChange={(e) => setUserModal({ ...userModal, isActive: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800"
                />
                Akun Aktif (dapat login ke sistem)
              </label>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-2.5 dark:border-slate-800">
                <div>
                  {!userModal.isNew && (
                    <button
                      type="button"
                      onClick={handleSendPasswordReset}
                      disabled={resetSending || !userModal.email}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 sm:w-auto sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      {resetSending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <KeyRound className="h-3.5 w-3.5" />
                      )}
                      Kirim Reset Password
                    </button>
                  )}
                </div>
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:gap-2.5">
                  <button
                    type="button"
                    onClick={() => setUserModal(null)}
                    className="inline-flex w-full items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:w-auto sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={userSaving}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 sm:w-auto sm:py-2 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    {userSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Simpan Akun
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Class Confirmation */}
      <ConfirmModal
        open={Boolean(deleteClassTarget)}
        title="Hapus Kelas?"
        message={
          deleteClassTarget
            ? (() => {
                const count = classStudentCounts?.[deleteClassTarget.id] ?? 0;
                return count > 0
                  ? `Peringatan: kelas ${deleteClassTarget.name} masih memiliki ${count} siswa terdaftar! Apakah Anda yakin ingin menghapus kelas ini? Pastikan data siswa dan nilai sudah dicadangkan terlebih dahulu.`
                  : `Apakah Anda yakin ingin menghapus kelas ${deleteClassTarget.name}? Tindakan ini tidak dapat dibatalkan.`;
              })()
            : ''
        }
        confirmLabel="Ya, Hapus Kelas"
        tone="danger"
        onCancel={() => setDeleteClassTarget(null)}
        onConfirm={handleConfirmDeleteClass}
      />

      {/* Delete User Confirmation */}
      <ConfirmModal
        open={Boolean(deleteUserTarget)}
        title="Hapus Akun Pengguna?"
        message={
          deleteUserTarget
            ? `Profil akun "${deleteUserTarget.name}" (${deleteUserTarget.email}) akan dihapus dari sistem sehingga tidak lagi memiliki akses J-Rapor.`
            : ''
        }
        confirmLabel="Ya, Hapus Akun"
        tone="danger"
        onCancel={() => setDeleteUserTarget(null)}
        onConfirm={handleConfirmDeleteUser}
      />
    </div>
  );
}
