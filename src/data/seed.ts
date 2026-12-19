import type { AcademicSemester, ERaporState, P5Predicate, Student } from '../types';
import {
  createEmptyPklRecord,
  createEmptySemesterMeta,
  generateAcademicDescription,
  generatePklDescription,
  getSubjectsForSemester,
} from './curriculum';

const DEMO_STUDENTS: Student[] = [
  {
    id: 'std-1',
    noUrut: 1,
    namaLengkap: 'Ahmad Rifqi Maulana',
    nis: '2425.10.001',
    nisn: '0094827161',
    tempatLahir: 'Cirebon',
    tanggalLahir: '2009-03-14',
    jenisKelamin: 'L',
    agama: 'Islam',
    statusDalamKeluarga: 'Anak Kandung',
    anakKe: '1',
    alamatSiswa: 'Blok Karanganyar RT 002/RW 001, Desa Panguragan, Kec. Panguragan, Kab. Cirebon',
    teleponSiswa: '085724109811',
    sekolahAsal: 'MTsN 5 Cirebon',
    diterimaDiKelas: 'X DKV',
    diterimaPadaTanggal: '2024-07-15',
    namaAyah: 'Hendra Wijaya',
    namaIbu: 'Siti Aminah',
    alamatOrangTua: 'Blok Karanganyar RT 002/RW 001, Desa Panguragan, Kec. Panguragan, Kab. Cirebon',
    teleponOrangTua: '081324501122',
    pekerjaanAyah: 'Wiraswasta',
    pekerjaanIbu: 'Ibu Rumah Tangga',
    namaWali: '',
    alamatWali: '',
    teleponWali: '',
    pekerjaanWali: '',
  },
  {
    id: 'std-2',
    noUrut: 2,
    namaLengkap: 'Aulia Rahmawati',
    nis: '2425.10.002',
    nisn: '0093184920',
    tempatLahir: 'Cirebon',
    tanggalLahir: '2009-06-22',
    jenisKelamin: 'P',
    agama: 'Islam',
    statusDalamKeluarga: 'Anak Kandung',
    anakKe: '2',
    alamatSiswa: 'Blok Pesantren RT 004/RW 002, Desa Panguragan Kulon, Kec. Panguragan, Kab. Cirebon',
    teleponSiswa: '085861220944',
    sekolahAsal: 'SMPN 1 Panguragan',
    diterimaDiKelas: 'X DKV',
    diterimaPadaTanggal: '2024-07-15',
    namaAyah: 'Abdul Rohman',
    namaIbu: 'Nurhayati',
    alamatOrangTua: 'Blok Pesantren RT 004/RW 002, Desa Panguragan Kulon, Kec. Panguragan, Kab. Cirebon',
    teleponOrangTua: '081221998834',
    pekerjaanAyah: 'Pedagang',
    pekerjaanIbu: 'Guru Honorer',
    namaWali: '',
    alamatWali: '',
    teleponWali: '',
    pekerjaanWali: '',
  },
  {
    id: 'std-3',
    noUrut: 3,
    namaLengkap: 'Fajar Nugroho',
    nis: '2425.10.003',
    nisn: '0089756314',
    tempatLahir: 'Cirebon',
    tanggalLahir: '2008-11-05',
    jenisKelamin: 'L',
    agama: 'Islam',
    statusDalamKeluarga: 'Anak Kandung',
    anakKe: '3',
    alamatSiswa: 'Blok Kebon Baru RT 001/RW 003, Desa Kalianyar, Kec. Panguragan, Kab. Cirebon',
    teleponSiswa: '089652310488',
    sekolahAsal: 'SMPN 2 Panguragan',
    diterimaDiKelas: 'X DKV',
    diterimaPadaTanggal: '2024-07-15',
    namaAyah: 'Slamet Riyadi',
    namaIbu: 'Marni',
    alamatOrangTua: 'Blok Kebon Baru RT 001/RW 003, Desa Kalianyar, Kec. Panguragan, Kab. Cirebon',
    teleponOrangTua: '085224871092',
    pekerjaanAyah: 'Petani',
    pekerjaanIbu: 'Ibu Rumah Tangga',
    namaWali: '',
    alamatWali: '',
    teleponWali: '',
    pekerjaanWali: '',
  },
  {
    id: 'std-4',
    noUrut: 4,
    namaLengkap: 'Nabila Putri Azzahra',
    nis: '2425.10.004',
    nisn: '0095401827',
    tempatLahir: 'Indramayu',
    tanggalLahir: '2009-01-28',
    jenisKelamin: 'P',
    agama: 'Islam',
    statusDalamKeluarga: 'Anak Kandung',
    anakKe: '1',
    alamatSiswa: 'Blok Sawah Lor RT 003/RW 002, Desa Kroya, Kec. Panguragan, Kab. Cirebon',
    teleponSiswa: '087729405519',
    sekolahAsal: 'MTs An-Nahdliyah',
    diterimaDiKelas: 'X DKV',
    diterimaPadaTanggal: '2024-07-15',
    namaAyah: 'Dedi Kusnadi',
    namaIbu: 'Lilis Suryani',
    alamatOrangTua: 'Blok Sawah Lor RT 003/RW 002, Desa Kroya, Kec. Panguragan, Kab. Cirebon',
    teleponOrangTua: '081911450298',
    pekerjaanAyah: 'Karyawan Swasta',
    pekerjaanIbu: 'Penjahit',
    namaWali: '',
    alamatWali: '',
    teleponWali: '',
    pekerjaanWali: '',
  },
  {
    id: 'std-5',
    noUrut: 5,
    namaLengkap: 'Muhammad Rizky Pratama',
    nis: '2425.10.005',
    nisn: '0091267453',
    tempatLahir: 'Cirebon',
    tanggalLahir: '2009-08-19',
    jenisKelamin: 'L',
    agama: 'Islam',
    statusDalamKeluarga: 'Anak Kandung',
    anakKe: '2',
    alamatSiswa: 'Blok Manis RT 005/RW 001, Desa Gujeg, Kec. Panguragan, Kab. Cirebon',
    teleponSiswa: '085624891203',
    sekolahAsal: 'SMPN 1 Arjawinangun',
    diterimaDiKelas: 'X DKV',
    diterimaPadaTanggal: '2024-07-15',
    namaAyah: 'Wahyu Hidayat',
    namaIbu: 'Yulianti',
    alamatOrangTua: 'Blok Manis RT 005/RW 001, Desa Gujeg, Kec. Panguragan, Kab. Cirebon',
    teleponOrangTua: '085314702211',
    pekerjaanAyah: 'Wiraswasta',
    pekerjaanIbu: 'Pedagang',
    namaWali: '',
    alamatWali: '',
    teleponWali: '',
    pekerjaanWali: '',
  },
];

