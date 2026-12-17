import type { Session } from '@supabase/supabase-js';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { createComment as createCommentRemote, deleteComment as deleteCommentRemote, updateComment as updateCommentRemote } from '@/features/comments/api';
import { createShareInvitation as createShareInvitationRemote, leaveTaskShare as leaveTaskShareRemote } from '@/features/sharing/api';
import { createTask as createTaskRemote, deleteCompletedTasks as deleteCompletedTasksRemote, deleteTask as deleteTaskRemote, moveTask as moveTaskRemote, reorderTask as reorderTaskRemote, updateTask as updateTaskRemote } from '@/features/tasks/api';

import { demoComments, demoProfiles, demoShares, demoTasks } from './demo-data';
import { authenticatedUserChanged } from './auth-session';
import { isPreviewMode } from './supabase/config';
import type { Database } from './supabase/database.types';
import { supabase } from './supabase/client';
import type { Profile, SearchResult, Share, ShareInvitation, Task, TaskComment } from './types';

type State = { tasks: Task[]; comments: TaskComment[]; shares: Share[] };
type Action =
  | { type: 'toggle-task'; taskId: string }
  | { type: 'add-task'; parentId: string; title: string }
  | { type: 'rename-task'; taskId: string; title: string }
  | { type: 'move-task'; taskId: string; parentId: string }
  | { type: 'reorder-task'; taskId: string; beforeId: string | null; afterId: string | null }
  | { type: 'delete-task'; taskId: string }
  | { type: 'delete-completed-tasks'; parentId: string }
  | { type: 'leave-share'; shareId: string }
  | { type: 'add-comment'; taskId: string; body: string }
  | { type: 'update-comment'; commentId: string; body: string }
  | { type: 'delete-comment'; commentId: string };

type MaybePromise = void | Promise<void>;

