import Constants, { AppOwnership } from 'expo-constants';
import { type Href, usePathname, useRouter } from 'expo-router';
import { type PropsWithChildren, useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius, spacing } from '@/constants/theme';
import { useWorkspace } from '@/lib/workspace-context';

import { Logo } from './logo';
import { Avatar } from './ui/primitives';
import { Icon, type IconName } from './ui/icon';

type NavItem = { label: string; href: string; icon: IconName };
const nav: NavItem[] = [
  { label: 'My Tasks', href: '/task/root', icon: 'home' },
  { label: 'Shared with me', href: '/shared', icon: 'shared' },
  { label: 'Search', href: '/search', icon: 'search' },
];

export function AppShell({ children }: PropsWithChildren) {
  const { width } = useWindowDimensions();
  const desktop = width >= 920;
  const expoGoAndroid = Platform.OS === 'android' && Constants.appOwnership === AppOwnership.Expo;
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expoGoKeyboardHeight, setExpoGoKeyboardHeight] = useState(0);
  const { childrenOf, profiles, shares, taskById, userEmail } = useWorkspace();
  const sharedWithMe = shares.filter((share) => share.collaboratorId === 'me');
  const favorites = [
    ...childrenOf('root').filter((task) => !task.completed).slice(0, 4).map((task) => ({ task, shared: false })),
    ...sharedWithMe.map((share) => ({ task: taskById(share.rootTaskId), shared: true })).filter((item): item is { task: NonNullable<typeof item.task>; shared: boolean } => Boolean(item.task)),
  ].slice(0, 6);
  const go = (href: string) => {
    setDrawerOpen(false);
    router.push(href as Href);
  };

  useEffect(() => {
    if (!expoGoAndroid) return;
    const show = Keyboard.addListener('keyboardDidShow', (event) => setExpoGoKeyboardHeight(event.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setExpoGoKeyboardHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, [expoGoAndroid]);

  if (!desktop) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.mobileShell}>
        <View style={styles.mobileHeader}>
          <View style={styles.mobileHeaderLeft}>
            <Pressable accessibilityLabel="Open navigation" onPress={() => setDrawerOpen(true)} style={({ pressed }) => [styles.menuButton, pressed && styles.pressed]}><Icon name="menu" size={23} color={colors.ink} /></Pressable>
            <Pressable onPress={() => go('/task/root')}><Logo /></Pressable>
          </View>
          <Pressable accessibilityLabel="Open settings" onPress={() => go('/settings')}><Avatar profile={profiles.me} size={34} /></Pressable>
        </View>
        {Platform.OS === 'ios' ? (
          <KeyboardAvoidingView behavior="padding" style={styles.mobileContent}>{children}</KeyboardAvoidingView>
        ) : (
          <View style={[styles.mobileContent, expoGoAndroid && expoGoKeyboardHeight > 0 && { paddingBottom: expoGoKeyboardHeight }]}>{children}</View>
        )}
        <MobileDrawer open={drawerOpen} pathname={pathname} sharedCount={sharedWithMe.length} onClose={() => setDrawerOpen(false)} onGo={go} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.shell}>
      <View style={styles.sidebar}>
        <Pressable onPress={() => go('/task/root')} style={styles.logo}><Logo /></Pressable>
        <View style={styles.navSection}>
          {nav.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Pressable key={item.href} onPress={() => go(item.href)} style={({ pressed }) => [styles.navItem, active && styles.navItemActive, pressed && styles.pressed]}>
                <Icon name={item.icon} size={20} color={active ? colors.leaf : colors.inkMuted} />
                <Text style={[styles.navLabel, active && styles.navLabelActive]}>{item.label}</Text>
                {item.href === '/shared' && sharedWithMe.length > 0 && <View style={styles.count}><Text style={styles.countText}>{sharedWithMe.length}</Text></View>}
              </Pressable>
            );
          })}
        </View>
        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Favorites</Text></View>
        <ScrollView style={styles.favorites} contentContainerStyle={styles.favoritesContent}>
          {favorites.map(({ task, shared }) => <Favorite key={task.id} label={task.title} shared={shared} onPress={() => go(`/task/${task.id}`)} />)}
          {!favorites.length && <Text style={styles.emptyFavorites}>Your active branches will appear here.</Text>}
        </ScrollView>
        <View style={styles.profileArea}>
          <Pressable onPress={() => go('/settings')} style={({ pressed }) => [styles.profileButton, pressed && styles.pressed]}>
            <Avatar profile={profiles.me} size={36} />
            <View style={styles.profileText}><Text style={styles.profileName}>{profiles.me.displayName}</Text><Text numberOfLines={1} style={styles.profileEmail}>{userEmail}</Text></View>
            <Icon name="chevronRight" size={17} color={colors.inkMuted} />
          </Pressable>
        </View>
      </View>
      <View style={styles.content}>{children}</View>
    </SafeAreaView>
  );
}

