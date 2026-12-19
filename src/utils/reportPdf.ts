import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AcademicSemester, ERaporState, P5Predicate, Semester, Student } from '../types';
import {
  createEmptyPklRecord,
  createEmptySemesterMeta,
  getActiveP5Dimensions,
  P5_PREDICATE_INFO,
  PKL_OBJECTIVES,
  resolveSubjectsForSemester,
  SUBJECT_GROUPS,
} from '../data/curriculum';
import { formatDateId, semesterLabel, toRoman } from './format';

export interface GenerateReportPdfOptions {
  state: ERaporState;
  students: Student[];
  semester: Semester;
  includeCover: boolean;
  includeSchoolIdentity: boolean;
  includeStudentBio: boolean;
  includeMainReport: boolean;
  includeP5: boolean;
  logoColorMode: 'monochrome' | 'color';
  onProgress?: (current: number, total: number) => void;
}

const F4_WIDTH = 215;
const F4_HEIGHT = 330;
const MARGIN_X = 15;
const MARGIN_TOP = 13;
const MARGIN_BOTTOM = 12;
const CONTENT_WIDTH = F4_WIDTH - MARGIN_X * 2; // 185mm
const MAX_Y = F4_HEIGHT - MARGIN_BOTTOM; // 318mm

const PREDICATES: Exclude<P5Predicate, ''>[] = ['BB', 'MB', 'BSH', 'SB'];

type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

function getLastY(doc: jsPDF, fallback: number): number {
  return (doc as JsPdfWithAutoTable).lastAutoTable?.finalY ?? fallback;
}

