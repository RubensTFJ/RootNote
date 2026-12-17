import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const COMMENTS_COLLAPSED_KEY = 'rootnote:ui:comments-collapsed';
const TASK_VIEW_MODE_KEY = 'rootnote:ui:task-view-mode';
const SIDEBAR_COLLAPSED_KEY = 'rootnote:ui:sidebar-collapsed';
const LEGACY_COMMENTS_COLLAPSED_KEY = 'raminote:ui:comments-collapsed';
const LEGACY_TASK_VIEW_MODE_KEY = 'raminote:ui:task-view-mode';
const LEGACY_SIDEBAR_COLLAPSED_KEY = 'raminote:ui:sidebar-collapsed';

async function getMigratedPreference(key: string, legacyKey: string) {
  const stored = await AsyncStorage.getItem(key);
  if (stored !== null) return stored;
  const legacy = await AsyncStorage.getItem(legacyKey);
  if (legacy !== null) await AsyncStorage.setItem(key, legacy);
  return legacy;
}

export type TaskViewMode = 'list' | 'folder';

type UiPreferences = {
  commentsCollapsed: boolean;
  setCommentsCollapsed: (collapsed: boolean) => void;
  taskViewMode: TaskViewMode;
  setTaskViewMode: (mode: TaskViewMode) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
};

const UiPreferencesContext = createContext<UiPreferences | null>(null);

export function UiPreferencesProvider({ children }: PropsWithChildren) {
  const [commentsCollapsed, setCommentsCollapsedState] = useState(false);
  const [taskViewMode, setTaskViewModeState] = useState<TaskViewMode>('list');
  const [sidebarCollapsed, setSidebarCollapsedState] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      getMigratedPreference(COMMENTS_COLLAPSED_KEY, LEGACY_COMMENTS_COLLAPSED_KEY),
      getMigratedPreference(TASK_VIEW_MODE_KEY, LEGACY_TASK_VIEW_MODE_KEY),
      getMigratedPreference(SIDEBAR_COLLAPSED_KEY, LEGACY_SIDEBAR_COLLAPSED_KEY),
    ]).then(([storedCommentsCollapsed, storedTaskViewMode, storedSidebarCollapsed]) => {
      if (!active) return;
      if (storedCommentsCollapsed !== null) setCommentsCollapsedState(storedCommentsCollapsed === 'true');
      if (storedTaskViewMode === 'list' || storedTaskViewMode === 'folder') setTaskViewModeState(storedTaskViewMode);
      if (storedSidebarCollapsed !== null) setSidebarCollapsedState(storedSidebarCollapsed === 'true');
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  const setCommentsCollapsed = useCallback((collapsed: boolean) => {
    setCommentsCollapsedState(collapsed);
    AsyncStorage.setItem(COMMENTS_COLLAPSED_KEY, String(collapsed)).catch(() => undefined);
  }, []);

  const setTaskViewMode = useCallback((mode: TaskViewMode) => {
    setTaskViewModeState(mode);
    AsyncStorage.setItem(TASK_VIEW_MODE_KEY, mode).catch(() => undefined);
  }, []);

  const setSidebarCollapsed = useCallback((collapsed: boolean) => {
    setSidebarCollapsedState(collapsed);
    AsyncStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed)).catch(() => undefined);
  }, []);

  const value = useMemo(() => ({ commentsCollapsed, setCommentsCollapsed, taskViewMode, setTaskViewMode, sidebarCollapsed, setSidebarCollapsed }), [commentsCollapsed, setCommentsCollapsed, taskViewMode, setTaskViewMode, sidebarCollapsed, setSidebarCollapsed]);
  return <UiPreferencesContext.Provider value={value}>{children}</UiPreferencesContext.Provider>;
}

export function useUiPreferences() {
  const value = useContext(UiPreferencesContext);
  if (!value) throw new Error('useUiPreferences must be used within UiPreferencesProvider');
  return value;
}
