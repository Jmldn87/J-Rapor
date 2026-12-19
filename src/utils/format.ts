import * as XLSX from 'xlsx';
import type { AcademicSemester, ERaporState, Semester, Student } from '../types';
import {
  createEmptySemesterMeta,
  getActiveP5Dimensions,
  PKL_OBJECTIVES,
  resolveSubjectsForSemester,
} from '../data/curriculum';

const ROMAN_MAP: Record<Semester, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
};

const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function toRoman(sem: Semester): string {
  return ROMAN_MAP[sem];
}

export function semesterLabel(sem: Semester): string {
  const parity = sem % 2 === 1 ? 'Ganjil' : 'Genap';
  return `${sem} (${parity})`;
}

export function formatDateId(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (!year || monthIdx < 0 || monthIdx > 11 || !day) return isoDate;
  return `${day} ${BULAN_ID[monthIdx]} ${year}`;
}

export function formatTimeClock(date: Date): string {
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function getGradeCompletion(state: ERaporState, semester: AcademicSemester) {
  const subjects = resolveSubjectsForSemester(semester, state.classSubjects?.[semester]);
  const total = state.students.length * subjects.length;
  if (total === 0) return { filled: 0, total: 0, percent: 0 };
  let filled = 0;
  const semGrades = state.grades[semester] ?? {};
  for (const student of state.students) {
    const sg = semGrades[student.id];
    if (!sg) continue;
    for (const subj of subjects) {
      const entry = sg[subj.code];
      if (entry && entry.nilai !== null && entry.nilai !== undefined && !Number.isNaN(entry.nilai)) {
        filled++;
      }
    }
  }
  return { filled, total, percent: Math.round((filled / total) * 100) };
}

export function getMetaCompletion(state: ERaporState, semester: AcademicSemester) {
  const total = state.students.length;
  if (total === 0) return { filled: 0, total: 0, percent: 0 };
  let filled = 0;
  const semMeta = state.semesterMeta[semester] ?? {};
  for (const student of state.students) {
    const m = semMeta[student.id];
    if (m && (m.ekskul.some((e) => e.nama.trim() !== '') || m.catatanWaliKelas.trim() !== '')) {
      filled++;
    }
  }
  return { filled, total, percent: Math.round((filled / total) * 100) };
}

export function getP5Completion(state: ERaporState, semester: AcademicSemester) {
  const cfg = state.p5Config[semester];
  const activeProjects = (cfg?.projects ?? []).filter(
    (p) => Boolean(p.aktif) && p.judul.trim() !== ''
  );
  if (state.students.length === 0 || activeProjects.length === 0) {
    return { filled: 0, total: 0, percent: 0, activeProjects: activeProjects.length };
  }
  let total = 0;
  let filled = 0;
  for (const proj of activeProjects) {
    const activeDims = getActiveP5Dimensions(proj.activeDimensi);
    total += state.students.length * activeDims.length;
    const map = state.p5Assessments[semester]?.[proj.id] ?? {};
    for (const student of state.students) {
      const a = map[student.id];
      if (!a?.dimensi) continue;
      for (const dim of activeDims) {
        if (a.dimensi[dim.id]) filled++;
      }
    }
  }
  if (total === 0) {
    return { filled: 0, total: 0, percent: 0, activeProjects: activeProjects.length };
  }
  return {
    filled,
    total,
    percent: Math.round((filled / total) * 100),
    activeProjects: activeProjects.length,
  };
}

export function getPklCompletion(state: ERaporState) {
  const total = state.students.length;
  if (total === 0) return { filled: 0, total: 0, percent: 0 };
  let filled = 0;
  for (const student of state.students) {
    const rec = state.pklRecords[student.id];
    if (
      rec &&
      rec.tempatPkl.trim() !== '' &&
      rec.tujuanPembelajaran.every((tp) => tp.skor !== null && !Number.isNaN(tp.skor))
    ) {
      filled++;
    }
  }
  return { filled, total, percent: Math.round((filled / total) * 100) };
}

export function isBioFieldEmpty(value?: string): boolean {
  const trimmed = (value ?? '').trim();
  return trimmed === '' || trimmed === '-';
}

export function getMissingBioFields(s: Student): string[] {
  const missing: string[] = [];
  if (isBioFieldEmpty(s.nisn)) missing.push('NISN');
  if (isBioFieldEmpty(s.tempatLahir) || isBioFieldEmpty(s.tanggalLahir)) {
    missing.push('Tempat/Tgl Lahir');
  }
  if (isBioFieldEmpty(s.alamatSiswa)) missing.push('Alamat');
  if (isBioFieldEmpty(s.namaAyah) || isBioFieldEmpty(s.namaIbu)) {
    missing.push('Nama Orang Tua');
  }
  if (isBioFieldEmpty(s.pekerjaanAyah) || isBioFieldEmpty(s.pekerjaanIbu)) {
    missing.push('Pekerjaan Orang Tua');
  }
  if (isBioFieldEmpty(s.sekolahAsal)) missing.push('Sekolah Asal');
  return missing;
}

export function getBioCompletenessSummary(students: Student[]): {
  total: number;
  completeCount: number;
  incompleteCount: number;
  topMissingLabels: string[];
} {
  const counts = new Map<string, number>();
  let incompleteCount = 0;
  for (const s of students) {
    const missing = getMissingBioFields(s);
    if (missing.length > 0) {
      incompleteCount++;
      for (const field of missing) {
        counts.set(field, (counts.get(field) ?? 0) + 1);
      }
    }
  }
  const topMissingLabels = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([label]) => label);
  return {
    total: students.length,
    completeCount: students.length - incompleteCount,
    incompleteCount,
    topMissingLabels,
  };
}

