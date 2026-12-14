import React from 'react';
import { AlertCircle, ArrowRight, CalendarClock, CheckCircle2, Clock } from 'lucide-react';
import { StudentNextAction } from '../utils/helpers';

interface NextActionBannerProps {
  action: StudentNextAction;
  onActionClick: (targetTab: 'documents' | 'demandes') => void;
}

export const NextActionBanner: React.FC<NextActionBannerProps> = ({ action, onActionClick }) => {
  const styles = {
    urgent: {
      wrapper: 'border-red-300 bg-red-50/90',
      iconBg: 'bg-red-600 text-white',
      eyebrow: 'text-red-800',
      deadlineBadge: 'bg-red-100 text-red-900 border-red-200',
      button: 'bg-red-700 hover:bg-red-800 text-white',
      Icon: AlertCircle,
    },
    warning: {
      wrapper: 'border-amber-300 bg-amber-50/90',
      iconBg: 'bg-amber-600 text-white',
      eyebrow: 'text-amber-900',
      deadlineBadge: 'bg-amber-100 text-amber-900 border-amber-200',
      button: 'bg-[#192F59] hover:bg-[#162A50] text-white',
      Icon: Clock,
    },
    info: {
      wrapper: 'border-[#192F59]/25 bg-[#EEF3FA]',
      iconBg: 'bg-[#192F59] text-white',
      eyebrow: 'text-[#192F59]',
      deadlineBadge: 'bg-white text-[#192F59] border-[#192F59]/20',
      button: 'bg-[#192F59] hover:bg-[#162A50] text-white',
      Icon: CalendarClock,
    },
    success: {
      wrapper: 'border-emerald-300 bg-emerald-50/90',
      iconBg: 'bg-[#27874B] text-white',
      eyebrow: 'text-emerald-900',
      deadlineBadge: 'bg-emerald-100 text-emerald-900 border-emerald-200',
      button: 'bg-[#27874B] hover:bg-[#1F723E] text-white',
      Icon: CheckCircle2,
    },
  }[action.priority];

  const Icon = styles.Icon;

  return (
    <section
      aria-label="Prochaine action recommandée"
      className={`rounded-xl border-2 p-4 sm:p-5 shadow-sm ${styles.wrapper}`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${styles.iconBg}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-[11px] font-bold uppercase tracking-wider ${styles.eyebrow}`}>
                Prochaine action
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums ${styles.deadlineBadge}`}
              >
                <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {action.deadlineLabel}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
              {action.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {action.description}
            </p>
            {action.secondaryActions.length > 0 && (
              <p className="pt-1 text-xs text-slate-600">
                <span className="font-semibold">À prévoir aussi :</span>{' '}
                {action.secondaryActions
                  .map((s) => `${s.title} (${s.deadlineLabel})`)
                  .join(' · ')}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onActionClick(action.targetTab)}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${styles.button}`}
        >
          <span>{action.ctaLabel}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