type WorkspaceValue = {
  tasks: Task[];
  comments: TaskComment[];
  shares: Share[];
  profiles: Record<string, Profile>;
  currentUserId: 'me';
  userEmail: string;
  rootTaskId: string | null;
  authReady: boolean;
  dataReady: boolean;
  isAuthenticated: boolean;
  isPreview: boolean;
  error: string | null;
  taskById: (id: string) => Task | undefined;
  childrenOf: (parentId: string) => Task[];
  commentsFor: (taskId: string) => TaskComment[];
  breadcrumbFor: (taskId: string) => Task[];
  search: (query: string) => SearchResult[];
  toggleTask: (taskId: string) => MaybePromise;
  addTask: (parentId: string, title: string) => MaybePromise;
  addComment: (taskId: string, body: string) => MaybePromise;
  renameTask: (taskId: string, title: string) => MaybePromise;
  moveTask: (taskId: string, parentId: string) => MaybePromise;
  reorderTask: (taskId: string, beforeId: string | null, afterId: string | null) => MaybePromise;
  deleteTask: (taskId: string) => MaybePromise;
  deleteCompletedTasks: (parentId: string) => MaybePromise;
  updateComment: (commentId: string, body: string) => MaybePromise;
  deleteComment: (commentId: string) => MaybePromise;
  createInvitation: (taskId: string, role: 'editor' | 'contributor') => Promise<ShareInvitation>;
  leaveSharedTask: (shareId: string) => Promise<void>;
  updateProfile: (displayName: string) => Promise<void>;
  refresh: () => Promise<void>;
};

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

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

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'toggle-task':
      return { ...state, tasks: state.tasks.map((task) => task.id === action.taskId ? { ...task, completed: !task.completed, version: task.version + 1, updatedAt: new Date().toISOString(), remotelyUpdated: false } : task) };
    case 'add-task': {
      const title = action.title.trim();
      if (!title) return state;
      const siblings = state.tasks.filter((task) => task.parentId === action.parentId && !task.completed);
      const task: Task = {
        id: `local-${Date.now()}`, parentId: action.parentId,
        ownerId: state.tasks.find((item) => item.id === action.parentId)?.ownerId ?? 'me', createdBy: 'me', title,
        completed: false, position: (siblings.at(-1)?.position ?? 0) + 100, version: 1, updatedAt: new Date().toISOString(), role: 'owner',
      };
      return { ...state, tasks: [...state.tasks, task] };
    }
    case 'rename-task': {
      const title = action.title.trim();
      if (!title) return state;
      return { ...state, tasks: state.tasks.map((task) => task.id === action.taskId ? { ...task, title, version: task.version + 1, updatedAt: new Date().toISOString(), remotelyUpdated: false } : task) };
    }
    case 'move-task': {
      const moving = state.tasks.find((task) => task.id === action.taskId);
      const parent = state.tasks.find((task) => task.id === action.parentId);
      if (!moving?.parentId || !parent || moving.ownerId !== parent.ownerId) return state;
      const blockedIds = collectTaskIds(state.tasks, moving.id);
      if (blockedIds.has(parent.id)) return state;
      const siblings = state.tasks.filter((task) => task.parentId === parent.id && task.completed === moving.completed && task.id !== moving.id);
      const position = (siblings.at(-1)?.position ?? 0) + 100;
      return { ...state, tasks: state.tasks.map((task) => task.id === moving.id ? { ...task, parentId: parent.id, position, version: task.version + 1, updatedAt: new Date().toISOString(), remotelyUpdated: false } : task) };
    }
    case 'reorder-task': {
      const moving = state.tasks.find((task) => task.id === action.taskId);
      const before = action.beforeId ? state.tasks.find((task) => task.id === action.beforeId) : undefined;
      const after = action.afterId ? state.tasks.find((task) => task.id === action.afterId) : undefined;
      if (!moving) return state;
      const position = before && after ? Math.floor((before.position + after.position) / 2) : before ? before.position + 100 : after ? after.position - 100 : moving.position;
      return { ...state, tasks: state.tasks.map((task) => task.id === moving.id ? { ...task, position, version: task.version + 1, updatedAt: new Date().toISOString(), remotelyUpdated: false } : task) };
    }
    case 'delete-task': {
      const deleting = state.tasks.find((task) => task.id === action.taskId);
      if (!deleting?.parentId) return state;
      const deletedIds = collectTaskIds(state.tasks, deleting.id);
      return { ...state, tasks: state.tasks.filter((task) => !deletedIds.has(task.id)), comments: state.comments.filter((comment) => !deletedIds.has(comment.taskId)) };
    }
    case 'delete-completed-tasks': {
      const completedRoots = state.tasks.filter((task) => task.parentId === action.parentId && task.completed);
      const deletedIds = new Set(completedRoots.flatMap((task) => [...collectTaskIds(state.tasks, task.id)]));
      return { ...state, tasks: state.tasks.filter((task) => !deletedIds.has(task.id)), comments: state.comments.filter((comment) => !deletedIds.has(comment.taskId)) };
    }
    case 'leave-share': {
      const share = state.shares.find((item) => item.id === action.shareId && item.collaboratorId === 'me');
      if (!share) return state;
      const removedIds = collectTaskIds(state.tasks, share.rootTaskId);
      return {
        tasks: state.tasks.filter((task) => !removedIds.has(task.id)),
        comments: state.comments.filter((comment) => !removedIds.has(comment.taskId)),
        shares: state.shares.filter((item) => item.id !== share.id),
      };
    }
    case 'add-comment': {
      const body = action.body.trim();
      if (!body) return state;
      const timestamp = new Date().toISOString();
      return { ...state, comments: [...state.comments, { id: `comment-${Date.now()}`, taskId: action.taskId, authorId: 'me', body, createdAt: timestamp, updatedAt: timestamp, version: 1 }] };
    }
    case 'update-comment':
      return { ...state, comments: state.comments.map((comment) => comment.id === action.commentId ? { ...comment, body: action.body.trim(), updatedAt: new Date().toISOString(), version: comment.version + 1 } : comment) };
    case 'delete-comment':
      return { ...state, comments: state.comments.filter((comment) => comment.id !== action.commentId) };
  }
}

