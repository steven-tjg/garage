import { RefreshCw, X } from 'lucide-react';
import { usePwaUpdate } from '../../hooks/usePwaUpdate';

export function PwaUpdateBanner() {
  const { needRefresh, reloadForUpdate, dismissUpdate } = usePwaUpdate();

  if (!needRefresh) return null;

  return (
    <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-emerald-500/12 border border-emerald-500/30 px-3 py-2 text-[11px] text-emerald-800 dark:text-emerald-200">
      <div className="flex items-center gap-1.5 min-w-0 font-medium">
        <RefreshCw className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
        <span className="truncate">New version of Garage is ready.</span>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => void reloadForUpdate()}
          className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white"
        >
          Reload
        </button>
        <button
          type="button"
          onClick={dismissUpdate}
          aria-label="Dismiss update banner"
          className="p-1 rounded-lg text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
