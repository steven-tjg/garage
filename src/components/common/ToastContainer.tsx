import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToast } from '../../hooks/useToast';

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4 pointer-events-none flex flex-col gap-2"
    >
      {toasts.map((toast) => {
        const tone =
          toast.variant === 'error'
            ? 'bg-rose-950/95 border-rose-700/60 text-rose-50'
            : toast.variant === 'info'
              ? 'bg-slate-900/95 border-slate-700/70 text-slate-50'
              : 'bg-slate-900/95 border-emerald-600/50 text-white';

        const Icon =
          toast.variant === 'error'
            ? AlertCircle
            : toast.variant === 'info'
              ? Info
              : CheckCircle2;

        const iconColor =
          toast.variant === 'error'
            ? 'text-rose-400'
            : toast.variant === 'info'
              ? 'text-sky-400'
              : 'text-emerald-400';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 shadow-xl backdrop-blur-md text-xs font-medium ${tone}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
              <span className="truncate">{toast.message}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={async () => {
                    const action = toast.onAction;
                    dismissToast(toast.id);
                    await action?.();
                  }}
                  className="rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 px-2.5 py-1 text-[11px] font-bold text-emerald-300 transition-colors"
                >
                  {toast.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
