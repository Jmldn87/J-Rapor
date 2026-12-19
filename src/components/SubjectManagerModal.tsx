import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { AcademicSemester, GradeEntry, SubjectDefinition } from '../types';
import {
  generateSubjectCode,
  SUBJECT_GROUPS,
} from '../data/curriculum';
import { toRoman } from '../utils/format';
import { ConfirmModal } from './ConfirmModal';

interface SubjectManagerModalProps {
  open: boolean;
  className: string;
  semester: AcademicSemester;
  allowedSemesters: AcademicSemester[];
  subjects: SubjectDefinition[];
  isCustom: boolean;
  allCustomSubjects?: Partial<Record<AcademicSemester, SubjectDefinition[]>>;
  semesterGrades: Record<string, Record<string, GradeEntry>>;
  onClose: () => void;
  onSave: (semester: AcademicSemester, subjects: SubjectDefinition[]) => Promise<void>;
  onResetToDefault: (semester: AcademicSemester) => Promise<void>;
}

const inputClass =
  'mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900';

const MAX_SUBJECTS = 30;

export function SubjectManagerModal({
  open,
  className,
  semester,
  allowedSemesters,
  subjects,
  isCustom,
  semesterGrades,
  onClose,
  onSave,
  onResetToDefault,
}: SubjectManagerModalProps) {
  const [draft, setDraft] = useState<SubjectDefinition[]>([]);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copyTargetSem, setCopyTargetSem] = useState<AcademicSemester | ''>('');
  const [confirmCopyOpen, setConfirmCopyOpen] = useState(false);
  const [deleteTargetIndex, setDeleteTargetIndex] = useState<number | null>(null);

  const [form, setForm] = useState<{
    code: string;
    name: string;
    shortName: string;
    group: 'A' | 'B';
    cpCore: string;
    cpImprove: string;
  }>({
    code: '',
    name: '',
    shortName: '',
    group: 'A',
    cpCore: '',
    cpImprove: '',
  });

  useEffect(() => {
    if (!open) return;
    setDraft(subjects.map((s) => ({ ...s })));
    setEditingIndex(null);
    setIsAdding(false);
    setFormError('');
    setConfirmReset(false);
    setConfirmCopyOpen(false);
    setDeleteTargetIndex(null);
    const other = allowedSemesters.find((s) => s !== semester);
    setCopyTargetSem(other ?? '');
  }, [open, subjects, semester, allowedSemesters]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !confirmCopyOpen && deleteTargetIndex === null) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, confirmCopyOpen, deleteTargetIndex, onClose]);

  if (!open) return null;

  const otherSemesters = allowedSemesters.filter((s) => s !== semester);

  const countFilledGrades = (code: string): number => {
    let count = 0;
    for (const studentRecord of Object.values(semesterGrades)) {
      const val = studentRecord?.[code]?.nilai;
      if (typeof val === 'number' && !Number.isNaN(val)) count++;
    }
    return count;
  };

  const openAddForm = () => {
    setEditingIndex(null);
    setIsAdding(true);
    setFormError('');
    setForm({
      code: '',
      name: '',
      shortName: '',
      group: 'B',
      cpCore: '',
      cpImprove: '',
    });
  };

  const openEditForm = (idx: number) => {
    const s = draft[idx];
    setIsAdding(false);
    setEditingIndex(idx);
    setFormError('');
    setForm({
      code: s.code,
      name: s.name,
      shortName: s.shortName,
      group: s.group,
      cpCore: s.cpCore,
      cpImprove: s.cpImprove,
    });
  };

  const cancelForm = () => {
    setIsAdding(false);
    setEditingIndex(null);
    setFormError('');
  };

  const handleApplyForm = () => {
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setFormError('Nama mata pelajaran wajib diisi.');
      return;
    }

    if (isAdding) {
      if (draft.length >= MAX_SUBJECTS) {
        setFormError(`Maksimal ${MAX_SUBJECTS} mata pelajaran per semester.`);
        return;
      }
      const existingCodes = draft.map((d) => d.code.toUpperCase());
      const cleanedManualCode = form.code
        .toUpperCase()
        .replace(/[^A-Z0-9_]/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 20);
      const finalCode = cleanedManualCode
        ? existingCodes.includes(cleanedManualCode)
          ? ''
          : cleanedManualCode
        : generateSubjectCode(trimmedName, existingCodes);

      if (!finalCode) {
        setFormError(`Kode "${cleanedManualCode}" sudah dipakai mapel lain.`);
        return;
      }

      setDraft((prev) => [
        ...prev,
        {
          code: finalCode,
          name: trimmedName,
          shortName: form.shortName.trim() || trimmedName,
          group: form.group,
          cpCore: form.cpCore.trim(),
          cpImprove: form.cpImprove.trim(),
        },
      ]);
      cancelForm();
      return;
    }

    if (editingIndex !== null) {
      setDraft((prev) =>
        prev.map((item, idx) =>
          idx === editingIndex
            ? {
                ...item,
                name: trimmedName,
                shortName: form.shortName.trim() || trimmedName,
                group: form.group,
                cpCore: form.cpCore.trim(),
                cpImprove: form.cpImprove.trim(),
              }
            : item
        )
      );
      cancelForm();
    }
  };

  const handleMove = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= draft.length) return;
    setDraft((prev) => {
      const next = prev.slice();
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleRequestRemove = (idx: number) => {
    if (draft.length <= 1) {
      setFormError('Minimal harus ada 1 mata pelajaran di semester ini.');
      return;
    }
    setDeleteTargetIndex(idx);
  };

  const handleConfirmDelete = () => {
    if (deleteTargetIndex === null) return;
    if (draft.length <= 1) {
      setFormError('Minimal harus ada 1 mata pelajaran di semester ini.');
      setDeleteTargetIndex(null);
      return;
    }
    setDraft((prev) => prev.filter((_, i) => i !== deleteTargetIndex));
    if (editingIndex === deleteTargetIndex) {
      cancelForm();
    } else if (editingIndex !== null && deleteTargetIndex < editingIndex) {
      setEditingIndex(editingIndex - 1);
    }
    setDeleteTargetIndex(null);
  };

  const handleConfirmCopyToSemester = async () => {
    if (!copyTargetSem || draft.length === 0) {
      setConfirmCopyOpen(false);
      return;
    }
    setConfirmCopyOpen(false);
    setSaving(true);
    setFormError('');
    try {
      await onSave(
        copyTargetSem,
        draft.map((s) => ({ ...s }))
      );
    } catch {
      setFormError(
        `Gagal menyalin daftar mata pelajaran ke Semester ${toRoman(copyTargetSem)}. Periksa koneksi internet.`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAll = async () => {
    if (draft.length === 0) {
      setFormError('Minimal harus ada 1 mata pelajaran.');
      return;
    }
    setSaving(true);
    try {
      await onSave(semester, draft);
      onClose();
    } catch {
      setFormError('Gagal menyimpan daftar mata pelajaran. Periksa koneksi internet.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    setSaving(true);
    try {
      await onResetToDefault(semester);
      onClose();
    } catch {
      setFormError('Gagal mereset daftar mata pelajaran ke default.');
    } finally {
      setSaving(false);
      setConfirmReset(false);
    }
  };

  const renderGroupRows = (groupKey: 'A' | 'B') => {
    const entries = draft
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => item.group === groupKey);

    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between border-b border-slate-200 pb-1">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {groupKey}. {SUBJECT_GROUPS[groupKey]}
          </h3>
          <span className="text-[11px] text-slate-400 tabular-nums">{entries.length} mapel</span>
        </div>

        {entries.length === 0 ? (
          <p className="rounded-md border border-dashed border-slate-200 px-3 py-2.5 text-center text-[11px] text-slate-400">
            Belum ada mata pelajaran di kelompok ini.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 rounded-md border border-slate-200 bg-white">
            {entries.map(({ item, idx }) => {
              const filledCount = countFilledGrades(item.code);
              return (
                <div
                  key={item.code}
                  className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-xs font-medium text-slate-900">
                        {item.name}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {item.code}
                      </span>
                      {filledCount > 0 && (
                        <span className="text-[10px] text-emerald-700 tabular-nums">
                          · {filledCount} nilai
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleMove(idx, -1)}
                      disabled={idx === 0}
                      title="Geser ke atas"
                      aria-label={`Geser ${item.name} ke atas`}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(idx, 1)}
                      disabled={idx === draft.length - 1}
                      title="Geser ke bawah"
                      aria-label={`Geser ${item.name} ke bawah`}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(idx)}
                      title="Edit Mata Pelajaran"
                      aria-label={`Edit ${item.name}`}
                      className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRequestRemove(idx)}
                      disabled={draft.length <= 1}
                      title={
                        filledCount > 0
                          ? `Hapus (${filledCount} nilai siswa sudah terisi untuk kode ${item.code})`
                          : 'Hapus Mata Pelajaran'
                      }
                      aria-label={`Hapus ${item.name}`}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const deleteTarget =
    deleteTargetIndex !== null ? draft[deleteTargetIndex] ?? null : null;
  const deleteFilledCount = deleteTarget ? countFilledGrades(deleteTarget.code) : 0;

  return (
    <>
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="subject-manager-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-lg border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="subject-manager-title" className="text-base font-semibold text-slate-900">
                Kelola Mata Pelajaran
              </h2>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                  isCustom
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {isCustom ? 'Kustom Kelas' : 'Default Kurikulum'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              {className} · Semester {toRoman(semester)} ({draft.length}/{MAX_SUBJECTS} mapel). Perubahan berlaku untuk input nilai, progres dashboard, serta cetak/PDF rapor F4.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
            aria-label="Tutup dialog mata pelajaran"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={openAddForm}
              disabled={draft.length >= MAX_SUBJECTS}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Mata Pelajaran
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {otherSemesters.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
                    Salin ke:
                  </span>
                  <select
                    value={copyTargetSem}
                    onChange={(e) => setCopyTargetSem(Number(e.target.value) as AcademicSemester)}
                    disabled={saving}
                    aria-label="Pilih semester tujuan untuk disalin"
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none disabled:opacity-50"
                  >
                    {otherSemesters.map((s) => (
                      <option key={s} value={s}>
                        Sem {toRoman(s)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setConfirmCopyOpen(true)}
                    disabled={saving || draft.length === 0 || !copyTargetSem}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    title="Salin susunan mata pelajaran saat ini ke semester tujuan"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Salin Mapel
                  </button>
                </div>
              )}

              {isCustom && (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  title="Kembalikan ke daftar mata pelajaran bawaan kurikulum"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Default
                </button>
              )}
            </div>
          </div>

          {confirmReset && (
            <div className="flex flex-col gap-2.5 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between">
              <p>
                Kembalikan daftar mapel Semester {toRoman(semester)} kelas {className} ke bawaan kurikulum? (Nilai siswa yang sudah diinput tidak dihapus.)
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  disabled={saving}
                  className="rounded bg-amber-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-800 disabled:opacity-60"
                >
                  Ya, Reset
                </button>
              </div>
            </div>
          )}

          {formError && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          {/* Add / Edit Inline Form */}
          {(isAdding || editingIndex !== null) && (
            <div className="rounded-lg border border-slate-300 bg-slate-50/80 p-3.5 space-y-3">
              <p className="text-xs font-semibold text-slate-900">
                {isAdding ? 'Tambah Mata Pelajaran Baru' : `Edit Mata Pelajaran: ${form.code}`}
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="text-[11px] font-medium text-slate-700">
                    Nama Mata Pelajaran <span className="text-rose-600">*</span>
                  </span>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Contoh: Pemeliharaan Mesin Sepeda Motor"
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className="text-[11px] font-medium text-slate-700">Kelompok</span>
                  <select
                    value={form.group}
                    onChange={(e) =>
                      setForm({ ...form, group: e.target.value as 'A' | 'B' })
                    }
                    className={inputClass}
                  >
                    <option value="A">A. {SUBJECT_GROUPS.A}</option>
                    <option value="B">B. {SUBJECT_GROUPS.B}</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] font-medium text-slate-700">
                    Kode Mapel {isAdding ? '(otomatis jika kosong)' : '(tetap)'}
                  </span>
                  <input
                    type="text"
                    disabled={!isAdding}
                    value={form.code}
                    onChange={(e) =>
                      setForm({ ...form, code: e.target.value.toUpperCase() })
                    }
                    placeholder="Contoh: PMSM"
                    className={`${inputClass} font-mono uppercase disabled:bg-slate-100`}
                  />
                </label>

                <label className="block">
                  <span className="text-[11px] font-medium text-slate-700">
                    Nama Singkat (opsional)
                  </span>
                  <input
                    type="text"
                    value={form.shortName}
                    onChange={(e) => setForm({ ...form, shortName: e.target.value })}
                    placeholder="Contoh: PMSM"
                    className={inputClass}
                  />
                </label>

                <label className="block">
                  <span className="text-[11px] font-medium text-slate-700">
                    Materi Pokok / CP Inti (opsional)
                  </span>
                  <input
                    type="text"
                    value={form.cpCore}
                    onChange={(e) => setForm({ ...form, cpCore: e.target.value })}
                    placeholder="Untuk generator deskripsi otomatis"
                    className={inputClass}
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="text-[11px] font-medium text-slate-700">
                    Area Perlu Peningkatan (opsional)
                  </span>
                  <input
                    type="text"
                    value={form.cpImprove}
                    onChange={(e) => setForm({ ...form, cpImprove: e.target.value })}
                    placeholder="Untuk saran peningkatan pada deskripsi otomatis"
                    className={inputClass}
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={cancelForm}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleApplyForm}
                  className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  {isAdding ? 'Masukkan ke Daftar' : 'Perbarui Mapel'}
                </button>
              </div>
            </div>
          )}

          {/* Subject Lists */}
          <div className="space-y-4">
            {renderGroupRows('A')}
            {renderGroupRows('B')}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200 px-4 py-3 sm:px-6">
          <p className="text-[11px] text-slate-500">
            Klik <strong className="font-semibold text-slate-700">Simpan Daftar Mapel</strong> agar perubahan tersimpan.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saving || draft.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Simpan Daftar Mapel
            </button>
          </div>
        </div>
      </div>
    </div>

    <ConfirmModal
      open={confirmCopyOpen && Boolean(copyTargetSem)}
      title="Salin Daftar Mata Pelajaran?"
      message={`Salin ${draft.length} mata pelajaran dari Semester ${toRoman(semester)} ke Semester ${copyTargetSem ? toRoman(copyTargetSem) : ''} (${className})? Daftar mapel di Semester ${copyTargetSem ? toRoman(copyTargetSem) : ''} akan diganti dengan susunan saat ini.`}
      confirmLabel={`Ya, Salin ke Sem ${copyTargetSem ? toRoman(copyTargetSem) : ''}`}
      cancelLabel="Batal"
      tone="default"
      onConfirm={handleConfirmCopyToSemester}
      onCancel={() => setConfirmCopyOpen(false)}
    />

    <ConfirmModal
      open={deleteTarget !== null}
      title="Hapus Mata Pelajaran?"
      message={
        deleteTarget
          ? deleteFilledCount > 0
            ? `Mata pelajaran "${deleteTarget.name}" (${deleteTarget.code}) sudah memiliki ${deleteFilledCount} nilai siswa yang terisi di Semester ${toRoman(semester)}. Jika dihapus lalu disimpan, nilai pada mata pelajaran ini akan ikut terdampak dan tersembunyi dari rapor. Tetap hapus dari daftar?`
            : `Hapus mata pelajaran "${deleteTarget.name}" (${deleteTarget.code}) dari daftar Semester ${toRoman(semester)}?`
          : ''
      }
      confirmLabel="Ya, Hapus Mapel"
      cancelLabel="Batal"
      tone="danger"
      onConfirm={handleConfirmDelete}
      onCancel={() => setDeleteTargetIndex(null)}
    />
    </>
  );
}
