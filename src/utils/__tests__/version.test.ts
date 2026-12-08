import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../../config/version';
import { AuthProvider } from '../../hooks/useAuth';
import { ToastProvider } from '../../hooks/useToast';
import { AuthPage } from '../../pages/AuthPage';
import { SettingsPage } from '../../pages/SettingsPage';
import { createBackupPayload } from '../../services/backup';
import type { UserPreferences } from '../../types/models';

const pkg = JSON.parse(
  readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')
) as { version: string };

describe('App versioning', () => {
  it('matches package.json version and follows SemVer', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(APP_VERSION).toBe(pkg.version);
  });

  it('includes appVersion in JSON backup payloads', () => {
    const payload = createBackupPayload([], []);
    expect(payload.appVersion).toBe(APP_VERSION);
  });

  it('displays app version on SettingsPage and AuthPage', () => {
    const prefs: UserPreferences = {
      theme: 'system',
      activeVehicleId: null,
      sampleDataEnabled: false,
    };

    const settingsHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(
          AuthProvider,
          null,
          createElement(SettingsPage, {
            vehicles: [],
            logs: [],
            preferences: prefs,
            onBack: () => {},
            onUpdatePreferences: async () => {},
            onRestoreReminders: async () => {},
            onToggleSampleData: async () => {},
            onGetBackupLogs: async () => [],
            onReplaceAllData: async () => {},
            onMergeData: async () => {},
          })
        )
      )
    );
    expect(settingsHtml).toContain(`v${APP_VERSION}`);

    const authHtml = renderToStaticMarkup(
      createElement(AuthProvider, null, createElement(AuthPage))
    );
    expect(authHtml).toContain(`Garage v${APP_VERSION}`);
  });
});
