import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'default';
  confirmTexts?: string[];
  confirmInputLabel?: string;
  confirmInputPlaceholder?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  tone = 'default',
  confirmTexts,
  confirmInputLabel,
  confirmInputPlaceholder,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const [typedText, setTypedText] = useState('');

  const normalizedTargets = useMemo(
    () => (confirmTexts ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean),
    [confirmTexts]
  );
  const requiresTypedConfirmation = normalizedTargets.length > 0;
  const canConfirm =
    !requiresTypedConfirmation || normalizedTargets.includes(typedText.trim().toLowerCase());

  useEffect(() => {
    if (!open) {
      setTypedText('');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            {tone === 'danger' && (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <h2 id="confirm-modal-title" className="text-base font-semibold text-slate-900">
                {title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 shrink-0"
            aria-label="Tutup dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {requiresTypedConfirmation && (
          <div className="mt-4">
            <label
              htmlFor="confirm-modal-input"
              className="block text-xs font-medium text-slate-700"
            >
              {confirmInputLabel ||
                `Ketik ${confirmTexts!
                  .filter((t) => t.trim() !== '')
                  .map((t) => `"${t}"`)
                  .join(' atau ')} untuk mengonfirmasi:`}
            </label>
            <input
              id="confirm-modal-input"
              type="text"
              autoFocus
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && canConfirm) {
                  e.preventDefault();
                  onConfirm();
                }
              }}
              placeholder={confirmInputPlaceholder || 'Ketik konfirmasi di sini'}
              className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-600 focus:outline-none focus:ring-1 focus:ring-rose-600"
            />
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="w-full rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto whitespace-nowrap shrink-0"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!canConfirm}
            className={`w-full rounded-md px-4 py-2 text-sm font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto whitespace-nowrap shrink-0 ${
              tone === 'danger'
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-slate-900 hover:bg-slate-800'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
