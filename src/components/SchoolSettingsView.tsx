import { useRef, useState } from 'react';
import { CalendarCheck, Loader2, RotateCcw, Upload } from 'lucide-react';
import type { ERaporState, SchoolProfile } from '../types';
import { formatDateId } from '../utils/format';
import { ConfirmModal } from './ConfirmModal';

interface SchoolSettingsViewProps {
  state: ERaporState;
  classCount?: number;
  onUpdateSchool: (patch: Partial<SchoolProfile>) => void;
  onApplyTitiMangsaToAllClasses?: (tempat: string, tanggal: string) => Promise<void>;
  onNotify: (message: string) => void;
}

const MAX_LOGO_BYTES = 1024 * 1024; // 1 MB
const ALLOWED_LOGO_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg']);

const inputClass =
  'mt-1.5 block w-full min-w-0 max-w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-emerald-500 dark:focus:ring-emerald-500';

export function SchoolSettingsView({
  state,
  classCount = 0,
  onUpdateSchool,
  onApplyTitiMangsaToAllClasses,
  onNotify,
}: SchoolSettingsViewProps) {
  const [logoError, setLogoError] = useState<string | null>(null);
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [applyingAll, setApplyingAll] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const school = state.school;
  const resolvedTempat = school.defaultTempatTitiMangsa?.trim() || 'Cirebon';
  const resolvedTanggal = school.defaultTanggalTitiMangsa?.trim() || '';

  const handleConfirmApplyAll = async () => {
    if (!onApplyTitiMangsaToAllClasses || applyingAll) return;
    setApplyModalOpen(false);
    setApplyingAll(true);
    try {
      await onApplyTitiMangsaToAllClasses(resolvedTempat, resolvedTanggal);
    } finally {
      setApplyingAll(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setLogoError(null);

    if (!ALLOWED_LOGO_TYPES.has(file.type.toLowerCase())) {
      const msg = 'Format logo harus PNG atau JPG.';
      setLogoError(msg);
      onNotify(msg);
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      const msg = `Ukuran file (${sizeMb} MB) melebihi batas maksimal 1 MB.`;
      setLogoError(msg);
      onNotify(msg);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      try {
        const testPayload = JSON.stringify({
          ...state,
          school: { ...state.school, logoDataUrl: reader.result },
        });
        if (testPayload.length > 4 * 1024 * 1024) {
          const msg = 'Ukuran data terlalu besar untuk penyimpanan lokal browser.';
          setLogoError(msg);
          onNotify(msg);
          return;
        }
        onUpdateSchool({ logoDataUrl: reader.result });
        onNotify('Logo sekolah berhasil diperbarui.');
      } catch {
        const msg = 'Gagal memproses file logo.';
        setLogoError(msg);
        onNotify(msg);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-5 sm:space-y-8">
      <div className="border-b border-slate-200 pb-4 sm:pb-6 dark:border-slate-800">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
          Biodata Sekolah
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
          Satu sumber data identitas sekolah untuk sampul, halaman identitas, header nilai, dan kolom tanda tangan rapor cetak F4 (215 × 330 mm).
        </p>
      </div>

      {/* Section 1: Identitas Sekolah */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700/80 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:p-6 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Identitas Sekolah
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Sesuaikan dengan data pokok pendidikan (Dapodik) sekolah.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <img
              src={school.logoDataUrl || '/assets/aistudio/logo_2479db13.png'}
              alt="Logo sekolah"
              referrerPolicy="no-referrer"
              className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-1 sm:h-12 sm:w-12 dark:border-slate-700"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={handleLogoUpload}
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Unggah Logo
                </button>
                {school.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setLogoError(null);
                      onUpdateSchool({ logoDataUrl: undefined });
                      onNotify('Logo dikembalikan ke bawaan.');
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 whitespace-nowrap shrink-0 dark:border-rose-700/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Logo
                  </button>
                )}
              </div>
              <p
                className={`mt-1.5 text-[11px] ${
                  logoError
                    ? 'font-medium text-rose-600 dark:text-rose-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {logoError ?? 'PNG/JPG, maks. 1 MB'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-x-6 gap-y-4 p-4 sm:gap-y-5 sm:p-6 md:grid-cols-2 lg:grid-cols-3">
          <label className="block md:col-span-2 lg:col-span-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Nama Sekolah
            </span>
            <input
              type="text"
              value={school.namaSekolah}
              onChange={(e) => onUpdateSchool({ namaSekolah: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">NPSN</span>
            <input
              type="text"
              value={school.npsn}
              onChange={(e) => onUpdateSchool({ npsn: e.target.value })}
              className={`${inputClass} font-mono tabular-nums`}
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              NIS / NSS / NDS
            </span>
            <input
              type="text"
              value={school.nisNssNds}
              onChange={(e) => onUpdateSchool({ nisNssNds: e.target.value })}
              className={`${inputClass} font-mono tabular-nums`}
            />
          </label>

          <label className="block md:col-span-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Alamat Sekolah
            </span>
            <input
              type="text"
              value={school.alamat}
              onChange={(e) => onUpdateSchool({ alamat: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Kode Pos
            </span>
            <input
              type="text"
              value={school.kodePos}
              onChange={(e) => onUpdateSchool({ kodePos: e.target.value })}
              className={`${inputClass} font-mono tabular-nums`}
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Kelurahan / Desa
            </span>
            <input
              type="text"
              value={school.kelurahan}
              onChange={(e) => onUpdateSchool({ kelurahan: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Kecamatan
            </span>
            <input
              type="text"
              value={school.kecamatan}
              onChange={(e) => onUpdateSchool({ kecamatan: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Kota / Kabupaten
            </span>
            <input
              type="text"
              value={school.kotaKabupaten}
              onChange={(e) => onUpdateSchool({ kotaKabupaten: e.target.value })}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Provinsi
            </span>
            <input
              type="text"
              value={school.provinsi}
              onChange={(e) => onUpdateSchool({ provinsi: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Telepon
            </span>
            <input
              type="text"
              value={school.telepon}
              onChange={(e) => onUpdateSchool({ telepon: e.target.value })}
              className={`${inputClass} font-mono tabular-nums`}
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Website
            </span>
            <input
              type="text"
              value={school.website}
              onChange={(e) => onUpdateSchool({ website: e.target.value })}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Email</span>
            <input
              type="email"
              value={school.email}
              onChange={(e) => onUpdateSchool({ email: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Program Keahlian{' '}
              <span className="font-normal text-slate-400 dark:text-slate-500">(Default)</span>
            </span>
            <input
              type="text"
              value={school.programKeahlian}
              onChange={(e) => onUpdateSchool({ programKeahlian: e.target.value })}
              className={inputClass}
            />
            <span className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">
              Hanya digunakan sebagai nilai default sekolah.
            </span>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Konsentrasi Keahlian{' '}
              <span className="font-normal text-slate-400 dark:text-slate-500">(Default)</span>
            </span>
            <input
              type="text"
              value={school.konsentrasiKeahlian}
              onChange={(e) => onUpdateSchool({ konsentrasiKeahlian: e.target.value })}
              className={inputClass}
            />
            <span className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">
              Hanya digunakan sebagai nilai default sekolah.
            </span>
          </label>

          <label className="block md:col-span-1 lg:col-span-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Nama Kepala Sekolah
            </span>
            <input
              type="text"
              value={school.namaKepalaSekolah}
              onChange={(e) => onUpdateSchool({ namaKepalaSekolah: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              NIP / NUPTK / NIY Kepala Sekolah
            </span>
            <input
              type="text"
              value={school.nipKepalaSekolah}
              onChange={(e) => onUpdateSchool({ nipKepalaSekolah: e.target.value })}
              placeholder="-"
              className={`${inputClass} font-mono tabular-nums`}
            />
            <span className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">
              Jika dikosongkan atau diisi &ldquo;-&rdquo;, baris NIP dicetak rapi sebagai &ldquo;-&rdquo;.
            </span>
          </label>
        </div>
      </section>

      {/* Section 2: Pengaturan Umum Rapor (Default) */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700/80 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:p-6 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Pengaturan Umum Rapor (Default)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Digunakan otomatis sebagai nilai awal untuk kelas yang belum mengatur Tahun Pelajaran atau Titi Mangsa sendiri. Data kelas dan wali kelas dikelola di menu Manajemen Kelas &amp; Akun.
            </p>
          </div>
          {onApplyTitiMangsaToAllClasses && (
            <button
              type="button"
              onClick={() => setApplyModalOpen(true)}
              disabled={applyingAll || classCount === 0}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-center text-xs font-medium leading-tight text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:whitespace-nowrap sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {applyingAll ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                  Menerapkan...
                </>
              ) : (
                <>
                  <CalendarCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>Terapkan Titi Mangsa ke Semua Kelas</span>
                </>
              )}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-x-6 gap-y-4 p-4 sm:gap-y-5 sm:p-6 md:grid-cols-2 lg:grid-cols-4">
          <label className="block min-w-0">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Tahun Pelajaran Aktif
            </span>
            <input
              type="text"
              value={school.defaultTahunPelajaran ?? ''}
              onChange={(e) => onUpdateSchool({ defaultTahunPelajaran: e.target.value })}
              placeholder="Contoh: 2026/2027"
              className={`${inputClass} tabular-nums`}
            />
          </label>
          <label className="block min-w-0">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Tempat Titi Mangsa Default
            </span>
            <input
              type="text"
              value={school.defaultTempatTitiMangsa ?? ''}
              onChange={(e) => onUpdateSchool({ defaultTempatTitiMangsa: e.target.value })}
              placeholder="Contoh: Cirebon"
              className={inputClass}
            />
          </label>
          <label className="block min-w-0">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Tanggal Titi Mangsa Default
            </span>
            <input
              type="date"
              value={school.defaultTanggalTitiMangsa ?? ''}
              onChange={(e) => onUpdateSchool({ defaultTanggalTitiMangsa: e.target.value })}
              className={`${inputClass} font-mono tabular-nums`}
            />
          </label>
          <div className="flex flex-col justify-end rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 md:rounded-none md:border-0 md:bg-transparent md:px-0 md:py-0 md:pb-2 dark:border-slate-700/80 dark:bg-slate-800/60 md:dark:bg-transparent">
            <span className="text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
              Pratinjau Titi Mangsa
            </span>
            <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
              {resolvedTempat}, {formatDateId(resolvedTanggal)}
            </p>
          </div>
        </div>
      </section>

      <ConfirmModal
        open={applyModalOpen}
        title="Terapkan Titi Mangsa ke Semua Kelas?"
        message={
          resolvedTanggal
            ? `Tempat "${resolvedTempat}" dan tanggal "${formatDateId(resolvedTanggal)}" akan diterapkan ke seluruh ${classCount} rombongan belajar. Anda tetap bisa mengubahnya per kelas bila diperlukan.`
            : `Tempat "${resolvedTempat}" akan diterapkan ke seluruh ${classCount} rombongan belajar. Karena tanggal titi mangsa default belum diisi, tanggal pada masing-masing kelas tidak akan diubah.`
        }
        confirmLabel="Ya, Terapkan"
        onCancel={() => setApplyModalOpen(false)}
        onConfirm={handleConfirmApplyAll}
      />
    </div>
  );
}
