import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Cloud,
  Download,
  FileSpreadsheet,
  LogOut,
  Moon,
  RotateCcw,
  Smartphone,
  Sparkles,
  Sun,
  Upload,
} from 'lucide-react';
import { APP_VERSION } from '../config/version';
import { useAuth } from '../hooks/useAuth';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { useToast } from '../hooks/useToast';
import { downloadBackupFile, parseBackupJson } from '../services/backup';
import { downloadLogsCsv } from '../services/exportCsv';
import type { BackupPayload, LogEntry, ThemeMode, UserPreferences, Vehicle } from '../types/models';
import { formatRelativeDaysAgo, toDateInputValue } from '../utils/format';

interface SettingsPageProps {
  vehicles: Vehicle[];
  logs: LogEntry[];
  preferences: UserPreferences;
  onBack: () => void;
  onUpdatePreferences: (partial: Partial<UserPreferences>) => Promise<void>;
  onRestoreReminders: () => Promise<void>;
  onToggleSampleData: (enable: boolean) => Promise<void>;
  onGetBackupLogs: () => Promise<LogEntry[]>;
  onReplaceAllData: (
    vehicles: Vehicle[],
    logs: LogEntry[],
    prefs?: Partial<UserPreferences>
  ) => Promise<void>;
  onMergeData: (vehicles: Vehicle[], logs: LogEntry[]) => Promise<void>;
}

export function SettingsPage({
  vehicles,
  logs,
  preferences,
  onBack,
  onUpdatePreferences,
  onRestoreReminders,
  onToggleSampleData,
  onGetBackupLogs,
  onReplaceAllData,
  onMergeData,
}: SettingsPageProps) {
  const { user, signOut } = useAuth();
  const { canInstall, isStandalone, promptInstall } = usePwaInstall();
  const { showToast } = useToast();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [exportingJson, setExportingJson] = useState(false);

  const hiddenReminderCount =
    (preferences.dismissedReminderIds?.length ?? 0) +
    Object.values(preferences.snoozedReminders ?? {}).filter((d) => d > toDateInputValue()).length;

  const handleToggleSample = async () => {
    setBusy(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const next = !preferences.sampleDataEnabled;
      await onToggleSampleData(next);
      setStatusMessage(
        next ? 'Sample Toyota Avanza & Yamaha NMAX loaded!' : 'Sample records removed cleanly.'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to toggle sample data.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = async () => {
    setExportingJson(true);
    setErrorMessage(null);
    try {
      const logsWithReceipts = await onGetBackupLogs();
      downloadBackupFile(vehicles, logsWithReceipts, preferences);
      await onUpdatePreferences({ lastBackupAt: new Date().toISOString() });
      showToast({ message: 'JSON backup exported (with receipts)' });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to export backup.');
    } finally {
      setExportingJson(false);
    }
  };

  const handleFileSelected = async (file?: File) => {
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const text = await file.text();
      const payload = parseBackupJson(text);
      setPendingBackup(payload);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to parse backup file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const applyBackup = async (mode: 'merge' | 'replace') => {
    if (!pendingBackup) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      if (mode === 'replace') {
        await onReplaceAllData(
          pendingBackup.vehicles,
          pendingBackup.logs,
          pendingBackup.preferences
        );
      } else {
        await onMergeData(pendingBackup.vehicles, pendingBackup.logs);
      }
      setStatusMessage(
        `Imported ${pendingBackup.vehicles.length} vehicles and ${pendingBackup.logs.length} logs (${mode}).`
      );
      setPendingBackup(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
          aria-label="Go back"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Settings</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sync, Theme, Backup & Sample Data
          </p>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl bg-emerald-500/12 border border-emerald-500/30 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="rounded-xl bg-rose-500/12 border border-rose-500/30 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
          {errorMessage}
        </div>
      )}

      {/* Firebase / Account Sync Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Cloud className="w-4 h-4 text-emerald-500" />
            Firebase Cloud Sync
          </span>
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            Connected
          </span>
        </div>

        {user && (
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                {user.email || user.displayName || user.uid}
              </p>
              <p className="text-[11px] text-slate-400">Firestore offline persistence active</p>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        )}
      </div>

      {/* Theme */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Appearance</p>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'system', label: 'System', Icon: Smartphone },
              { id: 'light', label: 'Light', Icon: Sun },
              { id: 'dark', label: 'Dark', Icon: Moon },
            ] as { id: ThemeMode; label: string; Icon: typeof Sun }[]
          ).map(({ id, label, Icon }) => {
            const active = preferences.theme === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => void onUpdatePreferences({ theme: id })}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hidden/Snoozed Reminders */}
      {hiddenReminderCount > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-emerald-500" />
              Hidden Reminders ({hiddenReminderCount})
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Restore snoozed or dismissed reminders back to your Dashboard.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void onRestoreReminders().then(() =>
                showToast({ message: 'All reminders restored' })
              );
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restore
          </button>
        </div>
      )}

      {/* Sample Data Toggle */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-500" />
            Load Sample Data
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Toggle sample Toyota Avanza & Yamaha NMAX records to test charts & reminders.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={preferences.sampleDataEnabled}
          disabled={busy}
          onClick={handleToggleSample}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
            preferences.sampleDataEnabled ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
              preferences.sampleDataEnabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* JSON Backup Export / Import & CSV Export */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Backup, Restore & CSV Export
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {vehicles.length} vehicles • {logs.length} logs
            </p>
          </div>
          <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
            Last backup: {formatRelativeDaysAgo(preferences.lastBackupAt)}
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => handleFileSelected(e.target.files?.[0])}
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={exportingJson}
            onClick={() => void handleExportJson()}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 disabled:opacity-60 py-2.5 text-xs font-bold text-white"
          >
            <Download className="w-4 h-4" />
            {exportingJson ? 'Exporting...' : 'Export JSON'}
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            <Upload className="w-4 h-4" />
            Import JSON
          </button>
        </div>

        <button
          type="button"
          disabled={logs.length === 0}
          onClick={() => {
            downloadLogsCsv(vehicles, logs, 'garage-all-logs');
            showToast({ message: `Exported ${logs.length} logs to CSV` });
          }}
          className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 disabled:opacity-50 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-emerald-500/50"
        >
          <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
          Export All Logs as CSV (Excel / Sheets)
        </button>

        {pendingBackup && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-2">
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">
              Ready to import {pendingBackup.vehicles.length} vehicles and{' '}
              {pendingBackup.logs.length} logs. Choose how to apply:
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => applyBackup('merge')}
                className="flex-1 rounded-lg bg-emerald-600 py-1.5 text-xs font-bold text-white"
              >
                Merge
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => applyBackup('replace')}
                className="flex-1 rounded-lg bg-rose-600 py-1.5 text-xs font-bold text-white"
              >
                Replace All
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Install PWA Card */}
      {!isStandalone && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Install on Phone Home Screen
          </p>
          {canInstall ? (
            <button
              type="button"
              onClick={promptInstall}
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white"
            >
              Install Garage App
            </button>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              On Android Chrome, tap Menu → <strong>Install app</strong>. On iOS Safari, tap
              Share → <strong>Add to Home Screen</strong>.
            </p>
          )}
        </div>
      )}

      {/* App Version */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          App Version
        </span>
        <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200">
          v{APP_VERSION}
        </span>
      </div>
    </div>
  );
}
