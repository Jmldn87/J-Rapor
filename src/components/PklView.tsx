import { useEffect, useMemo, useState } from 'react';
import { CopyCheck, Printer, Search, Wand2, X } from 'lucide-react';
import type { ERaporState, PklRecord } from '../types';
import {
  createEmptyPklRecord,
  generatePklDescription,
  PKL_OBJECTIVES,
} from '../data/curriculum';

function getPklMissingItems(record: PklRecord | undefined): string[] {
  const missing: string[] = [];
  if (!record || !record.tempatPkl.trim()) {
    missing.push('Tempat PKL (DU/DI) belum diisi');
  }
  const scoresFilled = record
    ? record.tujuanPembelajaran.filter(
        (tp) => tp.skor !== null && tp.skor !== undefined && !Number.isNaN(tp.skor)
      ).length
    : 0;
  if (scoresFilled < PKL_OBJECTIVES.length) {
    missing.push(
      `${PKL_OBJECTIVES.length - scoresFilled}/${PKL_OBJECTIVES.length} skor TP belum diisi`
    );
  }
  const descFilled = record
    ? record.tujuanPembelajaran.filter((tp) => tp.deskripsi.trim() !== '').length
    : 0;
  if (descFilled < PKL_OBJECTIVES.length) {
    missing.push(
      `${PKL_OBJECTIVES.length - descFilled}/${PKL_OBJECTIVES.length} deskripsi TP belum diisi`
    );
  }
  if (!record || !record.catatan.trim()) {
    missing.push('Catatan selama PKL belum diisi');
  }
  return missing;
}

interface PklViewProps {
  state: ERaporState;
  onUpdatePkl: (studentId: string, record: PklRecord) => void;
  onPrintPkl: (studentId: string) => void;
  onNotify: (message: string) => void;
}

const inputClass =
  'mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:ring-emerald-500';

