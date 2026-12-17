import { forwardRef, useRef, useState } from 'react';
import { Keyboard, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, type TextInputProps, useWindowDimensions, View } from 'react-native';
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

type GrowingTextInputProps = Omit<TextInputProps, 'multiline' | 'scrollEnabled' | 'onContentSizeChange'> & {
  minHeight?: number;
  placeCursorAtEnd?: boolean;
};

const GrowingTextInput = forwardRef<TextInput, GrowingTextInputProps>(function GrowingTextInput({ minHeight = 24, placeCursorAtEnd = false, onSelectionChange, style, value, ...props }, ref) {
  const [height, setHeight] = useState(minHeight);
  const [initialSelection, setInitialSelection] = useState(() => placeCursorAtEnd ? { start: value?.length ?? 0, end: value?.length ?? 0 } : undefined);

  return (
    <TextInput
      {...props}
      ref={ref}
      multiline
      scrollEnabled={false}
      value={value}
      selection={initialSelection}
      onSelectionChange={(event) => {
        onSelectionChange?.(event);
        if (initialSelection) setInitialSelection(undefined);
      }}
      onContentSizeChange={(event) => setHeight(Math.max(minHeight, Math.ceil(event.nativeEvent.contentSize.height)))}
      style={[style, { height: value ? height : minHeight }]}
    />
  );
});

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
  const [writerActive, setWriterActive] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [deletingComment, setDeletingComment] = useState<TaskComment | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const writerRef = useRef<TextInput>(null);

  const submit = () => {
    if (!draft.trim()) return;
    addComment(taskId, draft);
    setDraft('');
    setWriterActive(false);
    setComposerFocused(false);
    onComposerFocusChange?.(false);
    Keyboard.dismiss();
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
    setWriterActive(true);
    setComposerFocused(true);
    onComposerFocusChange?.(true);
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  };

  const cancelDraft = () => {
    setDraft('');
    setWriterActive(false);
    setComposerFocused(false);
    onComposerFocusChange?.(false);
    Keyboard.dismiss();
  };

  const stopEditing = () => {
    setEditingId(null);
    setEditDraft('');
    onComposerFocusChange?.(false);
    Keyboard.dismiss();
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
        <ScrollView ref={scrollRef} style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {comments.map((comment) => (
            <CommentCard
              key={comment.id}
              comment={comment}
              isMine={comment.authorId === 'me'}
              author={profiles[comment.authorId]}
              editing={editingId === comment.id}
              editDraft={editDraft}
              onEditDraft={setEditDraft}
              onStartEdit={() => { setEditingId(comment.id); setEditDraft(comment.body); setWriterActive(false); }}
              onCancel={stopEditing}
              onSave={() => { if (editDraft.trim()) updateComment(comment.id, editDraft); stopEditing(); }}
              onDelete={() => setDeletingComment(comment)}
              onFocusChange={onComposerFocusChange}
            />
          ))}
          <Pressable onPress={() => writerRef.current?.focus()} style={[styles.writer, !comments.length && styles.writerEmpty, bottomInset > 0 && !composerFocused && { paddingBottom: spacing.lg + bottomInset }]}>
            <GrowingTextInput
              ref={writerRef}
              accessibilityLabel="Add a note"
              value={draft}
              onChangeText={setDraft}
              maxLength={10_000}
              minHeight={comments.length ? 64 : 180}
              placeholder={comments.length ? 'Add a note…' : 'Start writing a note…'}
              placeholderTextColor={colors.inkMuted}
              selectionColor={colors.leaf}
              cursorColor={colors.leaf}
              onFocus={focusComposer}
              onBlur={() => { setComposerFocused(false); onComposerFocusChange?.(false); }}
              style={styles.writerInput}
            />
            {(writerActive || draft.length > 0) && (
              <View style={styles.writerFooter}>
                <Text style={styles.helper}>Plain text · {draft.length.toLocaleString()}/10,000</Text>
                <View style={styles.inlineActions}>
                  <Pressable accessibilityRole="button" onPress={cancelDraft} style={({ pressed }) => [styles.textAction, pressed && styles.pressed]}><Text style={styles.textActionMuted}>Cancel</Text></Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Add note" disabled={!draft.trim()} onPress={submit} style={({ pressed }) => [styles.textAction, !draft.trim() && styles.actionDisabled, pressed && styles.pressed]}><Text style={styles.textActionPrimary}>Add note</Text></Pressable>
                </View>
              </View>
            )}
          </Pressable>
        </ScrollView>
      )}
      <DeleteNoteDialog
        comment={deletingComment}
        onClose={() => setDeletingComment(null)}
        onConfirm={() => {
          if (deletingComment) deleteComment(deletingComment.id);
          setDeletingComment(null);
        }}
      />
    </View>
  );
}

