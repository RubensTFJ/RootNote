import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radius, spacing } from '@/constants/theme';
import type { Task } from '@/lib/types';
import type { TaskViewMode } from '@/lib/ui-preferences-context';
import { useWorkspace } from '@/lib/workspace-context';
import { Icon } from '@/components/ui/icon';

import { TaskActionsDialog } from './task-actions-dialog';
import { TaskHeader } from './task-header';

type SubtaskPaneProps = {
  taskId: string;
  flush?: boolean;
  viewMode: TaskViewMode;
  onViewModeChange: (mode: TaskViewMode) => void;
  selectedTaskId: string;
  onSelectTask: (taskId: string) => void;
};

export function SubtaskPane({ taskId, flush = false, viewMode, onViewModeChange, selectedTaskId, onSelectTask }: SubtaskPaneProps) {
  const router = useRouter();
  const { childrenOf, toggleTask, addTask, reorderTask, profiles, tasks, taskById } = useWorkspace();
  const currentTask = taskById(taskId);
  const children = childrenOf(taskId);
  const [addingToTaskId, setAddingToTaskId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [reorderingTaskId, setReorderingTaskId] = useState<string | null>(null);
  const [expansion, setExpansion] = useState<{ rootId: string; ids: Set<string> }>(() => ({ rootId: taskId, ids: new Set() }));
  const expandedIds = useMemo(() => expansion.rootId === taskId ? expansion.ids : new Set<string>(), [expansion, taskId]);
  const reorderingTask = reorderingTaskId ? taskById(reorderingTaskId) : undefined;
  const open = useMemo(() => children.filter((task) => !task.completed), [children]);
  const completed = useMemo(() => children.filter((task) => task.completed), [children]);
  const childrenByParent = useMemo(() => {
    const grouped = new Map<string, Task[]>();
    tasks.forEach((task) => {
      if (!task.parentId) return;
      const siblings = grouped.get(task.parentId) ?? [];
      siblings.push(task);
      grouped.set(task.parentId, siblings);
    });
    grouped.forEach((siblings) => siblings.sort((a, b) => Number(a.completed) - Number(b.completed) || a.position - b.position));
    return grouped;
  }, [tasks]);
  const folderRows = useMemo(() => {
    const rows: { task: Task; depth: number; childCount: number }[] = [];
    const appendChildren = (parentId: string, depth: number) => {
      (childrenByParent.get(parentId) ?? []).forEach((task) => {
        const childCount = childrenByParent.get(task.id)?.length ?? 0;
        rows.push({ task, depth, childCount });
        if (childCount > 0 && expandedIds.has(task.id)) appendChildren(task.id, depth + 1);
      });
    };
    if (currentTask) appendChildren(currentTask.id, 0);
    return rows;
  }, [childrenByParent, currentTask, expandedIds]);

  const toggleViewMode = () => {
    setExpansion({ rootId: taskId, ids: new Set() });
    setAddingToTaskId(null);
    setReorderingTaskId(null);
    setTitle('');
    onViewModeChange(viewMode === 'list' ? 'folder' : 'list');
  };

  const startAdding = (parentId: string) => {
    setReorderingTaskId(null);
    setAddingToTaskId(parentId);
    setTitle('');
    if (viewMode === 'folder' && parentId !== taskId) {
      setExpansion((current) => ({ rootId: taskId, ids: new Set([...(current.rootId === taskId ? current.ids : []), parentId]) }));
    }
  };

  const submit = () => {
    if (!title.trim() || !addingToTaskId) return;
    addTask(addingToTaskId, title);
    setTitle('');
    setAddingToTaskId(null);
  };

  const isReorderTarget = (candidate: Task) => Boolean(reorderingTask
    && candidate.id !== reorderingTask.id
    && candidate.parentId === reorderingTask.parentId
    && candidate.completed === reorderingTask.completed);

  const finishReorder = (afterTask: Task | null) => {
    if (!reorderingTask?.parentId) return;
    const siblings = (childrenByParent.get(reorderingTask.parentId) ?? [])
      .filter((candidate) => candidate.completed === reorderingTask.completed);
    const remaining = siblings.filter((candidate) => candidate.id !== reorderingTask.id);
    if (!remaining.length) return;

    if (afterTask) {
      if (!isReorderTarget(afterTask)) return;
      const targetIndex = remaining.findIndex((candidate) => candidate.id === afterTask.id);
      if (targetIndex < 0) return;
      const beforeId = remaining[targetIndex - 1]?.id ?? null;
      reorderTask(reorderingTask.id, beforeId, afterTask.id);
    } else {
      reorderTask(reorderingTask.id, remaining.at(-1)?.id ?? null, null);
    }
    setReorderingTaskId(null);
  };

  const reorderSiblings = reorderingTask?.parentId
    ? (childrenByParent.get(reorderingTask.parentId) ?? []).filter((candidate) => candidate.completed === reorderingTask.completed)
    : [];
  const canPlaceLast = Boolean(reorderingTask && reorderSiblings.at(-1)?.id !== reorderingTask.id);

  return (
    <View testID="task-pane" style={[styles.pane, flush && styles.paneFlush]}>
      {currentTask && <TaskHeader task={currentTask} completedCount={completed.length} totalCount={children.length} viewMode={viewMode} onToggleViewMode={toggleViewMode} onAdd={() => startAdding(taskId)} />}
      {reorderingTask && (
        <View accessibilityRole="summary" style={styles.reorderBanner}>
          <View style={styles.reorderCopy}>
            <Text style={styles.reorderTitle}>Choose a position</Text>
            <Text style={styles.reorderHelp}>Select a task at the same level to place “{reorderingTask.title}” directly above it.</Text>
          </View>
          <View style={styles.reorderActions}>
            {canPlaceLast && <Pressable accessibilityRole="button" onPress={() => finishReorder(null)} style={({ pressed }) => [styles.reorderAction, pressed && styles.pressed]}><Text style={styles.reorderActionText}>Place last</Text></Pressable>}
            <Pressable accessibilityRole="button" onPress={() => setReorderingTaskId(null)} style={({ pressed }) => [styles.reorderCancel, pressed && styles.pressed]}><Text style={styles.reorderCancelText}>Cancel</Text></Pressable>
          </View>
        </View>
      )}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {addingToTaskId === taskId && <AddTaskForm title={title} onChangeTitle={setTitle} onSubmit={submit} onCancel={() => setAddingToTaskId(null)} />}
        {!children.length && !addingToTaskId ? (
          <View style={styles.empty}><View style={styles.emptyIcon}><Icon name="check" size={24} color={colors.leaf} /></View><Text style={styles.emptyTitle}>A clear branch</Text><Text style={styles.emptyCopy}>Add a subtask when this work needs another layer.</Text></View>
        ) : null}
        {viewMode === 'list' ? (
          <>
            {open.map((task) => <TaskRow key={task.id} task={task} childCount={tasks.filter((item) => item.parentId === task.id).length} author={task.createdBy ? profiles[task.createdBy] : undefined} reorderingTask={reorderingTask} reorderTarget={isReorderTarget(task)} onPlaceBefore={() => finishReorder(task)} onStartReorder={setReorderingTaskId} onToggle={() => toggleTask(task.id)} onOpen={() => router.push(`/task/${task.id}`)} />)}
            {open.length && completed.length ? <View testID="completion-divider" style={styles.completionDivider} /> : null}
            {completed.map((task) => <TaskRow key={task.id} task={task} childCount={tasks.filter((item) => item.parentId === task.id).length} author={task.createdBy ? profiles[task.createdBy] : undefined} reorderingTask={reorderingTask} reorderTarget={isReorderTarget(task)} onPlaceBefore={() => finishReorder(task)} onStartReorder={setReorderingTaskId} onToggle={() => toggleTask(task.id)} onOpen={() => router.push(`/task/${task.id}`)} />)}
          </>
        ) : folderRows.map(({ task, depth, childCount }) => (
          <FolderTaskRow
            key={task.id}
            task={task}
            depth={depth}
            childCount={childCount}
            expanded={expandedIds.has(task.id)}
            selected={selectedTaskId === task.id}
            adding={addingToTaskId === task.id}
            addTitle={title}
            author={task.createdBy ? profiles[task.createdBy] : undefined}
            reorderingTask={reorderingTask}
            reorderTarget={isReorderTarget(task)}
            onToggle={() => toggleTask(task.id)}
            onToggleExpanded={() => setExpansion((current) => {
              const next = new Set(current.rootId === taskId ? current.ids : []);
              if (next.has(task.id)) next.delete(task.id);
              else next.add(task.id);
              return { rootId: taskId, ids: next };
            })}
            onSelect={() => onSelectTask(task.id)}
            onAdd={() => startAdding(task.id)}
            onAddTitleChange={setTitle}
            onAddSubmit={submit}
            onAddCancel={() => setAddingToTaskId(null)}
            onPlaceBefore={() => finishReorder(task)}
            onStartReorder={setReorderingTaskId}
            onOpen={() => router.push(`/task/${task.id}`)}
          />
        ))}
        {!addingToTaskId && !reorderingTask && <Pressable onPress={() => startAdding(taskId)} style={({ pressed }) => [styles.addRow, pressed && styles.pressed]}><Icon name="plus" size={18} color={colors.leaf} /><Text style={styles.addRowText}>Add a subtask</Text></Pressable>}
      </ScrollView>
    </View>
  );
}

function AddTaskForm({ title, depth, onChangeTitle, onSubmit, onCancel }: { title: string; depth?: number; onChangeTitle: (title: string) => void; onSubmit: () => void; onCancel: () => void }) {
  return (
    <View style={[styles.addForm, depth !== undefined && { marginLeft: spacing.xxl + Math.min(depth, 10) * 18 }]}>
      <View style={styles.emptyCircle} />
      <TextInput autoFocus value={title} onChangeText={onChangeTitle} onSubmitEditing={onSubmit} onBlur={() => !title && onCancel()} maxLength={200} placeholder="What needs doing?" placeholderTextColor={colors.inkMuted} style={styles.input} returnKeyType="done" />
      <Pressable accessibilityLabel="Save subtask" onPress={onSubmit} style={styles.saveButton}><Icon name="check" size={17} color={colors.white} /></Pressable>
    </View>
  );
}

function FolderTaskRow({ task, depth, childCount, expanded, selected, adding, addTitle, author, reorderingTask, reorderTarget, onToggle, onToggleExpanded, onSelect, onAdd, onAddTitleChange, onAddSubmit, onAddCancel, onPlaceBefore, onStartReorder, onOpen }: {
  task: Task;
  depth: number;
  childCount: number;
  expanded: boolean;
  selected: boolean;
  adding: boolean;
  addTitle: string;
  author?: { displayName: string };
  reorderingTask?: Task;
  reorderTarget: boolean;
  onToggle: () => void;
  onToggleExpanded: () => void;
  onSelect: () => void;
  onAdd: () => void;
  onAddTitleChange: (title: string) => void;
  onAddSubmit: () => void;
  onAddCancel: () => void;
  onPlaceBefore: () => void;
  onStartReorder: (taskId: string) => void;
  onOpen: () => void;
}) {
  const [actionsOpen, setActionsOpen] = useState(false);
  const reorderMode = Boolean(reorderingTask);
  const moving = reorderingTask?.id === task.id;
  const rowAction = reorderTarget ? onPlaceBefore : onSelect;
  return (
    <>
      <View testID={reorderTarget ? 'reorder-position-target' : undefined} style={[styles.treeRow, { paddingLeft: spacing.md + Math.min(depth, 10) * 18 }, selected && !reorderMode && styles.treeRowSelected, moving && styles.rowReorderMoving, reorderMode && !reorderTarget && !moving && styles.rowReorderUnavailable]}>
        {childCount > 0 ? (
          <Pressable disabled={reorderMode} accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} ${task.title}`} accessibilityState={{ expanded }} onPress={onToggleExpanded} style={({ pressed }) => [styles.treeDisclosure, pressed && styles.pressed]}>
            <View style={expanded && styles.treeDisclosureExpanded}><Icon name="chevronRight" size={17} color={colors.inkMuted} /></View>
          </Pressable>
        ) : <View style={styles.treeDisclosure} />}
        <Pressable disabled={reorderMode} accessibilityRole="checkbox" accessibilityState={{ checked: task.completed, disabled: reorderMode }} accessibilityLabel={`${task.completed ? 'Reopen' : 'Complete'} ${task.title}`} onPress={onToggle} style={({ pressed }) => [styles.checkbox, task.completed && styles.checkboxDone, pressed && styles.pressed]}>
          {task.completed && <Icon name="check" size={15} color={colors.white} />}
        </Pressable>
        <Pressable disabled={reorderMode && !reorderTarget} accessibilityRole="button" accessibilityLabel={reorderTarget ? `Place ${reorderingTask?.title} before ${task.title}` : selected ? `Clear note selection for ${task.title}` : `Show notes for ${task.title}`} accessibilityState={{ selected: !reorderMode && selected, disabled: reorderMode && !reorderTarget }} onPress={rowAction} style={({ pressed }) => [styles.rowBody, pressed && styles.pressed]}>
          <View style={styles.rowTitleLine}>
            <Text numberOfLines={2} style={[styles.rowTitle, task.completed && styles.rowTitleDone]}>{task.title}</Text>
            {task.remotelyUpdated && <View style={styles.remotePill}><Text style={styles.remoteText}>Updated</Text></View>}
          </View>
          <View style={styles.metaLine}>{author && task.createdBy !== 'me' ? <Text style={styles.meta}>Added by <Text style={styles.personName}>{author.displayName}</Text></Text> : null}{childCount > 0 && <Text style={styles.meta}>{childCount} {childCount === 1 ? 'subtask' : 'subtasks'}</Text>}</View>
        </Pressable>
        {!reorderMode && selected && <Pressable accessibilityLabel={`Add subtask to ${task.title}`} onPress={onAdd} style={({ pressed }) => [styles.rowAdd, pressed && styles.pressed]}><Icon name="plus" size={17} color={colors.leaf} /></Pressable>}
        {!reorderMode && <Pressable accessibilityLabel={`More actions for ${task.title}`} onPress={() => setActionsOpen(true)} style={({ pressed }) => [styles.more, pressed && styles.pressed]}><Icon name="more" size={19} color={colors.inkMuted} /></Pressable>}
        {!reorderMode && <Pressable accessibilityLabel={`Open ${task.title} as branch`} onPress={onOpen} style={styles.chevron}><Icon name="chevronRight" size={18} color={colors.lineStrong} /></Pressable>}
        {reorderTarget && <Pressable accessibilityLabel={`Place ${reorderingTask?.title} before ${task.title}`} onPress={onPlaceBefore} style={({ pressed }) => [styles.reorderTargetButton, pressed && styles.pressed]}><Icon name="arrowUp" size={17} color={colors.inkMuted} /></Pressable>}
        {moving && <Text style={styles.movingLabel}>Moving</Text>}
      </View>
      {adding && <AddTaskForm title={addTitle} depth={depth} onChangeTitle={onAddTitleChange} onSubmit={onAddSubmit} onCancel={onAddCancel} />}
      {actionsOpen && <TaskActionsDialog task={task} open onClose={() => setActionsOpen(false)} onStartReorder={onStartReorder} />}
    </>
  );
}

function TaskRow({ task, childCount, author, reorderingTask, reorderTarget, onPlaceBefore, onStartReorder, onToggle, onOpen }: { task: Task; childCount: number; author?: { displayName: string }; reorderingTask?: Task; reorderTarget: boolean; onPlaceBefore: () => void; onStartReorder: (taskId: string) => void; onToggle: () => void; onOpen: () => void }) {
  const [actionsOpen, setActionsOpen] = useState(false);
  const reorderMode = Boolean(reorderingTask);
  const moving = reorderingTask?.id === task.id;
  return (
    <>
      <View testID={reorderTarget ? 'reorder-position-target' : undefined} style={[styles.row, moving && styles.rowReorderMoving, reorderMode && !reorderTarget && !moving && styles.rowReorderUnavailable]}>
        <Pressable disabled={reorderMode} accessibilityRole="checkbox" accessibilityState={{ checked: task.completed, disabled: reorderMode }} accessibilityLabel={`${task.completed ? 'Reopen' : 'Complete'} ${task.title}`} onPress={onToggle} style={({ pressed }) => [styles.checkbox, task.completed && styles.checkboxDone, pressed && styles.pressed]}>
          {task.completed && <Icon name="check" size={15} color={colors.white} />}
        </Pressable>
        <Pressable disabled={reorderMode && !reorderTarget} accessibilityRole={reorderMode ? 'button' : 'link'} accessibilityLabel={reorderTarget ? `Place ${reorderingTask?.title} before ${task.title}` : undefined} accessibilityState={{ disabled: reorderMode && !reorderTarget }} onPress={reorderTarget ? onPlaceBefore : onOpen} style={({ pressed }) => [styles.rowBody, pressed && styles.pressed]}>
          <View style={styles.rowTitleLine}><Text numberOfLines={2} style={[styles.rowTitle, task.completed && styles.rowTitleDone]}>{task.title}</Text>{task.remotelyUpdated && <View style={styles.remotePill}><Text style={styles.remoteText}>Updated</Text></View>}</View>
          <View style={styles.metaLine}>{author && task.createdBy !== 'me' ? <Text style={styles.meta}>Added by <Text style={styles.personName}>{author.displayName}</Text></Text> : null}{childCount > 0 && <Text style={styles.meta}>{childCount} {childCount === 1 ? 'subtask' : 'subtasks'}</Text>}</View>
        </Pressable>
        {!reorderMode && <Pressable accessibilityLabel={`More actions for ${task.title}`} onPress={() => setActionsOpen(true)} style={({ pressed }) => [styles.more, pressed && styles.pressed]}><Icon name="more" size={19} color={colors.inkMuted} /></Pressable>}
        {!reorderMode && <Pressable accessibilityLabel={`Open ${task.title}`} onPress={onOpen} style={styles.chevron}><Icon name="chevronRight" size={18} color={colors.lineStrong} /></Pressable>}
        {reorderTarget && <Pressable accessibilityLabel={`Place ${reorderingTask?.title} before ${task.title}`} onPress={onPlaceBefore} style={({ pressed }) => [styles.reorderTargetButton, pressed && styles.pressed]}><Icon name="arrowUp" size={17} color={colors.inkMuted} /></Pressable>}
        {moving && <Text style={styles.movingLabel}>Moving</Text>}
      </View>
      {actionsOpen && <TaskActionsDialog task={task} open onClose={() => setActionsOpen(false)} onStartReorder={onStartReorder} />}
    </>
  );
}

const styles = StyleSheet.create({
  pane: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  paneFlush: { backgroundColor: colors.surface, borderRadius: 0, borderWidth: 0 },
  reorderBanner: { minHeight: 62, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, backgroundColor: '#252526', borderBottomWidth: 1, borderBottomColor: colors.lineStrong },
  reorderCopy: { flex: 1, minWidth: 210 }, reorderTitle: { color: colors.ink, fontSize: 13, lineHeight: 18, fontWeight: '700' }, reorderHelp: { color: colors.inkMuted, fontSize: 12, lineHeight: 17, marginTop: 1 },
  reorderActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, reorderAction: { minHeight: 32, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: 3, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surfaceMuted }, reorderActionText: { color: colors.ink, fontSize: 12, fontWeight: '600' }, reorderCancel: { minHeight: 32, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: 3 }, reorderCancelText: { color: colors.inkMuted, fontSize: 12, fontWeight: '600' },
  scroll: { flex: 1 }, content: { paddingTop: spacing.xs, paddingBottom: spacing.lg },
  completionDivider: { height: 4, backgroundColor: colors.canvas, borderTopWidth: 1, borderTopColor: colors.lineStrong },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xl, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, gap: spacing.md },
  treeRow: { minHeight: 54, flexDirection: 'row', alignItems: 'center', paddingRight: spacing.md, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, gap: spacing.sm },
  treeRowSelected: { backgroundColor: colors.leafSoft, borderLeftWidth: 3, borderLeftColor: colors.leaf },
  rowReorderMoving: { backgroundColor: '#252526', borderLeftWidth: 2, borderLeftColor: colors.lineStrong }, rowReorderUnavailable: { opacity: 0.62 },
  treeDisclosure: { width: 24, height: 40, alignItems: 'center', justifyContent: 'center' }, treeDisclosureExpanded: { transform: [{ rotate: '90deg' }] },
  checkbox: { width: 23, height: 23, borderRadius: 7, borderWidth: 1.5, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' }, checkboxDone: { backgroundColor: colors.leaf, borderColor: colors.leaf },
  rowBody: { flex: 1, alignSelf: 'stretch', justifyContent: 'center', minWidth: 0 }, rowTitleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, rowTitle: { flexShrink: 1, color: colors.syntaxFunction, fontSize: 15, lineHeight: 20, fontWeight: '600' }, rowTitleDone: { color: colors.syntaxFunction, opacity: 0.72 },
  remotePill: { backgroundColor: colors.amberSoft, borderRadius: radius.pill, paddingVertical: 2, paddingHorizontal: 7 }, remoteText: { color: colors.amber, fontSize: 10, fontWeight: '800' },
  metaLine: { flexDirection: 'row', gap: spacing.md, marginTop: 4 }, meta: { color: colors.inkMuted, fontSize: 11 }, personName: { color: colors.syntaxConst }, rowAdd: { width: 30, height: 36, borderRadius: 9, backgroundColor: colors.leafSoft, borderWidth: 1, borderColor: colors.leaf, alignItems: 'center', justifyContent: 'center' }, more: { width: 28, height: 40, alignItems: 'center', justifyContent: 'center' }, chevron: { width: 24, height: 40, alignItems: 'center', justifyContent: 'center' }, reorderTargetButton: { width: 32, height: 32, borderRadius: 3, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }, movingLabel: { color: colors.inkMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.7 },
  addForm: { margin: spacing.md, minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.leaf, backgroundColor: colors.surface }, emptyCircle: { width: 23, height: 23, borderRadius: 7, borderWidth: 1.5, borderColor: colors.lineStrong }, input: { flex: 1, minHeight: 44, color: colors.syntaxFunction, fontSize: 15 }, saveButton: { width: 34, height: 34, borderRadius: 9, backgroundColor: colors.forest, alignItems: 'center', justifyContent: 'center' },
  addRow: { minHeight: 50, marginHorizontal: spacing.md, marginTop: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.lineStrong, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, addRowText: { color: colors.leaf, fontSize: 14, fontWeight: '700' },
  empty: { alignItems: 'center', paddingHorizontal: spacing.xl, paddingVertical: spacing.xxxl }, emptyIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.leafSoft, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md }, emptyTitle: { color: colors.ink, fontSize: 17, fontWeight: '800' }, emptyCopy: { color: colors.inkMuted, fontSize: 14, textAlign: 'center', maxWidth: 260, marginTop: 6, lineHeight: 20 }, pressed: { opacity: 0.65 },
});
