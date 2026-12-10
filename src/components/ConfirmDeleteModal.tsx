import React, { useEffect, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

export interface ConfirmDeleteConfig {
  title: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  requireCheckbox?: boolean;
  checkboxLabel?: string;
  onConfirm: () => Promise<void> | void;
}

interface ConfirmDeleteModalProps {
  config: ConfirmDeleteConfig | null;
  onClose: () => void;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({ config, onClose }) => {
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setAcknowledged(false);
    setBusy(false);
  }, [config]);

  if (!config) return null;

  const mustCheck = config.requireCheckbox !== false;
  const canConfirm = !busy && (!mustCheck || acknowledged);

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setBusy(true);
    try {
      await config.onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
    >
      <div className="w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden rounded-xl border border-red-200 bg-white shadow-xl">
        <div className="flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4 border-b border-red-100 bg-red-50/70 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-100 text-red-700 shrink-0">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2
              id="confirm-delete-title"
              className="text-base sm:text-lg font-bold text-red-900 truncate"
            >
              {config.title}
            </h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-red-400 hover:bg-red-100 hover:text-red-700 shrink-0 disabled:opacity-50"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs sm:text-sm text-red-900 leading-relaxed">
            <p className="font-semibold mb-1">Avertissement : action définitive et irréversible</p>
            <p>{config.description}</p>
          </div>

          {config.details && config.details.length > 0 && (
            <ul className="space-y-1.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5 list-disc list-inside">
              {config.details.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}

          {mustCheck && (
            <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={acknowledged}
                disabled={busy}
                onChange={(e) => setAcknowledged(e.target.checked)}
                className="mt-0.5 shrink-0"
              />
              <span className="font-medium">
                {config.checkboxLabel ??
                  'Je comprends que cette suppression est définitive et que les données ne pourront pas être récupérées.'}
              </span>
            </label>
          )}
        </div>

        <div className="px-4 py-3.5 sm:px-6 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="w-full sm:w-auto rounded-lg border border-slate-300 bg-white px-4 py-2.5 sm:py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 sm:py-2 text-xs sm:text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? 'Suppression en cours…' : config.confirmLabel ?? 'Supprimer définitivement'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
