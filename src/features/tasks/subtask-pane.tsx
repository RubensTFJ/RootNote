import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radius, spacing } from '@/constants/theme';
import type { Task } from '@/lib/types';
import { useWorkspace } from '@/lib/workspace-context';
import { Icon } from '@/components/ui/icon';

import { TaskActionsDialog } from './task-actions-dialog';
import { TaskHeader } from './task-header';

export function SubtaskPane({ taskId, flush = false }: { taskId: string; flush?: boolean }) {
  const router = useRouter();
  const { childrenOf, toggleTask, addTask, profiles, tasks, taskById } = useWorkspace();
  const currentTask = taskById(taskId);
  const children = childrenOf(taskId);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const open = useMemo(() => children.filter((task) => !task.completed), [children]);
  const completed = useMemo(() => children.filter((task) => task.completed), [children]);

  const submit = () => {
    if (!title.trim()) return;
    addTask(taskId, title);
    setTitle('');
    setAdding(false);
  };

  return (
    <View style={[styles.pane, flush && styles.paneFlush]}>
      {currentTask && <TaskHeader task={currentTask} completedCount={completed.length} totalCount={children.length} onAdd={() => setAdding(true)} />}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {adding && (
          <View style={styles.addForm}>
            <View style={styles.emptyCircle} />
            <TextInput autoFocus value={title} onChangeText={setTitle} onSubmitEditing={submit} onBlur={() => !title && setAdding(false)} maxLength={200} placeholder="What needs doing?" placeholderTextColor={colors.inkMuted} style={styles.input} returnKeyType="done" />
            <Pressable accessibilityLabel="Save subtask" onPress={submit} style={styles.saveButton}><Icon name="check" size={17} color={colors.white} /></Pressable>
          </View>
        )}
        {!children.length && !adding ? (
          <View style={styles.empty}><View style={styles.emptyIcon}><Icon name="check" size={24} color={colors.leaf} /></View><Text style={styles.emptyTitle}>A clear branch</Text><Text style={styles.emptyCopy}>Add a subtask when this work needs another layer.</Text></View>
        ) : null}
        {open.map((task) => <TaskRow key={task.id} task={task} childCount={tasks.filter((item) => item.parentId === task.id).length} author={task.createdBy ? profiles[task.createdBy] : undefined} onToggle={() => toggleTask(task.id)} onOpen={() => router.push(`/task/${task.id}`)} />)}
        {open.length && completed.length ? <View testID="completion-divider" style={styles.completionDivider} /> : null}
        {completed.map((task) => <TaskRow key={task.id} task={task} childCount={tasks.filter((item) => item.parentId === task.id).length} author={task.createdBy ? profiles[task.createdBy] : undefined} onToggle={() => toggleTask(task.id)} onOpen={() => router.push(`/task/${task.id}`)} />)}
        {!adding && <Pressable onPress={() => setAdding(true)} style={({ pressed }) => [styles.addRow, pressed && styles.pressed]}><Icon name="plus" size={18} color={colors.leaf} /><Text style={styles.addRowText}>Add a subtask</Text></Pressable>}
      </ScrollView>
    </View>
  );
}

