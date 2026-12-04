import { BarChart3, Car, History, LayoutDashboard, Plus } from 'lucide-react';

export type AppTab = 'dashboard' | 'history' | 'analytics' | 'garage';

interface BottomNavProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onQuickAdd: () => void;
}

export function BottomNav({ activeTab, onTabChange, onQuickAdd }: BottomNavProps) {
  const navBtn = (tab: AppTab, label: string, Icon: typeof LayoutDashboard) => {
    const active = activeTab === tab;
    return (
      <button
        type="button"
        onClick={() => onTabChange(tab)}
        className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-2 rounded-xl transition-colors ${
          active
            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
        }`}
      >
        <Icon className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
        <span className="text-[10px] leading-none">{label}</span>
      </button>
    );
  };

  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-40 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] pointer-events-none">
      <div className="pointer-events-auto relative grid grid-cols-5 items-center rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border border-slate-200/90 dark:border-slate-800 shadow-xl px-1 py-1.5">
        {navBtn('dashboard', 'Home', LayoutDashboard)}
        {navBtn('history', 'History', History)}

        {/* Prominent Floating + Button */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onQuickAdd}
            aria-label="Quick Log Activity"
            className="-mt-7 w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-600/35 flex items-center justify-center active:scale-95 transition-transform ring-4 ring-slate-50 dark:ring-slate-950"
          >
            <Plus className="w-7 h-7 stroke-[2.6]" />
          </button>
        </div>

        {navBtn('analytics', 'Charts', BarChart3)}
        {navBtn('garage', 'Garage', Car)}
      </div>
    </nav>
  );
}
