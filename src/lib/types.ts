export type CollaboratorRole = 'owner' | 'editor' | 'contributor';

export type Profile = { id: string; displayName: string; initials: string; color: string };

export type Task = {
  id: string;
  parentId: string | null;
  ownerId: string;
  createdBy: string | null;
  title: string;
  completed: boolean;
  position: number;
  version: number;
  updatedAt: string;
  role?: CollaboratorRole;
  remotelyUpdated?: boolean;
};

export type TaskComment = {
  id: string;
  taskId: string;
  authorId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  version: number;
};

export type Share = {
  id: string;
  rootTaskId: string;
  ownerId: string;
  collaboratorId: string;
  role: Exclude<CollaboratorRole, 'owner'>;
  updatedAt: string;
};

export type SearchResult = {
  task: Task;
  path: string[];
  scope: 'Personal' | 'Shared';
  snippet?: string;
};

export type ShareInvitation = {
  invitationId: string;
  rawToken: string;
  invitationCode: string;
  expiresAt: string;
};

export type InvitationPreview = {
  taskTitle: string;
  ownerDisplayName: string;
  offeredRole: Exclude<CollaboratorRole, 'owner'>;
  expiresAt: string;
};
