begin;
select plan(11);

select has_table('public', 'tasks', 'tasks table exists');
select has_table('public', 'task_closure', 'closure table exists');
select has_table('public', 'comments', 'comments table exists');
select has_table('public', 'task_shares', 'shares table exists');
select has_table('public', 'share_invitations', 'invitations table exists');
select has_function('public', 'create_task', array['uuid', 'text'], 'create_task RPC exists');
select has_function('public', 'move_task', array['uuid', 'integer', 'uuid', 'uuid', 'uuid'], 'move_task RPC exists');
select has_function('public', 'search_accessible_tasks', array['text', 'integer', 'text'], 'search RPC exists');
select has_function('public', 'effective_task_role', array['uuid'], 'shared-tree role function exists');
select has_function('public', 'leave_task_share', array['uuid'], 'collaborator leave RPC exists');
select has_function('public', 'delete_completed_tasks', array['uuid'], 'bulk completed-task deletion RPC exists');

select * from finish();
rollback;