function CommentCard({ comment, author, isMine, editing, editDraft, onEditDraft, onStartEdit, onCancel, onSave, onDelete, onFocusChange }: {
  comment: TaskComment; author?: { displayName: string; initials: string; color: string; id: string }; isMine: boolean; editing: boolean; editDraft: string;
  onEditDraft: (value: string) => void; onStartEdit: () => void; onCancel: () => void; onSave: () => void; onDelete: () => void; onFocusChange?: (focused: boolean) => void;
}) {
  const edited = Math.abs(new Date(comment.updatedAt).getTime() - new Date(comment.createdAt).getTime()) > 1_000;
  return (
    <View style={styles.comment}>
      <Avatar profile={author} size={34} />
      <View style={styles.commentBody}>
        <View style={styles.commentMeta}><Text style={styles.author}>{author?.displayName ?? 'Deleted user'}</Text><Text style={styles.time}>{formatTime(comment.createdAt)}{edited ? ' · Edited' : ''}</Text></View>
        {editing ? (
          <GrowingTextInput accessibilityLabel="Edit note" autoFocus placeCursorAtEnd maxLength={10_000} minHeight={22} value={editDraft} onChangeText={onEditDraft} selectionColor={colors.leaf} cursorColor={colors.leaf} onFocus={() => onFocusChange?.(true)} onBlur={() => onFocusChange?.(false)} style={styles.editorInput} />
        ) : <NoteText>{comment.body}</NoteText>}
        {isMine && (
          <View style={styles.commentActions}>
            {editing ? (
              <><Pressable accessibilityRole="button" onPress={onCancel} style={({ pressed }) => [styles.action, pressed && styles.pressed]}><Text style={styles.actionText}>Cancel</Text></Pressable><Pressable accessibilityRole="button" disabled={!editDraft.trim()} onPress={onSave} style={({ pressed }) => [styles.action, !editDraft.trim() && styles.actionDisabled, pressed && styles.pressed]}><Text style={styles.actionTextPrimary}>Save</Text></Pressable></>
            ) : (
              <><Pressable accessibilityRole="button" onPress={onStartEdit} style={({ pressed }) => [styles.action, pressed && styles.pressed]}><Icon name="edit" size={14} color={colors.inkMuted} /><Text style={styles.actionText}>Edit</Text></Pressable><Pressable accessibilityRole="button" onPress={onDelete} style={({ pressed }) => [styles.action, pressed && styles.pressed]}><Icon name="trash" size={14} color={colors.inkMuted} /><Text style={styles.actionText}>Delete</Text></Pressable></>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

function DeleteNoteDialog({ comment, onClose, onConfirm }: { comment: TaskComment | null; onClose: () => void; onConfirm: () => void }) {
  return (
    <Modal visible={Boolean(comment)} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close delete note warning" style={styles.dialogOverlay} onPress={onClose}>
        <Pressable accessibilityRole="none" onPress={(event) => event.stopPropagation()} style={styles.dialog}>
          <View style={styles.dialogIcon}><Icon name="trash" size={21} color={colors.danger} /></View>
          <Text accessibilityRole="header" style={styles.dialogTitle}>Delete this note?</Text>
          <Text style={styles.dialogCopy}>This permanently removes this note. This can’t be undone.</Text>
          <View style={styles.dialogActions}><Button variant="ghost" onPress={onClose}>Cancel</Button><Button variant="danger" onPress={onConfirm}>Delete note</Button></View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  pane: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  paneFlush: { backgroundColor: colors.surface, borderRadius: 0, borderWidth: 0 },
  header: { minHeight: 76, paddingHorizontal: spacing.xl, paddingVertical: spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.line },
  headerCompact: { minHeight: 62, paddingHorizontal: spacing.lg, paddingVertical: 6 }, headerCollapsed: { borderBottomWidth: 0 }, headerPressed: { backgroundColor: colors.surfaceMuted },
  headerCopy: { flex: 1, minWidth: 0 }, titleLine: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, minWidth: 0 }, title: { color: colors.syntaxComment, fontSize: 17, lineHeight: 23, fontWeight: '800' }, taskLabel: { flexShrink: 1, color: colors.inkMuted, fontSize: 12, lineHeight: 17 }, summary: { color: colors.inkMuted, fontSize: 13, marginTop: 2 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, people: { flexDirection: 'row' }, avatarOverlap: { marginLeft: -8, borderWidth: 2, borderRadius: 18, borderColor: colors.surface }, collapseIcon: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }, collapseIconExpanded: { transform: [{ rotate: '180deg' }] },
  scroll: { flex: 1 }, content: { flexGrow: 1, paddingHorizontal: spacing.xl },
  comment: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingVertical: spacing.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  commentBody: { flex: 1, minWidth: 0 }, commentMeta: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: spacing.sm }, author: { color: colors.syntaxConst, fontSize: 14, fontWeight: '800' }, time: { color: colors.inkMuted, fontSize: 11 },
  commentText: { color: colors.syntaxComment, fontSize: 15, lineHeight: 22, marginTop: 7 },
  commentLink: { color: colors.syntaxConst, textDecorationLine: 'underline' },
  commentActions: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.sm }, action: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 28 }, actionText: { color: colors.inkMuted, fontSize: 12, fontWeight: '700' }, actionTextPrimary: { color: colors.leaf, fontSize: 12, fontWeight: '700' },
  editorInput: { width: '100%', paddingHorizontal: 0, paddingVertical: 0, color: colors.syntaxComment, fontSize: 15, lineHeight: 22, marginTop: 7, textAlignVertical: 'top', backgroundColor: 'transparent' },
  writer: { flexGrow: 1, minHeight: 112, paddingTop: spacing.lg, paddingBottom: spacing.xl }, writerEmpty: { minHeight: 260 },
  writerInput: { flexGrow: 1, width: '100%', paddingHorizontal: 0, paddingVertical: 0, color: colors.syntaxComment, fontSize: 15, lineHeight: 22, textAlignVertical: 'top', backgroundColor: 'transparent' },
  writerFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line }, helper: { color: colors.inkMuted, fontSize: 10 }, inlineActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, textAction: { minHeight: 32, justifyContent: 'center', paddingHorizontal: spacing.xs }, textActionMuted: { color: colors.inkMuted, fontSize: 12, fontWeight: '700' }, textActionPrimary: { color: colors.leaf, fontSize: 12, fontWeight: '800' }, actionDisabled: { opacity: 0.35 }, pressed: { opacity: 0.7 },
  dialogOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.58)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg }, dialog: { width: '100%', maxWidth: 430, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface, padding: spacing.xl, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 28, elevation: 12 }, dialogIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dangerSoft }, dialogTitle: { color: colors.ink, fontSize: 20, lineHeight: 27, fontWeight: '800', marginTop: spacing.lg }, dialogCopy: { color: colors.inkMuted, fontSize: 14, lineHeight: 21, marginTop: spacing.sm }, dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xl },
});
