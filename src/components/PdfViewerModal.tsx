import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Download, Loader2, X, ZoomIn, ZoomOut } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfFicheTarget {
  id: string;
  badge: string;
  titre: string;
  url: string;
  fileName: string;
}

interface PdfViewerModalProps {
  fiche: PdfFicheTarget | null;
  onClose: () => void;
  onDownload: (fiche: PdfFicheTarget) => Promise<void> | void;
  downloading?: boolean;
}

export const PdfViewerModal: React.FC<PdfViewerModalProps> = ({
  fiche,
  onClose,
  onDownload,
  downloading = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.15);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);

  useEffect(() => {
    if (!fiche) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [fiche, onClose]);

  useEffect(() => {
    if (!fiche) {
      setPdfBytes(null);
      setNumPages(0);
      setErrorMsg('');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg('');
    setPdfBytes(null);
    setNumPages(0);
    setScale(1.15);

    (async () => {
      try {
        const res = await fetch(fiche.url, { credentials: 'same-origin' });
        if (!res.ok) {
          throw new Error(`Impossible de charger le document (${res.status}).`);
        }
        const contentType = res.headers.get('content-type') ?? '';
        if (contentType.includes('text/html')) {
          throw new Error('Le document PDF est inaccessible pour le moment.');
        }
        const buffer = await res.arrayBuffer();
        if (!cancelled) {
          setPdfBytes(new Uint8Array(buffer));
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Erreur lors du chargement du PDF.');
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [fiche]);

  useEffect(() => {
    if (!pdfBytes || !containerRef.current) return;

    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
    const renderTasks: pdfjsLib.RenderTask[] = [];
    const container = containerRef.current;

    (async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        // Clone buffer because PDF.js transfers the underlying ArrayBuffer to the worker
        loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() });
        const pdfDoc = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy();
          return;
        }

        setNumPages(pdfDoc.numPages);
        container.innerHTML = '';

        const outputScale = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
          if (cancelled) break;
          const page = await pdfDoc.getPage(pageNum);
          if (cancelled) break;

          const viewport = page.getViewport({ scale });
          const wrapper = document.createElement('div');
          wrapper.className = 'mx-auto bg-white shadow-md rounded-md overflow-hidden border border-slate-200';
          wrapper.style.width = `${Math.floor(viewport.width)}px`;
          wrapper.style.maxWidth = '100%';

          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          if (!context) continue;

          canvas.width = Math.floor(viewport.width * outputScale);
          canvas.height = Math.floor(viewport.height * outputScale);
          canvas.style.width = '100%';
          canvas.style.height = 'auto';
          canvas.style.display = 'block';

          wrapper.appendChild(canvas);
          container.appendChild(wrapper);

          const renderTask = page.render({
            canvas,
            canvasContext: context,
            viewport,
            transform: outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined,
          });
          renderTasks.push(renderTask);
          await renderTask.promise;
        }
      } catch (err) {
        if (!cancelled && (err as { name?: string })?.name !== 'RenderingCancelledException') {
          setErrorMsg('Impossible d’afficher ce PDF dans le lecteur. Utilisez le bouton Télécharger.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      renderTasks.forEach((task) => {
        try {
          task.cancel();
        } catch {
          // ignore
        }
      });
      if (loadingTask) {
        loadingTask.destroy().catch(() => undefined);
      }
    };
  }, [pdfBytes, scale]);

  if (!fiche) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={fiche.titre}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl h-[92dvh] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5 border-b border-slate-200 bg-white shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#2E75B6]">
              <span>{fiche.badge}</span>
              {numPages > 0 && (
                <>
                  <span className="text-slate-300">•</span>
                  <span className="text-slate-500 font-normal">
                    {numPages} {numPages > 1 ? 'pages' : 'page'}
                  </span>
                </>
              )}
            </div>
            <h2 className="text-sm sm:text-base font-semibold text-[#17365D] truncate">
              {fiche.titre}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setScale((s) => Math.max(0.7, Number((s - 0.15).toFixed(2))))}
                disabled={scale <= 0.7 || loading}
                className="p-1.5 rounded-md text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-40"
                title="Zoom arrière"
                aria-label="Zoom arrière"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="px-2 text-xs font-medium text-slate-700 min-w-[3rem] text-center">
                {Math.round(scale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setScale((s) => Math.min(1.9, Number((s + 0.15).toFixed(2))))}
                disabled={scale >= 1.9 || loading}
                className="p-1.5 rounded-md text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-40"
                title="Zoom avant"
                aria-label="Zoom avant"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => onDownload(fiche)}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E75B6] px-3 py-2 text-xs font-medium text-white hover:bg-[#25548C] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{downloading ? 'Téléchargement…' : 'Télécharger'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Fermer l’aperçu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="relative flex-1 overflow-y-auto bg-slate-100 p-3 sm:p-6">
          {loading && (
            <div className="flex flex-col items-center justify-center py-12 text-slate-600 gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-[#2E75B6]" />
              <span className="text-xs font-medium">Chargement du document PDF…</span>
            </div>
          )}

          {errorMsg && (
            <div className="mx-auto max-w-md rounded-xl border border-red-200 bg-white p-5 text-center space-y-3 shadow-sm">
              <p className="text-sm font-medium text-red-700">{errorMsg}</p>
              <button
                type="button"
                onClick={() => onDownload(fiche)}
                disabled={downloading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E75B6] px-4 py-2 text-xs font-medium text-white hover:bg-[#25548C]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Télécharger le PDF</span>
              </button>
            </div>
          )}

          <div
            ref={containerRef}
            className={`space-y-4 ${errorMsg ? 'hidden' : ''}`}
          />
        </div>
      </div>
    </div>
  );
};