const SEM1_SCORES: Record<string, number[]> = {
  'std-1': [91, 86, 84, 82, 85, 88, 92, 83, 80, 84, 90, 93],
  'std-2': [94, 90, 92, 89, 88, 86, 95, 91, 87, 90, 92, 94],
  'std-3': [82, 78, 76, 80, 77, 89, 81, 74, 72, 78, 80, 84],
  'std-4': [90, 88, 89, 86, 85, 84, 93, 88, 83, 86, 89, 91],
  'std-5': [85, 82, 80, 79, 81, 90, 86, 78, 76, 81, 84, 87],
};

function makeEmptyGrades(): ERaporState['grades'] {
  return { 1: {}, 2: {}, 3: {}, 4: {}, 5: {} };
}

function makeEmptyMeta(): ERaporState['semesterMeta'] {
  return { 1: {}, 2: {}, 3: {}, 4: {}, 5: {} };
}

function makeEmptyP5Config(): ERaporState['p5Config'] {
  const mk = (j1: string, t1: string, d1: string, j2 = '', t2 = '', d2 = '') => ({
    projects: [
      { id: 'p1' as const, judul: j1, tema: t1, deskripsi: d1, aktif: true },
      { id: 'p2' as const, judul: j2, tema: t2, deskripsi: d2, aktif: Boolean(j2) },
    ] as [
      ERaporState['p5Config'][1]['projects'][0],
      ERaporState['p5Config'][1]['projects'][1],
    ],
  });

  return {
    1: mk(
      'Poster Digital Kearifan Lokal Cirebon',
      'Kearifan Lokal',
      'Peserta didik menggali motif budaya dan tradisi lokal Cirebon lalu mengemasnya menjadi media poster kampanye pelestarian budaya yang komunikatif.',
      'Membangun Budaya Kerja & Etika Digital',
      'Kebekerjaan',
      'Projek pengenalan karakter kerja, kedisiplinan, serta etika berkomunikasi di ruang digital bagi calon desainer grafis muda.'
    ),
    2: mk(
      'Kampanye Sekolah Hijau Bebas Sampah Plastik',
      'Gaya Hidup Berkelanjutan',
      'Merancang media infografis dan stiker edukasi pemilahan sampah untuk meningkatkan kesadaran lingkungan warga sekolah.'
    ),
    3: mk(
      'Desain Kemasan Produk UMKM Panguragan',
      'Kewirausahaan',
      'Pendampingan perancangan label dan kemasan kreatif bagi pelaku usaha mikro di sekitar sekolah.'
    ),
    4: mk(
      'Suara Demokrasi di Lingkungan Pelajar',
      'Suara Demokrasi',
      'Memproduksi media sosialisasi pemilihan OSIS yang jujur, inklusif, dan edukatif.'
    ),
    5: mk(
      'Portofolio Digital & Kesiapan Dunia Kerja',
      'Kebekerjaan',
      'Penyusunan identitas diri profesional, CV kreatif, dan katalog karya sebagai bekal memasuki Praktik Kerja Lapangan.'
    ),
  };
}

