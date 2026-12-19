import type { AcademicSemester, PklRecord, StudentSemesterMeta, SubjectDefinition } from '../types';

export const SUBJECT_GROUPS = {
  A: 'Kelompok Mata Pelajaran Umum',
  B: 'Kelompok Mata Pelajaran Kejuruan',
} as const;

const FASE_E_SUBJECTS: SubjectDefinition[] = [
  {
    code: 'PABP',
    name: 'Pendidikan Agama dan Budi Pekerti',
    shortName: 'PABP',
    group: 'A',
    cpCore: 'memahami nilai-nilai keimanan, ibadah, serta mengamalkan akhlak mulia dalam kehidupan sehari-hari',
    cpImprove: 'penerapan adab dan pemahaman dalil-dalil pokok secara konsisten',
  },
  {
    code: 'PP',
    name: 'Pendidikan Pancasila',
    shortName: 'Pendidikan Pancasila',
    group: 'A',
    cpCore: 'menganalisis nilai-nilai Pancasila, UUD NRI Tahun 1945, serta menunjukkan sikap kebinekaan dalam lingkungan sekolah',
    cpImprove: 'penguatan penalaran kritis terhadap isu kewarganegaraan kontemporer',
  },
  {
    code: 'BIND',
    name: 'Bahasa Indonesia',
    shortName: 'Bahasa Indonesia',
    group: 'A',
    cpCore: 'menyimak, mengevaluasi, serta menyajikan gagasan melalui teks laporan hasil observasi, anekdot, dan negosiasi',
    cpImprove: 'ketepatan struktur kalimat efektif dan penyuntingan ejaan baku',
  },
  {
    code: 'MULOK_BD',
    name: 'Muatan Lokal Bahasa Daerah',
    shortName: 'Mulok Bahasa Daerah',
    group: 'A',
    cpCore: 'menggunakan ragam bahasa daerah Cirebon sesuai unggah-ungguh serta mengapresiasi karya sastra lokal',
    cpImprove: 'pembiasaan kosakata bahasa halus (bebasan) dalam percakapan formal',
  },
  {
    code: 'SEJ',
    name: 'Sejarah',
    shortName: 'Sejarah',
    group: 'A',
    cpCore: 'memahami konsep dasar ilmu sejarah serta keterkaitan peristiwa sejarah nasional dengan perkembangan masa kini',
    cpImprove: 'analisis kronologis dan penarikan kesimpulan berbasis sumber sejarah',
  },
  {
    code: 'PJOK',
    name: 'Pendidikan Jasmani, Olahraga, dan Kesehatan',
    shortName: 'PJOK',
    group: 'A',
    cpCore: 'mempraktikkan keterampilan gerak permainan, kebugaran jasmani, serta menerapkan pola hidup sehat',
    cpImprove: 'konsistensi daya tahan fisik dan koordinasi teknik dasar olahraga',
  },
  {
    code: 'SENI',
    name: 'Seni Rupa',
    shortName: 'Seni Rupa',
    group: 'A',
    cpCore: 'mengidentifikasi unsur dan prinsip seni rupa serta menciptakan karya dua dimensi yang ekspresif',
    cpImprove: 'eksplorasi komposisi warna, proporsi, dan kerapian penyelesaian karya',
  },
  {
    code: 'BING',
    name: 'Bahasa Inggris',
    shortName: 'Bahasa Inggris',
    group: 'B',
    cpCore: 'memahami dan memproduksi teks deskriptif, rekon, serta prosedur sederhana secara lisan maupun tertulis',
    cpImprove: 'penguasaan kosakata fungsional dan kelancaran berbicara',
  },
  {
    code: 'MTK',
    name: 'Matematika',
    shortName: 'Matematika',
    group: 'B',
    cpCore: 'menyelesaikan persoalan eksponen, barisan dan deret, sistem persamaan linear, serta fungsi kuadrat',
    cpImprove: 'ketelitian langkah perhitungan dan pemodelan soal cerita',
  },
  {
    code: 'IPAS',
    name: 'Projek IPAS',
    shortName: 'Projek IPAS',
    group: 'B',
    cpCore: 'menjelaskan fenomena alam dan sosial secara ilmiah serta merancang penyelidikan proyek sederhana',
    cpImprove: 'penyajian data pengamatan dan penarikan simpulan berbasis bukti',
  },
  {
    code: 'INF',
    name: 'Informatika',
    shortName: 'Informatika',
    group: 'B',
    cpCore: 'menerapkan berpikir komputasional, literasi digital, serta pengolahan data dan presentasi secara efektif',
    cpImprove: 'efisiensi pemecahan masalah algoritmik dan pemanfaatan perangkat lunak',
  },
  {
    code: 'DDPK',
    name: 'Dasar-Dasar Program Keahlian',
    shortName: 'DDPK',
    group: 'B',
    cpCore: 'memahami profil industri DKV, prinsip dasar desain, tipografi, sketsa, serta pengoperasian dasar perangkat lunak grafis',
    cpImprove: 'ketepatan teknik sketsa manual dan penguasaan alat dasar desain vektor',
  },
];