function TaskRow({ task, childCount, author, onToggle, onOpen }: { task: Task; childCount: number; author?: { displayName: string }; onToggle: () => void; onOpen: () => void }) {
  const [actionsOpen, setActionsOpen] = useState(false);
  return (
    <>
      <View style={styles.row}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: task.completed }} accessibilityLabel={`${task.completed ? 'Reopen' : 'Complete'} ${task.title}`} onPress={onToggle} style={({ pressed }) => [styles.checkbox, task.completed && styles.checkboxDone, pressed && styles.pressed]}>
          {task.completed && <Icon name="check" size={15} color={colors.white} />}
        </Pressable>
        <Pressable accessibilityRole="link" onPress={onOpen} style={({ pressed }) => [styles.rowBody, pressed && styles.pressed]}>
          <View style={styles.rowTitleLine}><Text numberOfLines={2} style={[styles.rowTitle, task.completed && styles.rowTitleDone]}>{task.title}</Text>{task.remotelyUpdated && <View style={styles.remotePill}><Text style={styles.remoteText}>Updated</Text></View>}</View>
          <View style={styles.metaLine}>{author && task.createdBy !== 'me' ? <Text style={styles.meta}>Added by <Text style={styles.personName}>{author.displayName}</Text></Text> : null}{childCount > 0 && <Text style={styles.meta}>{childCount} {childCount === 1 ? 'subtask' : 'subtasks'}</Text>}</View>
        </Pressable>
        <Pressable accessibilityLabel={`More actions for ${task.title}`} onPress={() => setActionsOpen(true)} style={({ pressed }) => [styles.more, pressed && styles.pressed]}><Icon name="more" size={19} color={colors.inkMuted} /></Pressable>
        <Pressable accessibilityLabel={`Open ${task.title}`} onPress={onOpen} style={styles.chevron}><Icon name="chevronRight" size={18} color={colors.lineStrong} /></Pressable>
      </View>
      {actionsOpen && <TaskActionsDialog task={task} open onClose={() => setActionsOpen(false)} />}
    </>
  );
}

const styles = StyleSheet.create({
  pane: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  paneFlush: { backgroundColor: colors.canvas, borderRadius: 0, borderWidth: 0 },
  scroll: { flex: 1 }, content: { paddingTop: spacing.xs, paddingBottom: spacing.lg },
  completionDivider: { height: 4, backgroundColor: colors.canvas, borderTopWidth: 1, borderTopColor: colors.lineStrong },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xl, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, gap: spacing.md },
  checkbox: { width: 23, height: 23, borderRadius: 7, borderWidth: 1.5, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' }, checkboxDone: { backgroundColor: colors.leaf, borderColor: colors.leaf },
  rowBody: { flex: 1, alignSelf: 'stretch', justifyContent: 'center', minWidth: 0 }, rowTitleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, rowTitle: { flexShrink: 1, color: colors.syntaxFunction, fontSize: 15, lineHeight: 20, fontWeight: '600' }, rowTitleDone: { color: colors.syntaxFunction, opacity: 0.72 },
  remotePill: { backgroundColor: colors.amberSoft, borderRadius: radius.pill, paddingVertical: 2, paddingHorizontal: 7 }, remoteText: { color: colors.amber, fontSize: 10, fontWeight: '800' },
  metaLine: { flexDirection: 'row', gap: spacing.md, marginTop: 4 }, meta: { color: colors.inkMuted, fontSize: 11 }, personName: { color: colors.syntaxConst }, more: { width: 28, height: 40, alignItems: 'center', justifyContent: 'center' }, chevron: { width: 24, height: 40, alignItems: 'center', justifyContent: 'center' },
  addForm: { margin: spacing.md, minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.leaf, backgroundColor: colors.surface }, emptyCircle: { width: 23, height: 23, borderRadius: 7, borderWidth: 1.5, borderColor: colors.lineStrong }, input: { flex: 1, minHeight: 44, color: colors.syntaxFunction, fontSize: 15 }, saveButton: { width: 34, height: 34, borderRadius: 9, backgroundColor: colors.forest, alignItems: 'center', justifyContent: 'center' },
  addRow: { minHeight: 50, marginHorizontal: spacing.md, marginTop: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.lineStrong, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, addRowText: { color: colors.leaf, fontSize: 14, fontWeight: '700' },
  empty: { alignItems: 'center', paddingHorizontal: spacing.xl, paddingVertical: spacing.xxxl }, emptyIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.leafSoft, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md }, emptyTitle: { color: colors.ink, fontSize: 17, fontWeight: '800' }, emptyCopy: { color: colors.inkMuted, fontSize: 14, textAlign: 'center', maxWidth: 260, marginTop: 6, lineHeight: 20 }, pressed: { opacity: 0.65 },
});
