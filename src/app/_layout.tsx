import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors, radius, spacing } from '@/constants/theme';
import { queryClient } from '@/lib/query/client';
import { UiPreferencesProvider } from '@/lib/ui-preferences-context';
import { useWorkspace, WorkspaceProvider } from '@/lib/workspace-context';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <UiPreferencesProvider>
        <QueryClientProvider client={queryClient}>
          <WorkspaceProvider>
            <StatusBar style="light" />
            <RootNavigator />
          </WorkspaceProvider>
        </QueryClientProvider>
      </UiPreferencesProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const pathname = usePathname();
  const webViewport = useMobileWebViewport();
  const { authReady, dataReady, isAuthenticated, isPreview, error, refresh } = useWorkspace();
  const isInvitation = pathname.startsWith('/invite/');
  const isAuthRoute = pathname === '/sign-in' || pathname === '/sign-up' || pathname === '/reset-password';
  const isPublicRoute = isInvitation || isAuthRoute;
  const isLoading = !authReady || (!isPublicRoute && isAuthenticated && !dataReady);

  return (
    <View style={[styles.root, webViewport && { position: 'absolute', top: webViewport.top, left: 0, right: 0, height: webViewport.height, flex: 0 }]}>
      <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: '#181818' } }}>
        <Stack.Protected guard={isPreview || isAuthenticated}>
          <Stack.Screen name="index" />
          <Stack.Screen name="task/[taskId]" />
          <Stack.Screen name="search" />
          <Stack.Screen name="shared" />
          <Stack.Screen name="settings" />
        </Stack.Protected>
        <Stack.Protected guard={!isPreview && !isAuthenticated}>
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="sign-up" />
        </Stack.Protected>
        <Stack.Screen name="reset-password" />
        <Stack.Screen name="invite/[token]" />
      </Stack>
      {isLoading ? <LoadingScreen /> : !isPublicRoute && error ? (
        <View style={styles.stateScreen}>
          <Text style={styles.stateTitle}>RootNote couldn’t load your workspace</Text>
          <Text style={styles.stateCopy}>{error}</Text>
          <Pressable onPress={() => void refresh()} style={({ pressed }) => [styles.retry, pressed && styles.pressed]}><Text style={styles.retryText}>Try again</Text></Pressable>
        </View>
      ) : null}
    </View>
  );
}

function useMobileWebViewport() {
  const [frame, setFrame] = useState<{ height: number; top: number } | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.visualViewport) return;
    const viewport = window.visualViewport;
    let animationFrame = 0;
    let settleTimer = 0;

    const update = () => {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = window.requestAnimationFrame(() => {
        const mobileViewport = window.innerWidth < 920 || window.matchMedia('(pointer: coarse)').matches;
        if (!mobileViewport) {
          setFrame(null);
          return;
        }
        const next = { height: Math.round(viewport.height), top: Math.round(viewport.pageTop) };
        setFrame((current) => current?.height === next.height && current.top === next.top ? current : next);
      });
    };

    const settleAfterBlur = () => {
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        const active = document.activeElement;
        const editing = active instanceof HTMLElement && active.matches('input, textarea, [contenteditable="true"]');
        if (!editing) window.scrollTo(0, 0);
        update();
      }, 300);
      update();
    };

    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    document.addEventListener('focusout', settleAfterBlur);
    update();

    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      document.removeEventListener('focusout', settleAfterBlur);
      window.cancelAnimationFrame(animationFrame);
      window.clearTimeout(settleTimer);
    };
  }, []);

  return frame;
}

function LoadingScreen() {
  return <View style={styles.stateScreen}><ActivityIndicator color={colors.leaf} size="large" /><Text style={styles.loadingText}>Opening RootNote…</Text></View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  stateScreen: { position: 'absolute', inset: 0, zIndex: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvas, padding: spacing.xl },
  loadingText: { color: colors.inkMuted, fontSize: 13, marginTop: spacing.md },
  stateTitle: { color: colors.ink, fontSize: 22, lineHeight: 29, fontWeight: '800', textAlign: 'center' },
  stateCopy: { color: colors.inkMuted, fontSize: 14, lineHeight: 21, textAlign: 'center', maxWidth: 520, marginTop: spacing.sm },
  retry: { marginTop: spacing.xl, minHeight: 42, borderRadius: radius.md, backgroundColor: colors.leaf, paddingHorizontal: spacing.xl, alignItems: 'center', justifyContent: 'center' },
  retryText: { color: colors.white, fontWeight: '800' },
  pressed: { opacity: 0.7 },
});