const FASE_F_34_SUBJECTS: SubjectDefinition[] = [
  {
    code: 'PABP',
    name: 'Pendidikan Agama dan Budi Pekerti',
    shortName: 'PABP',
    group: 'A',
    cpCore: 'mengamalkan ajaran Islam moderat, etika bermasyarakat, serta memahami sejarah peradaban Islam',
    cpImprove: 'pendalaman telaah hukum fikih muamalah dan keteladanan sikap sehari-hari',
  },
  {
    code: 'PP',
    name: 'Pendidikan Pancasila',
    shortName: 'Pendidikan Pancasila',
    group: 'A',
    cpCore: 'mengkaji ideologi Pancasila, demokrasi konstitusional, serta peran aktif warga negara dalam menjaga persatuan',
    cpImprove: 'penyampaian argumen berbasis konstitusi dalam diskusi kelas',
  },
  {
    code: 'PBP',
    name: 'Pembelajaran Berbasis Projek',
    shortName: 'PBP',
    group: 'A',
    cpCore: 'merencanakan, melaksanakan, dan mengevaluasi proyek terpadu secara kolaboratif dan bertanggung jawab',
    cpImprove: 'manajemen waktu pengerjaan dan dokumentasi progres proyek',
  },
  {
    code: 'BIND',
    name: 'Bahasa Indonesia',
    shortName: 'Bahasa Indonesia',
    group: 'A',
    cpCore: 'menyusun teks argumentasi, proposal, karya ilmiah sederhana, serta mengapresiasi karya sastra Indonesia',
    cpImprove: 'kedalaman argumen, keterpaduan paragraf, dan tata tulis ilmiah',
  },
  {
    code: 'MULOK_BD',
    name: 'Muatan Lokal Bahasa Daerah',
    shortName: 'Mulok Bahasa Daerah',
    group: 'A',
    cpCore: 'memproduksi teks komunikasi dan presentasi sederhana menggunakan bahasa daerah Cirebon secara santun',
    cpImprove: 'ketepatan pelafalan dan penerapan ragam bahasa bebasan',
  },
  {
    code: 'MULOK_PD',
    name: 'Muatan Lokal Potensi Daerah',
    shortName: 'Mulok Potensi Daerah',
    group: 'A',
    cpCore: 'mengidentifikasi potensi budaya, seni batik, dan ekonomi kreatif Cirebon untuk pengembangan karya lokal',
    cpImprove: 'riset lapangan dan pengemasan gagasan promosi produk unggulan daerah',
  },
  {
    code: 'SEJ',
    name: 'Sejarah',
    shortName: 'Sejarah',
    group: 'A',
    cpCore: 'menganalisis pergerakan nasional, perjuangan kemerdekaan Indonesia, serta relevansinya bagi generasi muda',
    cpImprove: 'keterkaitan analisis sebab-akibat antar peristiwa sejarah',
  },
  {
    code: 'PJOK',
    name: 'Pendidikan Jasmani, Olahraga, dan Kesehatan',
    shortName: 'PJOK',
    group: 'A',
    cpCore: 'merancang strategi permainan olahraga beregu serta menjaga kebugaran jasmani dan kesehatan reproduksi',
    cpImprove: 'konsistensi performa fisik dan sportivitas dalam praktik lapangan',
  },
  {
    code: 'BING',
    name: 'Bahasa Inggris',
    shortName: 'Bahasa Inggris',
    group: 'B',
    cpCore: 'berkomunikasi dalam konteks kejuruan menggunakan teks eksposisi analitis, korespondensi, dan presentasi',
    cpImprove: 'ketepatan tata bahasa dan kepercayaan diri saat presentasi lisan',
  },
  {
    code: 'MTK',
    name: 'Matematika',
    shortName: 'Matematika',
    group: 'B',
    cpCore: 'menerapkan konsep matriks, transformasi geometri, statistika, serta peluang dalam penyelesaian masalah',
    cpImprove: 'ketelitian komputasi dan interpretasi data statistik',
  },
  {
    code: 'KIK',
    name: 'Kreativitas, Inovasi, dan Kewirausahaan',
    shortName: 'KIK',
    group: 'B',
    cpCore: 'menyusun peluang usaha kreatif, merancang prototipe produk/jasa, serta menghitung estimasi biaya produksi',
    cpImprove: 'analisis segmentasi pasar dan strategi pemasaran digital',
  },
  {
    code: 'DKV1',
    name: 'Desain Komunikasi Visual (DKV-1)',
    shortName: 'DKV-1',
    group: 'B',
    cpCore: 'menerapkan prinsip desain brief, ilustrasi digital, pengolahan gambar raster/vektor, dan tata letak publikasi',
    cpImprove: 'ketajaman konsep visual, hierarki tipografi, dan ketepatan pracetak',
  },
];

