import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.109.0';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: { code: 'METHOD_NOT_ALLOWED' } }, 405);
  const expected = Deno.env.get('REFERRAL_REWARDS_CRON_SECRET');
  const supplied = request.headers.get('x-cron-secret');
  if (!expected || !supplied || supplied !== expected) return json({ error: { code: 'AUTH_REQUIRED' } }, 401);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return json({ error: { code: 'SERVER_CONFIG' } }, 503);

  const service = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await service.rpc('grant_due_customer_referral_rewards', { p_limit: 100 });
  if (error) {
    console.error('Referral reward schedule failed', error.code || 'DATABASE');
    return json({ error: { code: 'DATABASE' } }, 500);
  }
  return json({ data: { granted: Number(data || 0) } });
});
