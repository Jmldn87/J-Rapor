export type Semester = 1 | 2 | 3 | 4 | 5 | 6;
export type AcademicSemester = 1 | 2 | 3 | 4 | 5;
export type Fase = 'E' | 'F';
export type Gender = 'L' | 'P';
export type P5Predicate = 'BB' | 'MB' | 'BSH' | 'SB' | '';
export type UserRole = 'admin' | 'wali_kelas';
export type GradeLevel = 10 | 11 | 12;

export type NavSection =
  | 'dashboard'
  | 'school'
  | 'students'
  | 'grades'
  | 'extracurricular'
  | 'p5'
  | 'pkl'
  | 'print'
  | 'classes_users';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  nip: string;
  role: UserRole;
  assignedClassId: string | null;
  isActive: boolean;
}

export interface ClassRoom {
  id: string;
  name: string;
  gradeLevel: GradeLevel;
  fase: Fase;
  academicYear: string;
  activeSemester: Semester;
  waliKelasUid: string | null;
  waliKelasName: string;
  waliKelasNip: string;
  titiMangsaTempat: string;
  titiMangsaTanggal: string; // YYYY-MM-DD
  programKeahlian?: string;
  konsentrasiKeahlian?: string;
}

export interface ClassProgressSummary {
  classRoom: ClassRoom;
  studentCount: number;
  maleCount: number;
  femaleCount: number;
  completionPercent: number;
  completionDetail: string;
  ekskulPercent?: number;
  p5Percent?: number | null;
  pklPercent?: number | null;
  isKelasXII?: boolean;
}

export interface SchoolProfile {
  namaSekolah: string;
  npsn: string;
  nisNssNds: string;
  alamat: string;
  kodePos: string;
  telepon: string;
  kelurahan: string;
  kecamatan: string;
  kotaKabupaten: string;
  provinsi: string;
  website: string;
  email: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  programKeahlian: string;
  konsentrasiKeahlian: string;
  logoDataUrl?: string;
  defaultTahunPelajaran?: string;
  defaultTempatTitiMangsa?: string;
  defaultTanggalTitiMangsa?: string;
}

export interface SemesterSetting {
  semester: Semester;
  tahunPelajaran: string;
  kelas: string;
  fase: Fase;
  namaWaliKelas: string;
  nipWaliKelas: string;
  tempatTitiMangsa: string;
  tanggalTitiMangsa: string; // YYYY-MM-DD
  programKeahlian?: string;
  konsentrasiKeahlian?: string;
}

export interface Student {
  id: string;
  classId?: string;
  noUrut: number;
  namaLengkap: string;
  nis: string;
  nisn: string;
  tempatLahir: string;
  tanggalLahir: string; // YYYY-MM-DD
  jenisKelamin: Gender;
  agama: string;
  statusDalamKeluarga: string;
  anakKe: string;
  alamatSiswa: string;
  teleponSiswa: string;
  sekolahAsal: string;
  diterimaDiKelas: string;
  diterimaPadaTanggal: string; // YYYY-MM-DD
  namaAyah: string;
  namaIbu: string;
  alamatOrangTua: string;
  teleponOrangTua: string;
  pekerjaanAyah: string;
  pekerjaanIbu: string;
  namaWali: string;
  alamatWali: string;
  teleponWali: string;
  pekerjaanWali: string;
}

export interface SubjectDefinition {
  code: string;
  name: string;
  shortName: string;
  group: 'A' | 'B';
  cpCore: string;
  cpImprove: string;
}

export interface GradeEntry {
  nilai: number | null;
  cp: string;
  saran: string;
}

export interface ExtracurricularItem {
  nama: string;
  predikat: string;
  keterangan: string;
}

export interface AttendanceRecord {
  sakit: number;
  izin: number;
  tanpaKeterangan: number;
}

export interface StudentSemesterMeta {
  ekskul: [ExtracurricularItem, ExtracurricularItem, ExtracurricularItem];
  kehadiran: AttendanceRecord;
  catatanWaliKelas: string;
}

export interface P5ProjectConfig {
  id: 'p1' | 'p2';
  judul: string;
  tema: string;
  deskripsi: string;
  aktif: boolean;
  activeDimensi?: string[];
}

export interface P5SemesterConfig {
  projects: [P5ProjectConfig, P5ProjectConfig];
}

export interface P5StudentAssessment {
  dimensi: Record<string, P5Predicate>;
  catatanProses: string;
}

export interface PklObjectiveScore {
  skor: number | null;
  deskripsi: string;
}

export interface PklRecord {
  tempatPkl: string;
  alamatPkl: string;
  tanggalMulai: string; // YYYY-MM-DD
  tanggalSelesai: string; // YYYY-MM-DD
  namaInstruktur: string;
  namaPembimbing: string;
  tujuanPembelajaran: [
    PklObjectiveScore,
    PklObjectiveScore,
    PklObjectiveScore,
    PklObjectiveScore,
  ];
  kehadiran: AttendanceRecord;
  catatan: string;
}

export interface ERaporState {
  version: number;
  activeSemester: Semester;
  school: SchoolProfile;
  semesterSettings: Record<Semester, SemesterSetting>;
  students: Student[];
  // grades[semester][studentId][subjectCode]
  grades: Record<AcademicSemester, Record<string, Record<string, GradeEntry>>>;
  // semesterMeta[semester][studentId]
  semesterMeta: Record<AcademicSemester, Record<string, StudentSemesterMeta>>;
  // p5Config[semester]
  p5Config: Record<AcademicSemester, P5SemesterConfig>;
  // p5Assessments[semester][projectId][studentId]
  p5Assessments: Record<
    AcademicSemester,
    Record<'p1' | 'p2', Record<string, P5StudentAssessment>>
  >;
  // pklRecords[studentId]
  pklRecords: Record<string, PklRecord>;
  // classSubjects[semester] (optional custom subject list overriding default curriculum)
  classSubjects?: Partial<Record<AcademicSemester, SubjectDefinition[]>>;
}
