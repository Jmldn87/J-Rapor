import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AcademicSemester,
  ClassProgressSummary,
  ClassRoom,
  ERaporState,
  GradeEntry,
  GradeLevel,
  P5ProjectConfig,
  P5StudentAssessment,
  PklRecord,
  SchoolProfile,
  Semester,
  Student,
  StudentSemesterMeta,
  SubjectDefinition,
  UserProfile,
} from '../types';
import {
  createEmptyPklRecord,
  createEmptySemesterMeta,
  getActiveP5Dimensions,
  P5_DIMENSIONS,
  resolveSubjectsForSemester,
} from '../data/curriculum';
import { createSeedState } from '../data/seed';

const ACADEMIC_SEMESTERS: AcademicSemester[] = [1, 2, 3, 4, 5];

export function getAllowedSemestersForGrade(gradeLevel: GradeLevel): Semester[] {
  if (gradeLevel === 10) return [1, 2];
  if (gradeLevel === 11) return [3, 4];
  return [5, 6];
}

export function getDefaultClassesFromSeed(adminUid?: string): ClassRoom[] {
  return [
    {
      id: 'cls_x_dkv',
      name: 'X DKV',
      gradeLevel: 10,
      fase: 'E',
      academicYear: '2024/2025',
      activeSemester: 1,
      waliKelasUid: adminUid ?? null,
      waliKelasName: 'M. Syamsul Maarif, S.Kom.',
      waliKelasNip: '-',
      titiMangsaTempat: 'Cirebon',
      titiMangsaTanggal: '2024-12-20',
    },
    {
      id: 'cls_xi_dkv',
      name: 'XI DKV',
      gradeLevel: 11,
      fase: 'F',
      academicYear: '2025/2026',
      activeSemester: 3,
      waliKelasUid: null,
      waliKelasName: 'Siti Rahmah, S.Pd.',
      waliKelasNip: '-',
      titiMangsaTempat: 'Cirebon',
      titiMangsaTanggal: '2025-12-19',
    },
    {
      id: 'cls_xii_dkv',
      name: 'XII DKV',
      gradeLevel: 12,
      fase: 'F',
      academicYear: '2026/2027',
      activeSemester: 5,
      waliKelasUid: null,
      waliKelasName: 'M. Syamsul Maarif, S.Kom.',
      waliKelasNip: '-',
      titiMangsaTempat: 'Cirebon',
      titiMangsaTanggal: '2026-12-18',
    },
  ];
}

function toFirestoreStudent(classId: string, s: Student) {
  return {
    id: s.id,
    classId,
    noUrut: Number(s.noUrut) || 1,
    fullName: s.namaLengkap,
    nis: s.nis || '',
    nisn: s.nisn || '',
    gender: s.jenisKelamin,
    tempatLahir: s.tempatLahir || '',
    tanggalLahir: s.tanggalLahir || '',
    agama: s.agama || 'Islam',
    statusDalamKeluarga: s.statusDalamKeluarga || '',
    anakKe: s.anakKe || '',
    alamatSiswa: s.alamatSiswa || '',
    teleponSiswa: s.teleponSiswa || '',
    sekolahAsal: s.sekolahAsal || '',
    diterimaDiKelas: s.diterimaDiKelas || '',
    diterimaPadaTanggal: s.diterimaPadaTanggal || '',
    namaAyah: s.namaAyah || '',
    namaIbu: s.namaIbu || '',
    alamatOrangTua: s.alamatOrangTua || '',
    teleponOrangTua: s.teleponOrangTua || '',
    pekerjaanAyah: s.pekerjaanAyah || '',
    pekerjaanIbu: s.pekerjaanIbu || '',
    namaWali: s.namaWali || '',
    alamatWali: s.alamatWali || '',
    teleponWali: s.teleponWali || '',
    pekerjaanWali: s.pekerjaanWali || '',
  };
}

function fromFirestoreStudent(data: Record<string, unknown>): Student {
  return {
    id: String(data.id ?? ''),
    classId: data.classId ? String(data.classId) : undefined,
    noUrut: Number(data.noUrut ?? 1),
    namaLengkap: String(data.fullName ?? data.namaLengkap ?? ''),
    nis: String(data.nis ?? ''),
    nisn: String(data.nisn ?? ''),
    jenisKelamin: data.gender === 'P' ? 'P' : 'L',
    tempatLahir: String(data.tempatLahir ?? ''),
    tanggalLahir: String(data.tanggalLahir ?? ''),
    agama: String(data.agama ?? 'Islam'),
    statusDalamKeluarga: String(data.statusDalamKeluarga ?? ''),
    anakKe: String(data.anakKe ?? ''),
    alamatSiswa: String(data.alamatSiswa ?? ''),
    teleponSiswa: String(data.teleponSiswa ?? ''),
    sekolahAsal: String(data.sekolahAsal ?? ''),
    diterimaDiKelas: String(data.diterimaDiKelas ?? ''),
    diterimaPadaTanggal: String(data.diterimaPadaTanggal ?? ''),
    namaAyah: String(data.namaAyah ?? ''),
    namaIbu: String(data.namaIbu ?? ''),
    alamatOrangTua: String(data.alamatOrangTua ?? ''),
    teleponOrangTua: String(data.teleponOrangTua ?? ''),
    pekerjaanAyah: String(data.pekerjaanAyah ?? ''),
    pekerjaanIbu: String(data.pekerjaanIbu ?? ''),
    namaWali: String(data.namaWali ?? ''),
    alamatWali: String(data.alamatWali ?? ''),
    teleponWali: String(data.teleponWali ?? ''),
    pekerjaanWali: String(data.pekerjaanWali ?? ''),
  };
}