const FASE_F_5_SUBJECTS: SubjectDefinition[] = [
  {
    code: 'PABP',
    name: 'Pendidikan Agama dan Budi Pekerti',
    shortName: 'PABP',
    group: 'A',
    cpCore: 'memantapkan karakter religius, etika profesi islami, serta memahami prinsip hukum keluarga dan waris',
    cpImprove: 'konsistensi penerapan nilai kejujuran dan tanggung jawab kerja',
  },
  {
    code: 'PP',
    name: 'Pendidikan Pancasila',
    shortName: 'Pendidikan Pancasila',
    group: 'A',
    cpCore: 'menganalisis dinamika sistem pemerintahan, hak dan kewajiban warga negara, serta kesiapan hidup bermasyarakat',
    cpImprove: 'partisipasi aktif dalam menelaah studi kasus kebijakan publik',
  },
  {
    code: 'PBP',
    name: 'Pembelajaran Berbasis Projek',
    shortName: 'PBP',
    group: 'A',
    cpCore: 'menghasilkan karya proyek kolaboratif siap guna dengan standar mutu, jadwal, dan presentasi profesional',
    cpImprove: 'ketepatan evaluasi mutu hasil akhir dan komunikasi tim',
  },
  {
    code: 'BIND',
    name: 'Bahasa Indonesia',
    shortName: 'Bahasa Indonesia',
    group: 'A',
    cpCore: 'menulis surat lamaran pekerjaan, editorial, laporan kegiatan, serta menyampaikan gagasan secara persuasif',
    cpImprove: 'kerapian struktur penulisan formal dan kelugasan penyampaian',
  },
  {
    code: 'MULOK_BD',
    name: 'Muatan Lokal Bahasa Daerah',
    shortName: 'Mulok Bahasa Daerah',
    group: 'A',
    cpCore: 'melestarikan penggunaan bahasa daerah Cirebon dalam konteks sosial, budaya, dan media komunikasi kreatif',
    cpImprove: 'kefasihan penyusunan naskah bertema kearifan lokal',
  },
  {
    code: 'MULOK_PD',
    name: 'Muatan Lokal Potensi Daerah',
    shortName: 'Mulok Potensi Daerah',
    group: 'A',
    cpCore: 'mengemas produk dan promosi kreatif berbasis potensi lokal Cirebon agar memiliki daya saing pasar',
    cpImprove: 'penguatan nilai jual dan dokumentasi strategi promosi daerah',
  },
  {
    code: 'BING',
    name: 'Bahasa Inggris',
    shortName: 'Bahasa Inggris',
    group: 'B',
    cpCore: 'menyiapkan portofolio, surat lamaran, wawancara kerja sederhana, serta memahami teks teknis kejuruan',
    cpImprove: 'kelancaran respons lisan dan ketepatan istilah profesional',
  },
  {
    code: 'MTK',
    name: 'Matematika',
    shortName: 'Matematika',
    group: 'B',
    cpCore: 'menyelesaikan masalah logika matematika, limit/kalkulus dasar, dan pemodelan matematis terapan SMK',
    cpImprove: 'kecepatan dan akurasi penyelesaian soal penalaran numerik',
  },
  {
    code: 'KIK',
    name: 'Kreativitas, Inovasi, dan Kewirausahaan',
    shortName: 'KIK',
    group: 'B',
    cpCore: 'mengelola produksi massal/jasa kreatif, pemasaran produk, serta menyusun laporan keuangan usaha sederhana',
    cpImprove: 'optimalisasi strategi promosi dan evaluasi keberlanjutan usaha',
  },
  {
    code: 'DKV2',
    name: 'Desain Komunikasi Visual (DKV-2)',
    shortName: 'DKV-2',
    group: 'B',
    cpCore: 'memproduksi karya desain komunikasi visual terpadu (branding, kemasan, fotografi, atau videografi) sesuai standar industri',
    cpImprove: 'penyempurnaan detail teknis, konsistensi identitas visual, dan ketepatan tenggat',
  },
];

