import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { Button } from '@/components/ui/primitives';
import { colors, radius, spacing } from '@/constants/theme';
import { useWorkspace } from '@/lib/workspace-context';
import type { CollaboratorRole, Task } from '@/lib/types';

import { getMoveTargetMatchScore } from './move-target-search';
import { taskPermissions } from './permissions';

type Mode = 'menu' | 'rename' | 'move' | 'delete' | 'delete-completed' | 'leave';

function collectTaskIds(tasks: Task[], taskId: string) {
  const ids = new Set([taskId]);
  let added = true;
  while (added) {
    added = false;
    tasks.forEach((task) => {
      if (task.parentId && ids.has(task.parentId) && !ids.has(task.id)) {
        ids.add(task.id);
        added = true;
      }
    });
  }
  return ids;
}

function isWithinScope(tasks: Task[], candidateId: string, rootId: string) {
  let cursor = tasks.find((task) => task.id === candidateId);
  while (cursor) {
    if (cursor.id === rootId) return true;
    cursor = cursor.parentId ? tasks.find((task) => task.id === cursor?.parentId) : undefined;
  }
  return false;
}

export function TaskActionsDialog({ task, open, onClose, onDeleted, onStartReorder, showDeleteCompleted = false }: { task: Task; open: boolean; onClose: () => void; onDeleted?: () => void; onStartReorder?: (taskId: string) => void; showDeleteCompleted?: boolean }) {
  const router = useRouter();
  const { tasks, comments, shares, breadcrumbFor, toggleTask, renameTask, moveTask, deleteTask, deleteCompletedTasks, leaveSharedTask } = useWorkspace();
  const [mode, setMode] = useState<Mode>('menu');
  const [draft, setDraft] = useState(task.title);
  const [moveQuery, setMoveQuery] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);

  const role: CollaboratorRole = task.ownerId === 'me' ? 'owner' : task.role ?? 'contributor';
  const sharedMembership = task.ownerId === 'me' ? undefined : shares.find((item) => item.collaboratorId === 'me' && isWithinScope(tasks, task.id, item.rootTaskId));
  const isShareRoot = shares.some((item) => item.rootTaskId === task.id);
  const permissions = taskPermissions(task, role, 'me', isShareRoot);
  const affectedIds = useMemo(() => collectTaskIds(tasks, task.id), [task.id, tasks]);
  const hasChildren = affectedIds.size > 1;
  const hasCommentsByOthers = comments.some((comment) => affectedIds.has(comment.taskId) && comment.authorId !== 'me');
  const canMove = permissions.move && (role !== 'contributor' || !hasChildren);
  const canDelete = permissions.delete && (role !== 'contributor' || (!hasChildren && !hasCommentsByOthers));
  const commentCount = comments.filter((comment) => affectedIds.has(comment.taskId)).length;
  const completedChildren = useMemo(() => tasks.filter((candidate) => candidate.parentId === task.id && candidate.completed), [task.id, tasks]);
  const completedAffectedIds = useMemo(() => new Set(completedChildren.flatMap((candidate) => [...collectTaskIds(tasks, candidate.id)])), [completedChildren, tasks]);
  const completedCommentCount = comments.filter((comment) => completedAffectedIds.has(comment.taskId)).length;
  const canDeleteCompleted = showDeleteCompleted && completedChildren.length > 0 && completedChildren.every((candidate) => {
    const candidateIds = collectTaskIds(tasks, candidate.id);
    const candidateHasCommentsByOthers = comments.some((comment) => candidateIds.has(comment.taskId) && comment.authorId !== 'me');
    const candidateIsShareRoot = shares.some((share) => share.rootTaskId === candidate.id);
    const candidatePermissions = taskPermissions(candidate, role, 'me', candidateIsShareRoot);
    return candidatePermissions.delete && (role !== 'contributor' || (candidateIds.size === 1 && !candidateHasCommentsByOthers));
  });
  const blockedIds = affectedIds;
  const moveTargets = tasks.filter((candidate) => {
    if (candidate.ownerId !== task.ownerId || blockedIds.has(candidate.id) || candidate.id === task.parentId) return false;
    return !sharedMembership || isWithinScope(tasks, candidate.id, sharedMembership.rootTaskId);
  });
  const moveNeedle = moveQuery.trim().toLocaleLowerCase();
  const visibleMoveTargets = moveTargets.map((candidate, originalIndex) => {
    if (!moveNeedle) return { candidate, score: 0, originalIndex };
    const path = breadcrumbFor(candidate.id).map((item) => item.title).join(' / ');
    const score = getMoveTargetMatchScore(candidate.title, path, moveNeedle);
    return score === null ? null : { candidate, score, originalIndex };
  }).filter((match): match is { candidate: Task; score: number; originalIndex: number } => match !== null)
    .sort((left, right) => left.score - right.score || left.originalIndex - right.originalIndex)
    .map(({ candidate }) => candidate);
  const siblings = useMemo(() => tasks
    .filter((candidate) => candidate.parentId === task.parentId && candidate.completed === task.completed)
    .sort((left, right) => left.position - right.position || left.id.localeCompare(right.id)), [task.completed, task.parentId, tasks]);
  const canChangePosition = Boolean(onStartReorder) && permissions.reorder && siblings.length > 1;
  const sharedRoot = sharedMembership ? tasks.find((candidate) => candidate.id === sharedMembership.rootTaskId) : undefined;

  const close = () => {
    setMode('menu');
    setMoveQuery('');
    setLeaveError(null);
    onClose();
  };

  const saveRename = () => {
    const title = draft.trim();
    if (!title || title === task.title) return;
    renameTask(task.id, title);
    close();
  };

  const confirmDelete = () => {
    deleteTask(task.id);
    close();
    onDeleted?.();
  };

  const confirmDeleteCompleted = () => {
    deleteCompletedTasks(task.id);
    close();
  };

  const startReorder = () => {
    close();
    onStartReorder?.(task.id);
  };

  const confirmLeave = async () => {
    if (!sharedMembership || leaving) return;
    setLeaving(true);
    setLeaveError(null);
    try {
      await leaveSharedTask(sharedMembership.id);
      setLeaving(false);
      close();
      router.replace('/shared');
    } catch {
      setLeaving(false);
      setLeaveError('The shared task could not be left. Check your connection and try again.');
    }
  };

  const heading = mode === 'menu' ? 'Task actions' : mode === 'rename' ? 'Rename task' : mode === 'move' ? 'Move task' : mode === 'delete' ? 'Delete task' : mode === 'delete-completed' ? 'Delete all done tasks' : 'Leave shared task';

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
      <Pressable accessibilityLabel="Close task actions" style={styles.overlay} onPress={close}>
        <Pressable accessibilityRole="none" onPress={(event) => event.stopPropagation()} style={styles.dialog}>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text accessibilityRole="header" style={styles.eyebrow}>{heading}</Text>
              <Text numberOfLines={2} style={styles.taskTitle}>{task.title}</Text>
            </View>
            <Pressable accessibilityLabel="Close" onPress={close} style={styles.close}><Icon name="close" size={18} color={colors.inkMuted} /></Pressable>
          </View>

          {mode === 'menu' ? (
            <ScrollView style={styles.menu}>
              {permissions.rename && <ActionRow icon="edit" label="Rename task" detail="Change this task’s title" onPress={() => setMode('rename')} />}
              {canMove && <ActionRow icon="folder" label="Move task" detail="Choose another accessible parent" onPress={() => { setMoveQuery(''); setMode('move'); }} />}
              {canChangePosition && <ActionRow icon="list" label="Change position" detail="Choose which sibling this task should appear before" onPress={startReorder} />}
              {permissions.complete && <ActionRow icon="check" label={task.completed ? 'Reopen task' : 'Mark as completed'} detail="Keep its subtasks unchanged" onPress={() => { toggleTask(task.id); close(); }} />}
              {canDeleteCompleted && <ActionRow icon="trash" label="Delete all done tasks" detail="Permanently remove every completed branch" danger onPress={() => setMode('delete-completed')} />}
              {canDelete && <ActionRow icon="trash" label="Delete task" detail="Permanently remove this branch" danger onPress={() => setMode('delete')} />}
              {sharedMembership && <ActionRow icon="logOut" label="Leave shared task" detail={`Remove “${sharedRoot?.title ?? 'this branch'}” from your account`} danger onPress={() => setMode('leave')} />}
            </ScrollView>
          ) : null}

          {mode === 'rename' ? (
            <View style={styles.form}>
              <Text style={styles.label}>Task title</Text>
              <TextInput autoFocus accessibilityLabel="Task title" value={draft} onChangeText={setDraft} onSubmitEditing={saveRename} maxLength={200} selectTextOnFocus style={styles.input} />
              <View style={styles.actions}><Button variant="ghost" onPress={() => setMode('menu')}>Back</Button><Button variant="primary" disabled={!draft.trim() || draft.trim() === task.title} onPress={saveRename}>Save title</Button></View>
            </View>
          ) : null}

          {mode === 'move' ? (
            <View style={styles.form}>
              <Text style={styles.help}>Choose the task that should contain this branch.</Text>
              <View style={styles.moveSearch}><Icon name="search" size={19} color={colors.inkMuted} /><TextInput accessibilityLabel="Search move destinations" value={moveQuery} onChangeText={setMoveQuery} autoCapitalize="none" autoCorrect={false} placeholder="Search tasks or paths…" placeholderTextColor={colors.inkMuted} style={styles.moveSearchInput} />{moveQuery ? <Pressable accessibilityLabel="Clear destination search" onPress={() => setMoveQuery('')}><Icon name="close" size={17} color={colors.inkMuted} /></Pressable> : null}</View>
              <ScrollView style={styles.destinations} contentContainerStyle={styles.destinationList} keyboardShouldPersistTaps="handled">
                {visibleMoveTargets.map((candidate) => (
                  <Pressable key={candidate.id} accessibilityLabel={`Move to ${candidate.title}`} onPress={() => { moveTask(task.id, candidate.id); close(); }} style={({ pressed }) => [styles.destination, pressed && styles.pressed]}>
                    <View style={styles.destinationIcon}><Icon name="folder" size={18} color={colors.leaf} /></View>
                    <View style={styles.destinationCopy}><Text numberOfLines={1} style={styles.destinationTitle}>{candidate.title}</Text><Text numberOfLines={1} style={styles.destinationPath}>{breadcrumbFor(candidate.id).map((item) => item.title).join(' / ')}</Text></View>
                    <Icon name="chevronRight" size={17} color={colors.inkMuted} />
                  </Pressable>
                ))}
                {!moveTargets.length && <Text style={styles.empty}>There are no other accessible destinations for this task.</Text>}
                {Boolean(moveTargets.length) && !visibleMoveTargets.length && <Text style={styles.empty}>No accessible destinations match “{moveQuery.trim()}”.</Text>}
              </ScrollView>
              <View style={styles.actions}><Button variant="ghost" onPress={() => setMode('menu')}>Back</Button></View>
            </View>
          ) : null}

          {mode === 'delete' ? (
            <View style={styles.form}>
              <View style={styles.warning}><View style={styles.warningIcon}><Icon name="trash" size={21} color={colors.danger} /></View><Text style={styles.warningText}>This permanently removes {affectedIds.size} {affectedIds.size === 1 ? 'task' : 'tasks'} and {commentCount} {commentCount === 1 ? 'note' : 'notes'}. This can’t be undone.</Text></View>
              <View style={styles.actions}><Button variant="ghost" onPress={() => setMode('menu')}>Cancel</Button><Button variant="danger" onPress={confirmDelete}>Delete task</Button></View>
            </View>
          ) : null}

          {mode === 'delete-completed' ? (
            <View style={styles.form}>
              <View style={styles.warning}><View style={styles.warningIcon}><Icon name="trash" size={21} color={colors.danger} /></View><Text style={styles.warningText}>This permanently removes {completedAffectedIds.size} {completedAffectedIds.size === 1 ? 'task' : 'tasks'} and {completedCommentCount} {completedCommentCount === 1 ? 'note' : 'notes'}. This can’t be undone.</Text></View>
              <View style={styles.actions}><Button variant="ghost" onPress={() => setMode('menu')}>Cancel</Button><Button variant="danger" onPress={confirmDeleteCompleted}>Delete all done tasks</Button></View>
            </View>
          ) : null}

          {mode === 'leave' ? (
            <View style={styles.form}>
              <View style={styles.warning}><View style={styles.warningIcon}><Icon name="logOut" size={21} color={colors.danger} /></View><Text style={styles.warningText}>This removes “{sharedRoot?.title ?? task.title}” and its visible branch from your account. The owner’s tasks are not deleted.</Text></View>
              {leaveError && <Text accessibilityRole="alert" style={styles.error}>{leaveError}</Text>}
              <View style={styles.actions}><Button variant="ghost" disabled={leaving} onPress={() => setMode('menu')}>Cancel</Button><Button variant="danger" loading={leaving} onPress={() => void confirmLeave()}>Leave shared task</Button></View>
            </View>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ActionRow({ icon, label, detail, danger, onPress }: { icon: IconName; label: string; detail: string; danger?: boolean; onPress: () => void }) {
  const color = danger ? colors.danger : colors.ink;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}>
      <View style={[styles.menuIcon, danger && styles.menuIconDanger]}><Icon name={icon} size={19} color={danger ? colors.danger : colors.leaf} /></View>
      <View style={styles.menuCopy}><Text style={[styles.menuLabel, { color }]}>{label}</Text><Text style={styles.menuDetail}>{detail}</Text></View>
      <Icon name="chevronRight" size={17} color={colors.inkMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.58)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  dialog: { width: '100%', maxWidth: 480, maxHeight: '86%', backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.lineStrong, padding: spacing.xl, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 28, elevation: 12 },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.lg }, headerCopy: { flex: 1, minWidth: 0 },
  eyebrow: { color: colors.leaf, fontSize: 12, lineHeight: 16, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.9 }, taskTitle: { color: colors.syntaxFunction, fontSize: 20, lineHeight: 27, fontWeight: '800', marginTop: 4 },
  close: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  menu: { marginTop: spacing.xl, borderTopWidth: 1, borderTopColor: colors.line, flexShrink: 1 }, menuRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: spacing.md },
  menuIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: colors.leafSoft, alignItems: 'center', justifyContent: 'center' }, menuIconDanger: { backgroundColor: colors.dangerSoft }, menuCopy: { flex: 1 }, menuLabel: { fontSize: 15, lineHeight: 20, fontWeight: '800' }, menuDetail: { color: colors.inkMuted, fontSize: 12, lineHeight: 17, marginTop: 2 },
  form: { marginTop: spacing.xl }, label: { color: colors.ink, fontSize: 13, fontWeight: '800', marginBottom: spacing.sm }, input: { minHeight: 50, borderWidth: 1.5, borderColor: colors.leaf, borderRadius: radius.md, backgroundColor: colors.surfaceMuted, paddingHorizontal: spacing.md, color: colors.syntaxFunction, fontSize: 16 },
  help: { color: colors.inkMuted, fontSize: 13, lineHeight: 19, marginBottom: spacing.md }, moveSearch: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, backgroundColor: colors.surfaceMuted, paddingHorizontal: spacing.md, marginBottom: spacing.md }, moveSearchInput: { flex: 1, minHeight: 44, color: colors.syntaxFunction, fontSize: 14 }, destinations: { maxHeight: 330, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line }, destinationList: { paddingVertical: spacing.xs }, destination: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line }, destinationIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.leafSoft, alignItems: 'center', justifyContent: 'center' }, destinationCopy: { flex: 1, minWidth: 0 }, destinationTitle: { color: colors.syntaxFunction, fontSize: 14, fontWeight: '700' }, destinationPath: { color: colors.inkMuted, fontSize: 11, marginTop: 3 },
  empty: { color: colors.inkMuted, fontSize: 13, lineHeight: 19, textAlign: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg },
  error: { color: colors.danger, backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md, fontSize: 12, lineHeight: 18 },
  warning: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, borderRadius: radius.md, backgroundColor: colors.dangerSoft, padding: spacing.lg }, warningIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }, warningText: { flex: 1, color: colors.ink, fontSize: 14, lineHeight: 21 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xl }, pressed: { opacity: 0.66 },
});
