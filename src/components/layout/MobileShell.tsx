import type { ReactNode } from 'react';
import { AlertCircle, Cloud, CloudOff, RotateCcw, WifiOff } from 'lucide-react';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { PwaUpdateBanner } from '../common/PwaUpdateBanner';

interface MobileShellProps {
  children: ReactNode;
  syncError?: string | null;
  onRetrySync?: () => void;
  headerSlot?: ReactNode;
  bottomNav: ReactNode;
}

export function MobileShell({
  children,
  syncError,
  onRetrySync,
  headerSlot,
  bottomNav,
}: MobileShellProps) {
  const { isOnline } = usePwaInstall();

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex justify-center">
      <div className="w-full max-w-md min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col relative shadow-2xl/10 border-x border-slate-200/70 dark:border-slate-800/70">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 px-4 pt-3 pb-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-slate-900 to-emerald-800 flex items-center justify-center text-emerald-400 font-black text-sm shadow-sm">
                G
              </div>
              <div>
                <h1 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-none">
                  Garage
                </h1>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Vehicle & Fuel Log
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {!isOnline ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                  <WifiOff className="w-3 h-3" />
                  Offline
                </span>
              ) : syncError ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                  <AlertCircle className="w-3 h-3" />
                  Sync Error
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  <Cloud className="w-3 h-3" />
                  Synced
                </span>
              )}
            </div>
          </div>

          {!isOnline && (
            <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 text-[11px] text-amber-700 dark:text-amber-300">
              <CloudOff className="w-3.5 h-3.5 shrink-0" />
              Offline mode active — new logs save locally and sync automatically.
            </div>
          )}

          {syncError && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-rose-500/10 border border-rose-500/25 px-2.5 py-1.5 text-[11px] text-rose-700 dark:text-rose-300">
              <span className="truncate">{syncError}</span>
              {onRetrySync && (
                <button
                  type="button"
                  onClick={onRetrySync}
                  className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Retry
                </button>
              )}
            </div>
          )}

          <PwaUpdateBanner />

          {headerSlot && <div className="mt-2.5">{headerSlot}</div>}
        </header>

        {/* Scrollable main content */}
        <main className="flex-1 px-4 py-4 pb-28 space-y-4">{children}</main>

        {/* Bottom navigation */}
        {bottomNav}
      </div>
    </div>
  );
}
