import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isPermissionError: boolean;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isPermissionError: false,
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'Une erreur inattendue est survenue.';
    const lower = raw.toLowerCase();
    const isPermissionError =
      lower.includes('permission') || lower.includes('insufficient') || lower.includes('operationtype');
    const isQuotaError = lower.includes('quota exceeded');

    let friendly = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        friendly =
          parsed.operationType && parsed.path
            ? `${parsed.error} (${parsed.operationType} · ${parsed.path})`
            : parsed.error;
      }
    } catch {
      // ignore non-JSON message
    }

    return {
      hasError: true,
      message: friendly,
      isPermissionError,
      isQuotaError,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Erreur applicative interceptée par ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-red-200 bg-white p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex items-center gap-3 text-red-700">
              <div className="h-10 w-10 rounded-xl bg-red-50 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900">
                  {this.state.isQuotaError
                    ? 'Quota Firestore dépassé'
                    : this.state.isPermissionError
                    ? 'Accès refusé ou droits insuffisants'
                    : 'Une erreur est survenue'}
                </h1>
                <p className="text-xs text-slate-500">LPO Jules Verne · Suivi des recherches de stage</p>
              </div>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">
              {this.state.isQuotaError
                ? 'Le quota journalier gratuit de la base Firestore a été atteint. Il sera réinitialisé demain (minuit heure du Pacifique).'
                : this.state.isPermissionError
                ? 'Votre compte ne dispose pas des autorisations nécessaires pour cette opération ou votre session a expiré.'
                : 'L’application a rencontré une erreur technique lors de la communication avec la base de données.'}
            </p>

            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs font-mono text-slate-600 break-words">
              {this.state.message}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#192F59] px-4 py-2 text-sm font-medium text-white hover:bg-[#162A50]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Recharger l’application</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
