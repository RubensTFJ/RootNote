import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, Keyboard, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppShell } from '@/components/app-shell';
import { ResizableSplitView } from '@/components/resizable-split-view';
import { colors, spacing } from '@/constants/theme';
import { CommentsPane } from '@/features/comments/comments-pane';
import { SubtaskPane } from '@/features/tasks/subtask-pane';
import { useUiPreferences } from '@/lib/ui-preferences-context';
import { useWorkspace } from '@/lib/workspace-context';

export default function TaskRoute() {
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  const { width } = useWindowDimensions();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { shares, taskById, breadcrumbFor } = useWorkspace();
  const { commentsCollapsed, setCommentsCollapsed, taskViewMode, setTaskViewMode } = useUiPreferences();
  const [commentInputFocused, setCommentInputFocused] = useState(false);
  const task = taskById(taskId);
  const [notesSelection, setNotesSelection] = useState(() => ({ rootId: task?.id ?? taskId, taskId: task?.id ?? taskId }));
  const parentTaskId = task?.parentId;
  const taskOwnerId = task?.ownerId;
  const accessibleParentId = parentTaskId && taskById(parentTaskId) ? parentTaskId : null;
  const isSharedRoot = Boolean(task && shares.some((share) => share.collaboratorId === 'me' && share.rootTaskId === task.id));

  useEffect(() => {
    if (Platform.OS !== 'android' || !taskOwnerId) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (Keyboard.isVisible()) {
        Keyboard.dismiss();
        return true;
      }
      if (accessibleParentId) {
        router.replace(`/task/${accessibleParentId}`);
        return true;
      }
      if (isSharedRoot || taskOwnerId !== 'me') {
        router.replace('/shared');
        return true;
      }
      if (router.canGoBack()) {
        router.back();
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [accessibleParentId, isSharedRoot, router, taskOwnerId]);

  if (!task) {
    return <AppShell><View style={styles.notFound}><Text style={styles.notFoundTitle}>This task isn’t available</Text><Text style={styles.notFoundCopy}>It may have been deleted, moved, or shared access may have changed.</Text></View></AppShell>;
  }

  const compact = width < 1040;
  const mobile = width < 920;
  const edgeToEdge = Platform.OS === 'web' || mobile;
  const flushPanes = Platform.OS !== 'web' && mobile;
  const mobileBottomInset = mobile ? Math.min(insets.bottom, 48) : 0;
  const selectedNotesTaskId = notesSelection.rootId === task.id ? notesSelection.taskId : task.id;
  const requestedNotesTask = taskViewMode === 'folder' ? taskById(selectedNotesTaskId) : task;
  const notesTask = requestedNotesTask && breadcrumbFor(requestedNotesTask.id).some((ancestor) => ancestor.id === task.id) ? requestedNotesTask : task;
  return (
    <AppShell>
      <View style={styles.screen}>
        <View style={[styles.workspace, compact && styles.workspaceCompact, edgeToEdge && styles.workspaceEdgeToEdge]}>
          <ResizableSplitView
            storageKey="task"
            axis={compact ? 'vertical' : 'horizontal'}
            first={(
              <SubtaskPane
                key={task.id}
                taskId={task.id}
                flush={flushPanes}
                viewMode={taskViewMode}
                onViewModeChange={setTaskViewMode}
                selectedTaskId={notesTask.id}
                onSelectTask={(selectedTaskId) => setNotesSelection((current) => ({
                  rootId: task.id,
                  taskId: current.rootId === task.id && current.taskId === selectedTaskId ? task.id : selectedTaskId,
                }))}
              />
            )}
            second={(
              <CommentsPane
                key={notesTask.id}
                taskId={notesTask.id}
                taskLabel={taskViewMode === 'folder' ? notesTask.title : undefined}
                flush={flushPanes}
                collapsed={compact && commentsCollapsed}
                collapsible={compact}
                onToggleCollapsed={() => { setCommentInputFocused(false); setCommentsCollapsed(!commentsCollapsed); }}
                onComposerFocusChange={setCommentInputFocused}
              />
            )}
            secondCollapsed={compact && commentsCollapsed}
            secondExpanded={compact && commentInputFocused && !commentsCollapsed}
            collapsedSecondSize={64 + mobileBottomInset}
          />
        </View>
      </View>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: 0, backgroundColor: colors.canvas },
  workspace: { flex: 1, minHeight: 0, paddingHorizontal: spacing.xxl, paddingTop: spacing.xl, paddingBottom: spacing.xxl }, workspaceCompact: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.lg },
  workspaceEdgeToEdge: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl }, notFoundTitle: { color: colors.ink, fontSize: 24, fontWeight: '800' }, notFoundCopy: { color: colors.inkMuted, fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 430, marginTop: spacing.sm },
});
