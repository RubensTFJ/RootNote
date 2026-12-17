import { useRef, useState } from 'react';
import { Keyboard, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, spacing } from '@/constants/theme';
import type { TaskComment } from '@/lib/types';
import { useWorkspace } from '@/lib/workspace-context';
import { Avatar, Button } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/icon';

import { noteTextSegments } from './note-links';

function formatTime(value: string) {
  const date = new Date(value);
  const current = new Date();
  const sameDay = date.toDateString() === current.toDateString();
  const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
  if (sameDay) return `Today, ${time}`;
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}

function NoteText({ children }: { children: string }) {
  return (
    <Text selectable style={styles.commentText}>
      {noteTextSegments(children).map((segment, index) => segment.url ? (
        <Text
          key={`${index}-${segment.url}`}
          accessibilityRole="link"
          accessibilityLabel={segment.text}
          onPress={() => void Linking.openURL(segment.url!).catch(() => undefined)}
          style={styles.commentLink}>
          {segment.text}
        </Text>
      ) : <Text key={index}>{segment.text}</Text>)}
    </Text>
  );
}

type CommentsPaneProps = {
  taskId: string;
  taskLabel?: string;
  flush?: boolean;
  collapsible?: boolean;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  onComposerFocusChange?: (focused: boolean) => void;
};

export function CommentsPane({ taskId, taskLabel, flush = false, collapsible = false, collapsed = false, onToggleCollapsed, onComposerFocusChange }: CommentsPaneProps) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const compact = width < 920;
  const bottomInset = flush ? Math.min(insets.bottom, 48) : 0;
  const { commentsFor, profiles, addComment, updateComment, deleteComment } = useWorkspace();
  const comments = commentsFor(taskId);
  const participants = [...new Set(['me', ...comments.map((comment) => comment.authorId)])].slice(0, 3);
  const [draft, setDraft] = useState('');
  const [composerFocused, setComposerFocused] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  const submit = () => {
    if (!draft.trim()) return;
    addComment(taskId, draft);
    setDraft('');
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  };

  const toggleCollapsed = () => {
    if (!collapsible || !onToggleCollapsed) return;
    Keyboard.dismiss();
    setComposerFocused(false);
    onComposerFocusChange?.(false);
    onToggleCollapsed();
  };

  const focusComposer = () => {
    setComposerFocused(true);
    onComposerFocusChange?.(true);
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  };

  return (
    <View testID="notes-pane" style={[styles.pane, flush && styles.paneFlush]}>
      <Pressable
        disabled={!collapsible}
        accessibilityRole={collapsible ? 'button' : undefined}
        accessibilityLabel={collapsible ? `${collapsed ? 'Expand' : 'Collapse'} notes` : undefined}
        accessibilityState={collapsible ? { expanded: !collapsed } : undefined}
        onPress={toggleCollapsed}
        style={({ pressed }) => [styles.header, compact && styles.headerCompact, collapsed && styles.headerCollapsed, pressed && styles.headerPressed]}>
        <View style={styles.headerCopy}>
          <View style={styles.titleLine}><Text style={styles.title}>Notes</Text>{taskLabel && <Text numberOfLines={1} style={styles.taskLabel}>for {taskLabel}</Text>}</View>
          <Text style={styles.summary}>{comments.length} {comments.length === 1 ? 'note' : 'notes'} · oldest first</Text>
        </View>
        <View style={styles.headerRight}>
          <View style={styles.people}>{participants.map((participantId, index) => <View key={participantId} style={index ? styles.avatarOverlap : undefined}><Avatar profile={profiles[participantId]} size={29} /></View>)}</View>
          {collapsible && <View style={[styles.collapseIcon, collapsed && styles.collapseIconExpanded]}><Icon name="chevronDown" size={19} color={colors.inkMuted} /></View>}
        </View>
      </Pressable>
      {!collapsed && (
        <>
          <ScrollView ref={scrollRef} style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {comments.length ? comments.map((comment) => (
              <CommentCard
                key={comment.id}
                comment={comment}
                isMine={comment.authorId === 'me'}
                author={profiles[comment.authorId]}
                editing={editingId === comment.id}
                editDraft={editDraft}
                onEditDraft={setEditDraft}
                onStartEdit={() => { setEditingId(comment.id); setEditDraft(comment.body); }}
                onCancel={() => { setEditingId(null); setEditDraft(''); }}
                onSave={() => { if (editDraft.trim()) updateComment(comment.id, editDraft); setEditingId(null); }}
                onDelete={() => deleteComment(comment.id)}
              />
            )) : (
              <View style={styles.empty}><View style={styles.emptyIcon}><Icon name="comment" size={22} color={colors.leaf} /></View><Text style={styles.emptyTitle}>No notes yet</Text><Text style={styles.emptyCopy}>Keep decisions and context beside the work they belong to.</Text></View>
            )}
          </ScrollView>
          <View style={[styles.composerWrap, bottomInset > 0 && !composerFocused && { paddingBottom: spacing.md + bottomInset }]}>
            <View style={styles.composer}>
              <Avatar profile={profiles.me} size={31} />
              <TextInput
                accessibilityLabel="Add a note"
                value={draft}
                onChangeText={setDraft}
                onKeyPress={(event) => {
                  const key = event.nativeEvent as typeof event.nativeEvent & { shiftKey?: boolean };
                  if (Platform.OS === 'web' && key.key === 'Enter' && !key.shiftKey) {
                    event.preventDefault();
                    submit();
                  }
                }}
                multiline
                maxLength={10_000}
                placeholder="Add context, an update, or a question…"
                placeholderTextColor={colors.inkMuted}
                selectionColor={colors.leaf}
                cursorColor={colors.leaf}
                onFocus={focusComposer}
                onBlur={() => { setComposerFocused(false); onComposerFocusChange?.(false); }}
                style={styles.composerInput}
              />
              <Pressable accessibilityLabel="Send note" disabled={!draft.trim()} onPress={submit} style={({ pressed }) => [styles.send, !draft.trim() && styles.sendDisabled, pressed && styles.pressed]}>
                <Icon name="plus" size={20} color={colors.white} />
              </Pressable>
            </View>
            <Text style={styles.helper}>Plain text · {draft.length.toLocaleString()}/10,000</Text>
          </View>
        </>
      )}
    </View>
  );
}

