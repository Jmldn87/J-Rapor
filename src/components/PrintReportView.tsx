import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  FileDown,
  Files,
  Loader2,
  Printer,
  ZoomIn,
} from 'lucide-react';
import type { AcademicSemester, ERaporState, P5Predicate, Semester } from '../types';
import {
  createEmptyPklRecord,
  createEmptySemesterMeta,
  getActiveP5Dimensions,
  P5_PREDICATE_INFO,
  PKL_OBJECTIVES,
  resolveSubjectsForSemester,
  SUBJECT_GROUPS,
} from '../data/curriculum';
import {
  formatDateId,
  getMissingReportItems,
  semesterLabel,
  toRoman,
  type ReportMissingTarget,
} from '../utils/format';
import { generateReportPdf, triggerBlobDownload } from '../utils/reportPdf';

interface PrintReportViewProps {
  state: ERaporState;
  initialStudentId: string;
  initialSemester: Semester;
  allowedSemesters?: Semester[];
  onNavigateToMissing?: (target: ReportMissingTarget, studentId: string, semester: Semester) => void;
  onNotify?: (message: string) => void;
}

const ALL_SEMESTERS: Semester[] = [1, 2, 3, 4, 5, 6];
const PREDICATES: Exclude<P5Predicate, ''>[] = ['BB', 'MB', 'BSH', 'SB'];