export type ReportMissingTarget =
  | 'dashboard'
  | 'students'
  | 'grades'
  | 'extracurricular'
  | 'p5'
  | 'pkl';

export interface ReportMissingItem {
  key: string;
  label: string;
  target: ReportMissingTarget;
  linkLabel: string;
}

export function getMissingReportItems(
  state: ERaporState,
  student: Student,
  semester: Semester
): ReportMissingItem[] {
  const items: ReportMissingItem[] = [];
  const setting = state.semesterSettings[semester];
  const isPkl = semester === 6;

  const missingBio = getMissingBioFields(student);
  if (missingBio.length > 0) {
    items.push({
      key: 'bio',
      label: `Biodata wajib belum lengkap (${missingBio.join(', ')})`,
      target: 'students',
      linkLabel: 'Buka Data Induk Siswa',
    });
  }

  if (!setting.tempatTitiMangsa?.trim() || !setting.tanggalTitiMangsa?.trim()) {
    items.push({
      key: 'titimangsa',
      label: 'Titi Mangsa rapor belum lengkap',
      target: 'dashboard',
      linkLabel: 'Atur di Dashboard',
    });
  }

  if (!isPkl) {
    const academicSem = semester as AcademicSemester;
    const subjects = resolveSubjectsForSemester(academicSem, state.classSubjects?.[academicSem]);
    const studentGrades = state.grades[academicSem]?.[student.id] ?? {};
    const missingGradesCount = subjects.filter((subj) => {
      const entry = studentGrades[subj.code];
      return !entry || entry.nilai === null || entry.nilai === undefined || Number.isNaN(entry.nilai);
    }).length;
    if (missingGradesCount > 0) {
      items.push({
        key: 'grades',
        label: `${missingGradesCount}/${subjects.length} nilai mata pelajaran masih kosong`,
        target: 'grades',
        linkLabel: 'Buka Input Nilai Akademik',
      });
    }

    const studentMeta =
      state.semesterMeta[academicSem]?.[student.id] ?? createEmptySemesterMeta();
    const filledEkskul = studentMeta.ekskul.filter((e) => e.nama.trim() !== '');
    if (filledEkskul.length === 0 && !studentMeta.catatanWaliKelas.trim()) {
      items.push({
        key: 'ekskul',
        label: 'Ekstrakurikuler dan Catatan Wali Kelas belum diisi',
        target: 'extracurricular',
        linkLabel: 'Buka Ekskul & Kehadiran',
      });
    } else if (filledEkskul.length === 0) {
      items.push({
        key: 'ekskul',
        label: 'Ekstrakurikuler belum diisi',
        target: 'extracurricular',
        linkLabel: 'Buka Ekskul & Kehadiran',
      });
    } else if (!studentMeta.catatanWaliKelas.trim()) {
      items.push({
        key: 'ekskul',
        label: 'Catatan Wali Kelas belum diisi',
        target: 'extracurricular',
        linkLabel: 'Buka Ekskul & Kehadiran',
      });
    }

    const p5Cfg = state.p5Config[academicSem];
    const activeP5Projects = p5Cfg.projects.filter(
      (p) => Boolean(p.aktif) && p.judul.trim() !== ''
    );
    if (activeP5Projects.length === 0) {
      items.push({
        key: 'p5-projects',
        label: `Belum ada proyek P5 aktif untuk Semester ${toRoman(semester)}`,
        target: 'p5',
        linkLabel: 'Buka Penilaian P5',
      });
    } else {
      let missingP5Dims = 0;
      let totalActiveP5Dims = 0;
      let missingP5Notes = 0;
      for (const proj of activeP5Projects) {
        const assess = state.p5Assessments[academicSem]?.[proj.id]?.[student.id];
        const activeDims = getActiveP5Dimensions(proj.activeDimensi);
        totalActiveP5Dims += activeDims.length;
        for (const dim of activeDims) {
          if (!assess?.dimensi?.[dim.id]) {
            missingP5Dims++;
          }
        }
        if (!assess?.catatanProses?.trim()) {
          missingP5Notes++;
        }
      }
      if (missingP5Dims > 0) {
        items.push({
          key: 'p5-dims',
          label: `${missingP5Dims}/${totalActiveP5Dims} dimensi P5 belum dinilai (${activeP5Projects.length} proyek aktif)`,
          target: 'p5',
          linkLabel: 'Buka Penilaian P5',
        });
      }
      if (missingP5Notes > 0) {
        items.push({
          key: 'p5-notes',
          label: `Catatan proses P5 belum diisi (${missingP5Notes}/${activeP5Projects.length} proyek aktif)`,
          target: 'p5',
          linkLabel: 'Buka Penilaian P5',
        });
      }
    }
  } else {
    const pkl = state.pklRecords[student.id];
    if (!pkl || !pkl.tempatPkl.trim()) {
      items.push({
        key: 'pkl-place',
        label: 'Tempat PKL (DU/DI) belum diisi',
        target: 'pkl',
        linkLabel: 'Buka Rapor PKL',
      });
    }
    const scoresFilled = pkl
      ? pkl.tujuanPembelajaran.filter(
          (tp) => tp.skor !== null && tp.skor !== undefined && !Number.isNaN(tp.skor)
        ).length
      : 0;
    if (scoresFilled < PKL_OBJECTIVES.length) {
      items.push({
        key: 'pkl-scores',
        label: `${PKL_OBJECTIVES.length - scoresFilled}/${PKL_OBJECTIVES.length} tujuan pembelajaran PKL belum dinilai`,
        target: 'pkl',
        linkLabel: 'Buka Rapor PKL',
      });
    }
    const descFilled = pkl
      ? pkl.tujuanPembelajaran.filter((tp) => tp.deskripsi.trim() !== '').length
      : 0;
    if (descFilled < PKL_OBJECTIVES.length) {
      items.push({
        key: 'pkl-desc',
        label: `${PKL_OBJECTIVES.length - descFilled}/${PKL_OBJECTIVES.length} deskripsi tujuan pembelajaran PKL belum diisi`,
        target: 'pkl',
        linkLabel: 'Buka Rapor PKL',
      });
    }
    if (!pkl || !pkl.catatan.trim()) {
      items.push({
        key: 'pkl-note',
        label: 'Catatan selama PKL belum diisi',
        target: 'pkl',
        linkLabel: 'Buka Rapor PKL',
      });
    }
  }

  return items;
}

