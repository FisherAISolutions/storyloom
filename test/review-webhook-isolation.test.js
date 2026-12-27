import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomBytes, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = path => readFileSync(new URL('../supabase/functions/' + path, import.meta.url), 'utf8');
const compile = raw => ts.transpile(raw, {target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.CommonJS});
const handler = compile(source('stripe-webhook/index.ts'));
// Use the actual signature verifier. No Supabase client, provider connection or application secret.
const verification = source('_shared/billing.ts').match(/export async function verifyStripeSignature[\s\S]*?\n}/)[0];
const signatures = {};
runInNewContext(compile(verification), {exports:signatures, crypto:webcrypto, TextEncoder});

function offline({ failBilling=false, receiptFailure=false, mode='live' }={}) {
  const nonce = randomBytes(32).toString('hex');
  const claimed = new Set(), calls = [], tasks = [], receipts = [];
  const service = {
    async rpc(method,args) {
      calls.push([method,args]);
      if (method==='stripe_event_environment_allowed') return {data:args.p_livemode===(mode==='live')};
      if (method==='claim_stripe_webhook_event') {
        const id=args.p_event_id;
        if (claimed.has(id)) return {data:false};
        claimed.add(id);
      }
      if (method==='record_credit_purchase' && failBilling) return {error:true};
      return {data:true};
    },
    from(table) {
      if (table==='platform_review_receipts') return {upsert:async(row, options)=>{
        assert.equal(options.onConflict,'invoice_id');
        assert.equal(options.ignoreDuplicates,true);
        receipts.push(row);
        if (receiptFailure) throw Error('fixture write failure');
        return {};
      }};
      assert(['stripe_customers','billing_plans'].includes(table));
      return {select(){return this;},eq(){return this;},in(){return this;},upsert:async()=>({}),
        maybeSingle:async()=>({data:table==='stripe_customers'?{user_id:'fixture'}:{plan_key:'family'}})};
    },
  };
  let handle;
  class BillingError extends Error {constructor(code,message,status){super(message);this.code=code;this.status=status;}}
  const billing = {service,BillingError,stripeMode:()=>mode,...signatures,response:(body,status)=>({body,status}),
    safeFailure:e=>({code:e.code||'UNKNOWN',status:e.status||500})};
  runInNewContext(handler, {require:()=>billing, exports:{}, Deno:{env:{get:()=>nonce},serve:fn=>{handle=fn;}},
    EdgeRuntime:{waitUntil:task=>tasks.push(task)}, console:{error(){} }});
  async function send(type,object,id='evt_fixture',valid=true) {
    const created=Math.floor(Date.now()/1000);
    const raw=JSON.stringify({id,type,created,livemode:mode==='live',data:{object}});
    const digest=createHmac('sha256',nonce).update(created+'.'+raw).digest('hex');
    const res=await handle({method:'POST',text:async()=>raw,headers:{get:()=>valid?'t='+created+',v1='+digest:null}});
    await Promise.all(tasks);
    return res;
  }
  return {send,calls,receipts,tasks};
}

const starter = {
  id:'cs_live_fixture',customer:'cus_local',payment_status:'paid',currency:'usd',amount_total:299,
  metadata:{purchase_type:'ai_credits',product_key:'starter',user_id:'fixture',checkout_claim_id:'claim'},
  payment_intent:{id:'pi_fixture',latest_charge:'ch_fixture'},
};
const invoice = {id:'in_local',customer:'cus_local',charge:'ch_demo',livemode:true,status:'paid',
  amount_paid:1299,currency:'usd',lines:{data:[{price:'price_local'}]}};

test('paid Starter follows the existing credit RPC once; no review writes or subscription changes',async()=>{
  const {send,calls,tasks}=offline();
  const event='checkout.session.completed';
  assert.equal((await send(event,starter,'evt_invalid',false)).status,400);
  assert.equal(calls.length,0);
  assert.equal((await send(event,starter)).status,200);
  assert.equal((await send(event,starter)).body.duplicate,true);
  assert.equal(tasks.length,0);
  assert.deepEqual(calls.map(([name])=>name),['stripe_event_environment_allowed','claim_stripe_webhook_event',
    'record_credit_purchase','complete_credit_checkout_request','complete_stripe_webhook_event',
    'stripe_event_environment_allowed','claim_stripe_webhook_event']);
  assert.equal(calls[2][1].p_product_key,'starter');
  assert.equal(calls[2][1].p_user_id,'fixture');
  assert.equal(calls[2][1].p_checkout_session_id,starter.id);
  assert.equal(calls[2][1].p_charge_id,'ch_fixture');
  assert.equal(calls[2][1].p_amount_cents,299);
  assert.equal(calls[2][1].p_payment_intent_id,'pi_fixture');
});

test('delayed Starter only fulfills on payment, failed grants still signal a billing error',async()=>{
  const {send,calls,tasks}=offline();
  await send('checkout.session.completed',{...starter,payment_status:'unpaid'});
  assert(!calls.some(([method])=>method==='record_credit_purchase'));
  assert.equal((await send('checkout.session.async_payment_succeeded',starter,'evt_paid')).status,200);
  assert.equal(calls.filter(([method])=>method==='record_credit_purchase').length,1);
  assert.equal(tasks.length,0);
  const failure=offline({failBilling:true});
  assert.equal((await failure.send('checkout.session.completed',starter)).status,500);
  assert.equal(failure.calls.at(-1)[1].p_success,false);
});

test('a failed review receipt cannot change invoice completion or duplicate commission and referral handling',async()=>{
  const {send,calls,receipts}=offline({receiptFailure:true});
  assert.equal((await send('invoice.paid',invoice)).status,200);
  assert.equal((await send('invoice.paid',invoice)).body.duplicate,true);
  assert.equal(receipts.length,1);
  assert.equal(receipts[0].invoice_id,invoice.id);
  assert.equal(calls.filter(([name])=>name==='record_affiliate_subscription_commission').length,1);
  assert.equal(calls.filter(([name])=>name==='qualify_customer_referral').length,1);
  assert.equal(calls.find(([name])=>name==='complete_stripe_webhook_event')[1].p_success,true);
});

test('unverifiable invoices and environment mismatches cannot create evidence',async()=>{
  for(const patch of [{test_clock:'clock'},{charge:null},{paid_out_of_band:true},{amount_paid:0},{livemode:false}]){
    const fx=offline();
    assert.equal((await fx.send('invoice.paid',{...invoice,...patch})).status,200);
    assert.equal(fx.receipts.length,0);
  }
  const sandbox=offline({mode:'test'});
  await sandbox.send('invoice.paid',invoice);
  assert.equal(sandbox.receipts.length,0);
});