function MobileDrawer({ open, pathname, sharedCount, onClose, onGo }: { open: boolean; pathname: string; sharedCount: number; onClose: () => void; onGo: (href: string) => void }) {
  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close navigation" style={styles.drawerOverlay} onPress={onClose}>
        <Pressable accessibilityRole="none" style={styles.drawerPanel} onPress={(event) => event.stopPropagation()}>
          <SafeAreaView style={styles.drawerSafeArea}>
            <View style={styles.drawerHeader}>
              <Logo />
              <Pressable accessibilityLabel="Hide navigation" onPress={onClose} style={({ pressed }) => [styles.drawerClose, pressed && styles.pressed]}><Icon name="back" size={20} color={colors.ink} /></Pressable>
            </View>
            <View style={styles.drawerNav}>
              {nav.map((item) => {
                const active = pathname.startsWith(item.href);
                return (
                  <Pressable key={item.href} accessibilityRole="link" accessibilityState={{ selected: active }} onPress={() => onGo(item.href)} style={({ pressed }) => [styles.drawerNavItem, active && styles.navItemActive, pressed && styles.pressed]}>
                    <Icon name={item.icon} size={21} color={active ? colors.leaf : colors.inkMuted} />
                    <Text style={[styles.navLabel, active && styles.navLabelActive]}>{item.label}</Text>
                    {item.href === '/shared' && sharedCount > 0 && <View style={styles.count}><Text style={styles.countText}>{sharedCount}</Text></View>}
                  </Pressable>
                );
              })}
            </View>
          </SafeAreaView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Favorite({ label, shared, onPress }: { label: string; shared?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.favorite, pressed && styles.pressed]}>
      <View style={[styles.favoriteDot, shared && styles.favoriteDotShared]} />
      <Text numberOfLines={1} style={styles.favoriteText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, flexDirection: 'row', backgroundColor: colors.canvas },
  sidebar: { width: 258, backgroundColor: colors.sidebar, borderRightWidth: 1, borderRightColor: colors.line, paddingTop: spacing.xl },
  logo: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl },
  navSection: { paddingHorizontal: spacing.md, gap: spacing.xs },
  navItem: { minHeight: 44, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md },
  navItemActive: { backgroundColor: colors.leafSoft },
  navLabel: { color: colors.inkMuted, fontSize: 15, fontWeight: '600', flex: 1 },
  navLabelActive: { color: colors.leaf, fontWeight: '800' },
  count: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  countText: { color: colors.leaf, fontSize: 12, fontWeight: '800' },
  sectionHeader: { paddingHorizontal: spacing.xl, paddingTop: spacing.xxl, paddingBottom: spacing.md },
  sectionTitle: { color: colors.inkMuted, fontSize: 12, lineHeight: 16, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  favorites: { flex: 1 }, favoritesContent: { paddingHorizontal: spacing.xl, gap: spacing.xs },
  favorite: { minHeight: 37, flexDirection: 'row', alignItems: 'center', gap: 10 },
  favoriteDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.leaf },
  favoriteDotShared: { backgroundColor: '#7167B5' },
  favoriteText: { color: colors.syntaxFunction, fontSize: 14, flex: 1 },
  emptyFavorites: { color: colors.inkMuted, fontSize: 12, lineHeight: 18, paddingVertical: spacing.sm },
  profileArea: { borderTopWidth: 1, borderTopColor: colors.line, padding: spacing.md },
  profileButton: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: spacing.sm, borderRadius: radius.md },
  profileText: { flex: 1 }, profileName: { color: colors.syntaxConst, fontSize: 14, fontWeight: '800' }, profileEmail: { color: colors.inkMuted, fontSize: 12, marginTop: 1 },
  content: { flex: 1, minWidth: 0 }, pressed: { opacity: 0.7 },
  mobileShell: { flex: 1, backgroundColor: colors.canvas },
  mobileHeader: { height: 58, backgroundColor: colors.sidebar, borderBottomWidth: 1, borderBottomColor: colors.line, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mobileHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, menuButton: { width: 38, height: 38, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.lineStrong },
  mobileContent: { flex: 1 },
  drawerOverlay: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(0, 0, 0, 0.58)' }, drawerPanel: { width: '82%', maxWidth: 320, height: '100%', backgroundColor: colors.sidebar, borderRightWidth: 1, borderRightColor: colors.lineStrong }, drawerSafeArea: { flex: 1 },
  drawerHeader: { minHeight: 66, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.line }, drawerClose: { width: 38, height: 38, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted },
  drawerNav: { padding: spacing.md, gap: spacing.xs }, drawerNavItem: { minHeight: 48, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md },
});