function getDerivedData(state: State, rootTaskId: string | null) {
  const taskById = (id: string) => state.tasks.find((task) => task.id === (id === 'root' ? rootTaskId : id));
  const childrenOf = (parentId: string) => state.tasks
    .filter((task) => task.parentId === (parentId === 'root' ? rootTaskId : parentId))
    .sort((a, b) => Number(a.completed) - Number(b.completed) || a.position - b.position);
  const commentsFor = (taskId: string) => state.comments
    .filter((comment) => comment.taskId === (taskId === 'root' ? rootTaskId : taskId))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const breadcrumbFor = (taskId: string) => {
    const path: Task[] = [];
    let cursor = taskById(taskId);
    while (cursor) {
      path.unshift(cursor);
      cursor = cursor.parentId ? taskById(cursor.parentId) : undefined;
    }
    return path;
  };
  const search = (query: string): SearchResult[] => {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return [];
    const results: SearchResult[] = [];
    state.tasks.forEach((task) => {
      const matchedComment = state.comments.find((comment) => comment.taskId === task.id && comment.body.toLocaleLowerCase().includes(needle));
      if (!task.title.toLocaleLowerCase().includes(needle) && !matchedComment) return;
      results.push({ task, path: breadcrumbFor(task.id).map((item) => item.title), scope: task.ownerId === 'me' ? 'Personal' : 'Shared', ...(matchedComment ? { snippet: matchedComment.body } : {}) });
    });
    return results;
  };
  return { taskById, childrenOf, commentsFor, breadcrumbFor, search };
}

function PreviewWorkspaceProvider({ children }: PropsWithChildren) {
  const [state, dispatch] = useReducer(reducer, { tasks: demoTasks, comments: demoComments, shares: demoShares });
  const [profiles, setProfiles] = useState<Record<string, Profile>>(demoProfiles);
  const value = useMemo<WorkspaceValue>(() => ({
    ...state,
    ...getDerivedData(state, 'root'),
    profiles,
    currentUserId: 'me',
    userEmail: 'alex@example.com',
    rootTaskId: 'root',
    authReady: true,
    dataReady: true,
    isAuthenticated: true,
    isPreview: true,
    error: null,
    toggleTask: (taskId) => dispatch({ type: 'toggle-task', taskId }),
    addTask: (parentId, title) => dispatch({ type: 'add-task', parentId, title }),
    renameTask: (taskId, title) => dispatch({ type: 'rename-task', taskId, title }),
    moveTask: (taskId, parentId) => dispatch({ type: 'move-task', taskId, parentId }),
    reorderTask: (taskId, beforeId, afterId) => dispatch({ type: 'reorder-task', taskId, beforeId, afterId }),
    deleteTask: (taskId) => dispatch({ type: 'delete-task', taskId }),
    deleteCompletedTasks: (parentId) => dispatch({ type: 'delete-completed-tasks', parentId }),
    addComment: (taskId, body) => dispatch({ type: 'add-comment', taskId, body }),
    updateComment: (commentId, body) => dispatch({ type: 'update-comment', commentId, body }),
    deleteComment: (commentId) => dispatch({ type: 'delete-comment', commentId }),
    createInvitation: async (_taskId, _role) => ({ invitationId: `preview-${Date.now()}`, rawToken: `preview-${Date.now()}`, invitationCode: 'RN-PREVIEW', expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString() }),
    leaveSharedTask: async (shareId) => dispatch({ type: 'leave-share', shareId }),
    updateProfile: async (displayName) => setProfiles((current) => ({ ...current, me: profileFrom('me', displayName) })),
    refresh: async () => undefined,
  }), [profiles, state]);
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

type TaskRow = Database['public']['Tables']['tasks']['Row'];
type CommentRow = Database['public']['Tables']['comments']['Row'];
type ShareRow = Database['public']['Tables']['task_shares']['Row'];
type ProfileRow = Database['public']['Tables']['profiles']['Row'];

const profileColors = ['#4FC1FF', '#C586C0', '#4EC9B0', '#DCDCAA', '#CE9178', '#9CDCFE'];

function profileFrom(id: string, displayName: string): Profile {
  const cleanName = displayName.trim() || 'RootNote user';
  const initials = cleanName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'RN';
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) hash = ((hash << 5) - hash + id.charCodeAt(index)) | 0;
  return { id, displayName: cleanName, initials, color: profileColors[Math.abs(hash) % profileColors.length] };
}

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error && 'message' in error) return String(error.message);
  return 'RootNote could not sync with the server.';
}