export function PklView({ state, onUpdatePkl, onPrintPkl, onNotify }: PklViewProps) {
  const sortedStudents = useMemo(
    () => state.students.slice().sort((a, b) => a.noUrut - b.noUrut),
    [state.students]
  );

  const [selectedStudentId, setSelectedStudentId] = useState<string>(sortedStudents[0]?.id ?? '');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'incomplete'>('all');

  // Bulk-fill modal for Tanggal Mulai, Tanggal Selesai, and Nama Guru Pembimbing
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkStartDate, setBulkStartDate] = useState('');
  const [bulkEndDate, setBulkEndDate] = useState('');
  const [bulkSupervisor, setBulkSupervisor] = useState('');

  const activeStudent =
    sortedStudents.find((s) => s.id === selectedStudentId) ?? sortedStudents[0];

  const setting = state.semesterSettings[6];

  useEffect(() => {
    if (!bulkModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBulkModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bulkModalOpen]);

  const getRecord = (studentId: string): PklRecord => {
    return state.pklRecords[studentId] ?? createEmptyPklRecord();
  };

  const getMissing = (studentId: string): string[] => {
    return getPklMissingItems(state.pklRecords[studentId]);
  };

  const isComplete = (studentId: string) => getMissing(studentId).length === 0;

  const incompleteCount = useMemo(() => {
    let count = 0;
    for (const s of sortedStudents) {
      if (getPklMissingItems(state.pklRecords[s.id]).length > 0) count++;
    }
    return count;
  }, [sortedStudents, state.pklRecords]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedStudents.filter((s) => {
      if (q) {
        const match =
          s.namaLengkap.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q) ||
          s.nisn.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (statusFilter === 'incomplete') {
        if (getPklMissingItems(state.pklRecords[s.id]).length === 0) return false;
      }
      return true;
    });
  }, [sortedStudents, searchQuery, statusFilter, state.pklRecords]);

  if (!activeStudent) {
    return (
      <div className="space-y-6">
        <div className="border-b border-slate-200 pb-6 dark:border-slate-800">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Rapor PKL (Semester VI)
          </h1>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600 shadow-sm dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-400">
          Belum ada data peserta didik.
        </div>
      </div>
    );
  }

  const record = getRecord(activeStudent.id);

  const updateField = <K extends keyof PklRecord>(key: K, value: PklRecord[K]) => {
    onUpdatePkl(activeStudent.id, { ...record, [key]: value });
  };

  const updateObjective = (idx: 0 | 1 | 2 | 3, field: 'skor' | 'deskripsi', value: string) => {
    const next: PklRecord['tujuanPembelajaran'] = [
      { ...record.tujuanPembelajaran[0] },
      { ...record.tujuanPembelajaran[1] },
      { ...record.tujuanPembelajaran[2] },
      { ...record.tujuanPembelajaran[3] },
    ];
    if (field === 'skor') {
      if (value === '') {
        next[idx].skor = null;
      } else {
        const parsed = Number(value);
        if (!Number.isNaN(parsed)) {
          next[idx].skor = Math.max(0, Math.min(100, Math.round(parsed)));
        }
      }
    } else {
      next[idx].deskripsi = value;
    }
    updateField('tujuanPembelajaran', next);
  };

  const handleNumericKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E' || e.key === '.') {
      e.preventDefault();
    }
  };

  const updateAttendance = (field: 'sakit' | 'izin' | 'tanpaKeterangan', raw: string) => {
    if (raw === '') {
      updateField('kehadiran', { ...record.kehadiran, [field]: 0 });
      return;
    }
    const num = Number(raw);
    const parsed = Number.isNaN(num) ? 0 : Math.max(0, Math.min(200, Math.floor(num)));
    updateField('kehadiran', { ...record.kehadiran, [field]: parsed });
  };

  const handleOpenBulkModal = () => {
    setBulkStartDate(record.tanggalMulai);
    setBulkEndDate(record.tanggalSelesai);
    setBulkSupervisor(record.namaPembimbing);
    setBulkModalOpen(true);
  };

  const handleApplyBulkPlacement = (mode: 'empty_only' | 'overwrite_all') => {
    const startVal = bulkStartDate.trim();
    const endVal = bulkEndDate.trim();
    const supVal = bulkSupervisor.trim();

    if (!startVal && !endVal && !supVal) {
      onNotify('Isi minimal satu kolom (Tanggal Mulai, Tanggal Selesai, atau Nama Guru Pembimbing).');
      return;
    }

    let updatedCount = 0;
    for (const s of sortedStudents) {
      const current = getRecord(s.id);
      const next: PklRecord = { ...current };
      let changed = false;

      if (startVal && (mode === 'overwrite_all' || !current.tanggalMulai.trim())) {
        if (next.tanggalMulai !== startVal) {
          next.tanggalMulai = startVal;
          changed = true;
        }
      }
      if (endVal && (mode === 'overwrite_all' || !current.tanggalSelesai.trim())) {
        if (next.tanggalSelesai !== endVal) {
          next.tanggalSelesai = endVal;
          changed = true;
        }
      }
      if (supVal && (mode === 'overwrite_all' || !current.namaPembimbing.trim())) {
        if (next.namaPembimbing !== supVal) {
          next.namaPembimbing = supVal;
          changed = true;
        }
      }

      if (changed) {
        onUpdatePkl(s.id, next);
        updatedCount++;
      }
    }

    setBulkModalOpen(false);
    if (updatedCount === 0) {
      onNotify(
        mode === 'empty_only'
          ? 'Seluruh siswa sudah memiliki data tanggal & pembimbing yang diisi.'
          : 'Tidak ada perubahan baru pada data siswa.'
      );
      return;
    }
    onNotify(
      mode === 'empty_only'
        ? `Data massal diterapkan ke ${updatedCount} siswa yang masih kosong.`
        : `Data massal diterapkan ke ${updatedCount} siswa.`
    );
  };

  const handleAutoGenerateDescriptions = () => {
    const next: PklRecord['tujuanPembelajaran'] = [
      { ...record.tujuanPembelajaran[0] },
      { ...record.tujuanPembelajaran[1] },
      { ...record.tujuanPembelajaran[2] },
      { ...record.tujuanPembelajaran[3] },
    ];
    let count = 0;
    ([0, 1, 2, 3] as const).forEach((i) => {
      const skor = next[i].skor;
      if (skor !== null && !Number.isNaN(skor)) {
        next[i].deskripsi = generatePklDescription(i, skor);
        count++;
      }
    });
    if (count === 0) {
      onNotify('Isi skor terlebih dahulu sebelum membuat deskripsi otomatis.');
      return;
    }
    updateField('tujuanPembelajaran', next);
    onNotify(`Deskripsi ${count} tujuan pembelajaran PKL berhasil dibuat.`);
  };

  const activeMissing = getMissing(activeStudent.id);
  const activeComplete = activeMissing.length === 0;
  const highAlpha = record.kehadiran.tanpaKeterangan >= 3;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:pb-6 lg:flex-row lg:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Semester VI · {setting.kelas} · Tahun Pelajaran {setting.tahunPelajaran}
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
            Rapor Praktik Kerja Lapangan (PKL)
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Kelola data penempatan DU/DI, penilaian 4 tujuan pembelajaran PKL, kehadiran, dan catatan pembimbing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onPrintPkl(activeStudent.id)}
          className="inline-flex items-center gap-2 self-start rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 lg:self-auto dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          <Printer className="h-3.5 w-3.5" />
          Pratinjau Rapor PKL
        </button>
      </div>

      {/* Mobile & Tablet compact student selector */}
      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm lg:hidden dark:border-slate-700/80 dark:bg-slate-900">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <label
            htmlFor="pkl-mobile-student"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Pilih Peserta Didik ({filteredStudents.length}/{sortedStudents.length})
          </label>
          <div className="grid grid-cols-2 items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-0.5 sm:inline-flex dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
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
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                statusFilter === 'incomplete'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Belum Lengkap ({incompleteCount})
            </button>
          </div>
        </div>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama / NIS..."
            aria-label="Cari peserta didik PKL"
            className="w-full rounded-md border border-slate-300 bg-slate-50/70 py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:bg-slate-800 dark:focus:ring-emerald-500"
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
        <select
          id="pkl-mobile-student"
          value={activeStudent.id}
          onChange={(e) => setSelectedStudentId(e.target.value)}
          className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
        >
          {(filteredStudents.length > 0 ? filteredStudents : [activeStudent]).map((s) => {
            const done = isComplete(s.id);
            const rec = state.pklRecords[s.id];
            return (
              <option key={s.id} value={s.id}>
                {s.noUrut}. {s.namaLengkap.toUpperCase()} ({done ? 'Lengkap' : rec?.tempatPkl ? 'Belum lengkap' : 'Belum diisi'})
              </option>
            );
          })}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Desktop/Laptop Student list selector */}
        <aside className="hidden lg:block lg:col-span-4 xl:col-span-3">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700/80 dark:bg-slate-900">
            <div className="space-y-2.5 border-b border-slate-200 p-3 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Daftar Peserta Didik ({filteredStudents.length}/{sortedStudents.length})
                </h2>
              </div>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama / NIS..."
                  aria-label="Cari peserta didik PKL"
                  className="w-full rounded-md border border-slate-300 bg-slate-50/70 py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:bg-slate-800 dark:focus:ring-emerald-500"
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
              <div className="grid grid-cols-2 items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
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
                  className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    statusFilter === 'incomplete'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  Belum Lengkap ({incompleteCount})
                </button>
              </div>
            </div>
            {filteredStudents.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Tidak ada siswa yang cocok dengan pencarian atau filter.
              </div>
            ) : (
              <ul className="max-h-[calc(100vh-19rem)] divide-y divide-slate-200 overflow-y-auto dark:divide-slate-800">
                {filteredStudents.map((s) => {
                  const selected = s.id === activeStudent.id;
                  const missing = getMissing(s.id);
                  const done = missing.length === 0;
                  const rec = state.pklRecords[s.id];
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedStudentId(s.id)}
                        className={`w-full px-4 py-3 text-left transition-colors ${
                          selected
                            ? 'bg-slate-900 text-white dark:bg-emerald-600/20 dark:text-emerald-100'
                            : 'text-slate-900 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <p className="truncate text-sm font-medium uppercase">
                          {s.noUrut}. {s.namaLengkap}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <p
                            className={`truncate text-xs ${
                              selected
                                ? 'text-slate-300 dark:text-emerald-200/80'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {rec?.tempatPkl ? rec.tempatPkl : 'Belum ditempatkan'}
                          </p>
                          <span
                            title={done ? 'Data PKL lengkap' : missing.join('; ')}
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              done
                                ? selected
                                  ? 'bg-emerald-500/20 text-emerald-300 dark:bg-emerald-500/25 dark:text-emerald-300'
                                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : selected
                                ? 'cursor-help bg-amber-500/20 text-amber-200 dark:bg-amber-500/25 dark:text-amber-300'
                                : 'cursor-help border border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-700/50 dark:bg-amber-950/60 dark:text-amber-300'
                            }`}
                          >
                            {done ? 'Lengkap' : 'Belum Lengkap'}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Active student PKL editor */}
        <div className="space-y-4 sm:space-y-6 lg:col-span-8 xl:col-span-9">
          {/* Penempatan DU/DI */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:flex-row sm:items-center sm:px-6 sm:py-4 dark:border-slate-800">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Data Penempatan PKL — <span className="uppercase">{activeStudent.namaLengkap}</span>
                  </h2>
                  {activeComplete ? (
                    <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:border-emerald-700/50 dark:bg-emerald-950/60 dark:text-emerald-300">
                      Lengkap
                    </span>
                  ) : (
                    <span
                      title={activeMissing.join('; ')}
                      className="cursor-help rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:border-amber-700/50 dark:bg-amber-950/60 dark:text-amber-300"
                    >
                      Belum Lengkap
                    </span>
                  )}
                </div>
                <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  NIS {activeStudent.nis || '-'} · NISN {activeStudent.nisn || '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenBulkModal}
                title="Terapkan Tanggal Mulai, Tanggal Selesai, dan Nama Guru Pembimbing ke seluruh siswa"
                className="inline-flex items-center gap-1.5 self-start rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 sm:self-auto dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <CopyCheck className="h-3.5 w-3.5" />
                Isi Massal
              </button>
            </div>
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 p-4 sm:p-6 md:grid-cols-2">
              <label className="block md:col-span-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Tempat PKL (DU/DI)
                </span>
                <input
                  type="text"
                  value={record.tempatPkl}
                  onChange={(e) => updateField('tempatPkl', e.target.value)}
                  placeholder="Contoh: Studio Grafis Cipta Karya Cirebon"
                  className={inputClass}
                />
              </label>
              <label className="block md:col-span-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Alamat Tempat PKL
                </span>
                <input
                  type="text"
                  value={record.alamatPkl}
                  onChange={(e) => updateField('alamatPkl', e.target.value)}
                  placeholder="Alamat lengkap lokasi PKL"
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Tanggal Mulai
                </span>
                <input
                  type="date"
                  value={record.tanggalMulai}
                  onChange={(e) => updateField('tanggalMulai', e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Tanggal Selesai
                </span>
                <input
                  type="date"
                  value={record.tanggalSelesai}
                  onChange={(e) => updateField('tanggalSelesai', e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nama Instruktur Dunia Kerja
                </span>
                <input
                  type="text"
                  value={record.namaInstruktur}
                  onChange={(e) => updateField('namaInstruktur', e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nama Guru Pembimbing
                </span>
                <input
                  type="text"
                  value={record.namaPembimbing}
                  onChange={(e) => updateField('namaPembimbing', e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>
          </section>

          {/* 4 Tujuan Pembelajaran */}
          <section className="space-y-3 md:space-y-0 md:overflow-hidden md:rounded-xl md:border md:border-slate-200 md:bg-white md:shadow-sm md:dark:border-slate-700/80 md:dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm sm:flex-row sm:items-center sm:px-6 sm:py-4 md:rounded-none md:border-x-0 md:border-t-0 md:border-b md:shadow-none dark:border-slate-700/80 dark:bg-slate-900 md:dark:border-b-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Penilaian 4 Tujuan Pembelajaran PKL
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Masukkan skor 0–100 dan deskripsi capaian.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAutoGenerateDescriptions}
                className="inline-flex items-center gap-1.5 self-start rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 sm:self-auto dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Auto-Generate Deskripsi
              </button>
            </div>

            <div className="space-y-3 md:space-y-0 md:divide-y md:divide-slate-200 md:dark:divide-slate-800">
              {PKL_OBJECTIVES.map((obj) => {
                const idx = obj.index as 0 | 1 | 2 | 3;
                const val = record.tujuanPembelajaran[idx];
                return (
                  <div
                    key={obj.index}
                    className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5 md:grid-cols-12 md:rounded-none md:border-0 md:bg-transparent md:p-6 md:shadow-none dark:border-slate-700/80 dark:bg-slate-900 md:dark:bg-transparent"
                  >
                    <div className="md:col-span-4">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {obj.index + 1}. {obj.title}
                      </p>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Skor (0–100)
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          inputMode="numeric"
                          value={val.skor === null ? '' : val.skor}
                          onKeyDown={handleNumericKeyDown}
                          onChange={(e) => updateObjective(idx, 'skor', e.target.value)}
                          placeholder="0"
                          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-center font-mono text-base font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                        />
                      </label>
                    </div>
                    <div className="md:col-span-6">
                      <label className="block">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Deskripsi
                        </span>
                        <textarea
                          rows={3}
                          spellCheck={false}
                          value={val.deskripsi}
                          onChange={(e) => updateObjective(idx, 'deskripsi', e.target.value)}
                          placeholder="Deskripsi pencapaian tujuan pembelajaran PKL..."
                          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Kehadiran & Catatan PKL */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700/80 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Kehadiran & Catatan Selama PKL
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-6 p-4 sm:p-6 md:grid-cols-12">
              <div className="space-y-2 md:col-span-5">
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Sakit (hari)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      inputMode="numeric"
                      value={record.kehadiran.sakit}
                      onKeyDown={handleNumericKeyDown}
                      onChange={(e) => updateAttendance('sakit', e.target.value)}
                      className={`${inputClass} text-center font-mono tabular-nums`}
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Izin (hari)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      inputMode="numeric"
                      value={record.kehadiran.izin}
                      onKeyDown={handleNumericKeyDown}
                      onChange={(e) => updateAttendance('izin', e.target.value)}
                      className={`${inputClass} text-center font-mono tabular-nums`}
                    />
                  </label>
                  <label className="block">
                    <span
                      className={`text-xs font-medium ${
                        highAlpha
                          ? 'font-semibold text-rose-700 dark:text-rose-300'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      Alpha (hari)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      inputMode="numeric"
                      value={record.kehadiran.tanpaKeterangan}
                      onKeyDown={handleNumericKeyDown}
                      onChange={(e) => updateAttendance('tanpaKeterangan', e.target.value)}
                      className={`mt-1.5 block w-full rounded-md border px-3 py-2 text-center font-mono text-sm tabular-nums focus:outline-none focus:ring-1 ${
                        highAlpha
                          ? 'border-rose-300 bg-rose-50/70 font-semibold text-rose-700 focus:border-rose-600 focus:ring-rose-600 dark:border-rose-700/60 dark:bg-rose-950/60 dark:text-rose-300 dark:focus:border-rose-500 dark:focus:ring-rose-500'
                          : 'border-slate-300 bg-white text-slate-900 focus:border-emerald-600 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500'
                      }`}
                    />
                  </label>
                </div>
                {highAlpha && (
                  <p className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
                    Perhatian: Alpha mencapai {record.kehadiran.tanpaKeterangan} hari.
                  </p>
                )}
              </div>
              <label className="block md:col-span-7">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Catatan Selama PKL
                </span>
                <textarea
                  rows={3}
                  spellCheck={false}
                  value={record.catatan}
                  onChange={(e) => updateField('catatan', e.target.value)}
                  placeholder="Catatan instruktur atau guru pembimbing selama pelaksanaan PKL..."
                  className={inputClass}
                />
              </label>
            </div>
          </section>
        </div>
      </div>

      {/* Bulk-Fill Placement Modal */}
      {bulkModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[1px] sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-pkl-title"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6 dark:border-slate-700/80 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="bulk-pkl-title"
                  className="text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  Isi Massal Data PKL
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Terapkan tanggal pelaksanaan dan nama guru pembimbing untuk seluruh {sortedStudents.length} siswa di kelas {setting.kelas}. Kosongkan kolom yang tidak ingin diubah.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                aria-label="Tutup dialog isi massal"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Tanggal Mulai
                  </span>
                  <input
                    type="date"
                    value={bulkStartDate}
                    onChange={(e) => setBulkStartDate(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Tanggal Selesai
                  </span>
                  <input
                    type="date"
                    value={bulkEndDate}
                    onChange={(e) => setBulkEndDate(e.target.value)}
                    className={inputClass}
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nama Guru Pembimbing
                </span>
                <input
                  type="text"
                  value={bulkSupervisor}
                  onChange={(e) => setBulkSupervisor(e.target.value)}
                  placeholder="Contoh: Budi Santoso, S.Pd."
                  className={inputClass}
                />
              </label>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleApplyBulkPlacement('empty_only')}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                Isi Baris Kosong
              </button>
              <button
                type="button"
                onClick={() => handleApplyBulkPlacement('overwrite_all')}
                className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                Terapkan ke Semua
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
