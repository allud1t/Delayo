import { useCallback, useEffect, useState } from 'react';

import { HistorySettings } from '@types';
import { updateHistorySettings } from '@utils/delayedTabsRuntime';
import {
  defaultHistorySettings,
  getHistorySettings,
  normalizeHistorySettings,
  subscribeToStorageKey,
} from '@utils/extensionStorage';

interface UseHistorySettingsResult {
  settings: HistorySettings;
  loading: boolean;
  saving: boolean;
  permissionDenied: boolean;
  refreshSettings: () => Promise<void>;
  setMuteOnWake: (enabled: boolean) => Promise<void>;
  setPauseMediaOnWake: (enabled: boolean) => Promise<boolean>;
  setRetention: (retention: HistorySettings['retention']) => Promise<void>;
}

export default function useHistorySettings(): UseHistorySettingsResult {
  const [settings, setSettings] = useState<HistorySettings>(
    defaultHistorySettings
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const refreshSettings = useCallback(async (): Promise<void> => {
    setLoading(true);
    try {
      setSettings(await getHistorySettings());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  useEffect(() => {
    return subscribeToStorageKey('historySettings', (value) => {
      if (value !== undefined) {
        setSettings(normalizeHistorySettings(value));
      }
    });
  }, []);

  const persist = useCallback(
    async (next: HistorySettings): Promise<void> => {
      const normalized = normalizeHistorySettings(next);
      setSaving(true);
      try {
        await updateHistorySettings(normalized);
        setSettings(normalized);
      } finally {
        setSaving(false);
      }
    },
    []
  );

  const setMuteOnWake = useCallback(
    async (enabled: boolean): Promise<void> => {
      await persist({ ...settings, muteOnWake: enabled });
    },
    [persist, settings]
  );

  const setPauseMediaOnWake = useCallback(
    async (enabled: boolean): Promise<boolean> => {
      setSaving(true);
      try {
        if (enabled) {
          if (typeof chrome === 'undefined' || !chrome.permissions?.request) {
            setPermissionDenied(true);
            return false;
          }
          const granted = await chrome.permissions.request({
            permissions: ['scripting'],
            origins: ['http://*/*', 'https://*/*'],
          });
          if (!granted) {
            setPermissionDenied(true);
            return false;
          }
        }

        const next = normalizeHistorySettings({
          ...settings,
          pauseMediaOnWake: enabled,
        });
        await updateHistorySettings(next);
        setSettings(next);
        setPermissionDenied(false);
        return true;
      } catch {
        setPermissionDenied(true);
        return false;
      } finally {
        setSaving(false);
      }
    },
    [settings]
  );

  const setRetention = useCallback(
    async (retention: HistorySettings['retention']): Promise<void> => {
      await persist({ ...settings, retention });
    },
    [persist, settings]
  );

  return {
    settings,
    loading,
    saving,
    permissionDenied,
    refreshSettings,
    setMuteOnWake,
    setPauseMediaOnWake,
    setRetention,
  };
}