export function PrintReportView({
  state,
  initialStudentId,
  initialSemester,
  allowedSemesters,
  onNavigateToMissing,
  onNotify,
}: PrintReportViewProps) {
  const allowedKey = (allowedSemesters ?? []).join(',');
  const visibleSemesters = useMemo(
    () =>
      allowedSemesters && allowedSemesters.length > 0
        ? ALL_SEMESTERS.filter((s) => allowedSemesters.includes(s))
        : ALL_SEMESTERS,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allowedKey]
  );

  const sortedStudents = useMemo(
    () => state.students.slice().sort((a, b) => a.noUrut - b.noUrut),
    [state.students]
  );

  const [studentId, setStudentId] = useState<string>(
    initialStudentId || sortedStudents[0]?.id || ''
  );
  const [semester, setSemester] = useState<Semester>(
    visibleSemesters.includes(initialSemester) ? initialSemester : visibleSemesters[0]
  );

  const [includeCover, setIncludeCover] = useState(true);
  const [includeSchoolIdentity, setIncludeSchoolIdentity] = useState(true);
  const [includeStudentBio, setIncludeStudentBio] = useState(true);
  const [includeMainReport, setIncludeMainReport] = useState(true);
  const [includeP5, setIncludeP5] = useState(true);
  const [logoColorMode, setLogoColorMode] = useState<'monochrome' | 'color'>('monochrome');
  const [previewZoom, setPreviewZoom] = useState<'auto' | 0.7 | 0.85 | 1>('auto');
  const [stageDims, setStageDims] = useState<{
    containerWidth: number;
    stageWidth: number;
    stageHeight: number;
  }>({ containerWidth: 820, stageWidth: 813, stageHeight: 0 });
  const [pdfExportState, setPdfExportState] = useState<{
    mode: 'single' | 'all' | null;
    current: number;
    total: number;
  }>({ mode: null, current: 0, total: 0 });
  const [isPreparingPrint, setIsPreparingPrint] = useState(false);

  const prevInitialStudentIdRef = useRef(initialStudentId);
  useEffect(() => {
    if (initialStudentId !== prevInitialStudentIdRef.current) {
      prevInitialStudentIdRef.current = initialStudentId;
      if (initialStudentId && sortedStudents.some((s) => s.id === initialStudentId)) {
        setStudentId(initialStudentId);
        return;
      }
    }
    setStudentId((prev) =>
      sortedStudents.some((s) => s.id === prev) ? prev : sortedStudents[0]?.id ?? ''
    );
  }, [initialStudentId, sortedStudents]);

  const prevInitialSemesterRef = useRef(initialSemester);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const printStageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (initialSemester !== prevInitialSemesterRef.current) {
      prevInitialSemesterRef.current = initialSemester;
      if (visibleSemesters.includes(initialSemester)) {
        setSemester(initialSemester);
        return;
      }
    }
    setSemester((prev) =>
      visibleSemesters.includes(prev) ? prev : visibleSemesters[0]
    );
  }, [initialSemester, visibleSemesters]);

  // Reset internal preview scroll to top whenever student or semester changes
  useEffect(() => {
    if (previewScrollRef.current) {
      previewScrollRef.current.scrollTop = 0;
      previewScrollRef.current.scrollLeft = 0;
    }
  }, [studentId, semester]);

  useEffect(() => {
    const scrollEl = previewScrollRef.current;
    const stage = printStageRef.current;
    if (!scrollEl || !stage) return;

    const measure = () => {
      const styles = window.getComputedStyle(scrollEl);
      const padX =
        (parseFloat(styles.paddingLeft) || 0) + (parseFloat(styles.paddingRight) || 0);
      const availableW = Math.max(260, scrollEl.clientWidth - padX);
      setStageDims({
        containerWidth: availableW || 820,
        stageWidth: stage.offsetWidth || 813,
        stageHeight: stage.scrollHeight || 0,
      });
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(scrollEl);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [
    studentId,
    semester,
    includeCover,
    includeSchoolIdentity,
    includeStudentBio,
    includeMainReport,
    includeP5,
  ]);

  const effectiveScale = useMemo(() => {
    if (previewZoom !== 'auto') return previewZoom;
    const baseWidth = stageDims.stageWidth > 0 ? stageDims.stageWidth : 813;
    const ratio = stageDims.containerWidth / baseWidth;
    return Math.min(1, Math.max(0.32, Number(ratio.toFixed(3))));
  }, [previewZoom, stageDims]);

  const studentIdx = sortedStudents.findIndex((s) => s.id === studentId);
  const student = sortedStudents[studentIdx >= 0 ? studentIdx : 0];
  const studentReadinessMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getMissingReportItems>>();
    for (const s of sortedStudents) {
      map.set(s.id, getMissingReportItems(state, s, semester));
    }
    return map;
  }, [state, sortedStudents, semester]);
  const readyCount = useMemo(() => {
    let count = 0;
    for (const list of studentReadinessMap.values()) {
      if (list.length === 0) count++;
    }
    return count;
  }, [studentReadinessMap]);
  const school = state.school;
  const setting = state.semesterSettings[semester];
  const isPkl = semester === 6;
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

  const hasAnyPageSelected =
    includeCover ||
    includeSchoolIdentity ||
    includeStudentBio ||
    includeMainReport ||
    (!isPkl && includeP5);

  const handlePrint = async () => {
    if (!hasAnyPageSelected) {
      onNotify?.('Centang minimal satu halaman rapor terlebih dahulu.');
      return;
    }

    const sandboxBlockedMessage =
      'Pratinjau cetak diblokir oleh sandbox browser. Silakan gunakan tombol Simpan PDF atau buka aplikasi di tab baru / setelah deploy ke Vercel.';

    const stage = printStageRef.current;
    if (!stage) {
      onNotify?.('Tidak ada halaman rapor yang siap dicetak.');
      return;
    }

    const sheetsHtml = Array.from(stage.querySelectorAll('.report-sheet'))
      .map((el) => el.outerHTML)
      .join('\n');

    if (!sheetsHtml) {
      onNotify?.('Tidak ada halaman rapor yang siap dicetak.');
      return;
    }

    setIsPreparingPrint(true);
    let iframe: HTMLIFrameElement | null = null;
    const cleanup = () => {
      if (iframe?.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
      iframe = null;
    };

    try {
      const styleTags = Array.from(
        document.querySelectorAll('style, link[rel="stylesheet"]')
      )
        .map((node) => node.outerHTML)
        .join('\n');

      const baseHref = `${window.location.origin}/`;
      const safeTitle = `Rapor ${(student?.namaLengkap || 'Peserta Didik')
        .toUpperCase()
        .replace(/[<>"]/g, '')} - Semester ${toRoman(semester)}`;

      const docHtml = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <base href="${baseHref}" />
  <title>${safeTitle}</title>
  ${styleTags}
  <style>
    @page {
      size: 215mm 330mm;
      margin: 0;
    }
    html, body {
      display: block !important;
      visibility: visible !important;
      background: #ffffff !important;
      height: auto !important;
      min-height: 0 !important;
      max-height: none !important;
      width: 100% !important;
      overflow: visible !important;
      margin: 0 !important;
      padding: 0 !important;
    }
    .report-sheet {
      display: block !important;
      visibility: visible !important;
      width: 215mm !important;
      min-height: 0 !important;
      padding: 13mm 15mm !important;
      box-sizing: border-box !important;
      margin: 0 !important;
      border: none !important;
      box-shadow: none !important;
      page-break-after: always !important;
      break-after: page !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .report-sheet:last-of-type {
      page-break-after: auto !important;
      break-after: auto !important;
    }
    .report-sheet-cover {
      min-height: 328mm !important;
    }
    .report-table tr, .avoid-break {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
  </style>
</head>
<body>
  ${sheetsHtml}
</body>
</html>`;

      iframe = document.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '215mm';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.opacity = '0';
      iframe.style.pointerEvents = 'none';
      document.body.appendChild(iframe);

      const frameWin = iframe.contentWindow;
      const frameDoc = frameWin?.document;
      if (!frameWin || !frameDoc) {
        cleanup();
        onNotify?.(sandboxBlockedMessage);
        return;
      }

      await new Promise<void>((resolve) => {
        const currentFrame = iframe;
        if (!currentFrame) {
          resolve();
          return;
        }
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        currentFrame.onload = done;
        frameDoc.open();
        frameDoc.write(docHtml);
        frameDoc.close();
        window.setTimeout(done, 700);
      });

      // Wait briefly for logo images and fonts inside the print iframe
      const images = Array.from(frameDoc.images ?? []);
      if (images.length > 0) {
        await Promise.race([
          Promise.all(
            images.map((img) =>
              img.complete
                ? Promise.resolve()
                : new Promise<void>((resolve) => {
                    img.onload = () => resolve();
                    img.onerror = () => resolve();
                  })
            )
          ),
          new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
        ]);
      }

      const fontReady = (frameDoc as Document & { fonts?: FontFaceSet }).fonts?.ready;
      if (fontReady) {
        await Promise.race([
          fontReady,
          new Promise<void>((resolve) => window.setTimeout(resolve, 600)),
        ]);
      }

      let afterPrintFired = false;
      frameWin.onafterprint = () => {
        afterPrintFired = true;
        cleanup();
      };

      const startTime = performance.now();
      frameWin.focus();
      frameWin.print();
      const elapsed = performance.now() - startTime;

      const isEmbedded = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();

      if (isEmbedded && !afterPrintFired && elapsed < 120) {
        onNotify?.(sandboxBlockedMessage);
      }

      window.setTimeout(cleanup, 60_000);
    } catch {
      cleanup();
      onNotify?.(sandboxBlockedMessage);
    } finally {
      setIsPreparingPrint(false);
    }
  };

  const handleExportPdf = async (mode: 'single' | 'all') => {
    if (!hasAnyPageSelected) {
      onNotify?.('Centang minimal satu halaman rapor terlebih dahulu.');
      return;
    }
    const targetStudents = mode === 'single' ? (student ? [student] : []) : sortedStudents;
    if (targetStudents.length === 0) return;

    setPdfExportState({ mode, current: 0, total: targetStudents.length });
    try {
      const { blob, filename } = await generateReportPdf({
        state,
        students: targetStudents,
        semester,
        includeCover,
        includeSchoolIdentity,
        includeStudentBio,
        includeMainReport,
        includeP5,
        logoColorMode,
        onProgress: (current, total) => {
          setPdfExportState({ mode, current, total });
        },
      });
      triggerBlobDownload(blob, filename);
      onNotify?.(
        mode === 'single'
          ? `PDF rapor F4 untuk ${targetStudents[0].namaLengkap.toUpperCase()} berhasil diunduh.`
          : `PDF semua rapor F4 (${targetStudents.length} siswa) berhasil diunduh.`
      );
    } catch (err) {
      console.error('Gagal membuat PDF rapor:', err);
      onNotify?.('Gagal membuat file PDF rapor. Silakan coba lagi.');
    } finally {
      setPdfExportState({ mode: null, current: 0, total: 0 });
    }
  };

  if (!student) {
    return (
      <div className="space-y-4 sm:space-y-6">
        <div className="border-b border-slate-200 pb-4 sm:pb-6 dark:border-slate-800">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
            Cetak & Pratinjau Rapor
          </h1>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-600 shadow-sm sm:p-10 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-400">
          Belum ada data peserta didik untuk dicetak.
        </div>
      </div>
    );
  }

  // Academic & P5 data (Sem 1–5)
  const academicSem = (isPkl ? 1 : semester) as AcademicSemester;
  const subjects = resolveSubjectsForSemester(academicSem, state.classSubjects?.[academicSem]);
  const groupA = subjects.filter((s) => s.group === 'A');
  const groupB = subjects.filter((s) => s.group === 'B');
  const studentGrades = state.grades[academicSem]?.[student.id] ?? {};
  const studentMeta = state.semesterMeta[academicSem]?.[student.id] ?? createEmptySemesterMeta();
  const filledEkskul = studentMeta.ekskul.filter((e) => e.nama.trim() !== '');
  const p5Cfg = state.p5Config[academicSem];
  const activeP5Projects = p5Cfg.projects.filter(
    (p) => Boolean(p.aktif) && p.judul.trim() !== ''
  );

  // PKL data (Sem 6)
  const pkl = state.pklRecords[student.id] ?? createEmptyPklRecord();
  const pklScores = pkl.tujuanPembelajaran
    .map((t) => t.skor)
    .filter((v): v is number => v !== null && !Number.isNaN(v));
  const pklAvg =
    pklScores.length > 0
      ? (pklScores.reduce((a, b) => a + b, 0) / pklScores.length).toFixed(1).replace('.', ',')
      : '-';

  // Incomplete data checks for active student & semester (shared with Dashboard & Data Induk Siswa)
  const missingItems = studentReadinessMap.get(student.id) ?? [];

  const isPresetComplete =
    includeCover &&
    includeSchoolIdentity &&
    includeStudentBio &&
    includeMainReport &&
    (isPkl || includeP5);
  const isPresetSemesterOnly =
    !includeCover &&
    !includeSchoolIdentity &&
    !includeStudentBio &&
    includeMainReport &&
    (isPkl || includeP5);

  const applyPresetComplete = () => {
    setIncludeCover(true);
    setIncludeSchoolIdentity(true);
    setIncludeStudentBio(true);
    setIncludeMainReport(true);
    setIncludeP5(true);
  };

  const applyPresetSemesterOnly = () => {
    setIncludeCover(false);
    setIncludeSchoolIdentity(false);
    setIncludeStudentBio(false);
    setIncludeMainReport(true);
    setIncludeP5(true);
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Control Header & Toolbar (hidden when printing) */}
      <div className="no-print space-y-4">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:pb-5 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
              Cetak & Pratinjau Rapor
            </h1>
            <p className="mt-1 max-w-xl text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Pratinjau dokumen resmi ukuran F4 (215 × 330 mm). Pilih siswa, semester, dan halaman yang ingin dicetak atau diunduh ke PDF.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center shrink-0">
            <button
              type="button"
              disabled={isPreparingPrint || pdfExportState.mode !== null || !hasAnyPageSelected}
              onClick={handlePrint}
              title="Cetak rapor atau simpan ke PDF melalui dialog cetak"
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 py-2.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 sm:px-3.5 sm:py-2 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {isPreparingPrint ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : (
                <Printer className="h-3.5 w-3.5 shrink-0" />
              )}
              {isPreparingPrint ? 'Menyiapkan...' : 'Cetak Rapor'}
            </button>
            <button
              type="button"
              disabled={isPreparingPrint || pdfExportState.mode !== null || !hasAnyPageSelected}
              onClick={() => handleExportPdf('single')}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 sm:px-3.5 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              {pdfExportState.mode === 'single' ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5 shrink-0" />
              )}
              {pdfExportState.mode === 'single' ? 'Menyiapkan...' : 'Simpan PDF'}
            </button>
            <button
              type="button"
              disabled={
                isPreparingPrint ||
                pdfExportState.mode !== null ||
                !hasAnyPageSelected ||
                sortedStudents.length === 0
              }
              onClick={() => handleExportPdf('all')}
              title="Gabungkan rapor seluruh siswa di kelas aktif menjadi satu file PDF F4 siap cetak"
              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 sm:col-span-1 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              {pdfExportState.mode === 'all' ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : (
                <Files className="h-3.5 w-3.5 shrink-0" />
              )}
              {pdfExportState.mode === 'all'
                ? `Menyiapkan dokumen (${pdfExportState.current}/${pdfExportState.total})...`
                : `Simpan PDF Semua (${sortedStudents.length} Siswa)`}
            </button>
          </div>
        </div>

        <div className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:space-y-4 sm:p-4 dark:border-slate-700/80 dark:bg-slate-900">
          <div className="flex flex-col gap-3.5 md:flex-row md:items-end md:gap-4">
            <div className="w-full min-w-0 flex-1 md:max-w-md">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="print-student"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Peserta Didik
                </label>
                <span className="text-[11px] font-medium text-emerald-700 tabular-nums whitespace-nowrap dark:text-emerald-400">
                  ✓ {readyCount}/{sortedStudents.length} siap cetak
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <select
                  id="print-student"
                  value={student.id}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="block w-full min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium uppercase text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:py-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500"
                >
                  {sortedStudents.map((s) => {
                    const isReady = (studentReadinessMap.get(s.id)?.length ?? 0) === 0;
                    return (
                      <option key={s.id} value={s.id}>
                        {s.noUrut}. {s.namaLengkap.toUpperCase()} ({s.nis || '-'})
                        {isReady ? ' ✓' : ''}
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  disabled={studentIdx <= 0}
                  onClick={() => studentIdx > 0 && setStudentId(sortedStudents[studentIdx - 1].id)}
                  className="shrink-0 rounded-md border border-slate-300 bg-white p-2.5 text-slate-700 hover:bg-slate-50 disabled:opacity-40 sm:p-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  aria-label="Siswa sebelumnya"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={studentIdx >= sortedStudents.length - 1}
                  onClick={() =>
                    studentIdx < sortedStudents.length - 1 &&
                    setStudentId(sortedStudents[studentIdx + 1].id)
                  }
                  className="shrink-0 rounded-md border border-slate-300 bg-white p-2.5 text-slate-700 hover:bg-slate-50 disabled:opacity-40 sm:p-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  aria-label="Siswa berikutnya"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="min-w-0">
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Semester
              </span>
              <div className="mt-1 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
                {visibleSemesters.map((sem) => (
                  <button
                    key={sem}
                    type="button"
                    onClick={() => setSemester(sem)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      semester === sem
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    Sem {toRoman(sem)}
                    {sem === 6 ? ' (PKL)' : ''}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-200 pt-3 text-xs text-slate-700 dark:border-slate-800 dark:text-slate-300">
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2">
                <span className="font-medium text-slate-500 dark:text-slate-400">
                  Halaman dicetak:
                </span>
                <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:flex sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 py-0.5 sm:gap-1.5 sm:py-0">
                    <input
                      type="checkbox"
                      checked={includeCover}
                      onChange={(e) => setIncludeCover(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 sm:h-3.5 sm:w-3.5 dark:border-slate-600 dark:bg-slate-800"
                    />
                    Cover
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 py-0.5 sm:gap-1.5 sm:py-0">
                    <input
                      type="checkbox"
                      checked={includeSchoolIdentity}
                      onChange={(e) => setIncludeSchoolIdentity(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 sm:h-3.5 sm:w-3.5 dark:border-slate-600 dark:bg-slate-800"
                    />
                    Identitas Sekolah
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 py-0.5 sm:gap-1.5 sm:py-0">
                    <input
                      type="checkbox"
                      checked={includeStudentBio}
                      onChange={(e) => setIncludeStudentBio(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 sm:h-3.5 sm:w-3.5 dark:border-slate-600 dark:bg-slate-800"
                    />
                    Keterangan Diri Siswa
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 py-0.5 sm:gap-1.5 sm:py-0">
                    <input
                      type="checkbox"
                      checked={includeMainReport}
                      onChange={(e) => setIncludeMainReport(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 sm:h-3.5 sm:w-3.5 dark:border-slate-600 dark:bg-slate-800"
                    />
                    {isPkl ? 'Rapor PKL' : 'Laporan Hasil Belajar'}
                  </label>
                  {!isPkl && (
                    <label className="inline-flex cursor-pointer items-center gap-2 py-0.5 sm:gap-1.5 sm:py-0">
                      <input
                        type="checkbox"
                        checked={includeP5}
                        onChange={(e) => setIncludeP5(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 sm:h-3.5 sm:w-3.5 dark:border-slate-600 dark:bg-slate-800"
                      />
                      Rapor P5
                    </label>
                  )}
                </div>
              </div>

              <div className="grid w-full grid-cols-2 items-center gap-1.5 sm:flex sm:w-auto sm:shrink-0">
                <button
                  type="button"
                  onClick={applyPresetComplete}
                  className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap sm:py-1 ${
                    isPresetComplete
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-emerald-600 dark:bg-emerald-600'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  Lengkap
                </button>
                <button
                  type="button"
                  onClick={applyPresetSemesterOnly}
                  className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap sm:py-1 ${
                    isPresetSemesterOnly
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-emerald-600 dark:bg-emerald-600'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  Semester Saja
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-200 pt-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-slate-800">
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
                <span className="font-medium text-slate-500 dark:text-slate-400">
                  Warna Logo Sampul:
                </span>
                <div className="grid w-full grid-cols-2 items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-0.5 sm:inline-flex sm:w-auto dark:border-slate-700 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setLogoColorMode('monochrome')}
                    className={`rounded px-2.5 py-1.5 text-center text-[11px] font-medium transition-colors whitespace-nowrap sm:py-1 ${
                      logoColorMode === 'monochrome'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    Hitam-Putih
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogoColorMode('color')}
                    className={`rounded px-2.5 py-1.5 text-center text-[11px] font-medium transition-colors whitespace-nowrap sm:py-1 ${
                      logoColorMode === 'color'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    Berwarna
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
                <span className="inline-flex items-center gap-1 font-medium text-slate-500 dark:text-slate-400">
                  <ZoomIn className="h-3.5 w-3.5" />
                  Zoom Pratinjau:
                </span>
                <div className="grid w-full grid-cols-4 items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-0.5 sm:inline-flex sm:w-auto dark:border-slate-700 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setPreviewZoom('auto')}
                    className={`rounded px-2 py-1.5 text-center text-[11px] font-medium transition-colors whitespace-nowrap sm:px-2.5 sm:py-1 ${
                      previewZoom === 'auto'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    <span className="sm:hidden">Pas</span>
                    <span className="hidden sm:inline">Pas Layar</span>
                  </button>
                  {([0.7, 0.85, 1] as const).map((z) => (
                    <button
                      key={z}
                      type="button"
                      onClick={() => setPreviewZoom(z)}
                      className={`rounded px-2 py-1.5 text-center text-[11px] font-medium tabular-nums transition-colors sm:px-2.5 sm:py-1 ${
                        previewZoom === z
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-600 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                      }`}
                    >
                      {Math.round(z * 100)}%
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {missingItems.length > 0 && (
          <div className="no-print flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900 shadow-xs sm:gap-3 sm:px-4 dark:border-amber-700/50 dark:bg-amber-950/60 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0 flex-1">
              <p className="break-words font-semibold leading-snug">
                Data rapor untuk <span className="uppercase">{student.namaLengkap}</span> (Semester {toRoman(semester)}) belum lengkap:
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-amber-800 dark:text-amber-300">
                {missingItems.map((item) => (
                  <li key={item.key}>
                    {onNavigateToMissing ? (
                      <button
                        type="button"
                        onClick={() => onNavigateToMissing(item.target, student.id, semester)}
                        className="group inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-left transition-colors hover:text-amber-950 dark:hover:text-amber-100"
                      >
                        <span className="underline decoration-amber-400 underline-offset-2 group-hover:decoration-amber-800 dark:decoration-amber-500/70 dark:group-hover:decoration-amber-200">
                          {item.label}
                        </span>
                        <span className="inline-flex items-center gap-0.5 font-semibold text-amber-900 dark:text-amber-200">
                          ({item.linkLabel}
                          <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />)
                        </span>
                      </button>
                    ) : (
                      <span>{item.label}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* F4 Preview / Print Stage (Internally scrollable container) */}
      <div
        ref={previewScrollRef}
        className="print-container h-[65vh] min-h-[380px] w-full overflow-auto rounded-xl border border-slate-300 bg-slate-200/80 p-2.5 shadow-inner sm:h-[calc(100vh-280px)] sm:min-h-[500px] sm:p-6 dark:border-slate-700/80 dark:bg-slate-950"
      >
        <div className="mx-auto w-fit">
          {!hasAnyPageSelected ? (
            <div className="no-print rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-600 shadow-sm dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-400">
              Centang minimal satu halaman di atas untuk menampilkan pratinjau rapor.
            </div>
          ) : (
            <div
              className="print-zoom-wrapper relative shrink-0"
              style={
                stageDims.stageHeight > 0
                  ? {
                      width: `${Math.round(stageDims.stageWidth * effectiveScale)}px`,
                      height: `${Math.round(stageDims.stageHeight * effectiveScale)}px`,
                    }
                  : undefined
              }
            >
              <div
                ref={printStageRef}
                className="print-zoom-stage flex flex-col items-center gap-6 sm:gap-8"
                style={{
                  width: '215mm',
                  transform: effectiveScale !== 1 ? `scale(${effectiveScale})` : undefined,
                  transformOrigin: 'top left',
                }}
              >
        {/* PAGE 1: COVER */}
        {includeCover && (
          <article className="report-sheet report-sheet-cover flex flex-col items-center justify-between text-center">
            <div className="mt-10 flex flex-col items-center">
              <div className="h-[1px] w-full" />
              <h2 className="text-[18pt] font-bold tracking-wide uppercase">
                RAPOR PESERTA DIDIK
              </h2>
              <p className="mt-2 whitespace-nowrap text-[13.5pt] font-bold uppercase tracking-wide">
                SEKOLAH MENENGAH KEJURUAN (SMK)
              </p>
              <p className="mt-4 text-[11pt]">
                Program Keahlian: {effectiveProgramKeahlian || 'Desain Komunikasi Visual'}
              </p>
              <p className="text-[11pt]">
                Konsentrasi Keahlian: {effectiveKonsentrasiKeahlian || 'Desain Komunikasi Visual'}
              </p>
            </div>

            <div className="my-10 flex flex-col items-center">
              <img
                src={school.logoDataUrl || '/assets/aistudio/logo_2479db13.png'}
                alt="Logo Sekolah"
                referrerPolicy="no-referrer"
                className={`h-44 w-44 object-contain ${
                  logoColorMode === 'monochrome' ? 'grayscale contrast-125' : ''
                }`}
              />
              <p className="mt-5 text-[15pt] font-bold uppercase tracking-wide">
                {school.namaSekolah}
              </p>
              <p className="mt-1 text-[10pt]">NPSN: {school.npsn || '-'}</p>
            </div>

            <div className="w-full max-w-[130mm] space-y-5">
              <div>
                <p className="mb-1.5 text-[10.5pt]">Nama Peserta Didik:</p>
                <div className="border-2 border-black px-4 py-3 text-[13pt] font-bold uppercase">
                  {student.namaLengkap}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-[10.5pt]">NIS / NISN:</p>
                <div className="border border-black px-4 py-2 text-[11.5pt] font-semibold">
                  {student.nis || '-'} / {student.nisn || '-'}
                </div>
              </div>
            </div>

            <div className="mb-6 mt-12 text-[10.5pt] font-bold uppercase leading-snug">
              <p>KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH</p>
              <p>REPUBLIK INDONESIA</p>
            </div>
          </article>
        )}

        {/* PAGE 2: IDENTITAS SEKOLAH */}
        {includeSchoolIdentity && (
          <article className="report-sheet flex flex-col">
            <div className="mt-6 text-center">
              <h2 className="text-[14pt] font-bold uppercase">
                RAPOR PESERTA DIDIK
              </h2>
              <p className="mt-1 text-[12pt] font-bold uppercase">
                SEKOLAH MENENGAH KEJURUAN (SMK)
              </p>
              <p className="mt-5 text-[11.5pt] font-bold uppercase underline underline-offset-4">
                IDENTITAS SEKOLAH
              </p>
            </div>

            <table className="mt-10 w-full text-[10.5pt] leading-relaxed">
              <tbody>
                {[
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
                ].map(([label, value]) => (
                  <tr key={label}>
                    <td className="w-[54mm] py-2 align-top">{label}</td>
                    <td className="w-[6mm] py-2 align-top text-center">:</td>
                    <td className="py-2 align-top font-semibold">{value || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-auto pt-16 text-right text-[10pt]">
              <div className="inline-block w-[68mm] text-left">
                <p>{setting.tempatTitiMangsa || 'Cirebon'}, {formatDateId(student.diterimaPadaTanggal || setting.tanggalTitiMangsa)}</p>
                <p>Kepala Sekolah,</p>
                <div className="h-[22mm]" />
                <p className="font-bold underline">{school.namaKepalaSekolah || '........................'}</p>
                <p>NIP. {school.nipKepalaSekolah || '-'}</p>
              </div>
            </div>
          </article>
        )}

        {/* PAGE 3: KETERANGAN DIRI PESERTA DIDIK */}
        {includeStudentBio && (
          <article className="report-sheet flex flex-col">
            <h2 className="mt-2 text-center text-[12pt] font-bold uppercase underline underline-offset-4">
              KETERANGAN TENTANG DIRI PESERTA DIDIK
            </h2>

            <table className="mt-7 w-full text-[9.8pt] leading-snug">
              <tbody>
                {[
                  ['1.', 'Nama Peserta Didik (Lengkap)', (student.namaLengkap || '-').toUpperCase()],
                  ['2.', 'Nomor Induk / NISN', `${student.nis || '-'} / ${student.nisn || '-'}`],
                  [
                    '3.',
                    'Tempat, Tanggal Lahir',
                    `${student.tempatLahir || '-'}, ${formatDateId(student.tanggalLahir)}`,
                  ],
                  [
                    '4.',
                    'Jenis Kelamin',
                    student.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan',
                  ],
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
                ].map(([no, label, val], i) => {
                  const isSection = no !== '' && val === '';
                  return (
                    <tr key={i}>
                      <td className="w-[9mm] py-[3px] align-top">{no}</td>
                      <td className={`w-[58mm] py-[3px] align-top ${no === '' ? 'pl-2' : ''}`}>
                        {label}
                      </td>
                      <td className="w-[5mm] py-[3px] align-top text-center">
                        {isSection ? '' : ':'}
                      </td>
                      <td className="py-[3px] align-top">{isSection ? '' : val || '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="avoid-break mt-auto flex items-end justify-between gap-8 pt-10 text-[9.8pt]">
              <div className="ml-[24mm] flex h-[40mm] w-[30mm] flex-col items-center justify-center border border-black text-center text-[8.5pt]">
                <span>Pas Foto</span>
                <span>3 x 4</span>
              </div>
              <div className="w-[70mm]">
                <p>
                  {setting.tempatTitiMangsa || 'Cirebon'},{' '}
                  {formatDateId(student.diterimaPadaTanggal || setting.tanggalTitiMangsa)}
                </p>
                <p>Kepala Sekolah,</p>
                <div className="h-[22mm]" />
                <p className="font-bold underline">
                  {school.namaKepalaSekolah || '........................'}
                </p>
                <p>NIP. {school.nipKepalaSekolah || '-'}</p>
              </div>
            </div>
          </article>
        )}

        {/* PAGE 4A: LAPORAN HASIL BELAJAR (SEMESTER I - V) */}
        {includeMainReport && !isPkl && (
          <article className="report-sheet">
            {/* Student Header Info */}
            <div className="grid grid-cols-12 gap-x-4 border-b border-black pb-2 text-[9pt]">
              <table className="col-span-7">
                <tbody>
                  <tr>
                    <td className="w-[34mm] py-[1.5px] align-top">Nama Peserta Didik</td>
                    <td className="w-[4mm] py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top font-bold uppercase">
                      {student.namaLengkap}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-[1.5px] align-top">NIS / NISN</td>
                    <td className="py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top">
                      {student.nis || '-'} / {student.nisn || '-'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-[1.5px] align-top">Sekolah</td>
                    <td className="py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top">{school.namaSekolah}</td>
                  </tr>
                  <tr>
                    <td className="py-[1.5px] align-top">Alamat</td>
                    <td className="py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top text-[8.5pt]">{fullSchoolAddress}</td>
                  </tr>
                </tbody>
              </table>
              <table className="col-span-5">
                <tbody>
                  <tr>
                    <td className="w-[28mm] py-[1.5px] align-top">Kelas</td>
                    <td className="w-[4mm] py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top">{setting.kelas}</td>
                  </tr>
                  <tr>
                    <td className="py-[1.5px] align-top">Fase</td>
                    <td className="py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top">{setting.fase}</td>
                  </tr>
                  <tr>
                    <td className="py-[1.5px] align-top">Semester</td>
                    <td className="py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top">{semesterLabel(semester)}</td>
                  </tr>
                  <tr>
                    <td className="py-[1.5px] align-top">Tahun Pelajaran</td>
                    <td className="py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top">{setting.tahunPelajaran}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h2 className="my-3 text-center text-[11pt] font-bold uppercase">
              LAPORAN HASIL BELAJAR
            </h2>

            {/* Academic Grades Table */}
            <table className="report-table">
              <thead>
                <tr>
                  <th className="w-[9mm]">No</th>
                  <th className="w-[52mm]">Mata Pelajaran</th>
                  <th className="w-[18mm]">Nilai Akhir</th>
                  <th>Capaian Kompetensi</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan={4} className="bg-slate-50 font-bold">
                    A. {SUBJECT_GROUPS.A}
                  </td>
                </tr>
                {groupA.map((subj, idx) => {
                  const g = studentGrades[subj.code];
                  return (
                    <tr key={subj.code}>
                      <td className="text-center">{idx + 1}</td>
                      <td>{subj.name}</td>
                      <td className="text-center font-bold align-middle">
                        {g?.nilai !== null && g?.nilai !== undefined ? g.nilai : '-'}
                      </td>
                      <td className="p-0!">
                        <div className="border-b border-black/40 px-1.5 py-1 text-[8.4pt] leading-snug">
                          {g?.cp || '-'}
                        </div>
                        <div className="px-1.5 py-1 text-[8.4pt] leading-snug">
                          {g?.saran || '-'}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                <tr>
                  <td colSpan={4} className="bg-slate-50 font-bold">
                    B. {SUBJECT_GROUPS.B}
                  </td>
                </tr>
                {groupB.map((subj, idx) => {
                  const g = studentGrades[subj.code];
                  return (
                    <tr key={subj.code}>
                      <td className="text-center">{idx + 1}</td>
                      <td>{subj.name}</td>
                      <td className="text-center font-bold align-middle">
                        {g?.nilai !== null && g?.nilai !== undefined ? g.nilai : '-'}
                      </td>
                      <td className="p-0!">
                        <div className="border-b border-black/40 px-1.5 py-1 text-[8.4pt] leading-snug">
                          {g?.cp || '-'}
                        </div>
                        <div className="px-1.5 py-1 text-[8.4pt] leading-snug">
                          {g?.saran || '-'}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Extracurricular */}
            <div className="avoid-break mt-4">
              <p className="mb-1 text-[9.2pt] font-bold">Ekstrakurikuler</p>
              <table className="report-table">
                <thead>
                  <tr>
                    <th className="w-[9mm]">No</th>
                    <th className="w-[48mm]">Kegiatan Ekstrakurikuler</th>
                    <th className="w-[26mm]">Predikat</th>
                    <th>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {filledEkskul.length === 0 ? (
                    <tr>
                      <td className="text-center">1</td>
                      <td>-</td>
                      <td className="text-center">-</td>
                      <td>-</td>
                    </tr>
                  ) : (
                    filledEkskul.map((ek, i) => (
                      <tr key={i}>
                        <td className="text-center">{i + 1}</td>
                        <td>{ek.nama}</td>
                        <td className="text-center">{ek.predikat || '-'}</td>
                        <td className="text-[8.6pt]">{ek.keterangan || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Attendance & Homeroom Note */}
            <div className="avoid-break mt-4 grid grid-cols-12 gap-4">
              <div className="col-span-5">
                <p className="mb-1 text-[9.2pt] font-bold">Ketidakhadiran</p>
                <table className="report-table">
                  <tbody>
                    <tr>
                      <td className="w-[38mm]">Sakit</td>
                      <td className="text-center">{studentMeta.kehadiran.sakit} hari</td>
                    </tr>
                    <tr>
                      <td>Izin</td>
                      <td className="text-center">{studentMeta.kehadiran.izin} hari</td>
                    </tr>
                    <tr>
                      <td>Tanpa Keterangan</td>
                      <td className="text-center">{studentMeta.kehadiran.tanpaKeterangan} hari</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="col-span-7">
                <p className="mb-1 text-[9.2pt] font-bold">Catatan Wali Kelas</p>
                <div className="min-h-[21mm] border border-black p-2 text-[8.8pt] leading-snug">
                  {studentMeta.catatanWaliKelas || '-'}
                </div>
              </div>
            </div>

            {/* Signatures */}
            <div className="avoid-break mt-6 text-[9.2pt]">
              <div className="flex justify-between">
                <div className="w-[62mm] text-center">
                  <p>Mengetahui,</p>
                  <p>Orang Tua / Wali,</p>
                  <div className="h-[18mm]" />
                  <p className="font-bold">...........................................</p>
                </div>
                <div className="w-[66mm] text-center">
                  <p>{titiMangsa}</p>
                  <p>Wali Kelas,</p>
                  <div className="h-[18mm]" />
                  <p className="font-bold underline">{setting.namaWaliKelas || '........................'}</p>
                  <p>NIP. {setting.nipWaliKelas || '-'}</p>
                </div>
              </div>
              <div className="mt-4 flex justify-center">
                <div className="w-[70mm] text-center">
                  <p>Mengetahui,</p>
                  <p>Kepala Sekolah,</p>
                  <div className="h-[18mm]" />
                  <p className="font-bold underline">
                    {school.namaKepalaSekolah || '........................'}
                  </p>
                  <p>NIP. {school.nipKepalaSekolah || '-'}</p>
                </div>
              </div>
            </div>
          </article>
        )}

        {/* PAGE 5: RAPOR P5 (SEMESTER I - V) */}
        {includeP5 && !isPkl && (
          <article className="report-sheet">
            <h2 className="text-center text-[11pt] font-bold uppercase leading-snug">
              RAPOR PROJEK PENGUATAN
              <br />
              PROFIL PELAJAR PANCASILA
            </h2>

            <div className="mt-4 grid grid-cols-12 gap-x-4 border-y border-black py-2 text-[9pt]">
              <table className="col-span-7">
                <tbody>
                  <tr>
                    <td className="w-[34mm] py-[1.5px] align-top">Nama Sekolah</td>
                    <td className="w-[4mm] py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top">{school.namaSekolah}</td>
                  </tr>
                  <tr>
                    <td className="py-[1.5px] align-top">Alamat</td>
                    <td className="py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top text-[8.5pt]">{fullSchoolAddress}</td>
                  </tr>
                  <tr>
                    <td className="py-[1.5px] align-top">Nama Peserta Didik</td>
                    <td className="py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top font-bold uppercase">
                      {student.namaLengkap}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-[1.5px] align-top">NIS / NISN</td>
                    <td className="py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top">
                      {student.nis || '-'} / {student.nisn || '-'}
                    </td>
                  </tr>
                </tbody>
              </table>
              <table className="col-span-5">
                <tbody>
                  <tr>
                    <td className="w-[28mm] py-[1.5px] align-top">Kelas</td>
                    <td className="w-[4mm] py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top">{setting.kelas}</td>
                  </tr>
                  <tr>
                    <td className="py-[1.5px] align-top">Fase</td>
                    <td className="py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top">{setting.fase}</td>
                  </tr>
                  <tr>
                    <td className="py-[1.5px] align-top">Semester</td>
                    <td className="py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top">{semesterLabel(semester)}</td>
                  </tr>
                  <tr>
                    <td className="py-[1.5px] align-top">Tahun Pelajaran</td>
                    <td className="py-[1.5px] align-top">:</td>
                    <td className="py-[1.5px] align-top">{setting.tahunPelajaran}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {activeP5Projects.length === 0 ? (
              <p className="mt-6 text-center text-[9.5pt] italic">
                Belum ada proyek P5 yang dikonfigurasi untuk Semester {toRoman(semester)}.
              </p>
            ) : (
              <div className="mt-4 space-y-5">
                {activeP5Projects.map((proj, pIdx) => {
                  const assess = state.p5Assessments[academicSem]?.[proj.id]?.[student.id];
                  return (
                    <div key={proj.id} className="avoid-break">
                      <p className="text-[9.5pt] font-bold">
                        Projek {pIdx + 1} | {proj.judul}
                      </p>
                      {proj.tema && (
                        <p className="text-[8.6pt] font-semibold">Tema: {proj.tema}</p>
                      )}
                      {proj.deskripsi && (
                        <p className="mb-2 mt-0.5 text-[8.6pt] leading-snug">{proj.deskripsi}</p>
                      )}

                      <table className="report-table">
                        <thead>
                          <tr>
                            <th className="w-[9mm]">No</th>
                            <th>Dimensi Profil Pelajar Pancasila</th>
                            {PREDICATES.map((p) => (
                              <th key={p} className="w-[13mm]">
                                {p}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {getActiveP5Dimensions(proj.activeDimensi).map((dim, dIdx) => {
                            const val = assess?.dimensi?.[dim.id] ?? '';
                            return (
                              <tr key={dim.id}>
                                <td className="text-center">{dIdx + 1}</td>
                                <td className="text-[8.7pt]">{dim.label}</td>
                                {PREDICATES.map((p) => (
                                  <td key={p} className="text-center align-middle">
                                    {val === p ? (
                                      <Check className="mx-auto h-3.5 w-3.5 stroke-[2.8]" />
                                    ) : (
                                      ''
                                    )}
                                  </td>
                                ))}
                              </tr>
                            );
                          })}
                          <tr>
                            <td colSpan={6} className="bg-slate-50/60 text-[8.6pt]">
                              <strong>Catatan Proses:</strong>{' '}
                              {assess?.catatanProses || '-'}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Legend */}
            <div className="avoid-break mt-4 border border-black p-2.5 text-[8pt]">
              <p className="mb-1 font-bold uppercase">Keterangan Tingkat Pencapaian Peserta Didik:</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                {PREDICATES.map((p) => (
                  <p key={p}>
                    <strong>{p} ({P5_PREDICATE_INFO[p].title}):</strong> {P5_PREDICATE_INFO[p].desc}
                  </p>
                ))}
              </div>
            </div>

            {/* Signatures */}
            <div className="avoid-break mt-6 text-[9.2pt]">
              <div className="flex justify-between">
                <div className="w-[62mm] text-center">
                  <p>Mengetahui,</p>
                  <p>Orang Tua / Wali,</p>
                  <div className="h-[18mm]" />
                  <p className="font-bold">...........................................</p>
                </div>
                <div className="w-[66mm] text-center">
                  <p>{titiMangsa}</p>
                  <p>Wali Kelas,</p>
                  <div className="h-[18mm]" />
                  <p className="font-bold underline">{setting.namaWaliKelas || '........................'}</p>
                  <p>NIP. {setting.nipWaliKelas || '-'}</p>
                </div>
              </div>
              <div className="mt-4 flex justify-center">
                <div className="w-[70mm] text-center">
                  <p>Mengetahui,</p>
                  <p>Kepala Sekolah,</p>
                  <div className="h-[18mm]" />
                  <p className="font-bold underline">
                    {school.namaKepalaSekolah || '........................'}
                  </p>
                  <p>NIP. {school.nipKepalaSekolah || '-'}</p>
                </div>
              </div>
            </div>
          </article>
        )}

        {/* PAGE 4B: RAPOR PKL (SEMESTER VI) */}
        {includeMainReport && isPkl && (
          <article className="report-sheet">
            <h2 className="text-center text-[11.5pt] font-bold uppercase leading-snug">
              DAFTAR NILAI PESERTA DIDIK
              <br />
              PRAKTIK KERJA LAPANGAN (PKL)
            </h2>
            <p className="mt-0.5 text-center text-[9.5pt] font-semibold">
              {school.namaSekolah} · Tahun Pelajaran {setting.tahunPelajaran}
            </p>

            <table className="mt-5 w-full text-[9.5pt] leading-snug">
              <tbody>
                {[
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
                ].map(([label, val]) => (
                  <tr key={label}>
                    <td className="w-[56mm] py-[2px] align-top">{label}</td>
                    <td className="w-[5mm] py-[2px] align-top text-center">:</td>
                    <td className="py-[2px] align-top font-semibold">{val || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <table className="report-table mt-5">
              <thead>
                <tr>
                  <th className="w-[10mm]">No</th>
                  <th className="w-[58mm]">Tujuan Pembelajaran</th>
                  <th className="w-[18mm]">Skor</th>
                  <th>Deskripsi</th>
                </tr>
              </thead>
              <tbody>
                {PKL_OBJECTIVES.map((obj) => {
                  const item = pkl.tujuanPembelajaran[obj.index];
                  return (
                    <tr key={obj.index}>
                      <td className="text-center">{obj.index + 1}</td>
                      <td>{obj.title}</td>
                      <td className="text-center font-bold align-middle">
                        {item.skor !== null && !Number.isNaN(item.skor) ? item.skor : '-'}
                      </td>
                      <td className="text-[8.8pt] leading-snug">{item.deskripsi || '-'}</td>
                    </tr>
                  );
                })}
                <tr>
                  <td colSpan={2} className="bg-slate-50 font-bold text-right">
                    Rata-rata Skor
                  </td>
                  <td className="bg-slate-50 text-center font-bold">{pklAvg}</td>
                  <td className="bg-slate-50" />
                </tr>
              </tbody>
            </table>

            <div className="avoid-break mt-4">
              <p className="mb-1 text-[9.2pt] font-bold">Catatan Selama PKL</p>
              <div className="min-h-[20mm] border border-black p-2.5 text-[9pt] leading-snug">
                {pkl.catatan || '-'}
              </div>
            </div>

            <div className="avoid-break mt-4 w-[78mm]">
              <p className="mb-1 text-[9.2pt] font-bold">Ketidakhadiran</p>
              <table className="report-table">
                <tbody>
                  <tr>
                    <td className="w-[46mm]">Sakit</td>
                    <td className="text-center">{pkl.kehadiran.sakit} hari</td>
                  </tr>
                  <tr>
                    <td>Izin</td>
                    <td className="text-center">{pkl.kehadiran.izin} hari</td>
                  </tr>
                  <tr>
                    <td>Tanpa Keterangan</td>
                    <td className="text-center">{pkl.kehadiran.tanpaKeterangan} hari</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="avoid-break mt-8 text-[9.2pt]">
              <div className="flex justify-between">
                <div className="w-[66mm] text-center">
                  <p>Mengetahui,</p>
                  <p>Instruktur Dunia Kerja,</p>
                  <div className="h-[18mm]" />
                  <p className="font-bold underline">
                    {pkl.namaInstruktur || '........................................'}
                  </p>
                </div>
                <div className="w-[66mm] text-center">
                  <p>{titiMangsa}</p>
                  <p>Guru Pembimbing,</p>
                  <div className="h-[18mm]" />
                  <p className="font-bold underline">
                    {pkl.namaPembimbing || setting.namaWaliKelas || '........................................'}
                  </p>
                </div>
              </div>
              <div className="mt-5 flex justify-center">
                <div className="w-[70mm] text-center">
                  <p>Mengetahui,</p>
                  <p>Kepala Sekolah,</p>
                  <div className="h-[18mm]" />
                  <p className="font-bold underline">
                    {school.namaKepalaSekolah || '........................'}
                  </p>
                  <p>NIP. {school.nipKepalaSekolah || '-'}</p>
                </div>
              </div>
            </div>
          </article>
        )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
