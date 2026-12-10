import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import { Icon } from '@/components/ui/icon';
import { Avatar, StatusPill } from '@/components/ui/primitives';
import { colors, radius, spacing } from '@/constants/theme';
import { useWorkspace } from '@/lib/workspace-context';

export default function SharedRoute() {
  const router = useRouter();
  const { shares, taskById, profiles } = useWorkspace();
  const sharedWithMe = shares.filter((share) => share.collaboratorId === 'me');
  return (
    <AppShell>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <PageHeader eyebrow="Collaboration" title="Shared with me" description="Tasks other people have invited you into. You only see the shared branch—not its private parents or siblings." />
        <View style={styles.list}>
          {!sharedWithMe.length && <View style={styles.empty}><View style={styles.emptyIcon}><Icon name="shared" size={24} color={colors.leaf} /></View><Text style={styles.emptyTitle}>No shared branches yet</Text><Text style={styles.emptyCopy}>When someone sends you a RootNote invitation, accepted branches will appear here.</Text></View>}
          {sharedWithMe.map((share) => {
            const task = taskById(share.rootTaskId); const owner = profiles[share.ownerId];
            if (!task) return null;
            return (
              <Pressable key={share.id} onPress={() => router.push(`/task/${task.id}`)} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
                <View style={styles.folder}><Icon name="folder" size={24} color={colors.leaf} /></View>
                <View style={styles.cardCopy}><Text style={styles.cardTitle}>{task.title}</Text><View style={styles.ownerLine}><Avatar profile={owner} size={22} /><Text style={styles.meta}>Owned by <Text style={styles.personName}>{owner?.displayName}</Text> · updated today</Text></View></View>
                <StatusPill tone="amber">{share.role}</StatusPill><Icon name="chevronRight" size={19} color={colors.inkMuted} />
              </Pressable>
            );
          })}
        </View>
        <View style={styles.tip}><Icon name="lock" size={19} color={colors.leaf} /><View style={styles.tipText}><Text style={styles.tipTitle}>Private by design</Text><Text style={styles.tipCopy}>Search and breadcrumbs stop at the shared task, so private parent names are never exposed.</Text></View></View>
      </ScrollView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas }, content: { paddingBottom: spacing.xxxl },
  list: { paddingHorizontal: spacing.xxl, gap: spacing.md, maxWidth: 980, width: '100%' }, card: { minHeight: 102, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.lg }, folder: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.leafSoft, alignItems: 'center', justifyContent: 'center' }, cardCopy: { flex: 1 }, cardTitle: { color: colors.syntaxFunction, fontSize: 18, fontWeight: '800' }, ownerLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 8 }, meta: { color: colors.inkMuted, fontSize: 13 }, personName: { color: colors.syntaxConst, fontWeight: '700' }, pressed: { opacity: 0.72 },
  empty: { alignItems: 'center', paddingVertical: spacing.xxxl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, backgroundColor: colors.surface }, emptyIcon: { width: 52, height: 52, borderRadius: 18, backgroundColor: colors.leafSoft, alignItems: 'center', justifyContent: 'center' }, emptyTitle: { color: colors.ink, fontSize: 18, fontWeight: '800', marginTop: spacing.md }, emptyCopy: { color: colors.inkMuted, fontSize: 13, lineHeight: 19, textAlign: 'center', maxWidth: 380, marginTop: 5, paddingHorizontal: spacing.lg },
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginHorizontal: spacing.xxl, marginTop: spacing.xxl, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.leafSoft, maxWidth: 760 }, tipText: { flex: 1 }, tipTitle: { color: colors.forest, fontSize: 14, fontWeight: '800' }, tipCopy: { color: colors.inkMuted, fontSize: 13, lineHeight: 19, marginTop: 3 },
});
