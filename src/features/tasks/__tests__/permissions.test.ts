import { commentPermissions, taskPermissions } from '../permissions';
import type { Task, TaskComment } from '@/lib/types';

const task: Task = { id: 'task', parentId: 'root', ownerId: 'owner', createdBy: 'contributor', title: 'Test', completed: false, position: 100, version: 1, updatedAt: '' };

describe('task permission matrix', () => {
  it('lets an editor change tasks but not a share root location', () => {
    expect(taskPermissions(task, 'editor', 'editor', false).move).toBe(true);
    expect(taskPermissions(task, 'editor', 'editor', true).move).toBe(false);
  });

  it('limits contributors to their own task', () => {
    expect(taskPermissions(task, 'contributor', 'contributor').rename).toBe(true);
    expect(taskPermissions(task, 'contributor', 'someone-else').rename).toBe(false);
  });

  it('never allows completing the personal root', () => {
    const root = { ...task, parentId: null, ownerId: 'owner', createdBy: 'owner' };
    expect(taskPermissions(root, 'owner', 'owner').complete).toBe(false);
  });
});

describe('comment permission matrix', () => {
  const comment: TaskComment = { id: 'comment', taskId: 'task', authorId: 'author', body: 'hello', version: 1, createdAt: '', updatedAt: '' };
  it('allows only the author to edit', () => {
    expect(commentPermissions(comment, 'owner', 'author').edit).toBe(true);
    expect(commentPermissions(comment, 'owner', 'owner').edit).toBe(false);
  });
  it('allows owner moderation without edit access', () => {
    expect(commentPermissions(comment, 'owner', 'owner')).toEqual({ edit: false, delete: true });
  });
});