function mapsToDomain(taskRows: TaskRow[], commentRows: CommentRow[], shareRows: ShareRow[], profileRows: ProfileRow[], session: Session) {
  const userId = session.user.id;
  const normalize = (id: string | null) => id === userId ? 'me' : id;
  const rowById = new Map(taskRows.map((task) => [task.id, task]));
  const collaboratorShares = shareRows.filter((share) => share.collaborator_id === userId);
  const isBelow = (taskId: string, rootId: string) => {
    let cursor: TaskRow | undefined = rowById.get(taskId);
    const visited = new Set<string>();
    while (cursor && !visited.has(cursor.id)) {
      if (cursor.id === rootId) return true;
      visited.add(cursor.id);
      cursor = cursor.parent_id ? rowById.get(cursor.parent_id) : undefined;
    }
    return false;
  };
  const roleFor = (task: TaskRow): Task['role'] => {
    if (task.owner_id === userId) return 'owner';
    return collaboratorShares.find((share) => isBelow(task.id, share.root_task_id))?.role;
  };
  const tasks: Task[] = taskRows.map((task) => ({
    id: task.id,
    parentId: task.parent_id,
    ownerId: normalize(task.owner_id) ?? task.owner_id,
    createdBy: normalize(task.created_by),
    title: task.title,
    completed: Boolean(task.completed_at),
    position: task.position,
    version: task.version,
    updatedAt: task.updated_at,
    role: roleFor(task),
  }));
  const comments: TaskComment[] = commentRows.map((comment) => ({
    id: comment.id,
    taskId: comment.task_id,
    authorId: normalize(comment.author_id) ?? comment.author_id,
    body: comment.body,
    createdAt: comment.created_at,
    updatedAt: comment.updated_at,
    version: comment.version,
  }));
  const shares: Share[] = shareRows.map((share) => ({
    id: share.id,
    rootTaskId: share.root_task_id,
    ownerId: normalize(share.owner_id) ?? share.owner_id,
    collaboratorId: normalize(share.collaborator_id) ?? share.collaborator_id,
    role: share.role,
    updatedAt: share.updated_at,
  }));
  const profiles: Record<string, Profile> = {};
  profileRows.forEach((profile) => {
    const id = normalize(profile.user_id) ?? profile.user_id;
    profiles[id] = profileFrom(id, profile.display_name);
  });
  const ownName = String(session.user.user_metadata.display_name ?? session.user.email?.split('@')[0] ?? 'RootNote user');
  profiles.me ??= profileFrom('me', ownName);
  [...tasks.flatMap((task) => [task.ownerId, task.createdBy]), ...comments.map((comment) => comment.authorId)]
    .filter((id): id is string => Boolean(id))
    .forEach((id) => { profiles[id] ??= profileFrom(id, 'Deleted user'); });
  const rootTaskId = taskRows.find((task) => task.owner_id === userId && task.parent_id === null)?.id ?? null;
  return { tasks, comments, shares, profiles, rootTaskId };
}

function RemoteWorkspaceProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dataReady, setDataReady] = useState(false);
  const [state, setState] = useState<State>({ tasks: [], comments: [], shares: [] });
  const [profiles, setProfiles] = useState<Record<string, Profile>>({ me: profileFrom('me', 'RootNote user') });
  const [rootTaskId, setRootTaskId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const pendingCompletionIds = useRef(new Set<string>());

  const load = useCallback(async (activeSession = sessionRef.current) => {
    if (!activeSession) {
      setState({ tasks: [], comments: [], shares: [] });
      setRootTaskId(null);
      setDataReady(true);
      return;
    }
    try {
      const [tasksResult, commentsResult, sharesResult, profilesResult] = await Promise.all([
        supabase.from('tasks').select('*').order('position'),
        supabase.from('comments').select('*').order('created_at'),
        supabase.from('task_shares').select('*').order('updated_at', { ascending: false }),
        supabase.from('profiles').select('*'),
      ]);
      const queryError = tasksResult.error ?? commentsResult.error ?? sharesResult.error ?? profilesResult.error;
      if (queryError) throw queryError;
      const mapped = mapsToDomain(tasksResult.data ?? [], commentsResult.data ?? [], sharesResult.data ?? [], profilesResult.data ?? [], activeSession);
      setState({ tasks: mapped.tasks, comments: mapped.comments, shares: mapped.shares });
      setProfiles(mapped.profiles);
      setRootTaskId(mapped.rootTaskId);
      setError(null);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setDataReady(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const initializeSession = async () => {
      try {
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!active) return;
        sessionRef.current = data.session;
        setSession(data.session);
      } catch (sessionError) {
        if (!active) return;
        sessionRef.current = null;
        setSession(null);
        setError(errorMessage(sessionError));
      } finally {
        if (active) setAuthReady(true);
      }
    };
    void initializeSession();
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      const previousUserId = sessionRef.current?.user.id ?? null;
      const nextUserId = nextSession?.user.id ?? null;
      sessionRef.current = nextSession;
      setSession(nextSession);
      if (authenticatedUserChanged(previousUserId, nextUserId)) setDataReady(false);
      setAuthReady(true);
    });
    return () => { active = false; subscription.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void load(session);
  }, [authReady, load, session]);

  useEffect(() => {
    if (!session) return;
    let previousState = AppState.currentState;
    const subscription = AppState.addEventListener('change', (nextState) => {
      const returningToApp = (previousState === 'background' || previousState === 'inactive') && nextState === 'active';
      previousState = nextState;
      if (returningToApp) void load();
    });
    return () => subscription?.remove();
  }, [load, session]);

  useEffect(() => {
    if (!session) return;
    let queued = false;
    let subscribedOnce = false;
    const refreshSoon = () => {
      if (queued) return;
      queued = true;
      setTimeout(() => { queued = false; void load(); }, 120);
    };
    const channel = supabase.channel(`workspace:${session.user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, refreshSoon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, refreshSoon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'task_shares' }, refreshSoon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, refreshSoon)
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        if (subscribedOnce) void load();
        subscribedOnce = true;
      });
    return () => { void supabase.removeChannel(channel); };
  }, [load, session]);

  const value = useMemo<WorkspaceValue>(() => {
    const derived = getDerivedData(state, rootTaskId);
    const resolveTaskId = (id: string) => id === 'root' ? rootTaskId : id;
    const mutate = async (operation: () => Promise<unknown>) => {
      try {
        setError(null);
        await operation();
        await load();
      } catch (mutationError) {
        setError(errorMessage(mutationError));
      }
    };
    return {
      ...state,
      ...derived,
      profiles,
      currentUserId: 'me',
      userEmail: session?.user.email ?? '',
      rootTaskId,
      authReady,
      dataReady,
      isAuthenticated: Boolean(session),
      isPreview: false,
      error,
      toggleTask: async (taskId) => {
        const task = derived.taskById(taskId);
        if (!task || pendingCompletionIds.current.has(task.id)) return;
        const completed = !task.completed;
        const optimisticPosition = Math.max(0, ...state.tasks
          .filter((candidate) => candidate.parentId === task.parentId && candidate.completed === completed && candidate.id !== task.id)
          .map((candidate) => candidate.position)) + 100;
        pendingCompletionIds.current.add(task.id);
        setError(null);
        setState((current) => ({
          ...current,
          tasks: current.tasks.map((candidate) => candidate.id === task.id ? {
            ...candidate,
            completed,
            position: optimisticPosition,
            version: task.version + 1,
            updatedAt: new Date().toISOString(),
            remotelyUpdated: false,
          } : candidate),
        }));
        try {
          const updated = await updateTaskRemote(task.id, task.version, { completed });
          setState((current) => ({
            ...current,
            tasks: current.tasks.map((candidate) => candidate.id === task.id ? {
              ...candidate,
              title: updated.title,
              completed: Boolean(updated.completed_at),
              position: updated.position,
              version: updated.version,
              updatedAt: updated.updated_at,
              remotelyUpdated: false,
            } : candidate),
          }));
        } catch (mutationError) {
          setState((current) => ({
            ...current,
            tasks: current.tasks.map((candidate) => candidate.id === task.id && candidate.version === task.version + 1 ? task : candidate),
          }));
          setError(errorMessage(mutationError));
          await load();
        } finally {
          pendingCompletionIds.current.delete(task.id);
        }
      },
      addTask: async (parentId, title) => {
        const resolvedParentId = resolveTaskId(parentId);
        if (resolvedParentId && title.trim()) await mutate(() => createTaskRemote(resolvedParentId, title.trim()));
      },
      renameTask: async (taskId, title) => {
        const task = derived.taskById(taskId);
        if (task && title.trim()) await mutate(() => updateTaskRemote(task.id, task.version, { title: title.trim() }));
      },
      moveTask: async (taskId, parentId) => {
        const task = derived.taskById(taskId);
        const resolvedParentId = resolveTaskId(parentId);
        if (task && resolvedParentId) await mutate(() => moveTaskRemote(task.id, task.version, resolvedParentId));
      },
      reorderTask: async (taskId, beforeId, afterId) => {
        const task = derived.taskById(taskId);
        if (task) await mutate(() => reorderTaskRemote(task.id, task.version, beforeId, afterId));
      },
      deleteTask: async (taskId) => {
        const task = derived.taskById(taskId);
        if (task) await mutate(() => deleteTaskRemote(task.id, task.version));
      },
      deleteCompletedTasks: async (parentId) => {
        const resolvedParentId = resolveTaskId(parentId);
        if (resolvedParentId) await mutate(() => deleteCompletedTasksRemote(resolvedParentId));
      },
      addComment: async (taskId, body) => {
        const resolvedTaskId = resolveTaskId(taskId);
        if (resolvedTaskId && body.trim()) await mutate(() => createCommentRemote(resolvedTaskId, body.trim()));
      },
      updateComment: async (commentId, body) => {
        const comment = state.comments.find((item) => item.id === commentId);
        if (comment && body.trim()) await mutate(() => updateCommentRemote(comment.id, comment.version, body.trim()));
      },
      deleteComment: async (commentId) => mutate(() => deleteCommentRemote(commentId)),
      createInvitation: async (taskId, role) => {
        const resolvedTaskId = resolveTaskId(taskId);
        if (!resolvedTaskId) throw new Error('The task is not available.');
        return createShareInvitationRemote(resolvedTaskId, role);
      },
      leaveSharedTask: async (shareId) => {
        try {
          setError(null);
          await leaveTaskShareRemote(shareId);
          await load();
        } catch (mutationError) {
          setError(errorMessage(mutationError));
          throw mutationError;
        }
      },
      updateProfile: async (displayName) => {
        if (!session) throw new Error('Sign in to update your profile.');
        const { error: updateError } = await supabase.from('profiles').update({ display_name: displayName.trim() }).eq('user_id', session.user.id);
        if (updateError) throw updateError;
        await load();
      },
      refresh: async () => load(),
    };
  }, [authReady, dataReady, error, load, profiles, rootTaskId, session, state]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function WorkspaceProvider({ children }: PropsWithChildren) {
  return isPreviewMode ? <PreviewWorkspaceProvider>{children}</PreviewWorkspaceProvider> : <RemoteWorkspaceProvider>{children}</RemoteWorkspaceProvider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return context;
}
