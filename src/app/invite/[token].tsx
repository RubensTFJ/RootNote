import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Logo } from '@/components/logo';
import { Icon } from '@/components/ui/icon';
import { Avatar, Button, StatusPill } from '@/components/ui/primitives';
import { colors, spacing, typography } from '@/constants/theme';
import { acceptShareInvitation, declineShareInvitation, inspectShareInvitation } from '@/features/sharing/api';
import type { InvitationPreview, Profile } from '@/lib/types';
import { useWorkspace } from '@/lib/workspace-context';

export default function InviteRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const router = useRouter();
  const { isAuthenticated, isPreview, refresh } = useWorkspace();
  const [invitation, setInvitation] = useState<InvitationPreview | null>(() => isPreview ? { taskTitle: 'Launch RootNote beta', ownerDisplayName: 'Maya Chen', offeredRole: 'editor', expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString() } : null);
  const [loading, setLoading] = useState(!isPreview);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (isPreview) return () => { active = false; };
    if (!token) {
      queueMicrotask(() => { if (active) { setError('This invitation link is incomplete.'); setLoading(false); } });
      return () => { active = false; };
    }
    inspectShareInvitation(token).then((result) => {
      if (!active) return;
      if (!result) setError('This invitation is invalid, expired, or has already been used.');
      else setInvitation(result);
    }).catch(() => {
      if (active) setError('RootNote could not check this invitation. Try again in a moment.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isPreview, token]);

  const owner = useMemo<Profile | undefined>(() => {
    if (!invitation) return undefined;
    const initials = invitation.ownerDisplayName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');
    return { id: 'inviter', displayName: invitation.ownerDisplayName, initials, color: colors.syntaxConst };
  }, [invitation]);

  const accept = async () => {
    if (!token || !invitation) return;
    if (!isAuthenticated && !isPreview) {
      router.push(`/sign-in?next=${encodeURIComponent(`/invite/${token}`)}` as Href);
      return;
    }
    if (isPreview) { router.replace('/task/launch'); return; }
    setWorking(true); setError(null);
    try {
      const result = await acceptShareInvitation(token);
      await refresh();
      router.replace(`/task/${result.root_task_id}` as Href);
    } catch {
      setError('The invitation could not be accepted. It may have expired or already been used.');
      setWorking(false);
    }
  };

  const decline = async () => {
    if (!token || !isAuthenticated || isPreview) { router.replace(isAuthenticated ? '/shared' : '/sign-in'); return; }
    setWorking(true); setError(null);
    try { await declineShareInvitation(token); router.replace('/shared'); }
    catch { setError('The invitation could not be declined. You can safely close this page.'); setWorking(false); }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.top}><Logo /></View>
      <View style={styles.card}>
        {loading ? <View style={styles.loading}><ActivityIndicator color={colors.leaf} size="large" /><Text style={styles.loadingText}>Checking invitation…</Text></View> : invitation ? (
          <>
            <View style={styles.inviteIcon}><Icon name="shared" size={28} color={colors.leaf} /></View>
            <Text style={styles.eyebrow}>You’re invited</Text><Text style={styles.title}>Collaborate on “{invitation.taskTitle}”</Text>
            <View style={styles.owner}><Avatar profile={owner} size={38} /><View style={styles.ownerCopy}><Text style={styles.ownerName}>{invitation.ownerDisplayName}</Text><Text style={styles.ownerMeta}>invited you as {invitation.offeredRole === 'editor' ? 'an' : 'a'} {invitation.offeredRole}</Text></View><StatusPill tone="amber">{invitation.offeredRole}</StatusPill></View>
            <View style={styles.permissions}><Permission text="Read all tasks and comments in this branch" /><Permission text={invitation.offeredRole === 'editor' ? 'Create, rename, complete, move, and delete tasks' : 'Add work and manage tasks you create'} /><Permission text="Edit and delete only your own comments" /></View>
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <View style={styles.actions}><Button variant="ghost" disabled={working} onPress={decline}>{isAuthenticated ? 'Decline' : 'Not now'}</Button><Button variant="primary" loading={working} onPress={accept}>{isAuthenticated || isPreview ? 'Accept invitation' : 'Sign in to accept'}</Button></View>
            <Text style={styles.code}>Single-use invitation · expires {new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(invitation.expiresAt))}</Text>
          </>
        ) : (
          <View style={styles.invalid}><View style={styles.invalidIcon}><Icon name="alert" size={25} color={colors.danger} /></View><Text style={styles.invalidTitle}>Invitation unavailable</Text><Text style={styles.invalidCopy}>{error}</Text><Button variant="secondary" onPress={() => router.replace('/sign-in')}>Go to RootNote</Button></View>
        )}
      </View>
    </View>
  );
}

function Permission({ text }: { text: string }) { return <View style={styles.permission}><View style={styles.check}><Icon name="check" size={14} color={colors.leaf} /></View><Text style={styles.permissionText}>{text}</Text></View>; }

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center', padding: spacing.lg }, top: { position: 'absolute', top: spacing.xxl, left: spacing.xxl }, card: { width: '100%', maxWidth: 540, backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1, borderColor: colors.line, padding: spacing.xxl, shadowColor: '#000000', shadowOpacity: 0.32, shadowRadius: 28, elevation: 5 }, inviteIcon: { width: 58, height: 58, borderRadius: 20, backgroundColor: colors.leafSoft, alignItems: 'center', justifyContent: 'center' }, eyebrow: { color: colors.leaf, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.9, marginTop: spacing.xl }, title: { color: colors.syntaxFunction, fontFamily: typography.display, fontSize: 29, lineHeight: 37, fontWeight: '700', marginTop: 5 }, owner: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl, marginTop: spacing.lg, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line }, ownerCopy: { flex: 1 }, ownerName: { color: colors.syntaxConst, fontSize: 14, fontWeight: '800' }, ownerMeta: { color: colors.inkMuted, fontSize: 12, marginTop: 2, textTransform: 'capitalize' }, permissions: { gap: spacing.md, paddingVertical: spacing.xl }, permission: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, check: { width: 25, height: 25, borderRadius: 13, backgroundColor: colors.leafSoft, alignItems: 'center', justifyContent: 'center' }, permissionText: { flex: 1, color: colors.ink, fontSize: 13, lineHeight: 19 }, actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: spacing.sm }, code: { color: colors.inkMuted, fontSize: 11, textAlign: 'center', marginTop: spacing.xl }, error: { color: colors.danger, backgroundColor: colors.dangerSoft, padding: spacing.md, borderRadius: 12, fontSize: 12, lineHeight: 18, marginBottom: spacing.md }, loading: { minHeight: 250, alignItems: 'center', justifyContent: 'center' }, loadingText: { color: colors.inkMuted, fontSize: 13, marginTop: spacing.md }, invalid: { minHeight: 280, alignItems: 'center', justifyContent: 'center' }, invalidIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center' }, invalidTitle: { color: colors.ink, fontSize: 22, fontWeight: '800', marginTop: spacing.lg }, invalidCopy: { color: colors.inkMuted, fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: spacing.sm, marginBottom: spacing.xl },
});