export function getScoreLabel(nilai: number | null): { text: string; tone: 'emerald' | 'slate' | 'amber' | 'rose' } {
  if (nilai === null || Number.isNaN(nilai)) return { text: '-', tone: 'slate' };
  if (nilai >= 90) return { text: 'Sangat Baik', tone: 'emerald' };
  if (nilai >= 80) return { text: 'Baik', tone: 'emerald' };
  if (nilai >= 70) return { text: 'Cukup', tone: 'amber' };
  return { text: 'Perlu Bimbingan', tone: 'rose' };
}

const STUDENT_EXPORT_HEADERS: { key: keyof Student; label: string; width: number }[] = [
  { key: 'noUrut', label: 'No', width: 6 },
  { key: 'namaLengkap', label: 'Nama Lengkap', width: 26 },
  { key: 'nis', label: 'NIS', width: 14 },
  { key: 'nisn', label: 'NISN', width: 15 },
  { key: 'tempatLahir', label: 'Tempat Lahir', width: 16 },
  { key: 'tanggalLahir', label: 'Tanggal Lahir', width: 14 },
  { key: 'jenisKelamin', label: 'Jenis Kelamin', width: 14 },
  { key: 'agama', label: 'Agama', width: 12 },
  { key: 'statusDalamKeluarga', label: 'Status dalam Keluarga', width: 22 },
  { key: 'anakKe', label: 'Anak Ke', width: 9 },
  { key: 'alamatSiswa', label: 'Alamat Siswa', width: 32 },
  { key: 'teleponSiswa', label: 'No Telepon', width: 16 },
  { key: 'sekolahAsal', label: 'Sekolah Asal', width: 24 },
  { key: 'diterimaDiKelas', label: 'Diterima di Kelas', width: 17 },
  { key: 'diterimaPadaTanggal', label: 'Tanggal Diterima', width: 16 },
  { key: 'namaAyah', label: 'Nama Ayah', width: 22 },
  { key: 'namaIbu', label: 'Nama Ibu', width: 22 },
  { key: 'alamatOrangTua', label: 'Alamat Orang Tua', width: 32 },
  { key: 'teleponOrangTua', label: 'No Telepon Orang Tua', width: 20 },
  { key: 'pekerjaanAyah', label: 'Pekerjaan Ayah', width: 18 },
  { key: 'pekerjaanIbu', label: 'Pekerjaan Ibu', width: 18 },
  { key: 'namaWali', label: 'Nama Wali', width: 22 },
  { key: 'alamatWali', label: 'Alamat Wali', width: 30 },
  { key: 'teleponWali', label: 'No Telepon Wali', width: 18 },
  { key: 'pekerjaanWali', label: 'Pekerjaan Wali', width: 18 },
];

