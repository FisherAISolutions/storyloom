import { ANON_KEY, BillingError, SUPABASE_URL, appUrl, authenticate, cors, customerFor, response, safeFailure, service, stripe } from '../_shared/billing.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.109.0';

const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (request) => {
  let headers: HeadersInit = {};let claimId:string|null=null;
  try {
    headers = cors(request); if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') throw new BillingError('VALIDATION', 'Only POST requests are supported.', 405);
    const user = await authenticate(request); const body = await request.json();
    if (!body || typeof body.plan_key !== 'string' || !uuidPattern.test(body.request_id||'') || Object.keys(body).some((key) => !['plan_key','request_id'].includes(key))) throw new BillingError('VALIDATION', 'Choose a supported plan.');
    const plan = await service.from('billing_plans').select('plan_key,stripe_price_id').eq('plan_key', body.plan_key).eq('active', true).maybeSingle();
    if (plan.error) throw new BillingError('DATABASE', 'Plans could not be loaded.', 500);
    if (!plan.data || !['family','creator'].includes(plan.data.plan_key) || !plan.data.stripe_price_id) throw new BillingError('PLAN_UNAVAILABLE', 'That subscription plan is not available.');
    const authorization=request.headers.get('Authorization')||'';const client=createClient(SUPABASE_URL,ANON_KEY,{global:{headers:{Authorization:authorization}},auth:{persistSession:false}});
    const claimed=await client.rpc('claim_subscription_checkout',{p_plan_key:plan.data.plan_key,p_request_id:body.request_id});
    if(claimed.error||!claimed.data)throw new BillingError(claimed.error?.message?.includes('USE_PORTAL')?'USE_PORTAL':claimed.error?.message?.includes('CHECKOUT_PENDING')?'CHECKOUT_PENDING':'CHECKOUT_UNAVAILABLE',claimed.error?.message?.includes('USE_PORTAL')?'Manage your existing subscription from Billing.':'A subscription checkout is already pending for this account.',409);claimId=claimed.data;
    const attribution = await service.from('affiliate_referrals').select('affiliate_id').eq('referred_user_id', user.id).eq('status', 'signed_up').maybeSingle();
    if (attribution.error) throw new BillingError('DATABASE', 'Referral attribution could not be loaded.', 500);
    const returnOrigin = appUrl(); const customer = await customerFor(user);
    const affiliateMetadata = attribution.data ? { 'subscription_data[metadata][affiliate_id]': attribution.data.affiliate_id } : {};
    const suffix=crypto.randomUUID().replaceAll('-','').slice(0,8);
    const session = await stripe('checkout/sessions', { mode: 'subscription', customer, 'line_items[0][price]': plan.data.stripe_price_id, 'line_items[0][quantity]': '1', client_reference_id: user.id, 'metadata[purchase_type]':'subscription','metadata[checkout_claim_id]':claimId,'metadata[plan_key]':plan.data.plan_key,'subscription_data[metadata][supabase_user_id]': user.id, 'subscription_data[metadata][plan_key]': plan.data.plan_key, ...affiliateMetadata, integration_identifier:`mystorybook-subscription-${suffix}`, success_url: `${returnOrigin}/billing/success?session_id={CHECKOUT_SESSION_ID}`, cancel_url: `${returnOrigin}/pricing?checkout=cancelled` },`subscription:${user.id}:${body.request_id}`);
    await service.from('subscription_checkout_requests').update({stripe_checkout_session_id:session.id,updated_at:new Date().toISOString()}).eq('id',claimId);
    return response({ data: { url: session.url } }, 200, headers);
  } catch (caught) {if(claimId)await service.rpc('complete_subscription_checkout_request',{p_id:claimId,p_session_id:'',p_success:false});const error = safeFailure(caught); return response({ error: { code: error.code, message: error.message } }, error.status, headers); }
});