function CommentCard({ comment, author, isMine, editing, editDraft, onEditDraft, onStartEdit, onCancel, onSave, onDelete }: {
  comment: TaskComment; author?: { displayName: string; initials: string; color: string; id: string }; isMine: boolean; editing: boolean; editDraft: string;
  onEditDraft: (value: string) => void; onStartEdit: () => void; onCancel: () => void; onSave: () => void; onDelete: () => void;
}) {
  const edited = Math.abs(new Date(comment.updatedAt).getTime() - new Date(comment.createdAt).getTime()) > 1_000;
  return (
    <View style={styles.comment}>
      <Avatar profile={author} size={34} />
      <View style={styles.commentBody}>
        <View style={styles.commentMeta}><Text style={styles.author}>{author?.displayName ?? 'Deleted user'}</Text><Text style={styles.time}>{formatTime(comment.createdAt)}{edited ? ' · Edited' : ''}</Text></View>
        {editing ? (
          <View style={styles.editor}>
            <TextInput autoFocus multiline maxLength={10_000} value={editDraft} onChangeText={onEditDraft} style={styles.editorInput} />
            <View style={styles.editorActions}><Button compact variant="ghost" onPress={onCancel}>Cancel</Button><Button compact variant="primary" disabled={!editDraft.trim()} onPress={onSave}>Save</Button></View>
          </View>
        ) : <NoteText>{comment.body}</NoteText>}
        {isMine && !editing ? <View style={styles.commentActions}><Pressable onPress={onStartEdit} style={styles.action}><Icon name="edit" size={14} color={colors.inkMuted} /><Text style={styles.actionText}>Edit</Text></Pressable><Pressable onPress={onDelete} style={styles.action}><Icon name="trash" size={14} color={colors.inkMuted} /><Text style={styles.actionText}>Delete</Text></Pressable></View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pane: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  paneFlush: { backgroundColor: colors.surface, borderRadius: 0, borderWidth: 0 },
  header: { minHeight: 76, paddingHorizontal: spacing.xl, paddingVertical: spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.line },
  headerCompact: { minHeight: 62, paddingHorizontal: spacing.lg, paddingVertical: 6 }, headerCollapsed: { borderBottomWidth: 0 }, headerPressed: { backgroundColor: colors.surfaceMuted },
  headerCopy: { flex: 1, minWidth: 0 }, titleLine: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, minWidth: 0 }, title: { color: colors.syntaxComment, fontSize: 17, lineHeight: 23, fontWeight: '800' }, taskLabel: { flexShrink: 1, color: colors.inkMuted, fontSize: 12, lineHeight: 17 }, summary: { color: colors.inkMuted, fontSize: 13, marginTop: 2 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, people: { flexDirection: 'row' }, avatarOverlap: { marginLeft: -8, borderWidth: 2, borderRadius: 18, borderColor: colors.surface }, collapseIcon: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }, collapseIconExpanded: { transform: [{ rotate: '180deg' }] },
  scroll: { flex: 1 }, content: { paddingHorizontal: spacing.xl, paddingVertical: spacing.lg, paddingBottom: spacing.xxl },
  comment: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingVertical: spacing.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  commentBody: { flex: 1, minWidth: 0 }, commentMeta: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: spacing.sm }, author: { color: colors.syntaxConst, fontSize: 14, fontWeight: '800' }, time: { color: colors.inkMuted, fontSize: 11 },
  commentText: { color: colors.syntaxComment, fontSize: 15, lineHeight: 22, marginTop: 7 },
  commentLink: { color: colors.syntaxConst, textDecorationLine: 'underline' },
  commentActions: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.sm }, action: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 28 }, actionText: { color: colors.inkMuted, fontSize: 12, fontWeight: '700' },
  editor: { marginTop: spacing.sm }, editorInput: { minHeight: 88, maxHeight: 180, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.leaf, padding: spacing.md, color: colors.syntaxComment, fontSize: 15, lineHeight: 22, textAlignVertical: 'top' }, editorActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.sm },
  composerWrap: { borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.md, backgroundColor: colors.surface },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, padding: spacing.sm },
  composerInput: { flex: 1, minHeight: 42, maxHeight: 112, paddingHorizontal: 2, paddingVertical: 9, color: colors.syntaxComment, fontSize: 14, lineHeight: 20, textAlignVertical: 'top' },
  send: { width: 36, height: 36, borderRadius: 11, backgroundColor: colors.forest, alignItems: 'center', justifyContent: 'center' }, sendDisabled: { opacity: 0.35 }, helper: { color: colors.inkMuted, fontSize: 10, textAlign: 'right', marginTop: 5, marginRight: 4 },
  empty: { alignItems: 'center', paddingVertical: spacing.xxxl }, emptyIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.leafSoft, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md }, emptyTitle: { color: colors.ink, fontSize: 17, fontWeight: '800' }, emptyCopy: { color: colors.inkMuted, fontSize: 14, textAlign: 'center', lineHeight: 20, maxWidth: 280, marginTop: 6 }, pressed: { opacity: 0.7 },
});
