import type { CollaboratorRole, Task, TaskComment } from '@/lib/types';

export function taskPermissions(task: Task, role: CollaboratorRole, userId: string, isShareRoot = false) {
  const ownsTask = task.createdBy === userId;
  const fullEditor = role === 'owner' || role === 'editor';
  const isPersonalRoot = task.parentId === null && task.ownerId === userId;
  return {
    read: true,
    createChild: true,
    rename: fullEditor || ownsTask,
    complete: !isPersonalRoot && (fullEditor || ownsTask),
    reorder: fullEditor || ownsTask,
    move: role === 'owner' || (role === 'editor' && !isShareRoot) || (role === 'contributor' && ownsTask),
    delete: !isPersonalRoot && (role === 'owner' || (role === 'editor' && !isShareRoot) || (role === 'contributor' && ownsTask)),
    share: role === 'owner',
  };
}

export function commentPermissions(comment: TaskComment, taskOwnerId: string, userId: string) {
  return { edit: comment.authorId === userId, delete: comment.authorId === userId || taskOwnerId === userId };
}
