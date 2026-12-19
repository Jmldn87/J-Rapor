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
  'mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900';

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
        <div className="border-b border-slate-200 pb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Rapor PKL (Semester VI)
          </h1>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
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
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Semester VI · {setting.kelas} · Tahun Pelajaran {setting.tahunPelajaran}
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Rapor Praktik Kerja Lapangan (PKL)
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">
            Kelola data penempatan DU/DI, penilaian 4 tujuan pembelajaran PKL, kehadiran, dan catatan pembimbing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onPrintPkl(activeStudent.id)}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          <Printer className="h-3.5 w-3.5" />
          Pratinjau Rapor PKL
        </button>
      </div>

      {/* Mobile & Tablet compact student selector */}
      <div className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-3.5 lg:hidden">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <label htmlFor="pkl-mobile-student" className="block text-xs font-semibold text-slate-700">
            Pilih Peserta Didik ({filteredStudents.length}/{sortedStudents.length})
          </label>
          <div className="grid grid-cols-2 items-center gap-1 rounded-md bg-slate-100 p-0.5 sm:inline-flex">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                statusFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua ({sortedStudents.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('incomplete')}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                statusFilter === 'incomplete'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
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
            className="w-full rounded-md border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <select
          id="pkl-mobile-student"
          value={activeStudent.id}
          onChange={(e) => setSelectedStudentId(e.target.value)}
          className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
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
          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="space-y-2.5 border-b border-slate-200 p-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-slate-700">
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
                  className="w-full rounded-md border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 items-center gap-1 rounded-md bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    statusFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Semua ({sortedStudents.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('incomplete')}
                  className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    statusFilter === 'incomplete'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Belum Lengkap ({incompleteCount})
                </button>
              </div>
            </div>
            {filteredStudents.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500">
                Tidak ada siswa yang cocok dengan pencarian atau filter.
              </div>
            ) : (
              <ul className="max-h-[calc(100vh-19rem)] divide-y divide-slate-200 overflow-y-auto">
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
                          selected ? 'bg-slate-900 text-white' : 'hover:bg-slate-50 text-slate-900'
                        }`}
                      >
                        <p className="truncate text-sm font-medium uppercase">
                          {s.noUrut}. {s.namaLengkap}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <p
                            className={`truncate text-xs ${
                              selected ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {rec?.tempatPkl ? rec.tempatPkl : 'Belum ditempatkan'}
                          </p>
                          <span
                            title={done ? 'Data PKL lengkap' : missing.join('; ')}
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              done
                                ? selected
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-emerald-50 text-emerald-700'
                                : selected
                                ? 'cursor-help bg-amber-500/20 text-amber-200'
                                : 'cursor-help border border-amber-200 bg-amber-50 text-amber-800'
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
        <div className="space-y-6 lg:col-span-8 xl:col-span-9">
          {/* Penempatan DU/DI */}
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:flex-row sm:items-center sm:px-6 sm:py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Data Penempatan PKL — <span className="uppercase">{activeStudent.namaLengkap}</span>
                  </h2>
                  {activeComplete ? (
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                      Lengkap
                    </span>
                  ) : (
                    <span
                      title={activeMissing.join('; ')}
                      className="cursor-help rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800"
                    >
                      Belum Lengkap
                    </span>
                  )}
                </div>
                <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                  NIS {activeStudent.nis || '-'} · NISN {activeStudent.nisn || '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenBulkModal}
                title="Terapkan Tanggal Mulai, Tanggal Selesai, dan Nama Guru Pembimbing ke seluruh siswa"
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <CopyCheck className="h-3.5 w-3.5" />
                Isi Massal
              </button>
            </div>
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 p-4 sm:p-6 md:grid-cols-2">
              <label className="block md:col-span-2">
                <span className="text-xs font-medium text-slate-700">Tempat PKL (DU/DI)</span>
                <input
                  type="text"
                  value={record.tempatPkl}
                  onChange={(e) => updateField('tempatPkl', e.target.value)}
                  placeholder="Contoh: Studio Grafis Cipta Karya Cirebon"
                  className={inputClass}
                />
              </label>
              <label className="block md:col-span-2">
                <span className="text-xs font-medium text-slate-700">Alamat Tempat PKL</span>
                <input
                  type="text"
                  value={record.alamatPkl}
                  onChange={(e) => updateField('alamatPkl', e.target.value)}
                  placeholder="Alamat lengkap lokasi PKL"
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Tanggal Mulai</span>
                <input
                  type="date"
                  value={record.tanggalMulai}
                  onChange={(e) => updateField('tanggalMulai', e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Tanggal Selesai</span>
                <input
                  type="date"
                  value={record.tanggalSelesai}
                  onChange={(e) => updateField('tanggalSelesai', e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">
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
                <span className="text-xs font-medium text-slate-700">Nama Guru Pembimbing</span>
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
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:flex-row sm:items-center sm:px-6 sm:py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Penilaian 4 Tujuan Pembelajaran PKL
                </h2>
                <p className="text-xs text-slate-500">Masukkan skor 0–100 dan deskripsi capaian.</p>
              </div>
              <button
                type="button"
                onClick={handleAutoGenerateDescriptions}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Auto-Generate Deskripsi
              </button>
            </div>

            <div className="divide-y divide-slate-200">
              {PKL_OBJECTIVES.map((obj) => {
                const idx = obj.index as 0 | 1 | 2 | 3;
                const val = record.tujuanPembelajaran[idx];
                return (
                  <div key={obj.index} className="grid grid-cols-1 gap-4 p-4 sm:p-6 md:grid-cols-12">
                    <div className="md:col-span-4">
                      <p className="text-xs font-semibold text-slate-900">
                        {obj.index + 1}. {obj.title}
                      </p>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block">
                        <span className="text-[11px] font-medium text-slate-500">Skor (0–100)</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          inputMode="numeric"
                          value={val.skor === null ? '' : val.skor}
                          onKeyDown={handleNumericKeyDown}
                          onChange={(e) => updateObjective(idx, 'skor', e.target.value)}
                          placeholder="0"
                          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-center font-mono text-base font-semibold text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                        />
                      </label>
                    </div>
                    <div className="md:col-span-6">
                      <label className="block">
                        <span className="text-[11px] font-medium text-slate-500">Deskripsi</span>
                        <textarea
                          rows={3}
                          spellCheck={false}
                          value={val.deskripsi}
                          onChange={(e) => updateObjective(idx, 'deskripsi', e.target.value)}
                          placeholder="Deskripsi pencapaian tujuan pembelajaran PKL..."
                          className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Kehadiran & Catatan PKL */}
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4">
              <h2 className="text-sm font-semibold text-slate-900">
                Kehadiran & Catatan Selama PKL
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-6 p-4 sm:p-6 md:grid-cols-12">
              <div className="space-y-2 md:col-span-5">
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700">Sakit (hari)</span>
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
                    <span className="text-xs font-medium text-slate-700">Izin (hari)</span>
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
                        highAlpha ? 'font-semibold text-rose-700' : 'text-slate-700'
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
                          ? 'border-rose-300 bg-rose-50/70 font-semibold text-rose-700 focus:border-rose-600 focus:ring-rose-600'
                          : 'border-slate-300 bg-white text-slate-900 focus:border-slate-900 focus:ring-slate-900'
                      }`}
                    />
                  </label>
                </div>
                {highAlpha && (
                  <p className="text-[11px] font-medium text-rose-700">
                    Perhatian: Alpha mencapai {record.kehadiran.tanpaKeterangan} hari.
                  </p>
                )}
              </div>
              <label className="block md:col-span-7">
                <span className="text-xs font-medium text-slate-700">Catatan Selama PKL</span>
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
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-pkl-title"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg border border-slate-200 bg-white p-4 shadow-xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="bulk-pkl-title" className="text-base font-semibold text-slate-900">
                  Isi Massal Data PKL
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Terapkan tanggal pelaksanaan dan nama guru pembimbing untuk seluruh {sortedStudents.length} siswa di kelas {setting.kelas}. Kosongkan kolom yang tidak ingin diubah.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                aria-label="Tutup dialog isi massal"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Tanggal Mulai</span>
                  <input
                    type="date"
                    value={bulkStartDate}
                    onChange={(e) => setBulkStartDate(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Tanggal Selesai</span>
                  <input
                    type="date"
                    value={bulkEndDate}
                    onChange={(e) => setBulkEndDate(e.target.value)}
                    className={inputClass}
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">Nama Guru Pembimbing</span>
                <input
                  type="text"
                  value={bulkSupervisor}
                  onChange={(e) => setBulkSupervisor(e.target.value)}
                  placeholder="Contoh: Budi Santoso, S.Pd."
                  className={inputClass}
                />
              </label>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleApplyBulkPlacement('empty_only')}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                Isi Baris Kosong
              </button>
              <button
                type="button"
                onClick={() => handleApplyBulkPlacement('overwrite_all')}
                className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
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
