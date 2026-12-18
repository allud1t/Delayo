export const SUPPORTED_LANGUAGES = ['en', 'pt', 'es'] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];
export type TabSelectionMode = 'active' | 'highlighted' | 'window';
export type ThemePreference = 'light' | 'dark';
export type HistoryRetention = 'one-year' | 'two-years' | 'until-cleared';

export interface HistorySettings {
  retention: HistoryRetention;
  pauseMediaOnWake: boolean;
  muteOnWake?: boolean;
}

export interface DelaySettings {
  laterToday: number;
  tonightTime: string;
  tomorrowTime: string;
  weekendDay: 'saturday' | 'sunday';
  weekendTime: string;
  nextWeekSameDay: boolean;
  nextWeekDay: number;
  nextWeekTime: string;
  nextMonthSameDay: boolean;
  somedayMinMonths: number;
  somedayMaxMonths: number;
}

export interface DelayOption {
  id: string;
  label: string;
  hours?: number;
  days?: number;
  custom?: boolean;
  calculateTime?: () => number;
}

export interface RecurrencePattern {
  type: 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'custom';
  daysOfWeek?: number[];
  dayOfMonth?: number;
  time: string;
  endDate?: number;
}

export interface DelayedTab {
  id: string;
  batchId?: string;
  url?: string;
  title?: string;
  favicon?: string;
  createdAt: number;
  wakeTime: number;
  status?: 'scheduled' | 'waking';
  isFavorite?: boolean;
  wakingTabId?: number;
  isRecurring?: boolean;
  recurrencePattern?: RecurrencePattern;
}

export interface DeferredHistoryRecord {
  id: string;
  batchId: string;
  url: string;
  title?: string;
  favicon?: string;
  createdAt: number;
  wakeTime: number;
  wokeAt: number;
  lastOpenedAt?: number;
  status: 'opening' | 'awakened';
  isFavorite: boolean;
  wakingTabId?: number;
  isRecurring?: boolean;
  recurrencePattern?: RecurrencePattern;
}

export interface DeferredHistoryExport {
  schemaVersion: 1;
  exportedAt: number;
  favorites: DeferredHistoryRecord[];
}

export interface ScheduleTabsMessage {
  action: 'schedule-tabs';
  tabs: chrome.tabs.Tab[];
  wakeTime: number;
  recurrencePattern?: RecurrencePattern;
}

export interface WakeTabsMessage {
  action: 'wake-tabs';
  tabIds: string[];
}

export interface RemoveTabsMessage {
  action: 'remove-tabs';
  tabIds: string[];
}

export interface ReconcileDelayedTabsMessage {
  action: 'reconcile-delayed-tabs';
}

export interface RestoreHistoryTabsMessage {
  action: 'restore-history-tabs';
  historyIds: string[];
  groupTitle?: string;
}

export interface UpdateHistorySettingsMessage {
  action: 'update-history-settings';
  settings: HistorySettings;
}

export interface ClearHistoryMessage {
  action: 'clear-history';
}

export type DelayedTabsRuntimeMessage =
  | ScheduleTabsMessage
  | WakeTabsMessage
  | RemoveTabsMessage
  | ReconcileDelayedTabsMessage
  | RestoreHistoryTabsMessage
  | UpdateHistorySettingsMessage
  | ClearHistoryMessage;

export interface DelayedTabsRuntimeResponse {
  success: boolean;
  delayedTabs?: DelayedTab[];
  restoredHistoryCount?: number;
  clearedHistoryCount?: number;
  error?: string;
}

export interface AnalyticsStats {
  totalDelayedTabs: number;
  presetUsageCount: Record<string, number>;
  modeUsageCount: Record<TabSelectionMode, number>;
  totalWokenTabs: number;
  totalDeletedTabs: number;
  supportModalOpened: number;
  pixKeyCopied: number;
  firstUsedAt?: number;
  lastUsedAt?: number;
}

export interface ExtensionStorageSchema {
  delayedTabs: DelayedTab[];
  historySettings: HistorySettings;
  historyStorageWarning: boolean;
  delaySettings: DelaySettings;
  selectedMode: TabSelectionMode;
  savedLanguage: SupportedLanguage;
  theme: ThemePreference;
  onboardingCompleted: boolean;
  analyticsStats: AnalyticsStats;
  analyticsEnabled: boolean;
}