const STUDENT_TEXT_KEYS = new Set<keyof Student>([
  'nis',
  'nisn',
  'teleponSiswa',
  'teleponOrangTua',
  'teleponWali',
  'tanggalLahir',
  'diterimaPadaTanggal',
  'anakKe',
]);

const LEADING_ZERO_CSV_KEYS = new Set<keyof Student>([
  'nis',
  'nisn',
  'teleponSiswa',
  'teleponOrangTua',
  'teleponWali',
]);

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvRows(rows: (string | number)[][], filename: string) {
  const csvContent = '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function writeStudentsWorkbook(
  studentsList: Partial<Student>[],
  format: 'xlsx' | 'csv',
  filename: string
) {
  const headers = STUDENT_EXPORT_HEADERS.map((h) => h.label);

  if (format === 'csv') {
    const dataRows = studentsList.map((s) =>
      STUDENT_EXPORT_HEADERS.map((h) => {
        const raw = s[h.key] ?? '';
        const str = String(raw);
        if (LEADING_ZERO_CSV_KEYS.has(h.key) && str.startsWith('0')) {
          return `'${str}`;
        }
        return raw;
      })
    );
    downloadCsvRows([headers, ...dataRows], filename);
    return;
  }

  const dataRows = studentsList.map((s) =>
    STUDENT_EXPORT_HEADERS.map((h) => s[h.key] ?? '')
  );
  const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
  ws['!cols'] = STUDENT_EXPORT_HEADERS.map((h) => ({ wch: h.width }));

  // Ensure ID, phone, and date columns stay text-formatted so Excel keeps leading zeros
  for (let r = 1; r <= dataRows.length; r++) {
    STUDENT_EXPORT_HEADERS.forEach((h, c) => {
      if (!STUDENT_TEXT_KEYS.has(h.key)) return;
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = ws[addr];
      if (cell) {
        cell.t = 's';
        cell.v = String(cell.v ?? '');
        cell.z = '@';
      }
    });
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Siswa');
  XLSX.writeFile(wb, filename, { bookType: 'xlsx' });
}

function sanitizeFileSlug(value?: string): string {
  if (!value) return 'smk-annahdliyah';
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'smk-annahdliyah';
}

export function exportStudentsToFile(
  students: Student[],
  format: 'xlsx' | 'csv',
  className?: string
) {
  const sorted = students.slice().sort((a, b) => a.noUrut - b.noUrut);
  const filename = `data-siswa-${sanitizeFileSlug(className)}.${format}`;
  writeStudentsWorkbook(sorted, format, filename);
}

export function downloadStudentTemplate(format: 'xlsx' | 'csv', className?: string) {
  const dummyRow: Partial<Student> = {
    noUrut: 1,
    namaLengkap: 'Ahmad Rifqi Maulana',
    nis: '242510001',
    nisn: '0094827161',
    tempatLahir: 'Cirebon',
    tanggalLahir: '2009-05-14',
    jenisKelamin: 'L',
    agama: 'Islam',
    statusDalamKeluarga: 'Anak Kandung',
    anakKe: '1',
    alamatSiswa: 'Jl. Raya Panguragan No. 12, Kab. Cirebon',
    teleponSiswa: '081234567890',
    sekolahAsal: 'SMPN 1 Panguragan',
    diterimaDiKelas: className || 'X DKV',
    diterimaPadaTanggal: '2024-07-15',
    namaAyah: 'H. Sutrisno',
    namaIbu: 'Siti Aminah',
    alamatOrangTua: 'Jl. Raya Panguragan No. 12, Kab. Cirebon',
    teleponOrangTua: '081298765432',
    pekerjaanAyah: 'Wiraswasta',
    pekerjaanIbu: 'Ibu Rumah Tangga',
    namaWali: '',
    alamatWali: '',
    teleponWali: '',
    pekerjaanWali: '',
  };

  const filename = `template-import-siswa.${format}`;
  writeStudentsWorkbook([dummyRow], format, filename);
}

export async function parseStudentsFromFile(file: File, startNoUrut: number): Promise<Student[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheet], { defval: '' });

  const normalizeKey = (k: string) => k.toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanText = (v: string | undefined) => (v ?? '').trim().replace(/^'+/, '');

  const students: Student[] = [];
  rawRows.forEach((raw, idx) => {
    const map: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) {
      map[normalizeKey(k)] = String(v ?? '').trim();
    }
    const nama = cleanText(map['namalengkap'] || map['nama'] || map['namasiswa']);
    if (!nama) return;

    const jkRaw = cleanText(
      map['jeniskelaminlp'] || map['jeniskelamin'] || map['jk'] || 'L'
    ).toUpperCase();
    const jenisKelamin = jkRaw.startsWith('P') || jkRaw.startsWith('W') ? 'P' : 'L';
    const noUrutParsed = Number(cleanText(map['nourut'] || map['no']));

    let tempatLahir = cleanText(map['tempatlahir']);
    let tanggalLahir = cleanText(map['tanggallahir']);
    const combinedTtl = cleanText(
      map['tempattanggallahir'] || map['tempatdanttanggallahir'] || map['ttl']
    );
    if (!tempatLahir && !tanggalLahir && combinedTtl) {
      const commaIdx = combinedTtl.indexOf(',');
      if (commaIdx > -1) {
        tempatLahir = combinedTtl.slice(0, commaIdx).trim();
        tanggalLahir = combinedTtl.slice(commaIdx + 1).trim();
      } else {
        tempatLahir = combinedTtl;
      }
    }

    students.push({
      id: `std-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      noUrut: Number.isFinite(noUrutParsed) && noUrutParsed > 0 ? noUrutParsed : startNoUrut + idx,
      namaLengkap: nama,
      nis: cleanText(map['nis']),
      nisn: cleanText(map['nisn']),
      tempatLahir,
      tanggalLahir,
      jenisKelamin,
      agama: cleanText(map['agama']) || 'Islam',
      statusDalamKeluarga: cleanText(map['statusdalamkeluarga']) || 'Anak Kandung',
      anakKe: cleanText(map['anakke']) || '1',
      alamatSiswa: cleanText(map['alamatsiswa'] || map['alamat']),
      teleponSiswa: cleanText(map['notelepon'] || map['teleponsiswa'] || map['telepon'] || map['nohp']),
      sekolahAsal: cleanText(map['sekolahasal']),
      diterimaDiKelas: cleanText(map['diterimadikelas']) || 'X DKV',
      diterimaPadaTanggal: cleanText(map['tanggalditerima'] || map['diterimapadatanggal']),
      namaAyah: cleanText(map['namaayah']),
      namaIbu: cleanText(map['namaibu']),
      alamatOrangTua: cleanText(map['alamatorangtua'] || map['alamatortu']),
      teleponOrangTua: cleanText(
        map['noteleponorangtua'] || map['teleponorangtua'] || map['teleponortu']
      ),
      pekerjaanAyah: cleanText(map['pekerjaanayah']),
      pekerjaanIbu: cleanText(map['pekerjaanibu']),
      namaWali: cleanText(map['namawali']),
      alamatWali: cleanText(map['alamatwali']),
      teleponWali: cleanText(map['noteleponwali'] || map['teleponwali']),
      pekerjaanWali: cleanText(map['pekerjaanwali']),
    });
  });

  return students;
}

export function createEmptyStudent(nextNoUrut: number): Student {
  return {
    id: `std-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    noUrut: nextNoUrut,
    namaLengkap: '',
    nis: '',
    nisn: '',
    tempatLahir: 'Cirebon',
    tanggalLahir: '',
    jenisKelamin: 'L',
    agama: 'Islam',
    statusDalamKeluarga: 'Anak Kandung',
    anakKe: '1',
    alamatSiswa: '',
    teleponSiswa: '',
    sekolahAsal: '',
    diterimaDiKelas: 'X DKV',
    diterimaPadaTanggal: '',
    namaAyah: '',
    namaIbu: '',
    alamatOrangTua: '',
    teleponOrangTua: '',
    pekerjaanAyah: '',
    pekerjaanIbu: '',
    namaWali: '',
    alamatWali: '',
    teleponWali: '',
    pekerjaanWali: '',
  };
}
