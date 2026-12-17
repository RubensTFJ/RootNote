import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/constants/theme';
import type { ShareInvitation, Task } from '@/lib/types';
import { useWorkspace } from '@/lib/workspace-context';
import { Button, StatusPill } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/icon';
import { invitationUrl } from '@/lib/app-url';
import type { TaskViewMode } from '@/lib/ui-preferences-context';
import { TaskActionsDialog } from './task-actions-dialog';

type TaskHeaderProps = {
  task: Task;
  completedCount: number;
  totalCount: number;
  viewMode: TaskViewMode;
  onToggleViewMode: () => void;
  onAdd: () => void;
};

export function TaskHeader({ task, completedCount, totalCount, viewMode, onToggleViewMode, onAdd }: TaskHeaderProps) {
  const router = useRouter();
  const { shares, taskById } = useWorkspace();
  const { width } = useWindowDimensions();
  const compact = width < 600;
  const [shareOpen, setShareOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [role, setRole] = useState<'editor' | 'contributor'>('editor');
  const accessibleParentId = task.parentId && taskById(task.parentId) ? task.parentId : null;
  const isSharedRoot = shares.some((share) => share.collaboratorId === 'me' && share.rootTaskId === task.id);
  const canGoBack = Boolean(accessibleParentId) || isSharedRoot || task.ownerId !== 'me' || router.canGoBack();
  const goToParent = () => {
    if (accessibleParentId) router.replace(`/task/${accessibleParentId}`);
    else if (isSharedRoot || task.ownerId !== 'me') router.replace('/shared');
    else if (router.canGoBack()) router.back();
  };

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      <View style={styles.titleGroup}>
        <View style={styles.titleLine}><Text accessibilityRole="header" numberOfLines={2} style={[styles.title, compact && styles.titleCompact, task.completed && styles.titleCompleted]}>{task.title}</Text>{task.ownerId !== 'me' && <StatusPill tone="amber">{task.role ?? 'Shared'}</StatusPill>}</View>
        <View style={[styles.progressLine, compact && styles.progressLineCompact]}>
          <View style={[styles.progressTrack, compact && styles.progressTrackCompact]}><View style={[styles.progressFill, { width: totalCount ? `${Math.round((completedCount / totalCount) * 100)}%` : '0%' }]} /></View>
          <Text style={[styles.progressText, compact && styles.progressTextCompact]}>{totalCount ? `${completedCount} of ${totalCount} subtasks complete` : 'No subtasks yet'}</Text>
        </View>
      </View>
      <View style={[styles.actions, compact && styles.actionsCompact]}>
        {task.ownerId === 'me' && <Pressable accessibilityLabel="Share task" onPress={() => setShareOpen(true)} style={({ pressed }) => [styles.utilityButton, compact && styles.utilityButtonCompact, pressed && styles.pressed]}><Icon name="share" size={18} color={colors.inkMuted} /></Pressable>}
        <Pressable accessibilityLabel="More task actions" onPress={() => setActionsOpen(true)} style={({ pressed }) => [styles.utilityButton, compact && styles.utilityButtonCompact, pressed && styles.pressed]}><Icon name="more" size={20} color={colors.inkMuted} /></Pressable>
        <Pressable accessibilityLabel={`Switch to ${viewMode === 'list' ? 'folder' : 'list'} view`} onPress={onToggleViewMode} style={({ pressed }) => [styles.utilityButton, compact && styles.utilityButtonCompact, pressed && styles.pressed]}><Icon name={viewMode === 'list' ? 'folder' : 'list'} size={18} color={colors.leaf} /></Pressable>
        {canGoBack && <Pressable accessibilityLabel="Go to parent task" onPress={goToParent} style={({ pressed }) => [styles.utilityButton, compact && styles.utilityButtonCompact, pressed && styles.pressed]}><Icon name="back" size={18} color={colors.ink} /></Pressable>}
        <Pressable accessibilityLabel="Add subtask" onPress={onAdd} style={({ pressed }) => [styles.addButton, compact && styles.addButtonCompact, pressed && styles.pressed]}><Icon name="plus" size={20} color={colors.leaf} /></Pressable>
      </View>
      {actionsOpen && <TaskActionsDialog task={task} open showDeleteCompleted onClose={() => setActionsOpen(false)} onDeleted={() => task.parentId ? router.replace(`/task/${task.parentId}`) : router.replace(task.ownerId === 'me' ? '/task/root' : '/shared')} />}
      <ShareDialog open={shareOpen} role={role} setRole={setRole} task={task} onClose={() => setShareOpen(false)} />
    </View>
  );
}