// -----------------------------------------------------------------------------
// Users
// -----------------------------------------------------------------------------
export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid ?? uid),
      name: String(d.name ?? ''),
      email: String(d.email ?? ''),
      nip: String(d.nip ?? '-'),
      role: d.role === 'admin' ? 'admin' : 'wali_kelas',
      assignedClassId: d.assignedClassId ? String(d.assignedClassId) : null,
      isActive: d.isActive !== false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertUserProfile(profile: UserProfile): Promise<void> {
  const path = `users/${profile.uid}`;
  try {
    await setDoc(doc(db, 'users', profile.uid), {
      uid: profile.uid,
      name: profile.name,
      email: profile.email,
      nip: profile.nip || '-',
      role: profile.role,
      assignedClassId: profile.assignedClassId ?? null,
      isActive: profile.isActive,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid ?? d.id),
        name: String(data.name ?? ''),
        email: String(data.email ?? ''),
        nip: String(data.nip ?? '-'),
        role: data.role === 'admin' ? 'admin' : 'wali_kelas',
        assignedClassId: data.assignedClassId ? String(data.assignedClassId) : null,
        isActive: data.isActive !== false,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteUserProfile(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// School Profile (settings/schoolProfile)
// -----------------------------------------------------------------------------
export async function fetchSchoolProfile(): Promise<SchoolProfile | null> {
  const path = 'settings/schoolProfile';
  try {
    const snap = await getDoc(doc(db, 'settings', 'schoolProfile'));
    if (!snap.exists()) return null;
    const seed = createSeedState().school;
    const raw = snap.data() as Partial<SchoolProfile>;
    return {
      ...seed,
      ...raw,
      defaultTahunPelajaran:
        raw.defaultTahunPelajaran?.trim() || seed.defaultTahunPelajaran || '2026/2027',
      defaultTempatTitiMangsa:
        raw.defaultTempatTitiMangsa?.trim() || seed.defaultTempatTitiMangsa || 'Cirebon',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSchoolProfile(school: SchoolProfile): Promise<void> {
  const path = 'settings/schoolProfile';
  try {
    await setDoc(doc(db, 'settings', 'schoolProfile'), {
      namaSekolah: school.namaSekolah,
      npsn: school.npsn,
      nisNssNds: school.nisNssNds,
      alamat: school.alamat,
      kodePos: school.kodePos,
      telepon: school.telepon,
      kelurahan: school.kelurahan,
      kecamatan: school.kecamatan,
      kotaKabupaten: school.kotaKabupaten,
      provinsi: school.provinsi,
      website: school.website,
      email: school.email,
      namaKepalaSekolah: school.namaKepalaSekolah,
      nipKepalaSekolah: school.nipKepalaSekolah,
      programKeahlian: school.programKeahlian,
      konsentrasiKeahlian: school.konsentrasiKeahlian,
      logoDataUrl: school.logoDataUrl ?? null,
      defaultTahunPelajaran: school.defaultTahunPelajaran ?? '',
      defaultTempatTitiMangsa: school.defaultTempatTitiMangsa ?? '',
      defaultTanggalTitiMangsa: school.defaultTanggalTitiMangsa ?? '',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// -----------------------------------------------------------------------------
// Classes
// -----------------------------------------------------------------------------
export async function listClasses(user: UserProfile): Promise<ClassRoom[]> {
  const path = 'classes';
  try {
    const q =
      user.role === 'admin'
        ? query(collection(db, 'classes'), limit(50))
        : query(
            collection(db, 'classes'),
            where('id', '==', user.assignedClassId ?? '__none__'),
            limit(5)
          );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const gradeLevel = ([10, 11, 12].includes(Number(data.gradeLevel))
          ? Number(data.gradeLevel)
          : 10) as GradeLevel;
        return {
          id: String(data.id ?? d.id),
          name: String(data.name ?? ''),
          gradeLevel,
          fase: data.fase === 'F' ? 'F' : 'E',
          academicYear: String(data.academicYear ?? '2024/2025'),
          activeSemester: (Number(data.activeSemester) || (gradeLevel === 10 ? 1 : gradeLevel === 11 ? 3 : 5)) as Semester,
          waliKelasUid: data.waliKelasUid ? String(data.waliKelasUid) : null,
          waliKelasName: String(data.waliKelasName ?? ''),
          waliKelasNip: String(data.waliKelasNip ?? '-'),
          titiMangsaTempat: String(data.titiMangsaTempat ?? ''),
          titiMangsaTanggal: String(data.titiMangsaTanggal ?? ''),
          programKeahlian: String(data.programKeahlian ?? ''),
          konsentrasiKeahlian: String(data.konsentrasiKeahlian ?? ''),
        } satisfies ClassRoom;
      })
      .sort((a, b) => a.gradeLevel - b.gradeLevel || a.name.localeCompare(b.name, 'id'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveClassRoom(cls: ClassRoom): Promise<void> {
  const path = `classes/${cls.id}`;
  try {
    await setDoc(doc(db, 'classes', cls.id), {
      id: cls.id,
      name: cls.name,
      gradeLevel: cls.gradeLevel,
      fase: cls.fase,
      academicYear: cls.academicYear,
      activeSemester: cls.activeSemester,
      waliKelasUid: cls.waliKelasUid ?? null,
      waliKelasName: cls.waliKelasName || '',
      waliKelasNip: cls.waliKelasNip || '-',
      titiMangsaTempat: cls.titiMangsaTempat || 'Cirebon',
      titiMangsaTanggal: cls.titiMangsaTanggal || '',
      programKeahlian: cls.programKeahlian?.trim() ?? '',
      konsentrasiKeahlian: cls.konsentrasiKeahlian?.trim() ?? '',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateClassTitiMangsaAndSemester(
  classId: string,
  patch: {
    titiMangsaTempat?: string;
    titiMangsaTanggal?: string;
    activeSemester?: Semester;
  }
): Promise<void> {
  const path = `classes/${classId}`;
  try {
    await updateDoc(doc(db, 'classes', classId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteClassRoom(classId: string): Promise<void> {
  const path = `classes/${classId}`;
  try {
    await deleteDoc(doc(db, 'classes', classId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Class Workspace Loader (strictly scoped with where('classId', '==', classId))
// -----------------------------------------------------------------------------
export async function fetchClassWorkspace(
  classRoom: ClassRoom,
  school: SchoolProfile
): Promise<ERaporState> {
  const seed = createSeedState();
  const classId = classRoom.id;

  const emptyGrades: ERaporState['grades'] = { 1: {}, 2: {}, 3: {}, 4: {}, 5: {} };
  const emptyMeta: ERaporState['semesterMeta'] = { 1: {}, 2: {}, 3: {}, 4: {}, 5: {} };
  const emptyP5Assessments: ERaporState['p5Assessments'] = {
    1: { p1: {}, p2: {} },
    2: { p1: {}, p2: {} },
    3: { p1: {}, p2: {} },
    4: { p1: {}, p2: {} },
    5: { p1: {}, p2: {} },
  };
  const p5Config = structuredClone(seed.p5Config);
  const pklRecords: Record<string, PklRecord> = {};
  const classSubjects: Partial<Record<AcademicSemester, SubjectDefinition[]>> = {};

  let students: Student[] = [];

  try {
    const [studSnap, acadSnap, p5Snap, pklSnap, subjSnap] = await Promise.all([
      getDocs(query(collection(db, 'students'), where('classId', '==', classId), limit(100))),
      getDocs(
        query(collection(db, 'academicRecords'), where('classId', '==', classId), limit(500))
      ),
      getDocs(query(collection(db, 'p5Projects'), where('classId', '==', classId), limit(10))),
      getDocs(query(collection(db, 'pklRecords'), where('classId', '==', classId), limit(100))),
      getDocs(query(collection(db, 'classSubjects'), where('classId', '==', classId), limit(10))),
    ]);

    students = studSnap.docs
      .map((d) => fromFirestoreStudent(d.data()))
      .sort((a, b) => a.noUrut - b.noUrut);

    for (const d of acadSnap.docs) {
      const data = d.data();
      const sem = Number(data.semester) as AcademicSemester;
      const studentId = String(data.studentId ?? '');
      if (!ACADEMIC_SEMESTERS.includes(sem) || !studentId) continue;

      if (data.grades && typeof data.grades === 'object') {
        emptyGrades[sem][studentId] = data.grades as Record<string, GradeEntry>;
      }

      const rawEkskul = Array.isArray(data.extracurriculars) ? data.extracurriculars : [];
      const meta = createEmptySemesterMeta();
      for (let i = 0; i < 3; i++) {
        if (rawEkskul[i]) {
          meta.ekskul[i] = {
            nama: String(rawEkskul[i].nama ?? ''),
            predikat: String(rawEkskul[i].predikat ?? ''),
            keterangan: String(rawEkskul[i].keterangan ?? ''),
          };
        }
      }
      const att = (data.attendance ?? {}) as Record<string, unknown>;
      meta.kehadiran = {
        sakit: Number(att.sakit ?? 0),
        izin: Number(att.izin ?? 0),
        tanpaKeterangan: Number(att.alpha ?? att.tanpaKeterangan ?? 0),
      };
      meta.catatanWaliKelas = String(data.catatanWaliKelas ?? '');
      emptyMeta[sem][studentId] = meta;
    }

    const validDimIds = new Set(P5_DIMENSIONS.map((d) => d.id));
    for (const d of p5Snap.docs) {
      const data = d.data();
      const sem = Number(data.semester) as AcademicSemester;
      if (!ACADEMIC_SEMESTERS.includes(sem)) continue;
      const rawDims1 = Array.isArray(data.dims1)
        ? data.dims1.map(String).filter((id) => validDimIds.has(id))
        : [];
      const rawDims2 = Array.isArray(data.dims2)
        ? data.dims2.map(String).filter((id) => validDimIds.has(id))
        : [];
      p5Config[sem] = {
        projects: [
          {
            id: 'p1',
            judul: String(data.title1 ?? ''),
            tema: String(data.theme1 ?? ''),
            deskripsi: String(data.desc1 ?? ''),
            aktif: true,
            activeDimensi:
              rawDims1.length > 0 ? rawDims1 : P5_DIMENSIONS.map((dim) => dim.id),
          },
          {
            id: 'p2',
            judul: String(data.title2 ?? ''),
            tema: String(data.theme2 ?? ''),
            deskripsi: String(data.desc2 ?? ''),
            aktif: Boolean(data.active2),
            activeDimensi:
              rawDims2.length > 0 ? rawDims2 : P5_DIMENSIONS.map((dim) => dim.id),
          },
        ],
      };
      if (data.scores1 && typeof data.scores1 === 'object') {
        emptyP5Assessments[sem].p1 = data.scores1 as Record<string, P5StudentAssessment>;
      }
      if (data.scores2 && typeof data.scores2 === 'object') {
        emptyP5Assessments[sem].p2 = data.scores2 as Record<string, P5StudentAssessment>;
      }
    }

    for (const d of pklSnap.docs) {
      const data = d.data();
      const studentId = String(data.studentId ?? d.id);
      const rec = createEmptyPklRecord();
      rec.tempatPkl = String(data.companyName ?? '');
      rec.alamatPkl = String(data.companyAddress ?? '');
      rec.tanggalMulai = String(data.startDate ?? '');
      rec.tanggalSelesai = String(data.endDate ?? '');
      rec.namaInstruktur = String(data.instructorName ?? '');
      rec.namaPembimbing = String(data.supervisorName ?? '');
      rec.catatan = String(data.generalNote ?? '');
      const att = (data.attendance ?? {}) as Record<string, unknown>;
      rec.kehadiran = {
        sakit: Number(att.sakit ?? 0),
        izin: Number(att.izin ?? 0),
        tanpaKeterangan: Number(att.alpha ?? att.tanpaKeterangan ?? 0),
      };
      const objs = Array.isArray(data.objectives) ? data.objectives : [];
      for (let i = 0; i < 4; i++) {
        if (objs[i]) {
          rec.tujuanPembelajaran[i] = {
            skor:
              objs[i].skor !== null && objs[i].skor !== undefined && objs[i].skor !== ''
                ? Number(objs[i].skor)
                : null,
            deskripsi: String(objs[i].deskripsi ?? ''),
          };
        }
      }
      pklRecords[studentId] = rec;
    }

    for (const d of subjSnap.docs) {
      const data = d.data();
      const sem = Number(data.semester) as AcademicSemester;
      if (!ACADEMIC_SEMESTERS.includes(sem) || !Array.isArray(data.subjects)) continue;
      const parsed = data.subjects
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item): SubjectDefinition => ({
          code: String(item.code ?? '').trim(),
          name: String(item.name ?? '').trim(),
          shortName: String(item.shortName ?? item.name ?? '').trim(),
          group: item.group === 'B' ? 'B' : 'A',
          cpCore: String(item.cpCore ?? ''),
          cpImprove: String(item.cpImprove ?? ''),
        }))
        .filter((item) => item.code && item.name);
      if (parsed.length > 0) {
        classSubjects[sem] = parsed;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `workspace/${classId}`);
  }

  // Build semesterSettings synced with the active ClassRoom
  const semesterSettings = { ...seed.semesterSettings };
  ([1, 2, 3, 4, 5, 6] as Semester[]).forEach((sem) => {
    semesterSettings[sem] = {
      ...semesterSettings[sem],
      semester: sem,
      tahunPelajaran:
        classRoom.academicYear || school.defaultTahunPelajaran || semesterSettings[sem].tahunPelajaran,
      kelas: classRoom.name,
      fase: classRoom.fase,
      namaWaliKelas: classRoom.waliKelasName,
      nipWaliKelas: classRoom.waliKelasNip || '-',
      tempatTitiMangsa:
        classRoom.titiMangsaTempat || school.defaultTempatTitiMangsa || 'Cirebon',
      tanggalTitiMangsa:
        classRoom.titiMangsaTanggal ||
        school.defaultTanggalTitiMangsa ||
        semesterSettings[sem].tanggalTitiMangsa,
      programKeahlian: classRoom.programKeahlian?.trim() || school.programKeahlian,
      konsentrasiKeahlian: classRoom.konsentrasiKeahlian?.trim() || school.konsentrasiKeahlian,
    };
  });

  return {
    version: 1,
    activeSemester: classRoom.activeSemester,
    school,
    semesterSettings,
    students,
    grades: emptyGrades,
    semesterMeta: emptyMeta,
    p5Config,
    p5Assessments: emptyP5Assessments,
    pklRecords,
    classSubjects,
  };
}

// -----------------------------------------------------------------------------
// Admin All-Classes Summary
// -----------------------------------------------------------------------------
export async function fetchAllClassesProgress(
  classes: ClassRoom[]
): Promise<ClassProgressSummary[]> {
  try {
    const [studSnap, acadSnap, p5Snap, pklSnap, subjSnap] = await Promise.all([
      getDocs(query(collection(db, 'students'), limit(500))),
      getDocs(query(collection(db, 'academicRecords'), limit(1000))),
      getDocs(query(collection(db, 'p5Projects'), limit(200))),
      getDocs(query(collection(db, 'pklRecords'), limit(500))),
      getDocs(query(collection(db, 'classSubjects'), limit(200))),
    ]);

    const customSubjectsByClassSem: Record<string, SubjectDefinition[]> = {};
    for (const d of subjSnap.docs) {
      const data = d.data();
      const cid = String(data.classId ?? '');
      const sem = Number(data.semester);
      if (!cid || !Number.isFinite(sem) || !Array.isArray(data.subjects)) continue;
      const parsed = data.subjects
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item): SubjectDefinition => ({
          code: String(item.code ?? '').trim(),
          name: String(item.name ?? '').trim(),
          shortName: String(item.shortName ?? item.name ?? '').trim(),
          group: item.group === 'B' ? 'B' : 'A',
          cpCore: String(item.cpCore ?? ''),
          cpImprove: String(item.cpImprove ?? ''),
        }))
        .filter((item) => item.code && item.name);
      if (parsed.length > 0) {
        customSubjectsByClassSem[`${cid}__${sem}`] = parsed;
      }
    }

    const studentsByClass: Record<string, Student[]> = {};
    for (const d of studSnap.docs) {
      const s = fromFirestoreStudent(d.data());
      const cid = s.classId || '';
      if (!studentsByClass[cid]) studentsByClass[cid] = [];
      studentsByClass[cid].push(s);
    }

    const acadByClassSem: Record<string, Record<string, Record<string, GradeEntry>>> = {};
    const metaFilledByClassSem: Record<string, Set<string>> = {};
    for (const d of acadSnap.docs) {
      const data = d.data();
      const cid = String(data.classId ?? '');
      const sem = Number(data.semester);
      const sid = String(data.studentId ?? '');
      const key = `${cid}__${sem}`;
      if (!acadByClassSem[key]) acadByClassSem[key] = {};
      acadByClassSem[key][sid] = (data.grades ?? {}) as Record<string, GradeEntry>;

      const rawEkskul = Array.isArray(data.extracurriculars) ? data.extracurriculars : [];
      const hasEkskul = rawEkskul.some(
        (e: { nama?: unknown }) => String(e?.nama ?? '').trim() !== ''
      );
      const hasCatatan = String(data.catatanWaliKelas ?? '').trim() !== '';
      if (sid && (hasEkskul || hasCatatan)) {
        if (!metaFilledByClassSem[key]) metaFilledByClassSem[key] = new Set();
        metaFilledByClassSem[key].add(sid);
      }
    }

    const validDimIds = new Set(P5_DIMENSIONS.map((d) => d.id));
    const p5ByClassSem: Record<
      string,
      Array<{
        dims: string[];
        scores: Record<string, P5StudentAssessment>;
      }>
    > = {};
    for (const d of p5Snap.docs) {
      const data = d.data();
      const cid = String(data.classId ?? '');
      const sem = Number(data.semester);
      if (!cid || !Number.isFinite(sem)) continue;
      const key = `${cid}__${sem}`;
      const projects: Array<{ dims: string[]; scores: Record<string, P5StudentAssessment> }> = [];
      const title1 = String(data.title1 ?? '').trim();
      if (title1 !== '') {
        const rawDims1 = Array.isArray(data.dims1)
          ? data.dims1.map(String).filter((id) => validDimIds.has(id))
          : [];
        const activeDims1 = getActiveP5Dimensions(
          rawDims1.length > 0 ? rawDims1 : P5_DIMENSIONS.map((dim) => dim.id)
        ).map((dim) => dim.id);
        projects.push({
          dims: activeDims1,
          scores: (data.scores1 && typeof data.scores1 === 'object'
            ? data.scores1
            : {}) as Record<string, P5StudentAssessment>,
        });
      }
      const title2 = String(data.title2 ?? '').trim();
      if (Boolean(data.active2) && title2 !== '') {
        const rawDims2 = Array.isArray(data.dims2)
          ? data.dims2.map(String).filter((id) => validDimIds.has(id))
          : [];
        const activeDims2 = getActiveP5Dimensions(
          rawDims2.length > 0 ? rawDims2 : P5_DIMENSIONS.map((dim) => dim.id)
        ).map((dim) => dim.id);
        projects.push({
          dims: activeDims2,
          scores: (data.scores2 && typeof data.scores2 === 'object'
            ? data.scores2
            : {}) as Record<string, P5StudentAssessment>,
        });
      }
      p5ByClassSem[key] = projects;
    }

    const pklByClass: Record<string, number> = {};
    for (const d of pklSnap.docs) {
      const data = d.data();
      const cid = String(data.classId ?? '');
      const objs = Array.isArray(data.objectives) ? data.objectives : [];
      const complete =
        String(data.companyName ?? '').trim() !== '' &&
        objs.length === 4 &&
        objs.every((o: { skor?: number | null }) => o?.skor !== null && o?.skor !== undefined);
      if (complete) {
        pklByClass[cid] = (pklByClass[cid] ?? 0) + 1;
      }
    }

    return classes.map((cls) => {
      const classStudents = studentsByClass[cls.id] ?? [];
      const studentCount = classStudents.length;
      const maleCount = classStudents.filter((s) => s.jenisKelamin === 'L').length;
      const femaleCount = classStudents.filter((s) => s.jenisKelamin === 'P').length;
      const isKelasXII = cls.gradeLevel === 12;

      if (studentCount === 0) {
        return {
          classRoom: cls,
          studentCount: 0,
          maleCount: 0,
          femaleCount: 0,
          completionPercent: 0,
          completionDetail: 'Belum ada siswa',
          ekskulPercent: 0,
          p5Percent: null,
          pklPercent: isKelasXII ? 0 : null,
          isKelasXII,
        };
      }

      const pklDone = Math.min(studentCount, pklByClass[cls.id] ?? 0);
      const pklPct = Math.round((pklDone / studentCount) * 100);

      if (cls.activeSemester === 6) {
        return {
          classRoom: cls,
          studentCount,
          maleCount,
          femaleCount,
          completionPercent: pklPct,
          completionDetail: `${pklDone}/${studentCount} siswa PKL`,
          ekskulPercent: undefined,
          p5Percent: null,
          pklPercent: pklPct,
          isKelasXII: true,
        };
      }

      const sem = cls.activeSemester as AcademicSemester;
      const key = `${cls.id}__${sem}`;
      const subjects = resolveSubjectsForSemester(sem, customSubjectsByClassSem[key]);
      const total = studentCount * subjects.length;
      const map = acadByClassSem[key] ?? {};
      let filled = 0;
      for (const s of classStudents) {
        const sg = map[s.id];
        if (!sg) continue;
        for (const subj of subjects) {
          const val = sg[subj.code]?.nilai;
          if (val !== null && val !== undefined && !Number.isNaN(val)) filled++;
        }
      }
      const pct = total > 0 ? Math.round((filled / total) * 100) : 0;

      const metaFilledSet = metaFilledByClassSem[key];
      let metaFilledCount = 0;
      if (metaFilledSet) {
        for (const s of classStudents) {
          if (metaFilledSet.has(s.id)) metaFilledCount++;
        }
      }
      const ekskulPercent = Math.round((metaFilledCount / studentCount) * 100);

      const p5Projects = p5ByClassSem[key] ?? [];
      let p5Percent: number | null = null;
      if (p5Projects.length > 0) {
        let p5Total = 0;
        let p5Filled = 0;
        for (const proj of p5Projects) {
          p5Total += studentCount * proj.dims.length;
          for (const s of classStudents) {
            const a = proj.scores[s.id];
            if (!a?.dimensi) continue;
            for (const dimId of proj.dims) {
              if (a.dimensi[dimId]) p5Filled++;
            }
          }
        }
        p5Percent = p5Total > 0 ? Math.round((p5Filled / p5Total) * 100) : 0;
      }

      return {
        classRoom: cls,
        studentCount,
        maleCount,
        femaleCount,
        completionPercent: pct,
        completionDetail: `${filled}/${total} nilai Sem ${sem}`,
        ekskulPercent,
        p5Percent,
        pklPercent: isKelasXII ? pklPct : null,
        isKelasXII,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'allClassesProgress');
  }
}

export async function fetchAllClassesBackupPayload() {
  try {
    const [schoolSnap, classesSnap, usersSnap, studSnap, acadSnap, p5Snap, pklSnap, subjSnap] =
      await Promise.all([
        getDoc(doc(db, 'settings', 'schoolProfile')),
        getDocs(query(collection(db, 'classes'), limit(100))),
        getDocs(query(collection(db, 'users'), limit(200))),
        getDocs(query(collection(db, 'students'), limit(1000))),
        getDocs(query(collection(db, 'academicRecords'), limit(5000))),
        getDocs(query(collection(db, 'p5Projects'), limit(500))),
        getDocs(query(collection(db, 'pklRecords'), limit(1000))),
        getDocs(query(collection(db, 'classSubjects'), limit(500))),
      ]);

    return {
      backupScope: 'all_classes' as const,
      version: 1,
      exportedAt: new Date().toISOString(),
      school: schoolSnap.exists() ? schoolSnap.data() : null,
      classes: classesSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      users: usersSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      students: studSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      academicRecords: acadSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      p5Projects: p5Snap.docs.map((d) => ({ id: d.id, ...d.data() })),
      pklRecords: pklSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      classSubjects: subjSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'allClassesBackup');
  }
}

// -----------------------------------------------------------------------------
// Mutations (Students, Academic Records, P5, PKL)
// -----------------------------------------------------------------------------
export async function saveStudentDoc(classId: string, student: Student): Promise<void> {
  const path = `students/${student.id}`;
  try {
    await setDoc(doc(db, 'students', student.id), toFirestoreStudent(classId, student));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStudentDoc(studentId: string): Promise<void> {
  const path = `students/${studentId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'students', studentId));
    for (const sem of ACADEMIC_SEMESTERS) {
      batch.delete(doc(db, 'academicRecords', `${studentId}_sem${sem}`));
    }
    batch.delete(doc(db, 'pklRecords', studentId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchAddStudents(classId: string, students: Student[]): Promise<void> {
  const path = `students/batchAdd_${classId}`;
  try {
    const batch = writeBatch(db);
    for (const s of students) {
      batch.set(doc(db, 'students', s.id), toFirestoreStudent(classId, s));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function replaceClassStudents(
  classId: string,
  oldStudentIds: string[],
  newStudents: Student[]
): Promise<void> {
  const path = `students/replace_${classId}`;
  try {
    const batch = writeBatch(db);
    for (const sid of oldStudentIds) {
      batch.delete(doc(db, 'students', sid));
      for (const sem of ACADEMIC_SEMESTERS) {
        batch.delete(doc(db, 'academicRecords', `${sid}_sem${sem}`));
      }
      batch.delete(doc(db, 'pklRecords', sid));
    }
    for (const s of newStudents) {
      batch.set(doc(db, 'students', s.id), toFirestoreStudent(classId, s));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveAcademicRecordDoc(
  classId: string,
  studentId: string,
  semester: AcademicSemester,
  grades: Record<string, GradeEntry>,
  meta: StudentSemesterMeta
): Promise<void> {
  const docId = `${studentId}_sem${semester}`;
  const path = `academicRecords/${docId}`;
  try {
    await setDoc(doc(db, 'academicRecords', docId), {
      id: docId,
      classId,
      studentId,
      semester,
      grades,
      extracurriculars: meta.ekskul,
      attendance: {
        sakit: meta.kehadiran.sakit,
        izin: meta.kehadiran.izin,
        alpha: meta.kehadiran.tanpaKeterangan,
      },
      catatanWaliKelas: meta.catatanWaliKelas || '',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveP5ProjectDoc(
  classId: string,
  semester: AcademicSemester,
  projects: [P5ProjectConfig, P5ProjectConfig],
  scores1: Record<string, P5StudentAssessment>,
  scores2: Record<string, P5StudentAssessment>
): Promise<void> {
  const docId = `${classId}_sem${semester}`;
  const path = `p5Projects/${docId}`;
  try {
    await setDoc(doc(db, 'p5Projects', docId), {
      id: docId,
      classId,
      semester,
      title1: projects[0].judul,
      theme1: projects[0].tema,
      desc1: projects[0].deskripsi,
      dims1: getActiveP5Dimensions(projects[0].activeDimensi).map((d) => d.id),
      title2: projects[1].judul,
      theme2: projects[1].tema,
      desc2: projects[1].deskripsi,
      active2: projects[1].aktif,
      dims2: getActiveP5Dimensions(projects[1].activeDimensi).map((d) => d.id),
      scores1,
      scores2,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function savePklRecordDoc(
  classId: string,
  studentId: string,
  record: PklRecord
): Promise<void> {
  const path = `pklRecords/${studentId}`;
  try {
    await setDoc(doc(db, 'pklRecords', studentId), {
      id: studentId,
      classId,
      studentId,
      companyName: record.tempatPkl,
      companyAddress: record.alamatPkl,
      startDate: record.tanggalMulai,
      endDate: record.tanggalSelesai,
      instructorName: record.namaInstruktur,
      supervisorName: record.namaPembimbing,
      attendance: {
        sakit: record.kehadiran.sakit,
        izin: record.kehadiran.izin,
        alpha: record.kehadiran.tanpaKeterangan,
      },
      generalNote: record.catatan,
      objectives: record.tujuanPembelajaran,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveClassSubjectsDoc(
  classId: string,
  semester: AcademicSemester,
  subjects: SubjectDefinition[]
): Promise<void> {
  const docId = `${classId}_sem${semester}`;
  const path = `classSubjects/${docId}`;
  try {
    await setDoc(doc(db, 'classSubjects', docId), {
      id: docId,
      classId,
      semester,
      subjects: subjects.slice(0, 30).map((s) => ({
        code: s.code.trim().toUpperCase(),
        name: s.name.trim(),
        shortName: (s.shortName || s.name).trim(),
        group: s.group === 'B' ? 'B' : 'A',
        cpCore: (s.cpCore || '').trim(),
        cpImprove: (s.cpImprove || '').trim(),
      })),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteClassSubjectsDoc(
  classId: string,
  semester: AcademicSemester
): Promise<void> {
  const docId = `${classId}_sem${semester}`;
  const path = `classSubjects/${docId}`;
  try {
    await deleteDoc(doc(db, 'classSubjects', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// First-Time Initialization / Seed Helper (Admin only, guarded)
// -----------------------------------------------------------------------------
export async function ensureInitialSchoolAndClasses(adminUid: string): Promise<void> {
  const seed = createSeedState();
  const schoolSnap = await getDoc(doc(db, 'settings', 'schoolProfile'));
  if (!schoolSnap.exists()) {
    await saveSchoolProfile(seed.school);
  }

  const classesSnap = await getDocs(query(collection(db, 'classes'), limit(5)));
  if (classesSnap.empty) {
    const defaultClasses = getDefaultClassesFromSeed(adminUid);
    const batch = writeBatch(db);
    for (const cls of defaultClasses) {
      batch.set(doc(db, 'classes', cls.id), cls);
    }
    // Seed 5 demo students into X DKV
    for (const s of seed.students) {
      batch.set(doc(db, 'students', s.id), toFirestoreStudent('cls_x_dkv', s));
      for (const sem of [1, 2] as AcademicSemester[]) {
        const docId = `${s.id}_sem${sem}`;
        const meta = seed.semesterMeta[sem]?.[s.id] ?? createEmptySemesterMeta();
        batch.set(doc(db, 'academicRecords', docId), {
          id: docId,
          classId: 'cls_x_dkv',
          studentId: s.id,
          semester: sem,
          grades: seed.grades[sem]?.[s.id] ?? {},
          extracurriculars: meta.ekskul,
          attendance: {
            sakit: meta.kehadiran.sakit,
            izin: meta.kehadiran.izin,
            alpha: meta.kehadiran.tanpaKeterangan,
          },
          catatanWaliKelas: meta.catatanWaliKelas,
        });
      }
    }
    // Seed P5 for X DKV Sem 1 & 2
    for (const sem of [1, 2] as AcademicSemester[]) {
      const p5DocId = `cls_x_dkv_sem${sem}`;
      const p5Cfg = seed.p5Config[sem];
      batch.set(doc(db, 'p5Projects', p5DocId), {
        id: p5DocId,
        classId: 'cls_x_dkv',
        semester: sem,
        title1: p5Cfg.projects[0].judul,
        theme1: p5Cfg.projects[0].tema,
        desc1: p5Cfg.projects[0].deskripsi,
        dims1: getActiveP5Dimensions(p5Cfg.projects[0].activeDimensi).map((d) => d.id),
        title2: p5Cfg.projects[1].judul,
        theme2: p5Cfg.projects[1].tema,
        desc2: p5Cfg.projects[1].deskripsi,
        active2: p5Cfg.projects[1].aktif,
        dims2: getActiveP5Dimensions(p5Cfg.projects[1].activeDimensi).map((d) => d.id),
        scores1: seed.p5Assessments[sem]?.p1 ?? {},
        scores2: seed.p5Assessments[sem]?.p2 ?? {},
      });
    }
    await batch.commit();
  }
}
