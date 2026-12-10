import type { Profile, Share, Task, TaskComment } from './types';

const now = '2026-12-09T10:00:00.000Z';

export const demoProfiles: Record<string, Profile> = {
  me: { id: 'me', displayName: 'Alex Morgan', initials: 'AM', color: '#0078D4' },
  maya: { id: 'maya', displayName: 'Maya Chen', initials: 'MC', color: '#C586C0' },
  theo: { id: 'theo', displayName: 'Theo Brooks', initials: 'TB', color: '#4EC9B0' },
};

export const demoTasks: Task[] = [
  { id: 'root', parentId: null, ownerId: 'me', createdBy: 'me', title: 'My Tasks', completed: false, position: 0, version: 1, updatedAt: now, role: 'owner' },
  { id: 'launch', parentId: 'root', ownerId: 'me', createdBy: 'me', title: 'Launch RootNote beta', completed: false, position: 100, version: 4, updatedAt: '2026-12-09T09:42:00.000Z', role: 'owner' },
  { id: 'trip', parentId: 'root', ownerId: 'me', createdBy: 'me', title: 'Plan Portugal getaway', completed: false, position: 200, version: 2, updatedAt: '2026-12-08T19:11:00.000Z', role: 'owner' },
  { id: 'passport', parentId: 'root', ownerId: 'me', createdBy: 'me', title: 'Renew passport', completed: false, position: 300, version: 1, updatedAt: '2026-12-07T08:30:00.000Z', role: 'owner' },
  { id: 'tax', parentId: 'root', ownerId: 'me', createdBy: 'me', title: 'Archive tax documents', completed: true, position: 100, version: 2, updatedAt: '2026-12-04T15:22:00.000Z', role: 'owner' },
  { id: 'dentist', parentId: 'root', ownerId: 'me', createdBy: 'me', title: 'Book dental check-up', completed: true, position: 200, version: 2, updatedAt: '2026-12-03T11:08:00.000Z', role: 'owner' },
  { id: 'positioning', parentId: 'launch', ownerId: 'me', createdBy: 'me', title: 'Finalize product positioning', completed: true, position: 100, version: 3, updatedAt: '2026-12-08T17:22:00.000Z', role: 'owner' },
  { id: 'landing', parentId: 'launch', ownerId: 'me', createdBy: 'maya', title: 'Review landing page copy', completed: false, position: 100, version: 2, updatedAt: '2026-12-09T09:32:00.000Z', role: 'owner', remotelyUpdated: true },
  { id: 'onboarding', parentId: 'launch', ownerId: 'me', createdBy: 'me', title: 'Polish onboarding flow', completed: false, position: 200, version: 1, updatedAt: '2026-12-08T12:09:00.000Z', role: 'owner' },
  { id: 'testers', parentId: 'launch', ownerId: 'me', createdBy: 'maya', title: 'Invite first 25 testers', completed: false, position: 300, version: 2, updatedAt: '2026-12-09T08:45:00.000Z', role: 'owner' },
  { id: 'analytics', parentId: 'launch', ownerId: 'me', createdBy: 'me', title: 'Set up launch metrics', completed: true, position: 200, version: 2, updatedAt: '2026-12-07T16:18:00.000Z', role: 'owner' },
  { id: 'feedback', parentId: 'testers', ownerId: 'me', createdBy: 'maya', title: 'Prepare feedback form', completed: false, position: 100, version: 1, updatedAt: now, role: 'owner' },
  { id: 'shared-kitchen', parentId: null, ownerId: 'theo', createdBy: 'theo', title: 'Kitchen refresh', completed: false, position: 0, version: 2, updatedAt: '2026-12-09T07:20:00.000Z', role: 'editor' },
  { id: 'samples', parentId: 'shared-kitchen', ownerId: 'theo', createdBy: 'me', title: 'Choose cabinet samples', completed: false, position: 100, version: 1, updatedAt: '2026-12-08T18:35:00.000Z', role: 'editor' },
];

export const demoComments: TaskComment[] = [
  { id: 'c1', taskId: 'launch', authorId: 'me', body: 'The product is feeling focused now. I moved the beta date to Friday so we have room for one final QA pass.', createdAt: '2026-12-08T09:05:00.000Z', updatedAt: '2026-12-08T09:05:00.000Z', version: 1 },
  { id: 'c2', taskId: 'launch', authorId: 'maya', body: 'Perfect. I’ll tighten the landing page copy today and send the tester invite list for review.', createdAt: '2026-12-08T10:18:00.000Z', updatedAt: '2026-12-08T10:18:00.000Z', version: 1 },
  { id: 'c3', taskId: 'launch', authorId: 'me', body: 'Let’s lead with “Everything in its place, without losing the conversation.” It connects the nested tasks and comments nicely.', createdAt: '2026-12-09T08:41:00.000Z', updatedAt: '2026-12-09T08:46:00.000Z', version: 2 },
  { id: 'c4', taskId: 'launch', authorId: 'maya', body: 'Love it. I’ve added that to the hero draft. The shorter version also works well in the store description.', createdAt: '2026-12-09T09:32:00.000Z', updatedAt: '2026-12-09T09:32:00.000Z', version: 1 },
  { id: 'c5', taskId: 'root', authorId: 'me', body: 'This week: protect the launch work, then clear the small personal admin tasks.', createdAt: '2026-12-08T08:00:00.000Z', updatedAt: '2026-12-08T08:00:00.000Z', version: 1 },
  { id: 'c6', taskId: 'shared-kitchen', authorId: 'theo', body: 'The contractor can hold the slot until next Tuesday. Can you look at the cabinet samples before then?', createdAt: '2026-12-09T07:20:00.000Z', updatedAt: '2026-12-09T07:20:00.000Z', version: 1 },
];

export const demoShares: Share[] = [
  { id: 's1', rootTaskId: 'launch', ownerId: 'me', collaboratorId: 'maya', role: 'editor', updatedAt: '2026-12-09T09:42:00.000Z' },
  { id: 's2', rootTaskId: 'shared-kitchen', ownerId: 'theo', collaboratorId: 'me', role: 'editor', updatedAt: '2026-12-09T07:20:00.000Z' },
];