function ShareDialog({ open, task, role, setRole, onClose }: { open: boolean; task: Task; role: 'editor' | 'contributor'; setRole: (role: 'editor' | 'contributor') => void; onClose: () => void }) {
  const { createInvitation } = useWorkspace();
  const [copied, setCopied] = useState(false);
  const [invitation, setInvitation] = useState<ShareInvitation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const invitationLink = invitation ? invitationUrl(invitation.rawToken) : '';

  const close = () => { setInvitation(null); setCopied(false); setError(null); onClose(); };
  const chooseRole = (nextRole: 'editor' | 'contributor') => {
    setRole(nextRole);
    setInvitation(null);
    setError(null);
  };
  const generate = async () => {
    setLoading(true); setError(null);
    try { setInvitation(await createInvitation(task.id, role)); }
    catch { setError('The invitation could not be created. Check your connection and try again.'); }
    finally { setLoading(false); }
  };
  const copy = async () => {
    if (!invitationLink) return;
    await Clipboard.setStringAsync(invitationLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.overlay} onPress={close}>
        <Pressable accessibilityRole="none" onPress={(event) => event.stopPropagation()} style={styles.dialog}>
          <View style={styles.dialogHeader}><View><Text style={styles.dialogEyebrow}>Share a branch</Text><Text numberOfLines={1} style={styles.dialogTitle}>{task.title}</Text></View><Pressable accessibilityLabel="Close share dialog" onPress={close} style={styles.close}><Icon name="close" size={19} color={colors.inkMuted} /></Pressable></View>
          <Text style={styles.dialogCopy}>Everything nested under this task will be shared. Private parent tasks stay private.</Text>
          <Text style={styles.fieldLabel}>Collaborator role</Text>
          <View style={styles.roleList}>
            <RoleOption active={role === 'editor'} title="Editor" detail="Can create, rename, complete, move, and delete tasks." onPress={() => chooseRole('editor')} />
            <RoleOption active={role === 'contributor'} title="Contributor" detail="Can add work and manage only the tasks they create." onPress={() => chooseRole('contributor')} />
          </View>
          {error && <Text accessibilityRole="alert" style={styles.inviteError}>{error}</Text>}
          <View style={styles.inviteBox}>
            <View style={styles.inviteText}><Text style={styles.codeLabel}>{invitation ? 'Invitation code' : 'Secure invitation'}</Text><Text selectable style={styles.code}>{invitation?.invitationCode ?? 'Generate a single-use link'}</Text></View>
            {invitation ? <Button icon={copied ? 'check' : 'link'} compact variant={copied ? 'primary' : 'secondary'} onPress={copy}>{copied ? 'Copied' : 'Copy link'}</Button> : <Button icon="link" compact variant="primary" loading={loading} onPress={generate}>Generate link</Button>}
          </View>
          <View style={styles.notice}><Icon name="info" size={17} color={colors.leaf} /><Text style={styles.noticeText}>Single use · expires in 7 days · one collaborator</Text></View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function RoleOption({ active, title, detail, onPress }: { active: boolean; title: string; detail: string; onPress: () => void }) {
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked: active }} onPress={onPress} style={[styles.role, active && styles.roleActive]}><View style={[styles.radio, active && styles.radioActive]}>{active && <View style={styles.radioDot} />}</View><View style={styles.roleText}><Text style={styles.roleTitle}>{title}</Text><Text style={styles.roleDetail}>{detail}</Text></View></Pressable>;
}

const styles = StyleSheet.create({
  wrap: { minHeight: 94, paddingHorizontal: spacing.xl, paddingVertical: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.line },
  wrapCompact: { minHeight: 58, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.sm },
  titleGroup: { flex: 1, minWidth: 0 }, titleLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm }, title: { color: colors.syntaxFunction, fontFamily: typography.display, fontSize: 20, lineHeight: 27, fontWeight: '700', flexShrink: 1 }, titleCompleted: { color: colors.syntaxFunction, opacity: 0.72 },
  titleCompact: { fontSize: 18, lineHeight: 22 },
  progressLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm, marginTop: 6 }, progressTrack: { width: 94, height: 5, borderRadius: 3, backgroundColor: colors.line }, progressFill: { height: 5, borderRadius: 3, backgroundColor: colors.leaf }, progressText: { color: colors.inkMuted, fontSize: 12 },
  progressLineCompact: { gap: 6, marginTop: 3 }, progressTrackCompact: { width: 54 }, progressTextCompact: { fontSize: 11 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 }, utilityButton: { width: 38, height: 38, borderRadius: 11, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' }, addButton: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.leafSoft, borderWidth: 1, borderColor: colors.leafSoft, alignItems: 'center', justifyContent: 'center' }, pressed: { opacity: 0.68 },
  actionsCompact: { gap: 4 }, utilityButtonCompact: { width: 34, height: 34, borderRadius: 10 }, addButtonCompact: { width: 36, height: 36, borderRadius: 10 },
  overlay: { flex: 1, backgroundColor: 'rgba(11, 24, 18, 0.48)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg }, dialog: { width: '100%', maxWidth: 520, backgroundColor: colors.surface, borderRadius: 22, padding: spacing.xl, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 30, elevation: 10 },
  dialogHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.lg }, dialogEyebrow: { color: colors.leaf, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.9 }, dialogTitle: { color: colors.syntaxFunction, fontFamily: typography.display, fontSize: 25, fontWeight: '700', marginTop: 3, maxWidth: 410 }, close: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  dialogCopy: { color: colors.inkMuted, fontSize: 14, lineHeight: 21, marginTop: spacing.md }, fieldLabel: { color: colors.ink, fontSize: 13, fontWeight: '800', marginTop: spacing.xl, marginBottom: spacing.sm }, roleList: { gap: spacing.sm }, role: { minHeight: 74, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing.md }, roleActive: { borderColor: colors.leaf, backgroundColor: colors.leafSoft }, radio: { width: 21, height: 21, borderRadius: 11, borderWidth: 1.5, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center', marginTop: 1 }, radioActive: { borderColor: colors.leaf }, radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: colors.leaf }, roleText: { flex: 1 }, roleTitle: { color: colors.ink, fontSize: 14, fontWeight: '800' }, roleDetail: { color: colors.inkMuted, fontSize: 12, lineHeight: 18, marginTop: 3 },
  inviteBox: { marginTop: spacing.xl, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceMuted, padding: spacing.md }, inviteText: { flex: 1 }, codeLabel: { color: colors.inkMuted, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.7, fontWeight: '800' }, code: { color: colors.ink, fontSize: 16, fontWeight: '800', letterSpacing: 1.1, marginTop: 3 }, notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md }, noticeText: { color: colors.inkMuted, fontSize: 12 },
  inviteError: { color: colors.danger, backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md, fontSize: 12, lineHeight: 18 },
});