function buildSchoolCrestSvg(monochrome: boolean): string {
  const stroke = monochrome ? '#000000' : '#10b981';
  const fillBg = monochrome ? '#ffffff' : '#0f172a';
  const detail = monochrome ? '#000000' : '#f8fafc';
  const accent = monochrome ? '#000000' : '#34d399';
  const innerOpacity = monochrome ? '1' : '0.35';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="360" height="360" fill="none">
    <path d="M60 6L108 28L96 86L60 114L24 86L12 28L60 6Z" fill="${fillBg}" stroke="${stroke}" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M60 14L100 32.5L89.8 81.5L60 105L30.2 81.5L20 32.5L60 14Z" fill="none" stroke="${detail}" stroke-width="1.5" stroke-opacity="${innerOpacity}" stroke-linejoin="round"/>
    <polygon points="60,24 62.4,30.5 69.2,30.8 63.8,35 65.7,41.6 60,37.8 54.3,41.6 56.2,35 50.8,30.8 57.6,30.5" fill="${accent}"/>
    <circle cx="42" cy="37" r="2.2" fill="${detail}"/>
    <circle cx="78" cy="37" r="2.2" fill="${detail}"/>
    <circle cx="34" cy="48" r="1.8" fill="${detail}"/>
    <circle cx="86" cy="48" r="1.8" fill="${detail}"/>
    <path d="M34 62C42 58 52 59 60 64C68 59 78 58 86 62V82C78 78 68 79 60 84C52 79 42 78 34 82V62Z" fill="none" stroke="${detail}" stroke-width="3" stroke-linejoin="round"/>
    <line x1="60" y1="64" x2="60" y2="84" stroke="${detail}" stroke-width="2.5"/>
    <path d="M40 68C45 66.5 51 67 55 69.5" stroke="${accent}" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M40 74C45 72.5 51 73 55 75.5" stroke="${accent}" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M80 68C75 66.5 69 67 65 69.5" stroke="${accent}" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M80 74C75 72.5 69 73 65 75.5" stroke="${accent}" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M60 45L65 54L60 58L55 54L60 45Z" fill="${detail}"/>
    <text x="60" y="96" text-anchor="middle" fill="${detail}" font-size="8.5" font-weight="700" font-family="serif" letter-spacing="1.2">SMK AN</text>
  </svg>`;
}

async function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

async function prepareLogoPng(
  logoDataUrl: string | undefined,
  monochrome: boolean
): Promise<string | null> {
  try {
    const size = 360;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (logoDataUrl) {
      const img = await loadImageElement(logoDataUrl);
      const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight);
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      const x = (size - w) / 2;
      const y = (size - h) / 2;
      if (monochrome) {
        ctx.filter = 'grayscale(100%) contrast(125%)';
      }
      ctx.drawImage(img, x, y, w, h);
      return canvas.toDataURL('image/png');
    }

    const svgStr = buildSchoolCrestSvg(monochrome);
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    try {
      const img = await loadImageElement(url);
      ctx.drawImage(img, 0, 0, size, size);
      return canvas.toDataURL('image/png');
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return null;
  }
}

function ensureSpace(doc: jsPDF, currentY: number, neededHeight: number): number {
  if (currentY + neededHeight > MAX_Y) {
    doc.addPage([F4_WIDTH, F4_HEIGHT], 'portrait');
    return MARGIN_TOP;
  }
  return currentY;
}

function drawThreeSignatures(
  doc: jsPDF,
  startY: number,
  titiMangsa: string,
  leftRole: string,
  leftName: string,
  rightRole: string,
  rightName: string,
  rightNip: string | null,
  headmasterName: string,
  headmasterNip: string
) {
  let y = ensureSpace(doc, startY, 64);

  doc.setFont('times', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);

  const leftCenterX = MARGIN_X + 32;
  const rightCenterX = F4_WIDTH - MARGIN_X - 34;
  const midCenterX = F4_WIDTH / 2;

  // Top row: Left & Right
  doc.text('Mengetahui,', leftCenterX, y, { align: 'center' });
  doc.text(titiMangsa, rightCenterX, y, { align: 'center' });

  y += 4.5;
  doc.text(leftRole, leftCenterX, y, { align: 'center' });
  doc.text(rightRole, rightCenterX, y, { align: 'center' });

  y += 20;
  doc.setFont('times', 'bold');
  doc.text(leftName, leftCenterX, y, { align: 'center' });

  doc.text(rightName, rightCenterX, y, { align: 'center' });
  const rightNameW = doc.getTextWidth(rightName);
  doc.setLineWidth(0.25);
  doc.line(rightCenterX - rightNameW / 2, y + 0.8, rightCenterX + rightNameW / 2, y + 0.8);

  if (rightNip !== null) {
    y += 4.3;
    doc.setFont('times', 'normal');
    doc.text(`NIP. ${rightNip || '-'}`, rightCenterX, y, { align: 'center' });
  }

  // Bottom centered: Kepala Sekolah
  y += 8;
  doc.setFont('times', 'normal');
  doc.text('Mengetahui,', midCenterX, y, { align: 'center' });
  y += 4.5;
  doc.text('Kepala Sekolah,', midCenterX, y, { align: 'center' });
  y += 20;

  doc.setFont('times', 'bold');
  const hmText = headmasterName || '........................';
  doc.text(hmText, midCenterX, y, { align: 'center' });
  const hmW = doc.getTextWidth(hmText);
  doc.line(midCenterX - hmW / 2, y + 0.8, midCenterX + hmW / 2, y + 0.8);

  y += 4.3;
  doc.setFont('times', 'normal');
  doc.text(`NIP. ${headmasterNip || '-'}`, midCenterX, y, { align: 'center' });
}

function drawReportHeaderGrid(
  doc: jsPDF,
  startY: number,
  leftRows: [string, string, boolean?][],
  rightRows: [string, string][],
  topRule = false
): number {
  let y = startY;
  doc.setLineWidth(0.3);
  doc.setDrawColor(0, 0, 0);
  if (topRule) {
    doc.line(MARGIN_X, y, F4_WIDTH - MARGIN_X, y);
    y += 3.5;
  }

  const leftX = MARGIN_X;
  const leftLabelW = 34;
  const leftValW = 66;
  const rightX = MARGIN_X + 108;
  const rightLabelW = 28;
  const rightValW = 44;

  doc.setFontSize(9);

  let ly = y;
  for (const [label, value, isBold] of leftRows) {
    doc.setFont('times', 'normal');
    doc.text(label, leftX, ly);
    doc.text(':', leftX + leftLabelW, ly);
    doc.setFont('times', isBold ? 'bold' : 'normal');
    const wrapped = doc.splitTextToSize(value || '-', leftValW) as string[];
    doc.text(wrapped, leftX + leftLabelW + 3, ly);
    ly += Math.max(1, wrapped.length) * 3.9 + 0.6;
  }

  let ry = y;
  for (const [label, value] of rightRows) {
    doc.setFont('times', 'normal');
    doc.text(label, rightX, ry);
    doc.text(':', rightX + rightLabelW, ry);
    const wrapped = doc.splitTextToSize(value || '-', rightValW) as string[];
    doc.text(wrapped, rightX + rightLabelW + 3, ry);
    ry += Math.max(1, wrapped.length) * 3.9 + 0.6;
  }

  const endY = Math.max(ly, ry) + 1;
  doc.setLineWidth(0.35);
  doc.line(MARGIN_X, endY, F4_WIDTH - MARGIN_X, endY);
  return endY + 4;
}

function renderStudentPages(
  doc: jsPDF,
  state: ERaporState,
  student: Student,
  semester: Semester,
  options: Pick<
    GenerateReportPdfOptions,
    'includeCover' | 'includeSchoolIdentity' | 'includeStudentBio' | 'includeMainReport' | 'includeP5'
  >,
  logoPng: string | null,
  isFirstDocumentPage: { value: boolean }
) {
  const nextPage = () => {
    if (isFirstDocumentPage.value) {
      isFirstDocumentPage.value = false;
    } else {
      doc.addPage([F4_WIDTH, F4_HEIGHT], 'portrait');
    }
  };

  const school = state.school;
  const setting = state.semesterSettings[semester];
  const isPkl = semester === 6;
  const academicSem = (isPkl ? 1 : semester) as AcademicSemester;
  const effectiveProgramKeahlian =
    setting.programKeahlian?.trim() || school.programKeahlian || '';
  const effectiveKonsentrasiKeahlian =
    setting.konsentrasiKeahlian?.trim() || school.konsentrasiKeahlian || '';

  const fullSchoolAddress = [
    school.alamat,
    school.kelurahan ? `Desa/Kel. ${school.kelurahan}` : '',
    school.kecamatan ? `Kec. ${school.kecamatan}` : '',
    school.kotaKabupaten,
    school.provinsi,
    school.kodePos,
  ]
    .filter(Boolean)
    .join(', ');

  const titiMangsa = `${setting.tempatTitiMangsa || 'Cirebon'}, ${formatDateId(
    setting.tanggalTitiMangsa
  )}`;

  // 1. COVER
  if (options.includeCover) {
    nextPage();
    const cx = F4_WIDTH / 2;

    doc.setTextColor(0, 0, 0);
    doc.setFont('times', 'bold');
    doc.setFontSize(18);
    doc.text('RAPOR PESERTA DIDIK', cx, 36, { align: 'center' });

    doc.setFontSize(13.5);
    doc.text('SEKOLAH MENENGAH KEJURUAN (SMK)', cx, 45, { align: 'center' });

    doc.setFont('times', 'normal');
    doc.setFontSize(11);
    doc.text(
      `Program Keahlian: ${effectiveProgramKeahlian || 'Desain Komunikasi Visual'}`,
      cx,
      56,
      { align: 'center' }
    );
    doc.text(
      `Konsentrasi Keahlian: ${effectiveKonsentrasiKeahlian || 'Desain Komunikasi Visual'}`,
      cx,
      62,
      { align: 'center' }
    );

    if (logoPng) {
      doc.addImage(logoPng, 'PNG', cx - 23, 86, 46, 46);
    }

    doc.setFont('times', 'bold');
    doc.setFontSize(15);
    doc.text((school.namaSekolah || '').toUpperCase(), cx, 146, { align: 'center' });
    doc.setFont('times', 'normal');
    doc.setFontSize(10);
    doc.text(`NPSN: ${school.npsn || '-'}`, cx, 152, { align: 'center' });

    // Student Name Box
    const boxW = 132;
    const boxX = cx - boxW / 2;
    doc.setFontSize(10.5);
    doc.text('Nama Peserta Didik:', cx, 200, { align: 'center' });
    doc.setLineWidth(0.6);
    doc.rect(boxX, 203, boxW, 14);
    doc.setFont('times', 'bold');
    doc.setFontSize(12.5);
    const nameLines = doc.splitTextToSize(
      (student.namaLengkap || '-').toUpperCase(),
      boxW - 8
    ) as string[];
    doc.text(nameLines[0] || '-', cx, 211.5, { align: 'center' });

    // NIS / NISN Box
    doc.setFont('times', 'normal');
    doc.setFontSize(10.5);
    doc.text('NIS / NISN:', cx, 232, { align: 'center' });
    doc.setLineWidth(0.3);
    doc.rect(boxX, 235, boxW, 11);
    doc.setFont('times', 'bold');
    doc.setFontSize(11.5);
    doc.text(`${student.nis || '-'} / ${student.nisn || '-'}`, cx, 242, { align: 'center' });

    // Ministry footer
    doc.setFont('times', 'bold');
    doc.setFontSize(10.5);
    doc.text('KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH', cx, 298, { align: 'center' });
    doc.text('REPUBLIK INDONESIA', cx, 304, { align: 'center' });
  }

  // 2. IDENTITAS SEKOLAH
  if (options.includeSchoolIdentity) {
    nextPage();
    const cx = F4_WIDTH / 2;
    doc.setTextColor(0, 0, 0);
    doc.setFont('times', 'bold');
    doc.setFontSize(14);
    doc.text('RAPOR PESERTA DIDIK', cx, 26, { align: 'center' });
    doc.setFontSize(12);
    doc.text('SEKOLAH MENENGAH KEJURUAN (SMK)', cx, 33, { align: 'center' });
    doc.setFontSize(11.5);
    doc.text('IDENTITAS SEKOLAH', cx, 47, { align: 'center' });
    const idW = doc.getTextWidth('IDENTITAS SEKOLAH');
    doc.setLineWidth(0.3);
    doc.line(cx - idW / 2, 48.2, cx + idW / 2, 48.2);

    const schoolRows = [
      ['Nama Sekolah', school.namaSekolah],
      ['NPSN', school.npsn],
      ['NIS / NSS / NDS', school.nisNssNds],
      ['Alamat Sekolah', school.alamat],
      ['Kode Pos', school.kodePos],
      ['Telepon', school.telepon],
      ['Kelurahan / Desa', school.kelurahan],
      ['Kecamatan', school.kecamatan],
      ['Kota / Kabupaten', school.kotaKabupaten],
      ['Provinsi', school.provinsi],
      ['Website', school.website],
      ['E-mail', school.email],
      ['Program Keahlian', effectiveProgramKeahlian],
      ['Konsentrasi Keahlian', effectiveKonsentrasiKeahlian],
      ['Kepala Sekolah', school.namaKepalaSekolah],
      ['NIP', school.nipKepalaSekolah],
    ].map(([label, val]) => [label, ':', val || '-']);

    autoTable(doc, {
      startY: 58,
      margin: { left: MARGIN_X, right: MARGIN_X },
      theme: 'plain',
      styles: {
        font: 'times',
        fontSize: 10.5,
        textColor: [0, 0, 0],
        cellPadding: { top: 2.2, bottom: 2.2, left: 0.5, right: 1 },
      },
      columnStyles: {
        0: { cellWidth: 54 },
        1: { cellWidth: 6, halign: 'center' },
        2: { cellWidth: CONTENT_WIDTH - 60, fontStyle: 'bold' },
      },
      body: schoolRows,
    });

    const sigX = F4_WIDTH - MARGIN_X - 68;
    let sigY = Math.max(getLastY(doc, 220) + 18, 250);
    sigY = ensureSpace(doc, sigY, 45);
    doc.setFont('times', 'normal');
    doc.setFontSize(10);
    doc.text(
      `${setting.tempatTitiMangsa || 'Cirebon'}, ${formatDateId(
        student.diterimaPadaTanggal || setting.tanggalTitiMangsa
      )}`,
      sigX,
      sigY
    );
    doc.text('Kepala Sekolah,', sigX, sigY + 5);
    const hmY = sigY + 28;
    doc.setFont('times', 'bold');
    const hm = school.namaKepalaSekolah || '........................';
    doc.text(hm, sigX, hmY);
    doc.setLineWidth(0.25);
    doc.line(sigX, hmY + 0.8, sigX + doc.getTextWidth(hm), hmY + 0.8);
    doc.setFont('times', 'normal');
    doc.text(`NIP. ${school.nipKepalaSekolah || '-'}`, sigX, hmY + 4.8);
  }

  // 3. KETERANGAN DIRI PESERTA DIDIK
  if (options.includeStudentBio) {
    nextPage();
    const cx = F4_WIDTH / 2;
    doc.setTextColor(0, 0, 0);
    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    const bioTitle = 'KETERANGAN TENTANG DIRI PESERTA DIDIK';
    doc.text(bioTitle, cx, 22, { align: 'center' });
    const bioW = doc.getTextWidth(bioTitle);
    doc.setLineWidth(0.3);
    doc.line(cx - bioW / 2, 23.2, cx + bioW / 2, 23.2);

    const bioItems: [string, string, string][] = [
      ['1.', 'Nama Peserta Didik (Lengkap)', (student.namaLengkap || '-').toUpperCase()],
      ['2.', 'Nomor Induk / NISN', `${student.nis || '-'} / ${student.nisn || '-'}`],
      [
        '3.',
        'Tempat, Tanggal Lahir',
        `${student.tempatLahir || '-'}, ${formatDateId(student.tanggalLahir)}`,
      ],
      ['4.', 'Jenis Kelamin', student.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'],
      ['5.', 'Agama', student.agama],
      ['6.', 'Status dalam Keluarga', student.statusDalamKeluarga],
      ['7.', 'Anak Ke-', student.anakKe],
      ['8.', 'Alamat Peserta Didik', student.alamatSiswa],
      ['9.', 'Nomor Telepon Rumah / HP', student.teleponSiswa],
      ['10.', 'Sekolah Asal', student.sekolahAsal],
      ['11.', 'Diterima di Sekolah Ini', ''],
      ['', 'a. Di Kelas', student.diterimaDiKelas],
      ['', 'b. Pada Tanggal', formatDateId(student.diterimaPadaTanggal)],
      ['12.', 'Nama Orang Tua', ''],
      ['', 'a. Ayah', student.namaAyah],
      ['', 'b. Ibu', student.namaIbu],
      ['13.', 'Alamat Orang Tua', student.alamatOrangTua],
      ['', 'Nomor Telepon Rumah / HP', student.teleponOrangTua],
      ['14.', 'Pekerjaan Orang Tua', ''],
      ['', 'a. Ayah', student.pekerjaanAyah],
      ['', 'b. Ibu', student.pekerjaanIbu],
      ['15.', 'Nama Wali Peserta Didik', student.namaWali],
      ['16.', 'Alamat Wali Peserta Didik', student.alamatWali],
      ['', 'Nomor Telepon Rumah / HP', student.teleponWali],
      ['17.', 'Pekerjaan Wali Peserta Didik', student.pekerjaanWali],
    ];

    autoTable(doc, {
      startY: 32,
      margin: { left: MARGIN_X, right: MARGIN_X },
      theme: 'plain',
      styles: {
        font: 'times',
        fontSize: 9.8,
        textColor: [0, 0, 0],
        cellPadding: { top: 1.4, bottom: 1.4, left: 0.5, right: 1 },
      },
      columnStyles: {
        0: { cellWidth: 9 },
        1: { cellWidth: 58 },
        2: { cellWidth: 5, halign: 'center' },
        3: { cellWidth: CONTENT_WIDTH - 72 },
      },
      body: bioItems.map(([no, label, val]) => {
        const isSection = no !== '' && val === '';
        return [
          no,
          { content: label, styles: { cellPadding: { left: no === '' ? 3 : 0.5, top: 1.4, bottom: 1.4 } } },
          isSection ? '' : ':',
          isSection ? '' : val || '-',
        ];
      }),
    });

    const bottomY = Math.max(getLastY(doc, 220) + 14, 250);
    const y = ensureSpace(doc, bottomY, 45);
    // Pas Foto 3x4 box
    doc.setLineWidth(0.3);
    doc.rect(MARGIN_X + 24, y, 30, 40);
    doc.setFont('times', 'normal');
    doc.setFontSize(8.5);
    doc.text('Pas Foto', MARGIN_X + 39, y + 18, { align: 'center' });
    doc.text('3 x 4', MARGIN_X + 39, y + 23, { align: 'center' });

    const sigX = F4_WIDTH - MARGIN_X - 70;
    doc.setFontSize(9.8);
    doc.text(
      `${setting.tempatTitiMangsa || 'Cirebon'}, ${formatDateId(
        student.diterimaPadaTanggal || setting.tanggalTitiMangsa
      )}`,
      sigX,
      y + 3
    );
    doc.text('Kepala Sekolah,', sigX, y + 8);
    const hmY = y + 31;
    doc.setFont('times', 'bold');
    const hm = school.namaKepalaSekolah || '........................';
    doc.text(hm, sigX, hmY);
    doc.setLineWidth(0.25);
    doc.line(sigX, hmY + 0.8, sigX + doc.getTextWidth(hm), hmY + 0.8);
    doc.setFont('times', 'normal');
    doc.text(`NIP. ${school.nipKepalaSekolah || '-'}`, sigX, hmY + 4.8);
  }

  // 4A. LAPORAN HASIL BELAJAR (SEM 1–5)
  if (options.includeMainReport && !isPkl) {
    nextPage();
    const subjects = resolveSubjectsForSemester(academicSem, state.classSubjects?.[academicSem]);
    const groupA = subjects.filter((s) => s.group === 'A');
    const groupB = subjects.filter((s) => s.group === 'B');
    const studentGrades = state.grades[academicSem]?.[student.id] ?? {};
    const studentMeta =
      state.semesterMeta[academicSem]?.[student.id] ?? createEmptySemesterMeta();
    const filledEkskul = studentMeta.ekskul.filter((e) => e.nama.trim() !== '');

    let y = drawReportHeaderGrid(
      doc,
      MARGIN_TOP,
      [
        ['Nama Peserta Didik', (student.namaLengkap || '-').toUpperCase(), true],
        ['NIS / NISN', `${student.nis || '-'} / ${student.nisn || '-'}`],
        ['Sekolah', school.namaSekolah],
        ['Alamat', fullSchoolAddress],
      ],
      [
        ['Kelas', setting.kelas],
        ['Fase', setting.fase],
        ['Semester', semesterLabel(semester)],
        ['Tahun Pelajaran', setting.tahunPelajaran],
      ]
    );

    doc.setFont('times', 'bold');
    doc.setFontSize(11);
    doc.text('LAPORAN HASIL BELAJAR', F4_WIDTH / 2, y + 2, { align: 'center' });
    y += 6;

    const gradeBody: Array<Array<string | Record<string, unknown>>> = [];
    gradeBody.push([
      {
        content: `A. ${SUBJECT_GROUPS.A}`,
        colSpan: 4,
        styles: { fillColor: [248, 250, 252], fontStyle: 'bold' },
      },
    ]);
    groupA.forEach((subj, idx) => {
      const g = studentGrades[subj.code];
      const nilaiStr =
        g?.nilai !== null && g?.nilai !== undefined ? String(g.nilai) : '-';
      gradeBody.push([
        { content: String(idx + 1), rowSpan: 2, styles: { halign: 'center' } },
        { content: subj.name, rowSpan: 2 },
        {
          content: nilaiStr,
          rowSpan: 2,
          styles: { halign: 'center', valign: 'middle', fontStyle: 'bold' },
        },
        { content: g?.cp || '-', styles: { fontSize: 8.3 } },
      ]);
      gradeBody.push([{ content: g?.saran || '-', styles: { fontSize: 8.3 } }]);
    });

    gradeBody.push([
      {
        content: `B. ${SUBJECT_GROUPS.B}`,
        colSpan: 4,
        styles: { fillColor: [248, 250, 252], fontStyle: 'bold' },
      },
    ]);
    groupB.forEach((subj, idx) => {
      const g = studentGrades[subj.code];
      const nilaiStr =
        g?.nilai !== null && g?.nilai !== undefined ? String(g.nilai) : '-';
      gradeBody.push([
        { content: String(idx + 1), rowSpan: 2, styles: { halign: 'center' } },
        { content: subj.name, rowSpan: 2 },
        {
          content: nilaiStr,
          rowSpan: 2,
          styles: { halign: 'center', valign: 'middle', fontStyle: 'bold' },
        },
        { content: g?.cp || '-', styles: { fontSize: 8.3 } },
      ]);
      gradeBody.push([{ content: g?.saran || '-', styles: { fontSize: 8.3 } }]);
    });

    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN_X, right: MARGIN_X, top: MARGIN_TOP, bottom: MARGIN_BOTTOM },
      theme: 'grid',
      styles: {
        font: 'times',
        fontSize: 9,
        textColor: [0, 0, 0],
        lineColor: [0, 0, 0],
        lineWidth: 0.2,
        cellPadding: 1.5,
        valign: 'top',
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [0, 0, 0],
        fontStyle: 'bold',
        halign: 'center',
        valign: 'middle',
      },
      columnStyles: {
        0: { cellWidth: 9 },
        1: { cellWidth: 50 },
        2: { cellWidth: 18 },
        3: { cellWidth: CONTENT_WIDTH - 77 },
      },
      head: [['No', 'Mata Pelajaran', 'Nilai Akhir', 'Capaian Kompetensi']],
      body: gradeBody as never,
    });

    y = getLastY(doc, y + 40) + 5;
    y = ensureSpace(doc, y, 28);

    // Ekstrakurikuler
    doc.setFont('times', 'bold');
    doc.setFontSize(9.2);
    doc.text('Ekstrakurikuler', MARGIN_X, y);
    y += 1.8;

    const ekskulRows =
      filledEkskul.length === 0
        ? [['1', '-', '-', '-']]
        : filledEkskul.map((ek, i) => [
            String(i + 1),
            ek.nama,
            ek.predikat || '-',
            ek.keterangan || '-',
          ]);

    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN_X, right: MARGIN_X, top: MARGIN_TOP, bottom: MARGIN_BOTTOM },
      theme: 'grid',
      styles: {
        font: 'times',
        fontSize: 8.8,
        textColor: [0, 0, 0],
        lineColor: [0, 0, 0],
        lineWidth: 0.2,
        cellPadding: 1.5,
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [0, 0, 0],
        fontStyle: 'bold',
        halign: 'center',
      },
      columnStyles: {
        0: { cellWidth: 9, halign: 'center' },
        1: { cellWidth: 48 },
        2: { cellWidth: 26, halign: 'center' },
        3: { cellWidth: CONTENT_WIDTH - 83 },
      },
      head: [['No', 'Kegiatan Ekstrakurikuler', 'Predikat', 'Keterangan']],
      body: ekskulRows,
    });

    y = getLastY(doc, y + 20) + 5;
    y = ensureSpace(doc, y, 30);

    // Ketidakhadiran (Left) & Catatan Wali Kelas (Right)
    doc.setFont('times', 'bold');
    doc.setFontSize(9.2);
    doc.text('Ketidakhadiran', MARGIN_X, y);
    doc.text('Catatan Wali Kelas', MARGIN_X + 78, y);
    y += 1.8;

    const attWidth = 72;
    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN_X, right: F4_WIDTH - MARGIN_X - attWidth },
      tableWidth: attWidth,
      theme: 'grid',
      styles: {
        font: 'times',
        fontSize: 8.8,
        textColor: [0, 0, 0],
        lineColor: [0, 0, 0],
        lineWidth: 0.2,
        cellPadding: 1.5,
      },
      columnStyles: {
        0: { cellWidth: 40 },
        1: { cellWidth: 32, halign: 'center' },
      },
      body: [
        ['Sakit', `${studentMeta.kehadiran.sakit} hari`],
        ['Izin', `${studentMeta.kehadiran.izin} hari`],
        ['Tanpa Keterangan', `${studentMeta.kehadiran.tanpaKeterangan} hari`],
      ],
    });
    const attEndY = getLastY(doc, y + 18);

    const noteX = MARGIN_X + 78;
    const noteW = CONTENT_WIDTH - 78;
    doc.setFont('times', 'normal');
    doc.setFontSize(8.8);
    const noteLines = doc.splitTextToSize(
      studentMeta.catatanWaliKelas || '-',
      noteW - 4
    ) as string[];
    const noteBoxH = Math.max(attEndY - y, noteLines.length * 4 + 4);
    doc.setLineWidth(0.2);
    doc.rect(noteX, y, noteW, noteBoxH);
    doc.text(noteLines, noteX + 2, y + 4.5);

    y = Math.max(attEndY, y + noteBoxH) + 8;

    drawThreeSignatures(
      doc,
      y,
      titiMangsa,
      'Orang Tua / Wali,',
      '...........................................',
      'Wali Kelas,',
      setting.namaWaliKelas || '........................',
      setting.nipWaliKelas || '-',
      school.namaKepalaSekolah,
      school.nipKepalaSekolah
    );
  }

  // 5. RAPOR P5 (SEM 1–5)
  if (options.includeP5 && !isPkl) {
    nextPage();
    const p5Cfg = state.p5Config[academicSem];
    const activeP5Projects = p5Cfg.projects.filter((p) => p.aktif && p.judul.trim() !== '');

    doc.setTextColor(0, 0, 0);
    doc.setFont('times', 'bold');
    doc.setFontSize(11);
    doc.text('RAPOR PROJEK PENGUATAN', F4_WIDTH / 2, MARGIN_TOP + 3, { align: 'center' });
    doc.text('PROFIL PELAJAR PANCASILA', F4_WIDTH / 2, MARGIN_TOP + 8, { align: 'center' });

    let y = drawReportHeaderGrid(
      doc,
      MARGIN_TOP + 12,
      [
        ['Nama Sekolah', school.namaSekolah],
        ['Alamat', fullSchoolAddress],
        ['Nama Peserta Didik', (student.namaLengkap || '-').toUpperCase(), true],
        ['NIS / NISN', `${student.nis || '-'} / ${student.nisn || '-'}`],
      ],
      [
        ['Kelas', setting.kelas],
        ['Fase', setting.fase],
        ['Semester', semesterLabel(semester)],
        ['Tahun Pelajaran', setting.tahunPelajaran],
      ],
      true
    );

    if (activeP5Projects.length === 0) {
      doc.setFont('times', 'italic');
      doc.setFontSize(9.5);
      doc.text(
        `Belum ada proyek P5 yang dikonfigurasi untuk Semester ${toRoman(semester)}.`,
        F4_WIDTH / 2,
        y + 12,
        { align: 'center' }
      );
      y += 22;
    } else {
      activeP5Projects.forEach((proj, pIdx) => {
        const assess = state.p5Assessments[academicSem]?.[proj.id]?.[student.id];
        const activeDims = getActiveP5Dimensions(proj.activeDimensi);

        y = ensureSpace(doc, y, 36 + activeDims.length * 7);

        doc.setFont('times', 'bold');
        doc.setFontSize(9.5);
        doc.text(`Projek ${pIdx + 1} | ${proj.judul}`, MARGIN_X, y);
        y += 4.2;

        if (proj.tema) {
          doc.setFont('times', 'bold');
          doc.setFontSize(8.6);
          doc.text(`Tema: ${proj.tema}`, MARGIN_X, y);
          y += 4;
        }
        if (proj.deskripsi) {
          doc.setFont('times', 'normal');
          doc.setFontSize(8.6);
          const descLines = doc.splitTextToSize(proj.deskripsi, CONTENT_WIDTH) as string[];
          doc.text(descLines, MARGIN_X, y);
          y += descLines.length * 3.7 + 1.5;
        }

        const p5Rows: Array<Array<string | Record<string, unknown>>> = activeDims.map(
          (dim, dIdx) => {
            const val = assess?.dimensi?.[dim.id] ?? '';
            return [
              String(dIdx + 1),
              dim.label,
              ...PREDICATES.map((p) => (val === p ? '__CHECK__' : '')),
            ];
          }
        );
        p5Rows.push([
          {
            content: `Catatan Proses: ${assess?.catatanProses || '-'}`,
            colSpan: 6,
            styles: { fillColor: [248, 250, 252], fontSize: 8.6 },
          },
        ]);

        autoTable(doc, {
          startY: y,
          margin: { left: MARGIN_X, right: MARGIN_X, top: MARGIN_TOP, bottom: MARGIN_BOTTOM },
          theme: 'grid',
          styles: {
            font: 'times',
            fontSize: 8.7,
            textColor: [0, 0, 0],
            lineColor: [0, 0, 0],
            lineWidth: 0.2,
            cellPadding: 1.5,
            valign: 'middle',
          },
          headStyles: {
            fillColor: [241, 245, 249],
            textColor: [0, 0, 0],
            fontStyle: 'bold',
            halign: 'center',
          },
          columnStyles: {
            0: { cellWidth: 9, halign: 'center' },
            1: { cellWidth: CONTENT_WIDTH - 61 },
            2: { cellWidth: 13, halign: 'center' },
            3: { cellWidth: 13, halign: 'center' },
            4: { cellWidth: 13, halign: 'center' },
            5: { cellWidth: 13, halign: 'center' },
          },
          head: [['No', 'Dimensi Profil Pelajar Pancasila', ...PREDICATES]],
          body: p5Rows as never,
          didParseCell: (hookData) => {
            if (hookData.section === 'body' && hookData.cell.raw === '__CHECK__') {
              hookData.cell.text = [''];
            }
          },
          didDrawCell: (hookData) => {
            if (hookData.section === 'body' && hookData.cell.raw === '__CHECK__') {
              const cx = hookData.cell.x + hookData.cell.width / 2;
              const cy = hookData.cell.y + hookData.cell.height / 2;
              doc.setDrawColor(0, 0, 0);
              doc.setLineWidth(0.55);
              doc.line(cx - 1.6, cy + 0.1, cx - 0.3, cy + 1.4);
              doc.line(cx - 0.3, cy + 1.4, cx + 1.8, cy - 1.3);
            }
          },
        });

        y = getLastY(doc, y + 30) + 6;
      });
    }

    // Legend Box
    y = ensureSpace(doc, y, 24);
    const legendPad = 2.5;
    const colW = (CONTENT_WIDTH - legendPad * 3) / 2;
    doc.setFont('times', 'bold');
    doc.setFontSize(8);
    const legendTitleY = y + 4;
    let leftLegH = 0;
    let rightLegH = 0;
    const leftItems = PREDICATES.filter((_, idx) => idx % 2 === 0);
    const rightItems = PREDICATES.filter((_, idx) => idx % 2 === 1);

    const calcLines = (items: Exclude<P5Predicate, ''>[]) =>
      items.map((p) => {
        const text = `${p} (${P5_PREDICATE_INFO[p].title}): ${P5_PREDICATE_INFO[p].desc}`;
        return doc.splitTextToSize(text, colW) as string[];
      });

    doc.setFont('times', 'normal');
    const leftLines = calcLines(leftItems);
    const rightLines = calcLines(rightItems);
    leftLines.forEach((l) => (leftLegH += l.length * 3.4 + 1));
    rightLines.forEach((l) => (rightLegH += l.length * 3.4 + 1));
    const legendH = 7 + Math.max(leftLegH, rightLegH) + 2;

    doc.setLineWidth(0.25);
    doc.rect(MARGIN_X, y, CONTENT_WIDTH, legendH);
    doc.setFont('times', 'bold');
    doc.text('KETERANGAN TINGKAT PENCAPAIAN PESERTA DIDIK:', MARGIN_X + legendPad, legendTitleY);

    doc.setFont('times', 'normal');
    let ly = legendTitleY + 4.2;
    leftLines.forEach((lines) => {
      doc.text(lines, MARGIN_X + legendPad, ly);
      ly += lines.length * 3.4 + 1;
    });
    let ry = legendTitleY + 4.2;
    rightLines.forEach((lines) => {
      doc.text(lines, MARGIN_X + legendPad * 2 + colW, ry);
      ry += lines.length * 3.4 + 1;
    });

    y += legendH + 8;

    drawThreeSignatures(
      doc,
      y,
      titiMangsa,
      'Orang Tua / Wali,',
      '...........................................',
      'Wali Kelas,',
      setting.namaWaliKelas || '........................',
      setting.nipWaliKelas || '-',
      school.namaKepalaSekolah,
      school.nipKepalaSekolah
    );
  }

  // 4B. RAPOR PKL (SEM 6)
  if (options.includeMainReport && isPkl) {
    nextPage();
    const pkl = state.pklRecords[student.id] ?? createEmptyPklRecord();
    const pklScores = pkl.tujuanPembelajaran
      .map((t) => t.skor)
      .filter((v): v is number => v !== null && !Number.isNaN(v));
    const pklAvg =
      pklScores.length > 0
        ? (pklScores.reduce((a, b) => a + b, 0) / pklScores.length).toFixed(1).replace('.', ',')
        : '-';

    doc.setTextColor(0, 0, 0);
    doc.setFont('times', 'bold');
    doc.setFontSize(11.5);
    doc.text('DAFTAR NILAI PESERTA DIDIK', F4_WIDTH / 2, MARGIN_TOP + 3, { align: 'center' });
    doc.text('PRAKTIK KERJA LAPANGAN (PKL)', F4_WIDTH / 2, MARGIN_TOP + 8.5, { align: 'center' });
    doc.setFontSize(9.5);
    doc.text(
      `${school.namaSekolah} · Tahun Pelajaran ${setting.tahunPelajaran}`,
      F4_WIDTH / 2,
      MARGIN_TOP + 13.5,
      { align: 'center' }
    );

    const pklMetaRows = [
      ['Nama Peserta Didik', (student.namaLengkap || '-').toUpperCase()],
      ['NIS / NISN', `${student.nis || '-'} / ${student.nisn || '-'}`],
      ['Kelas / Semester', `${setting.kelas} / Semester VI (Genap)`],
      ['Program Keahlian', effectiveProgramKeahlian],
      ['Konsentrasi Keahlian', effectiveKonsentrasiKeahlian],
      ['Tempat PKL (DU/DI)', pkl.tempatPkl],
      ['Alamat Tempat PKL', pkl.alamatPkl],
      [
        'Tanggal PKL',
        pkl.tanggalMulai || pkl.tanggalSelesai
          ? `${formatDateId(pkl.tanggalMulai)} s.d. ${formatDateId(pkl.tanggalSelesai)}`
          : '-',
      ],
      ['Nama Instruktur Dunia Kerja', pkl.namaInstruktur],
      ['Nama Guru Pembimbing', pkl.namaPembimbing],
    ].map(([label, val]) => [label, ':', val || '-']);

    autoTable(doc, {
      startY: MARGIN_TOP + 19,
      margin: { left: MARGIN_X, right: MARGIN_X },
      theme: 'plain',
      styles: {
        font: 'times',
        fontSize: 9.5,
        textColor: [0, 0, 0],
        cellPadding: { top: 0.9, bottom: 0.9, left: 0.5, right: 1 },
      },
      columnStyles: {
        0: { cellWidth: 56 },
        1: { cellWidth: 5, halign: 'center' },
        2: { cellWidth: CONTENT_WIDTH - 61, fontStyle: 'bold' },
      },
      body: pklMetaRows,
    });

    let y = getLastY(doc, 90) + 5;

    const pklObjBody: Array<Array<string | Record<string, unknown>>> = PKL_OBJECTIVES.map((obj) => {
      const item = pkl.tujuanPembelajaran[obj.index];
      const skorStr =
        item.skor !== null && !Number.isNaN(item.skor) ? String(item.skor) : '-';
      return [
        String(obj.index + 1),
        obj.title,
        skorStr,
        item.deskripsi || '-',
      ];
    });
    pklObjBody.push([
      {
        content: 'Rata-rata Skor',
        colSpan: 2,
        styles: { halign: 'right', fontStyle: 'bold', fillColor: [248, 250, 252] },
      },
      {
        content: pklAvg,
        styles: { halign: 'center', fontStyle: 'bold', fillColor: [248, 250, 252] },
      },
      { content: '', styles: { fillColor: [248, 250, 252] } },
    ]);

    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN_X, right: MARGIN_X, top: MARGIN_TOP, bottom: MARGIN_BOTTOM },
      theme: 'grid',
      styles: {
        font: 'times',
        fontSize: 9,
        textColor: [0, 0, 0],
        lineColor: [0, 0, 0],
        lineWidth: 0.2,
        cellPadding: 1.6,
        valign: 'top',
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [0, 0, 0],
        fontStyle: 'bold',
        halign: 'center',
        valign: 'middle',
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 58 },
        2: { cellWidth: 18, halign: 'center', valign: 'middle', fontStyle: 'bold' },
        3: { cellWidth: CONTENT_WIDTH - 86 },
      },
      head: [['No', 'Tujuan Pembelajaran', 'Skor', 'Deskripsi']],
      body: pklObjBody as never,
    });

    y = getLastY(doc, y + 60) + 5;
    y = ensureSpace(doc, y, 28);

    // Catatan Selama PKL
    doc.setFont('times', 'bold');
    doc.setFontSize(9.2);
    doc.text('Catatan Selama PKL', MARGIN_X, y);
    y += 1.8;
    doc.setFont('times', 'normal');
    doc.setFontSize(9);
    const pklNoteLines = doc.splitTextToSize(pkl.catatan || '-', CONTENT_WIDTH - 5) as string[];
    const pklNoteH = Math.max(18, pklNoteLines.length * 4 + 4);
    doc.setLineWidth(0.2);
    doc.rect(MARGIN_X, y, CONTENT_WIDTH, pklNoteH);
    doc.text(pklNoteLines, MARGIN_X + 2.5, y + 5);

    y += pklNoteH + 5;
    y = ensureSpace(doc, y, 26);

    doc.setFont('times', 'bold');
    doc.setFontSize(9.2);
    doc.text('Ketidakhadiran', MARGIN_X, y);
    y += 1.8;

    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN_X, right: F4_WIDTH - MARGIN_X - 78 },
      tableWidth: 78,
      theme: 'grid',
      styles: {
        font: 'times',
        fontSize: 9,
        textColor: [0, 0, 0],
        lineColor: [0, 0, 0],
        lineWidth: 0.2,
        cellPadding: 1.5,
      },
      columnStyles: {
        0: { cellWidth: 46 },
        1: { cellWidth: 32, halign: 'center' },
      },
      body: [
        ['Sakit', `${pkl.kehadiran.sakit} hari`],
        ['Izin', `${pkl.kehadiran.izin} hari`],
        ['Tanpa Keterangan', `${pkl.kehadiran.tanpaKeterangan} hari`],
      ],
    });

    y = getLastY(doc, y + 20) + 8;

    drawThreeSignatures(
      doc,
      y,
      titiMangsa,
      'Instruktur Dunia Kerja,',
      pkl.namaInstruktur || '........................................',
      'Guru Pembimbing,',
      pkl.namaPembimbing || setting.namaWaliKelas || '........................................',
      null,
      school.namaKepalaSekolah,
      school.nipKepalaSekolah
    );
  }
}

export async function generateReportPdf(
  options: GenerateReportPdfOptions
): Promise<{ blob: Blob; filename: string }> {
  const { state, students, semester, logoColorMode, onProgress } = options;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [F4_WIDTH, F4_HEIGHT],
    compress: true,
  });

  const logoPng = options.includeCover
    ? await prepareLogoPng(
        state.school.logoDataUrl || '/assets/aistudio/logo_2479db13.png',
        logoColorMode === 'monochrome'
      )
    : null;

  const isFirstPage = { value: true };
  for (let i = 0; i < students.length; i++) {
    onProgress?.(i + 1, students.length);
    renderStudentPages(doc, state, students[i], semester, options, logoPng, isFirstPage);
    if (i > 0 && i % 5 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  const blob = doc.output('blob');
  const semSlug = toRoman(semester).toLowerCase();
  const classSlug = (state.semesterSettings[semester]?.kelas || 'kelas')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');

  let filename: string;
  if (students.length === 1) {
    const stuSlug = (students[0].namaLengkap || 'siswa')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    filename = `rapor-f4-${stuSlug}-sem-${semSlug}.pdf`;
  } else {
    filename = `rapor-f4-semua-${classSlug}-sem-${semSlug}.pdf`;
  }

  return { blob, filename };
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
