begin;
select plan(8);

select has_table('public', 'tasks', 'tasks table exists');
select has_table('public', 'task_closure', 'closure table exists');
select has_table('public', 'comments', 'comments table exists');
select has_table('public', 'task_shares', 'shares table exists');
select has_table('public', 'share_invitations', 'invitations table exists');
select has_function('public', 'create_task', array['uuid', 'text'], 'create_task RPC exists');
select has_function('public', 'move_task', array['uuid', 'integer', 'uuid', 'uuid', 'uuid'], 'move_task RPC exists');
select has_function('public', 'search_accessible_tasks', array['text', 'integer', 'text'], 'search RPC exists');

select * from finish();
rollback;
