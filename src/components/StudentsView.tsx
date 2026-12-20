import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Gender, Student, UserRole } from '../types';
import {
  createEmptyStudent,
  downloadStudentTemplate,
  exportStudentsToFile,
  formatDateId,
  getMissingBioFields,
  isBioFieldEmpty,
  parseStudentsFromFile,
} from '../utils/format';
import { ConfirmModal } from './ConfirmModal';

export type StudentFilterOption = 'ALL' | Gender | 'INCOMPLETE';

interface StudentsViewProps {
  students: Student[];
  userRole?: UserRole;
  className?: string;
  initialFilter?: StudentFilterOption;
  initialEditStudentId?: string;
  navigationToken?: number;
  onSaveStudent: (student: Student, isNew: boolean) => void;
  onDeleteStudent: (studentId: string) => void;
  onImportStudents: (students: Student[], mode: 'append' | 'replace') => void;
  onPrintStudent: (studentId: string) => void;
  onNotify: (message: string) => void;
}

type SortKey = 'noUrut' | 'namaLengkap' | 'nis';
type SortDir = 'asc' | 'desc';

const inputClass =
  'mt-1.5 block w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:ring-emerald-500';

export function StudentsView({
  students,
  userRole = 'admin',
  className,
  initialFilter,
  initialEditStudentId,
  navigationToken,
  onSaveStudent,
  onDeleteStudent,
  onImportStudents,
  onPrintStudent,
  onNotify,
}: StudentsViewProps) {
  const isAdmin = userRole === 'admin';
  const [query, setQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<StudentFilterOption>(initialFilter ?? 'ALL');
  const [sortKey, setSortKey] = useState<SortKey>('noUrut');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [editing, setEditing] = useState<{ student: Student; isNew: boolean } | null>(() => {
    if (!initialEditStudentId) return null;
    const match = students.find((s) => s.id === initialEditStudentId);
    return match ? { student: { ...match }, isNew: false } : null;
  });
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const [formError, setFormError] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const exportDropdownRef = useRef<HTMLDivElement>(null);
  const lastNavTokenRef = useRef<number | undefined>(navigationToken);

  useEffect(() => {
    if (navigationToken === undefined || navigationToken === lastNavTokenRef.current) return;
    lastNavTokenRef.current = navigationToken;
    if (initialFilter) {
      setGenderFilter(initialFilter);
      setEditing(null);
    }
    if (initialEditStudentId) {
      const match = students.find((s) => s.id === initialEditStudentId);
      if (match) {
        setFormError('');
        setEditing({ student: { ...match }, isNew: false });
      }
    }
  }, [navigationToken, initialFilter, initialEditStudentId, students]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (exportDropdownRef.current && !exportDropdownRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [exportMenuOpen]);

  useEffect(() => {
    if (!importModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setImportModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [importModalOpen]);

  const incompleteCount = useMemo(
    () => students.filter((s) => getMissingBioFields(s).length > 0).length,
    [students]
  );

  const filteredAndSortedStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = students.filter((s) => {
      if (genderFilter === 'INCOMPLETE') {
        if (getMissingBioFields(s).length === 0) return false;
      } else if (genderFilter !== 'ALL' && s.jenisKelamin !== genderFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.namaLengkap.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        s.sekolahAsal.toLowerCase().includes(q)
      );
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return filtered.slice().sort((a, b) => {
      if (sortKey === 'namaLengkap') {
        return a.namaLengkap.localeCompare(b.namaLengkap, 'id') * dir;
      }
      if (sortKey === 'nis') {
        const aVal = a.nis || a.nisn || '';
        const bVal = b.nis || b.nisn || '';
        return aVal.localeCompare(bVal, 'id', { numeric: true }) * dir;
      }
      return (a.noUrut - b.noUrut) * dir;
    });
  }, [students, query, genderFilter, sortKey, sortDir]);

  const handleToggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const nextNoUrut = useMemo(() => {
    if (students.length === 0) return 1;
    return Math.max(...students.map((s) => s.noUrut)) + 1;
  }, [students]);

  const handleOpenAdd = () => {
    setFormError('');
    setEditing({ student: createEmptyStudent(nextNoUrut), isNew: true });
  };

  const handleOpenEdit = (student: Student) => {
    setFormError('');
    setEditing({ student: { ...student }, isNew: false });
  };

  const handleField = <K extends keyof Student>(key: K, value: Student[K]) => {
    setEditing((prev) => (prev ? { ...prev, student: { ...prev.student, [key]: value } } : null));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.student.namaLengkap.trim()) {
      setFormError('Nama lengkap peserta didik wajib diisi.');
      return;
    }
    onSaveStudent(
      {
        ...editing.student,
        namaLengkap: editing.student.namaLengkap.trim(),
        noUrut: Number(editing.student.noUrut) || nextNoUrut,
      },
      editing.isNew
    );
    onNotify(
      editing.isNew
        ? `Siswa "${editing.student.namaLengkap.trim().toUpperCase()}" berhasil ditambahkan.`
        : `Biodata "${editing.student.namaLengkap.trim().toUpperCase()}" berhasil diperbarui.`
    );
    setEditing(null);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const startNo = importMode === 'replace' ? 1 : nextNoUrut;
      const parsed = await parseStudentsFromFile(file, startNo);
      if (parsed.length === 0) {
        onNotify('Tidak ditemukan baris siswa valid. Pastikan ada kolom "Nama Lengkap".');
      } else {
        onImportStudents(parsed, importMode);
        setImportModalOpen(false);
        onNotify(
          importMode === 'replace'
            ? `Data siswa diganti dengan ${parsed.length} siswa dari ${file.name}.`
            : `${parsed.length} siswa berhasil ditambahkan dari ${file.name}.`
        );
      }
    } catch {
      onNotify('Gagal membaca berkas. Gunakan format .xlsx atau .csv yang valid.');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-slate-900" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-slate-900" aria-hidden="true" />
    );
  };

  if (editing) {
    const { student, isNew } = editing;
    const missingRequired = getMissingBioFields(student);
    return (
      <div className="space-y-5 sm:space-y-6">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:gap-4 sm:pb-5">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="inline-flex items-center gap-1.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke daftar siswa
            </button>
            <h1 className="mt-1.5 break-words text-xl font-bold tracking-tight text-slate-900 sm:mt-2 sm:text-2xl dark:text-slate-100">
              {isNew ? (
                'Tambah Peserta Didik Baru'
              ) : (
                <>
                  Edit Biodata: <span className="uppercase">{student.namaLengkap}</span>
                </>
              )}
            </h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
          <div className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600 shadow-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2 sm:px-4 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-300">
            <span>
              <span className="font-semibold text-rose-600 dark:text-rose-400">*</span> Wajib untuk kelengkapan rapor
            </span>
            {!isNew && missingRequired.length > 0 && (
              <span className="font-medium leading-snug text-amber-700 dark:text-amber-300">
                Belum terisi: {missingRequired.join(', ')}
              </span>
            )}
          </div>

          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-700/50 dark:bg-rose-950/60 dark:text-rose-300">
              {formError}
            </div>
          )}

          {/* 1. Identitas Peserta Didik */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700/80 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-slate-700/80">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                1. Keterangan Pribadi Peserta Didik
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 p-4 sm:p-6 md:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">No. Urut</span>
                <input
                  type="number"
                  min={1}
                  value={student.noUrut}
                  onChange={(e) => handleField('noUrut', Number(e.target.value))}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </label>
              <label className="block md:col-span-2 lg:col-span-3">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nama Lengkap <span className="text-rose-600 dark:text-rose-400">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={student.namaLengkap}
                  onChange={(e) => handleField('namaLengkap', e.target.value)}
                  className={inputClass}
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">NIS</span>
                <input
                  type="text"
                  value={student.nis}
                  onChange={(e) => handleField('nis', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  NISN <span className="text-rose-600 dark:text-rose-400">*</span>
                </span>
                <input
                  type="text"
                  value={student.nisn}
                  onChange={(e) => handleField('nisn', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Tempat Lahir <span className="text-rose-600 dark:text-rose-400">*</span>
                </span>
                <input
                  type="text"
                  value={student.tempatLahir}
                  onChange={(e) => handleField('tempatLahir', e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Tanggal Lahir <span className="text-rose-600 dark:text-rose-400">*</span>
                </span>
                <input
                  type="date"
                  value={student.tanggalLahir}
                  onChange={(e) => handleField('tanggalLahir', e.target.value)}
                  className={inputClass}
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Jenis Kelamin</span>
                <select
                  value={student.jenisKelamin}
                  onChange={(e) => handleField('jenisKelamin', e.target.value as Gender)}
                  className={inputClass}
                >
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Agama</span>
                <select
                  value={student.agama}
                  onChange={(e) => handleField('agama', e.target.value)}
                  className={inputClass}
                >
                  <option value="Islam">Islam</option>
                  <option value="Kristen">Kristen</option>
                  <option value="Katolik">Katolik</option>
                  <option value="Hindu">Hindu</option>
                  <option value="Buddha">Buddha</option>
                  <option value="Konghucu">Konghucu</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Status dalam Keluarga</span>
                <input
                  type="text"
                  value={student.statusDalamKeluarga}
                  onChange={(e) => handleField('statusDalamKeluarga', e.target.value)}
                  placeholder="Anak Kandung"
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Anak Ke-</span>
                <input
                  type="text"
                  value={student.anakKe}
                  onChange={(e) => handleField('anakKe', e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </label>

              <label className="block md:col-span-2 lg:col-span-3">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Alamat Peserta Didik <span className="text-rose-600 dark:text-rose-400">*</span>
                </span>
                <input
                  type="text"
                  value={student.alamatSiswa}
                  onChange={(e) => handleField('alamatSiswa', e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">No. Telepon Rumah / HP</span>
                <input
                  type="text"
                  value={student.teleponSiswa}
                  onChange={(e) => handleField('teleponSiswa', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </label>
            </div>
          </section>

          {/* 2. Riwayat Penerimaan */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700/80 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-slate-700/80">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                2. Sekolah Asal & Diterima di Sekolah Ini
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 p-4 sm:p-6 md:grid-cols-3">
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Sekolah Asal (SMP/MTs) <span className="text-rose-600 dark:text-rose-400">*</span>
                </span>
                <input
                  type="text"
                  value={student.sekolahAsal}
                  onChange={(e) => handleField('sekolahAsal', e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Diterima di Kelas</span>
                <input
                  type="text"
                  value={student.diterimaDiKelas}
                  onChange={(e) => handleField('diterimaDiKelas', e.target.value)}
                  placeholder="X DKV"
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Pada Tanggal</span>
                <input
                  type="date"
                  value={student.diterimaPadaTanggal}
                  onChange={(e) => handleField('diterimaPadaTanggal', e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>
          </section>

          {/* 3. Data Orang Tua */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700/80 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-slate-700/80">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">3. Data Orang Tua</h2>
            </div>
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 p-4 sm:p-6 md:grid-cols-2 lg:grid-cols-4">
              <label className="block lg:col-span-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nama Ayah <span className="text-rose-600 dark:text-rose-400">*</span>
                </span>
                <input
                  type="text"
                  value={student.namaAyah}
                  onChange={(e) => handleField('namaAyah', e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block lg:col-span-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nama Ibu <span className="text-rose-600 dark:text-rose-400">*</span>
                </span>
                <input
                  type="text"
                  value={student.namaIbu}
                  onChange={(e) => handleField('namaIbu', e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block md:col-span-2 lg:col-span-3">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Alamat Orang Tua</span>
                <input
                  type="text"
                  value={student.alamatOrangTua}
                  onChange={(e) => handleField('alamatOrangTua', e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">No. Telepon Orang Tua</span>
                <input
                  type="text"
                  value={student.teleponOrangTua}
                  onChange={(e) => handleField('teleponOrangTua', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </label>
              <label className="block lg:col-span-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Pekerjaan Ayah <span className="text-rose-600 dark:text-rose-400">*</span>
                </span>
                <input
                  type="text"
                  value={student.pekerjaanAyah}
                  onChange={(e) => handleField('pekerjaanAyah', e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block lg:col-span-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Pekerjaan Ibu <span className="text-rose-600 dark:text-rose-400">*</span>
                </span>
                <input
                  type="text"
                  value={student.pekerjaanIbu}
                  onChange={(e) => handleField('pekerjaanIbu', e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>
          </section>

          {/* 4. Data Wali */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700/80 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-slate-700/80">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                4. Data Wali Peserta Didik (Opsional)
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 p-4 sm:p-6 md:grid-cols-2 lg:grid-cols-4">
              <label className="block lg:col-span-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Nama Wali</span>
                <input
                  type="text"
                  value={student.namaWali}
                  onChange={(e) => handleField('namaWali', e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block lg:col-span-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Pekerjaan Wali</span>
                <input
                  type="text"
                  value={student.pekerjaanWali}
                  onChange={(e) => handleField('pekerjaanWali', e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block md:col-span-2 lg:col-span-3">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Alamat Wali</span>
                <input
                  type="text"
                  value={student.alamatWali}
                  onChange={(e) => handleField('alamatWali', e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">No. Telepon Wali</span>
                <input
                  type="text"
                  value={student.teleponWali}
                  onChange={(e) => handleField('teleponWali', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </label>
            </div>
          </section>

          <div className="sticky bottom-0 z-10 -mx-3 grid grid-cols-2 gap-2.5 border-t border-slate-200 bg-white/95 px-3 py-3 backdrop-blur-xs sm:static sm:mx-0 sm:flex sm:items-center sm:justify-end sm:gap-3 sm:border-t-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-2 sm:backdrop-blur-none dark:border-slate-700/80 dark:bg-slate-900/95 sm:dark:bg-transparent">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap sm:px-5 sm:py-2 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {isNew ? 'Simpan Siswa' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:pb-6 lg:flex-row lg:items-end dark:border-slate-700/80">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
            Data Induk Peserta Didik
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 tabular-nums dark:text-slate-400">
            Total {students.length} siswa terdaftar
            {className ? ` di kelas ${className}` : ''} ·{' '}
            {students.filter((s) => s.jenisKelamin === 'L').length} Laki-laki ·{' '}
            {students.filter((s) => s.jenisKelamin === 'P').length} Perempuan
          </p>
        </div>

        {isAdmin && (
          <div className="grid w-full grid-cols-2 items-center gap-2 sm:flex sm:w-auto sm:flex-wrap">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={handleImportFile}
            />
            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 sm:px-3.5 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Upload className="h-3.5 w-3.5 shrink-0" />
              Import CSV/Excel
            </button>

            {/* Consolidated Export Data Dropdown (Excel .xlsx only) */}
            <div className="relative" ref={exportDropdownRef}>
              <button
                type="button"
                onClick={() => setExportMenuOpen((prev) => !prev)}
                aria-expanded={exportMenuOpen}
                aria-haspopup="menu"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 sm:w-auto sm:px-3.5 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                Export Data
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
              </button>
              {exportMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-20 mt-1.5 w-64 max-w-[calc(100vw-1.5rem)] rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-800"
                >
                  <div className="px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                    Export Data Siswa
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportMenuOpen(false);
                      if (students.length === 0) {
                        onNotify(
                          'Belum ada data siswa. Gunakan opsi Download Template untuk mulai mengisi.'
                        );
                        return;
                      }
                      exportStudentsToFile(students, 'xlsx', className);
                      onNotify('Data siswa diekspor ke format Excel (.xlsx).');
                    }}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                    Export Excel (.xlsx)
                  </button>

                  <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
                  <div className="px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                    Template Import
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      downloadStudentTemplate('xlsx', className);
                      setExportMenuOpen(false);
                      onNotify('Template Excel (.xlsx) berhasil diunduh.');
                    }}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                    Download Template Excel (.xlsx)
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleOpenAdd}
              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 sm:col-span-1 sm:py-2 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              Tambah Siswa
            </button>
          </div>
        )}
      </div>

      {/* Filter & Search bar (hidden when no students yet) */}
      {students.length > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center dark:border-slate-700/80 dark:bg-slate-900">
          <div className="relative w-full sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, NIS, NISN, atau sekolah asal..."
              className="w-full rounded-md border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
            />
          </div>

          <div className="grid w-full grid-cols-2 items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 sm:flex sm:w-auto dark:border-slate-700 dark:bg-slate-800">
            {(
              [
                { id: 'ALL', label: 'Semua' },
                { id: 'L', label: 'Laki-laki' },
                { id: 'P', label: 'Perempuan' },
                { id: 'INCOMPLETE', label: `Belum Lengkap (${incompleteCount})` },
              ] as const
            ).map((opt) => {
              const active = genderFilter === opt.id;
              const isIncompleteBtn = opt.id === 'INCOMPLETE';
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGenderFilter(opt.id)}
                  className={`truncate rounded-md px-2 py-2 text-center text-[11px] font-medium transition-colors whitespace-nowrap tabular-nums sm:px-3 sm:py-1.5 sm:text-xs ${
                    active
                      ? isIncompleteBtn && incompleteCount > 0
                        ? 'bg-amber-50 text-amber-900 shadow-xs ring-1 ring-amber-200 dark:bg-amber-950/80 dark:text-amber-200 dark:ring-amber-700/60'
                        : 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                      : isIncompleteBtn && incompleteCount > 0
                        ? 'text-amber-800 hover:bg-amber-50/70 dark:text-amber-300 dark:hover:bg-amber-950/40'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Separated Cards (Mobile) & Table (Tablet/Desktop) */}
      <div>
        {filteredAndSortedStudents.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center shadow-sm sm:p-10 dark:border-slate-700/80 dark:bg-slate-900">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {students.length === 0
                ? 'Belum ada data peserta didik.'
                : genderFilter === 'INCOMPLETE' && !query.trim()
                  ? 'Seluruh biodata peserta didik sudah lengkap.'
                  : 'Tidak ada siswa yang cocok dengan pencarian.'}
            </p>
            {students.length === 0 && isAdmin && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleOpenAdd}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Siswa Pertama
                </button>
                <button
                  type="button"
                  onClick={() => setImportModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import CSV/Excel
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Separated Card List */}
            <div className="space-y-3 md:hidden">
              {filteredAndSortedStudents.map((student) => {
                const missingFields = getMissingBioFields(student);
                const isBioComplete = missingFields.length === 0;
                return (
                  <div
                    key={student.id}
                    className="space-y-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-sm sm:p-4 dark:border-slate-700/80 dark:bg-slate-900"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-1.5">
                          <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                            {String(student.noUrut).padStart(2, '0')}
                          </span>
                          <p className="min-w-0 break-words text-sm font-semibold uppercase leading-snug text-slate-900 dark:text-slate-100">
                            {student.namaLengkap}
                          </p>
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[11px] text-slate-600 tabular-nums dark:text-slate-400">
                          <span>NIS {student.nis || '-'}</span>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                          <span>NISN {student.nisn || '-'}</span>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                          <span className="font-sans font-medium text-slate-700 dark:text-slate-300">
                            {student.jenisKelamin === 'L' ? 'L' : 'P'}
                          </span>
                        </p>
                      </div>

                      {isBioComplete ? (
                        <span
                          title="Biodata lengkap"
                          aria-label="Biodata lengkap"
                          className="mt-0.5 inline-flex shrink-0 items-center text-emerald-600 dark:text-emerald-400"
                        >
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        </span>
                      ) : (
                        <span
                          className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 whitespace-nowrap dark:border-amber-700/50 dark:bg-amber-950/60 dark:text-amber-300"
                          title={`Belum lengkap: ${missingFields.join(', ')}`}
                          aria-label={`Belum lengkap: ${missingFields.join(', ')}`}
                        >
                          <AlertCircle className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                          Belum lengkap
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      <p className="break-words">
                        <span className="text-slate-500 dark:text-slate-400">TTL:</span> {student.tempatLahir || '-'},{' '}
                        {formatDateId(student.tanggalLahir)}
                      </p>
                      <p className="break-words">
                        <span className="text-slate-500 dark:text-slate-400">Ortu:</span> {student.namaAyah || '-'} /{' '}
                        {student.namaIbu || '-'}
                      </p>
                      {!isBioFieldEmpty(student.sekolahAsal) && (
                        <p className="break-words">
                          <span className="text-slate-500 dark:text-slate-400">Asal:</span> {student.sekolahAsal}
                        </p>
                      )}
                      {!isBioComplete && (
                        <p className="pt-0.5 text-[11px] font-medium leading-snug text-amber-700 dark:text-amber-300">
                          Kurang: {missingFields.join(', ')}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(student)}
                        title="Edit Biodata"
                        aria-label={`Edit Biodata ${student.namaLengkap}`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors active:bg-slate-100 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <Pencil className="h-3.5 w-3.5 shrink-0" />
                        Edit Biodata
                      </button>
                      <button
                        type="button"
                        onClick={() => onPrintStudent(student.id)}
                        title="Pratinjau / Cetak Rapor"
                        aria-label={`Pratinjau / Cetak Rapor ${student.namaLengkap}`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors active:bg-slate-100 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <Printer className="h-3.5 w-3.5 shrink-0" />
                        Cetak
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(student)}
                          className="inline-flex shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white p-2 text-slate-500 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-rose-700/60 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                          title="Hapus Siswa"
                          aria-label={`Hapus Siswa ${student.namaLengkap}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tablet/Desktop Table */}
            <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm md:block md:max-h-[calc(100vh-15rem)] md:overflow-auto dark:border-slate-700/80 dark:bg-slate-900">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                  <tr className="bg-slate-50 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <th className="w-12 px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleSort('noUrut')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                        title="Urutkan berdasarkan nomor urut"
                      >
                        No
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleSort('namaLengkap')}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white"
                        title="Urutkan berdasarkan Nama Lengkap (A–Z / Z–A)"
                      >
                        Nama Lengkap
                        {renderSortIcon('namaLengkap')}
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleSort('nis')}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white"
                        title="Urutkan berdasarkan NIS / NISN"
                      >
                        NIS / NISN
                        {renderSortIcon('nis')}
                      </button>
                    </th>
                    <th className="w-14 px-4 py-3 text-center">L/P</th>
                    <th className="px-4 py-3">Tempat, Tanggal Lahir</th>
                    <th className="px-4 py-3">Sekolah Asal</th>
                    <th className="w-32 px-4 py-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredAndSortedStudents.map((student) => {
                    const missingFields = getMissingBioFields(student);
                    const isBioComplete = missingFields.length === 0;
                    return (
                      <tr key={student.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60">
                        <td className="px-4 py-3 text-center font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {student.noUrut}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-medium uppercase text-slate-900 dark:text-slate-100">
                              {student.namaLengkap}
                            </p>
                            {isBioComplete ? (
                              <span
                                title="Biodata lengkap"
                                aria-label="Biodata lengkap"
                                className="inline-flex items-center text-emerald-600 dark:text-emerald-400"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-700/50 dark:bg-amber-950/60 dark:text-amber-300"
                                title={`Belum lengkap: ${missingFields.join(', ')}`}
                                aria-label={`Belum lengkap: ${missingFields.join(', ')}`}
                              >
                                <AlertCircle className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                                Belum lengkap
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Ortu: {student.namaAyah || '-'} / {student.namaIbu || '-'}
                          </p>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap dark:text-slate-300">
                          <div>{student.nis || '-'}</div>
                          <div className="text-slate-500 dark:text-slate-400">{student.nisn || '-'}</div>
                        </td>
                        <td className="px-4 py-3 text-center text-xs font-medium text-slate-700 dark:text-slate-300">
                          {student.jenisKelamin}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap dark:text-slate-300">
                          {student.tempatLahir || '-'}, {formatDateId(student.tanggalLahir)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                          {student.sekolahAsal || '-'}
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <div className="inline-flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(student)}
                              className="rounded-md p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                              title="Edit Biodata"
                              aria-label={`Edit Biodata ${student.namaLengkap}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onPrintStudent(student.id)}
                              className="rounded-md p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                              title="Pratinjau / Cetak Rapor"
                              aria-label={`Pratinjau / Cetak Rapor ${student.namaLengkap}`}
                            >
                              <Printer className="h-4 w-4" />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(student)}
                                className="rounded-md p-2 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                                title="Hapus Siswa"
                                aria-label={`Hapus Siswa ${student.namaLengkap}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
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

      {/* Import Mode Selection Modal */}
      {importModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-[1px] sm:p-4 dark:bg-slate-950/75"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="import-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Import Data Siswa (CSV / Excel)
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Pilih cara penggabungan data sebelum memilih berkas `.xlsx`, `.xls`, atau `.csv`.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Tutup dialog impor"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${
                  importMode === 'append'
                    ? 'border-emerald-600 bg-emerald-50/40 dark:border-emerald-500 dark:bg-emerald-950/30'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                }`}
              >
                <input
                  type="radio"
                  name="import-mode"
                  value="append"
                  checked={importMode === 'append'}
                  onChange={() => setImportMode('append')}
                  className="mt-0.5 h-4 w-4 border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Tambahkan</p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    Gabungkan data siswa baru dari file ke daftar siswa saat ini ({students.length} siswa).
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${
                  importMode === 'replace'
                    ? 'border-rose-600 bg-rose-50/40 dark:border-rose-500 dark:bg-rose-950/30'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                }`}
              >
                <input
                  type="radio"
                  name="import-mode"
                  value="replace"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                  className="mt-0.5 h-4 w-4 border-slate-300 text-rose-600 focus:ring-rose-600"
                />
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Ganti Semua Data</p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    Hapus seluruh data siswa lama/demo beserta nilai terkait, lalu isi ulang dengan data dari file.
                  </p>
                </div>
              </label>
            </div>

            <div className="mt-4 space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
              <p className="font-semibold text-slate-800 dark:text-slate-100">Unduh Template Format Impor:</p>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={() => {
                    downloadStudentTemplate('xlsx', className);
                    onNotify('Template Excel (.xlsx) berhasil diunduh.');
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 sm:w-auto sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  Download Template Excel (.xlsx)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadStudentTemplate('csv', className);
                    onNotify('Template CSV (.csv) berhasil diunduh.');
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 sm:w-auto sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Download className="h-3.5 w-3.5 shrink-0 text-slate-600 dark:text-slate-300" />
                  Download Template CSV
                </button>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                <strong className="font-semibold text-slate-800 dark:text-slate-200">Penting:</strong> Template sudah berisi 1 baris contoh (<span className="font-medium text-slate-800 dark:text-slate-200">Ahmad Rifqi Maulana</span>) sebagai panduan format pengisian. Hapus baris contoh tersebut sebelum berkas diunggah.
              </p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:mt-6 sm:flex sm:items-center sm:justify-end sm:gap-3">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2.5 text-xs font-medium text-white whitespace-nowrap sm:px-4 sm:py-2 ${
                  importMode === 'replace'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500'
                }`}
              >
                <Upload className="h-3.5 w-3.5 shrink-0" />
                Pilih & Impor
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Data Peserta Didik?"
        message={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus "${deleteTarget.namaLengkap.toUpperCase()}"? Seluruh nilai akademik, kehadiran, P5, dan PKL terkait siswa tersebut juga akan terhapus permanen.`
            : ''
        }
        confirmLabel="Hapus Siswa"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteStudent(deleteTarget.id);
            onNotify(`Data "${deleteTarget.namaLengkap.toUpperCase()}" berhasil dihapus.`);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
