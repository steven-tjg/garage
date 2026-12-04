import { useState } from 'react';
import { AuthProvider, useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { VehicleDataProvider, useVehicleData } from '../hooks/useVehicleData';
import type { LogCategory, LogEntry } from '../types/models';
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
  const { user, loading, isConfigured, guestMode } = useAuth();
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

  useTheme(preferences.theme);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [quickLogCategory, setQuickLogCategory] = useState<LogCategory>('refuel');
  const [editingLog, setEditingLog] = useState<LogEntry | null>(null);
  const [openAddVehicle, setOpenAddVehicle] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm font-medium text-slate-500">
        Loading Garage...
      </div>
    );
  }

  if (isConfigured && !user && !guestMode) {
    return <AuthPage />;
  }

  const openQuickLog = (category: LogCategory = 'refuel') => {
    setEditingLog(null);
    setQuickLogCategory(category);
    setQuickLogOpen(true);
  };

  const handleEditLog = (log: LogEntry) => {
    setEditingLog(log);
    setQuickLogCategory(log.category);
    setQuickLogOpen(true);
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
            onDeleteLog={deleteLog}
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
            onSaveVehicle={saveVehicle}
            onDeleteVehicle={deleteVehicle}
            onOpenSettings={() => setSettingsOpen(true)}
            openCreateInitially={openAddVehicle}
            onResetCreateInitially={() => setOpenAddVehicle(false)}
          />
        )}
      </MobileShell>

      <QuickLogSheet
        key={`${quickLogOpen}-${editingLog?.id ?? quickLogCategory}`}
        open={quickLogOpen}
        vehicles={vehicles}
        activeVehicle={activeVehicle}
        logs={logs}
        editingLog={editingLog}
        initialCategory={quickLogCategory}
        onClose={() => {
          setQuickLogOpen(false);
          setEditingLog(null);
        }}
        onSaveLog={saveLog}
        onAddVehicleFirst={handleOpenAddVehicle}
      />
    </>
  );
}

export function App() {
  return (
    <AuthProvider>
      <VehicleDataProvider>
        <GarasiKuShell />
      </VehicleDataProvider>
    </AuthProvider>
  );
}
