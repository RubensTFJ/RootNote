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
  const { shares, taskById } = useWorkspace();
  const { commentsCollapsed, setCommentsCollapsed } = useUiPreferences();
  const [commentInputFocused, setCommentInputFocused] = useState(false);
  const task = taskById(taskId);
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
  const mobileBottomInset = mobile ? Math.min(insets.bottom, 48) : 0;
  return (
    <AppShell>
      <View style={styles.screen}>
        <View style={[styles.workspace, compact && styles.workspaceCompact, mobile && styles.workspaceMobile]}>
          <ResizableSplitView
            storageKey="task"
            axis={compact ? 'vertical' : 'horizontal'}
            first={<SubtaskPane taskId={task.id} flush={mobile} />}
            second={(
              <CommentsPane
                taskId={task.id}
                flush={mobile}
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
  workspaceMobile: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl }, notFoundTitle: { color: colors.ink, fontSize: 24, fontWeight: '800' }, notFoundCopy: { color: colors.inkMuted, fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 430, marginTop: spacing.sm },
});
