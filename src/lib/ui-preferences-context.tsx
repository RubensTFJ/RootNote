import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const COMMENTS_COLLAPSED_KEY = 'rootnote:ui:comments-collapsed';

type UiPreferences = {
  commentsCollapsed: boolean;
  setCommentsCollapsed: (collapsed: boolean) => void;
};

const UiPreferencesContext = createContext<UiPreferences | null>(null);

export function UiPreferencesProvider({ children }: PropsWithChildren) {
  const [commentsCollapsed, setCommentsCollapsedState] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(COMMENTS_COLLAPSED_KEY).then((stored) => {
      if (active && stored !== null) setCommentsCollapsedState(stored === 'true');
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  const setCommentsCollapsed = useCallback((collapsed: boolean) => {
    setCommentsCollapsedState(collapsed);
    AsyncStorage.setItem(COMMENTS_COLLAPSED_KEY, String(collapsed)).catch(() => undefined);
  }, []);

  const value = useMemo(() => ({ commentsCollapsed, setCommentsCollapsed }), [commentsCollapsed, setCommentsCollapsed]);
  return <UiPreferencesContext.Provider value={value}>{children}</UiPreferencesContext.Provider>;
}

export function useUiPreferences() {
  const value = useContext(UiPreferencesContext);
  if (!value) throw new Error('useUiPreferences must be used within UiPreferencesProvider');
  return value;
}