function makeEmptyP5Assessments(): ERaporState['p5Assessments'] {
  const sems: AcademicSemester[] = [1, 2, 3, 4, 5];
  const out = {} as ERaporState['p5Assessments'];
  for (const s of sems) {
    out[s] = { p1: {}, p2: {} };
  }
  return out;
}

export const DEFAULT_SCHOOL_NAME = 'SMKS An-Nahdliyah';

export function createSeedState(): ERaporState {
  const grades = makeEmptyGrades();
  const sem1Subjects = getSubjectsForSemester(1);
  const sem2Subjects = getSubjectsForSemester(2);

  // Populate Semester 1 (100% complete)
  for (const student of DEMO_STUDENTS) {
    grades[1][student.id] = {};
    const scores = SEM1_SCORES[student.id];
    sem1Subjects.forEach((subj, idx) => {
      const nilai = scores[idx];
      const gen = generateAcademicDescription(subj, nilai);
      grades[1][student.id][subj.code] = { nilai, cp: gen.cp, saran: gen.saran };
    });
  }

  // Populate Semester 2 partially (first 4 subjects)
  for (const student of DEMO_STUDENTS) {
    grades[2][student.id] = {};
    const scores = SEM1_SCORES[student.id];
    sem2Subjects.slice(0, 4).forEach((subj, idx) => {
      const nilai = Math.min(98, scores[idx] + 1);
      const gen = generateAcademicDescription(subj, nilai);
      grades[2][student.id][subj.code] = { nilai, cp: gen.cp, saran: gen.saran };
    });
  }

  // Populate Semester 1 Extracurricular & Attendance
  const semesterMeta = makeEmptyMeta();
  const ekskulSamples: Record<string, { e1: [string, string, string]; e2?: [string, string, string]; abs: [number, number, number]; note: string }> = {
    'std-1': {
      e1: ['Fotografi & Desain', 'Sangat Baik', 'Aktif mendokumentasikan kegiatan sekolah dan membuat poster acara.'],
      e2: ['Pramuka', 'Baik', 'Mengikuti latihan rutin dengan disiplin dan kerja sama baik.'],
      abs: [1, 0, 0],
      note: 'Rifqi menunjukkan kreativitas menonjol pada bidang desain. Pertahankan kedisiplinan dan tingkatkan ketelitian pada mata pelajaran hitungan.',
    },
    'std-2': {
      e1: ['Fotografi & Desain', 'Sangat Baik', 'Menghasilkan karya tata letak yang rapi serta menjadi koordinator tim.'],
      e2: ['ROHIS / Hadroh', 'Sangat Baik', 'Aktif dan santun dalam setiap kegiatan keagamaan sekolah.'],
      abs: [0, 0, 0],
      note: 'Prestasi akademik dan non-akademik sangat membanggakan. Terus jaga semangat belajar serta menjadi teladan bagi teman-teman sekelas.',
    },
    'std-3': {
      e1: ['Futsal', 'Sangat Baik', 'Memiliki stamina baik dan menjunjung sportivitas dalam latihan.'],
      e2: ['Pramuka', 'Baik', 'Berpartisipasi aktif dalam kegiatan kepramukaan.'],
      abs: [2, 1, 1],
      note: 'Fajar memiliki potensi baik pada praktik kejuruan. Tingkatkan kehadiran dan keaktifan bertanya saat pembelajaran di kelas.',
    },
    'std-4': {
      e1: ['Jurnalistik Sekolah', 'Sangat Baik', 'Cakap menyusun artikel dan mendesain majalah dinding sekolah.'],
      e2: ['Pramuka', 'Baik', 'Disiplin serta bertanggung jawab dalam tugas regu.'],
      abs: [0, 1, 0],
      note: 'Nabila tekun dan memiliki kepekaan visual yang baik. Terus asah kemampuan komunikasi dan presentasi karya.',
    },
    'std-5': {
      e1: ['Paskibra', 'Baik', 'Menunjukkan kedisiplinan baris-berbaris dan tanggung jawab tugas.'],
      abs: [1, 1, 0],
      note: 'Rizky berkembang baik selama semester pertama. Perbanyak latihan mandiri pada mata pelajaran Matematika dan Bahasa Inggris.',
    },
  };

  for (const student of DEMO_STUDENTS) {
    const meta = createEmptySemesterMeta();
    const s = ekskulSamples[student.id];
    meta.ekskul[0] = { nama: s.e1[0], predikat: s.e1[1], keterangan: s.e1[2] };
    if (s.e2) {
      meta.ekskul[1] = { nama: s.e2[0], predikat: s.e2[1], keterangan: s.e2[2] };
    }
    meta.kehadiran = { sakit: s.abs[0], izin: s.abs[1], tanpaKeterangan: s.abs[2] };
    meta.catatanWaliKelas = s.note;
    semesterMeta[1][student.id] = meta;
  }

  // Populate Semester 1 P5 Assessments
  const p5Assessments = makeEmptyP5Assessments();
  const p5Samples: Record<string, { d1: P5Predicate[]; c1: string; d2: P5Predicate[]; c2: string }> = {
    'std-1': {
      d1: ['SB', 'BSH', 'SB', 'BSH', 'BSH', 'SB'],
      c1: 'Sangat antusias meriset motif Mega Mendung dan mampu mengolahnya menjadi poster digital yang orisinal.',
      d2: ['BSH', 'BSH', 'BSH', 'BSH', 'BSH', 'BSH'],
      c2: 'Menunjukkan etika komunikasi digital yang sopan serta konsisten menyelesaikan tugas proyek tepat waktu.',
    },
    'std-2': {
      d1: ['SB', 'SB', 'SB', 'SB', 'BSH', 'SB'],
      c1: 'Mampu memimpin diskusi kelompok dengan baik dan menghasilkan konsep poster pelestarian budaya yang matang.',
      d2: ['SB', 'BSH', 'SB', 'SB', 'BSH', 'BSH'],
      c2: 'Sangat teliti, disiplin, dan responsif terhadap masukan guru maupun rekan kelompok.',
    },
    'std-3': {
      d1: ['BSH', 'MB', 'BSH', 'MB', 'MB', 'BSH'],
      c1: 'Mulai berkembang dalam mengungkapkan gagasan riset budaya; berkontribusi baik pada tahap pewarnaan poster.',
      d2: ['BSH', 'BSH', 'BSH', 'MB', 'BSH', 'BSH'],
      c2: 'Perlu terus melatih inisiatif mandiri dalam mengatur jadwal pengerjaan tugas kelompok.',
    },
    'std-4': {
      d1: ['SB', 'BSH', 'BSH', 'SB', 'BSH', 'SB'],
      c1: 'Kreatif dalam merangkai tipografi dan narasi poster sehingga pesan kearifan lokal tersampaikan dengan jelas.',
      d2: ['SB', 'BSH', 'BSH', 'BSH', 'BSH', 'BSH'],
      c2: 'Bertanggung jawab dan aktif menjaga kualitas komunikasi di dalam tim proyek.',
    },
    'std-5': {
      d1: ['BSH', 'BSH', 'BSH', 'BSH', 'MB', 'BSH'],
      c1: 'Mampu menyelesaikan poster sesuai arahan tema dengan komposisi warna yang menarik.',
      d2: ['BSH', 'BSH', 'BSH', 'BSH', 'BSH', 'MB'],
      c2: 'Disiplin mengikuti seluruh tahapan proyek dan mampu bekerja sama dengan anggota tim.',
    },
  };
  const dimKeys = ['beriman', 'berkebinekaan', 'gotong_royong', 'mandiri', 'bernalar_kritis', 'kreatif'];
  for (const student of DEMO_STUDENTS) {
    const ps = p5Samples[student.id];
    const d1: Record<string, P5Predicate> = {};
    const d2: Record<string, P5Predicate> = {};
    dimKeys.forEach((k, i) => {
      d1[k] = ps.d1[i];
      d2[k] = ps.d2[i];
    });
    p5Assessments[1].p1[student.id] = { dimensi: d1, catatanProses: ps.c1 };
    p5Assessments[1].p2[student.id] = { dimensi: d2, catatanProses: ps.c2 };
  }

  // Populate Sample PKL for first 2 students (Semester VI)
  const pklRecords: ERaporState['pklRecords'] = {};
  const pkl1 = createEmptyPklRecord();
  pkl1.tempatPkl = 'Studio Grafis Cipta Karya Cirebon';
  pkl1.alamatPkl = 'Jl. Tuparev No. 48, Kedawung, Kab. Cirebon';
  pkl1.tanggalMulai = '2026-07-13';
  pkl1.tanggalSelesai = '2026-11-14';
  pkl1.namaInstruktur = 'Rudi Hartono, S.Ds.';
  pkl1.namaPembimbing = 'M. Syamsul Maarif, S.Kom.';
  pkl1.tujuanPembelajaran = [
    { skor: 92, deskripsi: generatePklDescription(0, 92) },
    { skor: 90, deskripsi: generatePklDescription(1, 90) },
    { skor: 94, deskripsi: generatePklDescription(2, 94) },
    { skor: 88, deskripsi: generatePklDescription(3, 88) },
  ];
  pkl1.kehadiran = { sakit: 1, izin: 0, tanpaKeterangan: 0 };
  pkl1.catatan = 'Peserta didik cepat beradaptasi dengan alur kerja studio, cekatan membantu layout media promosi, dan sopan terhadap klien.';
  pklRecords['std-1'] = pkl1;

  const pkl2 = createEmptyPklRecord();
  pkl2.tempatPkl = 'Percetakan & Digital Printing Mitra Media';
  pkl2.alamatPkl = 'Jl. Pahlawan No. 19, Arjawinangun, Kab. Cirebon';
  pkl2.tanggalMulai = '2026-07-13';
  pkl2.tanggalSelesai = '2026-11-14';
  pkl2.namaInstruktur = 'Dian Permata Sari';
  pkl2.namaPembimbing = 'M. Syamsul Maarif, S.Kom.';
  pkl2.tujuanPembelajaran = [
    { skor: 95, deskripsi: generatePklDescription(0, 95) },
    { skor: 93, deskripsi: generatePklDescription(1, 93) },
    { skor: 91, deskripsi: generatePklDescription(2, 91) },
    { skor: 90, deskripsi: generatePklDescription(3, 90) },
  ];
  pkl2.kehadiran = { sakit: 0, izin: 0, tanpaKeterangan: 0 };
  pkl2.catatan = 'Kinerja sangat memuaskan dalam pengecekan file pracetak, pelayanan pelanggan, serta kedisiplinan jam kerja.';
  pklRecords['std-2'] = pkl2;

  return {
    version: 1,
    activeSemester: 1,
    school: {
      namaSekolah: DEFAULT_SCHOOL_NAME,
      npsn: '69770350',
      nisNssNds: '342021342021727000',
      alamat: 'Jl. Makam Santri No. 6',
      kodePos: '45163',
      telepon: '08122177914',
      kelurahan: 'Panguragan Kulon',
      kecamatan: 'Panguragan',
      kotaKabupaten: 'Kab. Cirebon',
      provinsi: 'Jawa Barat',
      website: 'https://smknuannahdliyahblog.wordpress.com',
      email: 'smkannahdliyah@gmail.com',
      namaKepalaSekolah: 'H. Ahmad Fauzi, S.Pd.I., M.Pd.',
      nipKepalaSekolah: '-',
      programKeahlian: 'Desain Komunikasi Visual',
      konsentrasiKeahlian: 'Desain Komunikasi Visual',
      defaultTahunPelajaran: '2026/2027',
      defaultTempatTitiMangsa: 'Cirebon',
    },
    semesterSettings: {
      1: {
        semester: 1,
        tahunPelajaran: '2024/2025',
        kelas: 'X DKV',
        fase: 'E',
        namaWaliKelas: 'M. Syamsul Maarif, S.Kom.',
        nipWaliKelas: '-',
        tempatTitiMangsa: 'Cirebon',
        tanggalTitiMangsa: '2024-12-20',
      },
      2: {
        semester: 2,
        tahunPelajaran: '2024/2025',
        kelas: 'X DKV',
        fase: 'E',
        namaWaliKelas: 'M. Syamsul Maarif, S.Kom.',
        nipWaliKelas: '-',
        tempatTitiMangsa: 'Cirebon',
        tanggalTitiMangsa: '2025-06-20',
      },
      3: {
        semester: 3,
        tahunPelajaran: '2025/2026',
        kelas: 'XI DKV',
        fase: 'F',
        namaWaliKelas: 'Siti Rahmah, S.Pd.',
        nipWaliKelas: '-',
        tempatTitiMangsa: 'Cirebon',
        tanggalTitiMangsa: '2025-12-19',
      },
      4: {
        semester: 4,
        tahunPelajaran: '2025/2026',
        kelas: 'XI DKV',
        fase: 'F',
        namaWaliKelas: 'Siti Rahmah, S.Pd.',
        nipWaliKelas: '-',
        tempatTitiMangsa: 'Cirebon',
        tanggalTitiMangsa: '2026-06-19',
      },
      5: {
        semester: 5,
        tahunPelajaran: '2026/2027',
        kelas: 'XII DKV',
        fase: 'F',
        namaWaliKelas: 'M. Syamsul Maarif, S.Kom.',
        nipWaliKelas: '-',
        tempatTitiMangsa: 'Cirebon',
        tanggalTitiMangsa: '2026-12-18',
      },
      6: {
        semester: 6,
        tahunPelajaran: '2026/2027',
        kelas: 'XII DKV',
        fase: 'F',
        namaWaliKelas: 'M. Syamsul Maarif, S.Kom.',
        nipWaliKelas: '-',
        tempatTitiMangsa: 'Cirebon',
        tanggalTitiMangsa: '2027-05-07',
      },
    },
    students: DEMO_STUDENTS,
    grades,
    semesterMeta,
    p5Config: makeEmptyP5Config(),
    p5Assessments,
    pklRecords,
  };
}
