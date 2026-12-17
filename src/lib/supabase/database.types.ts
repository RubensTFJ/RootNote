export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: { Row: { user_id: string; display_name: string; created_at: string; updated_at: string }; Insert: { user_id: string; display_name: string }; Update: { display_name?: string }; Relationships: [] };
      tasks: { Row: { id: string; owner_id: string; parent_id: string | null; created_by: string | null; title: string; completed_at: string | null; position: number; version: number; created_at: string; updated_at: string }; Insert: never; Update: never; Relationships: [] };
      comments: { Row: { id: string; task_id: string; author_id: string; body: string; version: number; created_at: string; updated_at: string }; Insert: never; Update: never; Relationships: [] };
      task_shares: { Row: { id: string; root_task_id: string; owner_id: string; collaborator_id: string; role: 'editor' | 'contributor'; created_at: string; updated_at: string }; Insert: never; Update: never; Relationships: [] };
      share_invitations: { Row: never; Insert: never; Update: never; Relationships: [] };
      task_closure: { Row: never; Insert: never; Update: never; Relationships: [] };
    };
    Views: Record<string, never>;
    Functions: {
      create_task: { Args: { p_parent_id: string; p_title: string }; Returns: Database['public']['Tables']['tasks']['Row'] };
      update_task: { Args: { p_task_id: string; p_expected_version: number; p_patch: Json }; Returns: Database['public']['Tables']['tasks']['Row'] };
      reorder_task: { Args: { p_task_id: string; p_expected_version: number; p_before_id?: string | null; p_after_id?: string | null }; Returns: Database['public']['Tables']['tasks']['Row'] };
      move_task: { Args: { p_task_id: string; p_expected_version: number; p_new_parent_id: string; p_before_id?: string | null; p_after_id?: string | null }; Returns: Database['public']['Tables']['tasks']['Row'] };
      get_task_delete_impact: { Args: { p_task_id: string }; Returns: { task_count: number; comment_count: number }[] };
      delete_task: { Args: { p_task_id: string; p_expected_version: number }; Returns: { task_count: number; comment_count: number }[] };
      delete_completed_tasks: { Args: { p_parent_id: string }; Returns: { task_count: number; comment_count: number }[] };
      create_comment: { Args: { p_task_id: string; p_body: string }; Returns: Database['public']['Tables']['comments']['Row'] };
      update_comment: { Args: { p_comment_id: string; p_expected_version: number; p_body: string }; Returns: Database['public']['Tables']['comments']['Row'] };
      delete_comment: { Args: { p_comment_id: string }; Returns: undefined };
      get_accessible_breadcrumb: { Args: { p_task_id: string }; Returns: string[] };
      search_accessible_tasks: { Args: { p_query: string; p_limit?: number; p_cursor?: string }; Returns: { task_id: string; title: string; completed_at: string | null; scope: string; breadcrumb: string[]; snippet: string | null; rank: number }[] };
      create_share_invitation: { Args: { p_root_task_id: string; p_role: 'editor' | 'contributor' }; Returns: { invitation_id: string; raw_token: string; invitation_code: string; expires_at: string }[] };
      inspect_share_invitation: { Args: { p_raw_token: string }; Returns: { task_title: string; owner_display_name: string; offered_role: 'editor' | 'contributor'; invitation_expiry: string }[] };
      accept_share_invitation: { Args: { p_raw_token: string }; Returns: Database['public']['Tables']['task_shares']['Row'] };
      decline_share_invitation: { Args: { p_raw_token: string }; Returns: undefined };
      revoke_share_invitation: { Args: { p_invitation_id: string }; Returns: undefined };
      change_collaborator_role: { Args: { p_share_id: string; p_role: 'editor' | 'contributor' }; Returns: Database['public']['Tables']['task_shares']['Row'] };
      revoke_task_share: { Args: { p_share_id: string }; Returns: undefined };
      leave_task_share: { Args: { p_share_id: string }; Returns: undefined };
    };
    Enums: { collaborator_role: 'editor' | 'contributor' };
    CompositeTypes: Record<string, never>;
  };
};