export function getSubjectsForSemester(semester: AcademicSemester): SubjectDefinition[] {
  if (semester === 1 || semester === 2) return FASE_E_SUBJECTS;
  if (semester === 3 || semester === 4) return FASE_F_34_SUBJECTS;
  return FASE_F_5_SUBJECTS;
}

export function resolveSubjectsForSemester(
  semester: AcademicSemester,
  customSubjects?: SubjectDefinition[]
): SubjectDefinition[] {
  if (Array.isArray(customSubjects) && customSubjects.length > 0) {
    return customSubjects;
  }
  return getSubjectsForSemester(semester);
}

export function generateSubjectCode(name: string, existingCodes: string[]): string {
  const existingSet = new Set(existingCodes.map((c) => c.toUpperCase()));
  const words = name
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let base = '';
  if (words.length === 1) {
    base = words[0].slice(0, 8);
  } else {
    base = words
      .filter((w) => !['DAN', 'DI', 'KE', 'DARI', 'YANG'].includes(w))
      .map((w) => w[0])
      .join('')
      .slice(0, 8);
    if (base.length < 2) {
      base = words.join('').slice(0, 8);
    }
  }
  if (!base) base = 'MAPEL';

  let candidate = base;
  let counter = 2;
  while (existingSet.has(candidate)) {
    candidate = `${base}_${counter}`;
    counter++;
  }
  return candidate;
}

export interface P5Dimension {
  id: string;
  label: string;
  subLabel: string;
}

export const P5_DIMENSIONS: P5Dimension[] = [
  {
    id: 'beriman',
    label: 'Beriman, Bertakwa kepada Tuhan YME, dan Berakhlak Mulia',
    subLabel: 'Akhlak beragama, pribadi, dan kepada sesama',
  },
  {
    id: 'berkebinekaan',
    label: 'Berkebinekaan Global',
    subLabel: 'Mengenal dan menghargai budaya serta komunikasi antarbudaya',
  },
  {
    id: 'gotong_royong',
    label: 'Bergotong Royong',
    subLabel: 'Kolaborasi, kepedulian, dan berbagi dalam tim proyek',
  },
  {
    id: 'mandiri',
    label: 'Mandiri',
    subLabel: 'Pemahaman diri, regulasi diri, dan inisiatif kerja',
  },
  {
    id: 'bernalar_kritis',
    label: 'Bernalar Kritis',
    subLabel: 'Memperoleh, memproses informasi, dan merefleksi pemikiran',
  },
  {
    id: 'kreatif',
    label: 'Kreatif',
    subLabel: 'Menghasilkan gagasan dan karya yang orisinal',
  },
];

export function getActiveP5Dimensions(activeDimensi?: string[]): P5Dimension[] {
  if (!activeDimensi || activeDimensi.length === 0) {
    return P5_DIMENSIONS;
  }
  const activeSet = new Set(activeDimensi);
  const filtered = P5_DIMENSIONS.filter((d) => activeSet.has(d.id));
  return filtered.length > 0 ? filtered : P5_DIMENSIONS;
}

export const P5_PREDICATE_INFO = {
  BB: { label: 'BB', title: 'Belum Berkembang', desc: 'Peserta didik masih membutuhkan bimbingan dalam mengembangkan kemampuan.' },
  MB: { label: 'MB', title: 'Mulai Berkembang', desc: 'Peserta didik mulai mengembangkan kemampuan namun masih belum ajek.' },
  BSH: { label: 'BSH', title: 'Berkembang Sesuai Harapan', desc: 'Peserta didik telah mengembangkan kemampuan hingga berada dalam tahap ajek.' },
  SB: { label: 'SB', title: 'Sangat Berkembang', desc: 'Peserta didik mengembangkan kemampuannya melampaui harapan.' },
} as const;

