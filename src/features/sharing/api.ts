import { supabase } from '@/lib/supabase/client';
import type { InvitationPreview, ShareInvitation } from '@/lib/types';

export async function createShareInvitation(taskId: string, role: 'editor' | 'contributor'): Promise<ShareInvitation> {
  const { data, error } = await supabase.rpc('create_share_invitation', { p_root_task_id: taskId, p_role: role });
  if (error) throw error;
  const invitation = data?.[0];
  if (!invitation) throw new Error('Invitation could not be created.');
  return {
    invitationId: invitation.invitation_id,
    rawToken: invitation.raw_token,
    invitationCode: invitation.invitation_code,
    expiresAt: invitation.expires_at,
  };
}

export async function inspectShareInvitation(token: string): Promise<InvitationPreview | null> {
  const { data, error } = await supabase.rpc('inspect_share_invitation', { p_raw_token: token });
  if (error) throw error;
  const invitation = data?.[0];
  if (!invitation) return null;
  return {
    taskTitle: invitation.task_title,
    ownerDisplayName: invitation.owner_display_name,
    offeredRole: invitation.offered_role,
    expiresAt: invitation.invitation_expiry,
  };
}

export async function acceptShareInvitation(token: string) {
  const { data, error } = await supabase.rpc('accept_share_invitation', { p_raw_token: token });
  if (error) throw error;
  return data;
}

export async function declineShareInvitation(token: string) {
  const { error } = await supabase.rpc('decline_share_invitation', { p_raw_token: token });
  if (error) throw error;
}

export async function leaveTaskShare(shareId: string) {
  const { error } = await supabase.rpc('leave_task_share', { p_share_id: shareId });
  if (error) throw error;
}
