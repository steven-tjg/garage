import { useState } from 'react';
import { AuthProvider, useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { ToastProvider, useToast } from '../hooks/useToast';
import { VehicleDataProvider, useVehicleData } from '../hooks/useVehicleData';
import type { LogCategory, LogEntry, Vehicle } from '../types/models';
import { CATEGORY_META } from '../components/common/CategoryBadge';
import { ToastContainer } from '../components/common/ToastContainer';
import { BottomNav, type AppTab } from '../components/layout/BottomNav';
import { MobileShell } from '../components/layout/MobileShell';
import { VehicleSwitcher } from '../components/layout/VehicleSwitcher';
import { QuickLogSheet } from '../components/logging/QuickLogSheet';
import { AnalyticsPage } from '../pages/AnalyticsPage';
import { AuthPage } from '../pages/AuthPage';
import { DashboardPage } from '../pages/DashboardPage';
import { GaragePage } from '../pages/GaragePage';
import { HistoryPage } from '../pages/HistoryPage';
import { SettingsPage } from '../pages/SettingsPage';

function GarasiKuShell() {
  const {
    repo,
    vehicles,
    logs,
    preferences,
    activeVehicle,
    ready,
    setActiveVehicleId,
    saveVehicle,
    deleteVehicle,
    saveLog,
    deleteLog,
    updatePreferences,
    toggleSampleData,
    replaceAllData,
    mergeData,
  } = useVehicleData();
  const { showToast } = useToast();

  useTheme(preferences.theme);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [quickLogCategory, setQuickLogCategory] = useState<LogCategory>('refuel');
  const [editingLog, setEditingLog] = useState<LogEntry | null>(null);
  const [prefillLog, setPrefillLog] = useState<LogEntry | null>(null);
  const [openAddVehicle, setOpenAddVehicle] = useState(false);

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

  const handleSaveLogWithToast = async (log: LogEntry) => {
    const isUpdate = logs.some((l) => l.id === log.id);
    await saveLog(log);
    showToast({
      message: isUpdate
        ? `${CATEGORY_META[log.category].label} updated`
        : `${CATEGORY_META[log.category].label} saved`,
    });
  };

  const handleDeleteLogWithUndo = async (id: string) => {
    const removed = await deleteLog(id);
    if (removed) {
      showToast({
        message: `${CATEGORY_META[removed.category].label} deleted`,
        variant: 'info',
        actionLabel: 'Undo',
        onAction: async () => {
          await saveLog(removed);
          showToast({ message: 'Log entry restored' });
        },
      });
    }
  };

  const handleSaveVehicleWithToast = async (vehicle: Vehicle) => {
    const isUpdate = vehicles.some((v) => v.id === vehicle.id);
    await saveVehicle(vehicle);
    showToast({
      message: isUpdate ? `${vehicle.name} updated` : `${vehicle.name} added to garage`,
    });
  };

  const handleDeleteVehicleWithToast = async (id: string) => {
    const target = vehicles.find((v) => v.id === id);
    await deleteVehicle(id);
    showToast({
      message: target ? `${target.name} removed` : 'Vehicle removed',
      variant: 'info',
    });
  };

  const handleOpenAddVehicle = () => {
    setSettingsOpen(false);
    setOpenAddVehicle(true);
    setActiveTab('garage');
  };

  return (
    <>
      <MobileShell
        syncMode={repo.mode}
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
          <SettingsPage
            vehicles={vehicles}
            logs={logs}
            preferences={preferences}
            syncMode={repo.mode}
            onBack={() => setSettingsOpen(false)}
            onUpdatePreferences={updatePreferences}
            onToggleSampleData={toggleSampleData}
            onReplaceAllData={replaceAllData}
            onMergeData={mergeData}
          />
        ) : activeTab === 'dashboard' ? (
          <DashboardPage
            vehicles={vehicles}
            activeVehicle={activeVehicle}
            logs={logs}
            onQuickLogCategory={openQuickLog}
            onSelectVehicle={(id) => {
              void setActiveVehicleId(id);
            }}
            onSaveVehicle={handleSaveVehicleWithToast}
            onSaveLog={saveLog}
            onEditLog={handleEditLog}
            onOpenHistory={() => setActiveTab('history')}
            onOpenGarage={() => setActiveTab('garage')}
            onOpenSettings={() => setSettingsOpen(true)}
            onLoadSampleData={() => toggleSampleData(true)}
          />
        ) : activeTab === 'history' ? (
          <HistoryPage
            vehicles={vehicles}
            logs={logs}
            activeVehicleId={activeVehicle?.id ?? null}
            onEditLog={handleEditLog}
            onDuplicateLog={handleDuplicateLog}
            onDeleteLog={handleDeleteLogWithUndo}
          />
        ) : activeTab === 'analytics' ? (
          <AnalyticsPage
            vehicles={vehicles}
            logs={logs}
            activeVehicleId={activeVehicle?.id ?? null}
          />
        ) : (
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
        )}
      </MobileShell>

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
        onAddVehicleFirst={handleOpenAddVehicle}
      />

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

  if (!user) {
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
    <ToastProvider>
      <AuthProvider>
        <AuthGate />
      </AuthProvider>
    </ToastProvider>
  );
}