export const PKL_OBJECTIVES = [
  {
    index: 0,
    title: 'Menerapkan Soft Skill yang dibutuhkan dalam dunia kerja (tempat PKL).',
    core: 'sikap disiplin, komunikasi kerja, etika profesi, kerja sama tim, dan tanggung jawab di lingkungan dunia kerja',
  },
  {
    index: 1,
    title: 'Menerapkan norma, POS, dan K3LH yang ada pada dunia kerja (tempat PKL).',
    core: 'kepatuhan terhadap tata tertib perusahaan, prosedur operasional standar (POS), serta prinsip keselamatan dan kesehatan kerja (K3LH)',
  },
  {
    index: 2,
    title: 'Menerapkan kompetensi teknis yang sudah dipelajari di sekolah dan/atau dipelajari pada dunia kerja (tempat PKL).',
    core: 'pelaksanaan pekerjaan teknis desain komunikasi visual menggunakan perangkat dan standar mutu yang berlaku di tempat PKL',
  },
  {
    index: 3,
    title: 'Memahami alur bisnis dunia kerja (tempat PKL).',
    core: 'pemahaman alur penerimaan pesanan, proses produksi, pelayanan pelanggan, hingga pengelolaan operasional usaha di tempat PKL',
  },
] as const;

export const EKSKUL_SUGGESTIONS = [
  'Pramuka',
  'Paskibra',
  'ROHIS / Hadroh',
  'Fotografi & Desain',
  'Futsal',
  'Palang Merah Remaja (PMR)',
  'Pencak Silat',
  'Jurnalistik Sekolah',
];

export function generateAcademicDescription(
  subject: SubjectDefinition,
  nilai: number
): { cp: string; saran: string; predikat: string } {
  if (nilai >= 90) {
    return {
      predikat: 'Sangat Baik',
      cp: `Menunjukkan penguasaan sangat baik dalam ${subject.cpCore}.`,
      saran: `Pertahankan capaian yang sangat baik ini dan terus kembangkan kemandirian serta pendalaman pada ${subject.cpImprove}.`,
    };
  }
  if (nilai >= 80) {
    return {
      predikat: 'Baik',
      cp: `Menunjukkan penguasaan baik dalam ${subject.cpCore}.`,
      saran: `Perlu penguatan lanjutan pada ${subject.cpImprove} agar hasil belajar semakin optimal.`,
    };
  }
  if (nilai >= 70) {
    return {
      predikat: 'Cukup',
      cp: `Menunjukkan penguasaan cukup dalam ${subject.cpCore}.`,
      saran: `Dianjurkan menambah latihan terstruktur dan ketekunan khususnya pada ${subject.cpImprove}.`,
    };
  }
  return {
    predikat: 'Perlu Bimbingan',
    cp: `Masih memerlukan bimbingan dalam ${subject.cpCore}.`,
    saran: `Perlu pendampingan intensif dari guru dan orang tua untuk meningkatkan ${subject.cpImprove}.`,
  };
}

export function generatePklDescription(objectiveIndex: number, skor: number): string {
  const obj = PKL_OBJECTIVES[objectiveIndex];
  if (!obj) return '';
  if (skor >= 90) {
    return `Peserta didik sangat baik dan konsisten dalam menunjukkan ${obj.core} tanpa memerlukan pengawasan ketat.`;
  }
  if (skor >= 80) {
    return `Peserta didik baik dalam menerapkan ${obj.core} sesuai arahan instruktur dunia kerja.`;
  }
  if (skor >= 70) {
    return `Peserta didik cukup mampu menerapkan ${obj.core}, namun masih perlu meningkatkan ketelitian dan inisiatif.`;
  }
  return `Peserta didik masih memerlukan bimbingan berkelanjutan dalam menerapkan ${obj.core}.`;
}

export function createEmptySemesterMeta(): StudentSemesterMeta {
  return {
    ekskul: [
      { nama: '', predikat: '', keterangan: '' },
      { nama: '', predikat: '', keterangan: '' },
      { nama: '', predikat: '', keterangan: '' },
    ],
    kehadiran: { sakit: 0, izin: 0, tanpaKeterangan: 0 },
    catatanWaliKelas: '',
  };
}

export function createEmptyPklRecord(): PklRecord {
  return {
    tempatPkl: '',
    alamatPkl: '',
    tanggalMulai: '',
    tanggalSelesai: '',
    namaInstruktur: '',
    namaPembimbing: '',
    tujuanPembelajaran: [
      { skor: null, deskripsi: '' },
      { skor: null, deskripsi: '' },
      { skor: null, deskripsi: '' },
      { skor: null, deskripsi: '' },
    ],
    kehadiran: { sakit: 0, izin: 0, tanpaKeterangan: 0 },
    catatan: '',
  };
}
