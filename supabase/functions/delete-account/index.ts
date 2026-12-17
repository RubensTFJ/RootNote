import { createClient } from 'npm:@supabase/supabase-js@2';

const allowedOrigins = new Set([
  'https://rootnote.expo.app',
  'https://raminote.expo.app',
  'https://app.rootnote.example',
  'https://app.raminote.example',
  'http://localhost:8081',
]);

function cors(origin: string | null) {
  return {
    'Access-Control-Allow-Origin': origin && allowedOrigins.has(origin) ? origin : 'https://rootnote.expo.app',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin');
  const headers = { ...cors(origin), 'Content-Type': 'application/json' };
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST' || (origin && !allowedOrigins.has(origin))) {
    return new Response(JSON.stringify({ error: 'Request not allowed.' }), { status: 405, headers });
  }

  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'Authentication required.' }), { status: 401, headers });
  }

  let body: { confirmation?: string };
  try { body = await request.json(); } catch { body = {}; }
  if (body.confirmation !== 'DELETE MY ACCOUNT') {
    return new Response(JSON.stringify({ error: 'Confirmation did not match.' }), { status: 400, headers });
  }

  const url = Deno.env.get('SUPABASE_URL');
  const publishableKey = Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !publishableKey || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Service is not configured.' }), { status: 500, headers });
  }

  const callerClient = createClient(url, publishableKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
  const { data: { user }, error: authError } = await callerClient.auth.getUser();
  if (authError || !user) return new Response(JSON.stringify({ error: 'Authentication required.' }), { status: 401, headers });

  const adminClient = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);
  if (deleteError) return new Response(JSON.stringify({ error: 'Account deletion failed.' }), { status: 500, headers });
  return new Response(JSON.stringify({ deleted: true }), { status: 200, headers });
});
