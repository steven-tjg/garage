import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { db } from '../config/firebase';
import { AuthProvider, useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { ToastProvider, useToast } from '../hooks/useToast';
import { VehicleDataProvider, useVehicleData } from '../hooks/useVehicleData';
import type { LogCategory, LogEntry, Vehicle } from '../types/models';
import { computeVehicleReminders } from '../utils/calculations';
import { CATEGORY_META } from '../components/common/CategoryBadge';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { ToastContainer } from '../components/common/ToastContainer';
import { BottomNav, type AppTab } from '../components/layout/BottomNav';
import { MobileShell } from '../components/layout/MobileShell';
import { VehicleSwitcher } from '../components/layout/VehicleSwitcher';
import { AuthPage } from '../pages/AuthPage';
import { DashboardPage } from '../pages/DashboardPage';
import type { DateRangeKey } from '../pages/HistoryPage';

const HistoryPage = lazy(() =>
  import('../pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const AnalyticsPage = lazy(() =>
  import('../pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const GaragePage = lazy(() =>
  import('../pages/GaragePage').then((m) => ({ default: m.GaragePage }))
);
const SettingsPage = lazy(() =>
  import('../pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const QuickLogSheet = lazy(() =>
  import('../components/logging/QuickLogSheet').then((m) => ({ default: m.QuickLogSheet }))
);

const SHORTCUT_CATEGORIES = new Set<LogCategory>(['refuel', 'oil', 'tire', 'battery', 'service']);

function PageLoader() {
  return (
    <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
      Loading view...
    </div>
  );
}

function GarasiKuShell() {
  const {
    vehicles,
    logs,
    preferences,
    activeVehicle,
    ready,
    syncError,
    retrySync,
    setActiveVehicleId,
    saveVehicle,
    deleteVehicle,
    saveLog,
    deleteLog,
    loadReceipt,
    getBackupLogsWithReceipts,
    updatePreferences,
    dismissReminder,
    snoozeReminder,
    restoreReminders,
    toggleSampleData,
    replaceAllData,
    mergeData,
  } = useVehicleData();
  const { showToast } = useToast();

  useTheme(preferences.theme);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [historyInitialRange, setHistoryInitialRange] = useState<DateRangeKey>('all');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [quickLogCategory, setQuickLogCategory] = useState<LogCategory>('refuel');
  const [editingLog, setEditingLog] = useState<LogEntry | null>(null);
  const [prefillLog, setPrefillLog] = useState<LogEntry | null>(null);
  const [openAddVehicle, setOpenAddVehicle] = useState(false);
  const shortcutHandledRef = useRef(false);

  // Support PWA home-screen shortcuts (e.g. /?action=refuel)
  useEffect(() => {
    if (!ready || shortcutHandledRef.current) return;
    shortcutHandledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action') as LogCategory | null;
    if (action && SHORTCUT_CATEGORIES.has(action)) {
      setEditingLog(null);
      setPrefillLog(null);
      setQuickLogCategory(action);
      setQuickLogOpen(true);
      params.delete('action');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [ready]);

  // Update PWA App Badge with overdue reminder count where supported
  const overdueReminderCount = useMemo(() => {
    if (!ready || vehicles.length === 0) return 0;
    const reminders = computeVehicleReminders(vehicles, logs, new Date(), {
      dismissedIds: preferences.dismissedReminderIds,
      snoozedUntil: preferences.snoozedReminders,
    });
    return reminders.filter((r) => r.status === 'overdue').length;
  }, [ready, vehicles, logs, preferences.dismissedReminderIds, preferences.snoozedReminders]);

  useEffect(() => {
    const nav = navigator as Navigator & {
      setAppBadge?: (count?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (typeof nav.setAppBadge !== 'function') return;
    if (overdueReminderCount > 0) {
      void nav.setAppBadge(overdueReminderCount).catch(() => undefined);
    } else if (typeof nav.clearAppBadge === 'function') {
      void nav.clearAppBadge().catch(() => undefined);
    }
  }, [overdueReminderCount]);

  const openQuickLog = (category: LogCategory = 'refuel') => {
    setEditingLog(null);
    setPrefillLog(null);
    setQuickLogCategory(category);
    setQuickLogOpen(true);
  };

  const handleEditLog = (log: LogEntry) => {
    setEditingLog(log);
    setPrefillLog(null);
    setQuickLogCategory(log.category);
    setQuickLogOpen(true);
  };

  const handleDuplicateLog = (log: LogEntry) => {
    setEditingLog(null);
    setPrefillLog(log);
    setQuickLogCategory(log.category);
    setQuickLogOpen(true);
  };

  const handleSaveLogWithToast = async (log: LogEntry, receiptOverride?: string | null) => {
    const isUpdate = logs.some((l) => l.id === log.id);
    try {
      await saveLog(log, receiptOverride);
      showToast({
        message: isUpdate
          ? `${CATEGORY_META[log.category].label} updated`
          : `${CATEGORY_META[log.category].label} saved`,
      });
    } catch (err) {
      showToast({
        message: err instanceof Error ? `Save failed: ${err.message}` : 'Failed to save log entry',
        variant: 'error',
      });
      throw err;
    }
  };

  const handleDeleteLogWithUndo = async (id: string) => {
    try {
      const removed = await deleteLog(id);
      if (removed) {
        showToast({
          message: `${CATEGORY_META[removed.category].label} deleted`,
          variant: 'info',
          actionLabel: 'Undo',
          onAction: async () => {
            try {
              await saveLog(removed, removed.receiptPhotoDataUrl);
              showToast({ message: 'Log entry restored' });
            } catch {
              showToast({ message: 'Could not restore log entry', variant: 'error' });
            }
          },
        });
      }
    } catch (err) {
      showToast({
        message: err instanceof Error ? `Delete failed: ${err.message}` : 'Failed to delete log',
        variant: 'error',
      });
    }
  };

  const handleSaveVehicleWithToast = async (
    vehicle: Vehicle,
    opts?: { silent?: boolean }
  ) => {
    const isUpdate = vehicles.some((v) => v.id === vehicle.id);
    try {
      await saveVehicle(vehicle);
      if (!opts?.silent) {
        showToast({
          message: isUpdate ? `${vehicle.name} updated` : `${vehicle.name} added to garage`,
        });
      }
    } catch (err) {
      showToast({
        message:
          err instanceof Error ? `Save failed: ${err.message}` : 'Failed to save vehicle',
        variant: 'error',
      });
      throw err;
    }
  };

  const handleDeleteVehicleWithToast = async (id: string) => {
    const target = vehicles.find((v) => v.id === id);
    try {
      await deleteVehicle(id);
      showToast({
        message: target ? `${target.name} removed` : 'Vehicle removed',
        variant: 'info',
      });
    } catch (err) {
      showToast({
        message:
          err instanceof Error ? `Delete failed: ${err.message}` : 'Failed to remove vehicle',
        variant: 'error',
      });
    }
  };

  const handleOpenAddVehicle = () => {
    setSettingsOpen(false);
    setOpenAddVehicle(true);
    setActiveTab('garage');
  };

  const handleOpenHistory = (range: 'all' | 'month' = 'all') => {
    setHistoryInitialRange(range);
    setSettingsOpen(false);
    setActiveTab('history');
  };

  return (
    <>
      <MobileShell
        syncError={syncError}
        onRetrySync={retrySync}
        headerSlot={
          !settingsOpen && (activeTab === 'dashboard' || activeTab === 'analytics') ? (
            <VehicleSwitcher
              vehicles={vehicles}
              activeVehicleId={activeVehicle?.id ?? null}
              onSelect={(id) => {
                void setActiveVehicleId(id);
              }}
              onAddVehicle={handleOpenAddVehicle}
            />
          ) : undefined
        }
        bottomNav={
          <BottomNav
            activeTab={activeTab}
            onTabChange={(tab) => {
              if (tab === 'history') setHistoryInitialRange('all');
              setSettingsOpen(false);
              setActiveTab(tab);
            }}
            onQuickAdd={() => openQuickLog('refuel')}
          />
        }
      >
        {!ready ? (
          <div className="py-12 text-center text-xs text-slate-500">Syncing records...</div>
        ) : settingsOpen ? (
          <Suspense fallback={<PageLoader />}>
            <SettingsPage
              vehicles={vehicles}
              logs={logs}
              preferences={preferences}
              onBack={() => setSettingsOpen(false)}
              onUpdatePreferences={updatePreferences}
              onRestoreReminders={restoreReminders}
              onToggleSampleData={toggleSampleData}
              onGetBackupLogs={getBackupLogsWithReceipts}
              onReplaceAllData={replaceAllData}
              onMergeData={mergeData}
            />
          </Suspense>
        ) : activeTab === 'dashboard' ? (
          <DashboardPage
            vehicles={vehicles}
            activeVehicle={activeVehicle}
            logs={logs}
            preferences={preferences}
            onQuickLogCategory={openQuickLog}
            onSelectVehicle={(id) => {
              void setActiveVehicleId(id);
            }}
            onSaveVehicle={handleSaveVehicleWithToast}
            onSaveLog={saveLog}
            onEditLog={handleEditLog}
            onDismissReminder={dismissReminder}
            onSnoozeReminder={snoozeReminder}
            onRestoreReminders={restoreReminders}
            onOpenHistory={handleOpenHistory}
            onOpenAnalytics={() => setActiveTab('analytics')}
            onOpenGarage={() => setActiveTab('garage')}
            onOpenSettings={() => setSettingsOpen(true)}
            onLoadSampleData={() => toggleSampleData(true)}
          />
        ) : activeTab === 'history' ? (
          <Suspense fallback={<PageLoader />}>
            <HistoryPage
              vehicles={vehicles}
              logs={logs}
              activeVehicleId={activeVehicle?.id ?? null}
              initialDateRange={historyInitialRange}
              onEditLog={handleEditLog}
              onDuplicateLog={handleDuplicateLog}
              onDeleteLog={handleDeleteLogWithUndo}
              onLoadReceipt={loadReceipt}
            />
          </Suspense>
        ) : activeTab === 'analytics' ? (
          <Suspense fallback={<PageLoader />}>
            <AnalyticsPage
              vehicles={vehicles}
              logs={logs}
              activeVehicleId={activeVehicle?.id ?? null}
            />
          </Suspense>
        ) : (
          <Suspense fallback={<PageLoader />}>
            <GaragePage
              vehicles={vehicles}
              activeVehicleId={activeVehicle?.id ?? null}
              onSelectVehicle={(id) => {
                void setActiveVehicleId(id);
              }}
              onSaveVehicle={handleSaveVehicleWithToast}
              onDeleteVehicle={handleDeleteVehicleWithToast}
              onOpenSettings={() => setSettingsOpen(true)}
              openCreateInitially={openAddVehicle}
              onResetCreateInitially={() => setOpenAddVehicle(false)}
            />
          </Suspense>
        )}
      </MobileShell>

      {quickLogOpen && (
        <Suspense fallback={null}>
          <QuickLogSheet
            key={`${quickLogOpen}-${editingLog?.id ?? prefillLog?.id ?? quickLogCategory}`}
            open={quickLogOpen}
            vehicles={vehicles}
            activeVehicle={activeVehicle}
            logs={logs}
            editingLog={editingLog}
            prefillLog={prefillLog}
            initialCategory={quickLogCategory}
            onClose={() => {
              setQuickLogOpen(false);
              setEditingLog(null);
              setPrefillLog(null);
            }}
            onSaveLog={handleSaveLogWithToast}
            onLoadReceipt={loadReceipt}
            onAddVehicleFirst={handleOpenAddVehicle}
          />
        </Suspense>
      )}

      <ToastContainer />
    </>
  );
}

function AuthGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm font-medium text-slate-500">
        Loading Garage...
      </div>
    );
  }

  if (!user || !db) {
    return <AuthPage />;
  }

  return (
    <VehicleDataProvider>
      <GarasiKuShell />
    </VehicleDataProvider>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <AuthGate />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
