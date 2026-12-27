import { BillingError, response, safeFailure, service, stripeGet, stripeMode, stripeRecipientState, stripeV2, verifyStripeSignature } from '../_shared/billing.ts';

const webhookSecrets = [
  Deno.env.get('STRIPE_WEBHOOK_SECRET'),
  Deno.env.get('STRIPE_CONNECT_WEBHOOK_SECRET'),
  Deno.env.get('STRIPE_THIN_WEBHOOK_SECRET'),
].filter((secret): secret is string => Boolean(secret));
const subscriptionEvents = new Set(['customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','customer.subscription.paused','customer.subscription.resumed']);
const allowedStatuses = new Set(['active','trialing','past_due','unpaid','canceled','incomplete','incomplete_expired','paused']);
const billingStateEvents = new Set(['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','invoice.paid','invoice.payment_failed','charge.refunded','charge.dispute.created','radar.early_fraud_warning.created',...subscriptionEvents]);

function timestamp(value: unknown) { return typeof value === 'number' ? new Date(value * 1000).toISOString() : null; }

async function userForCustomer(customerId: string, metadataUserId?: string) {
  const mode=stripeMode();
  const mapped = await service.from('stripe_customers').select('user_id').eq('stripe_customer_id', customerId).eq('stripe_mode',mode).maybeSingle();
  if (mapped.error) throw new BillingError('DATABASE', 'Customer mapping failed.', 500);
  if (mapped.data) return mapped.data.user_id;
  if (metadataUserId) {
    const saved = await service.from('stripe_customers').insert({ user_id: metadataUserId, stripe_customer_id: customerId,stripe_mode:mode });
    if (!saved.error) return metadataUserId;
  }
  throw new BillingError('CUSTOMER_UNMAPPED', 'Stripe customer is not mapped.', 409);
}

async function syncSubscription(subscription: any) {
  const customerId = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer?.id;
  if (!customerId || !allowedStatuses.has(subscription.status)) throw new BillingError('STRIPE_EVENT_INVALID', 'Subscription payload is invalid.');
  const item = subscription.items?.data?.[0]; const priceId = typeof item?.price === 'string' ? item.price : item?.price?.id;
  const planLookup = await service.from('billing_plans').select('plan_key').eq('stripe_price_id', priceId).maybeSingle();
  if (planLookup.error || !planLookup.data) throw new BillingError('PLAN_UNMAPPED', 'Stripe price is not mapped to a plan.', 409);
  const userId = await userForCustomer(customerId, subscription.metadata?.supabase_user_id);
  const periodStart = timestamp(subscription.current_period_start ?? item?.current_period_start); const periodEnd = timestamp(subscription.current_period_end ?? item?.current_period_end);
  let scheduledPlanKey:string|null=null;let scheduledChangeAt:string|null=null;
  const scheduleId=objectId(subscription.schedule);
  if(!subscription.cancel_at_period_end&&scheduleId){const schedule=await stripeGet(`subscription_schedules/${encodeURIComponent(scheduleId)}`);const now=Math.floor(Date.now()/1000);const next=(schedule?.phases||[]).find((phase:any)=>Number(phase?.start_date)>now);const nextPrice=objectId(next?.items?.[0]?.price);if(nextPrice&&nextPrice!==priceId){const mapped=await service.from('billing_plans').select('plan_key').eq('stripe_price_id',nextPrice).maybeSingle();if(mapped.error)throw new BillingError('DATABASE','Scheduled plan lookup failed.',500);scheduledPlanKey=mapped.data?.plan_key||null;scheduledChangeAt=timestamp(next.start_date);}}
  const payload = { user_id: userId, stripe_subscription_id: subscription.id, stripe_customer_id: customerId, stripe_price_id: priceId, plan_key: planLookup.data.plan_key, status: subscription.status, current_period_start: periodStart, current_period_end: periodEnd, cancel_at_period_end: Boolean(subscription.cancel_at_period_end), trial_end: timestamp(subscription.trial_end),scheduled_plan_key:scheduledPlanKey,scheduled_change_at:scheduledChangeAt,stripe_mode:stripeMode() };
  const saved = await service.from('subscriptions').upsert(payload, { onConflict: 'stripe_subscription_id' });
  if (saved.error) throw new BillingError('DATABASE', 'Subscription sync failed.', 500);
}

async function recordPaidInvoice(invoice: any) {
  if (!invoice?.id || !Number.isInteger(invoice.amount_paid) || invoice.amount_paid <= 0 || typeof invoice.currency !== 'string') return;
  const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;
  if (!customerId) throw new BillingError('STRIPE_EVENT_INVALID', 'Invoice customer is missing.');
  const userId = await userForCustomer(customerId);
  const chargeId = typeof invoice.charge === 'string' ? invoice.charge : invoice.charge?.id || null;
  const priceId = objectId(invoice?.lines?.data?.[0]?.pricing?.price_details?.price || invoice?.lines?.data?.[0]?.price);
  if (!priceId) return;
  const plan = await service.from('billing_plans').select('plan_key').eq('stripe_price_id', priceId).in('plan_key', ['family','creator']).maybeSingle();
  if (plan.error) throw new BillingError('DATABASE', 'Invoice plan lookup failed.', 500);
  if (!plan.data) return;
  const taxCents = Array.isArray(invoice.total_tax_amounts) ? invoice.total_tax_amounts.reduce((sum: number, row: any) => sum + (Number.isInteger(row?.amount) ? row.amount : 0), 0) : 0;
  const recorded = await service.rpc('record_affiliate_subscription_commission', { p_user_id: userId, p_stripe_invoice_id: invoice.id, p_stripe_charge_id: chargeId, p_gross_amount_cents: invoice.amount_paid, p_tax_amount_cents: taxCents, p_currency: invoice.currency.toLowerCase() });
  if (recorded.error) throw new BillingError('DATABASE', 'Affiliate commission could not be recorded.', 500);
  const referral = await service.rpc('qualify_customer_referral', { p_referred_user_id: userId, p_invoice_id: invoice.id, p_charge_id: chargeId });
  if (referral.error) throw new BillingError('DATABASE', 'Customer referral could not be recorded.', 500);
  // Invoice evidence is optional and never part of Checkout fulfillment.
  if (invoice.livemode === true && invoice.status === 'paid' && !invoice.paid_out_of_band &&
      !invoice.test_clock && typeof chargeId === 'string' && chargeId.startsWith('ch_')) {
    return { invoice_id: invoice.id, customer_id: customerId, charge_id: chargeId, user_id: userId };
  }
}

function saveReviewEvidence(receipt: NonNullable<Awaited<ReturnType<typeof recordPaidInvoice>>>) {
  // Never wait for badge storage on Stripe's response path.
  const runtime = (globalThis as typeof globalThis & { EdgeRuntime?: { waitUntil: (task: Promise<void>) => void } }).EdgeRuntime;
  if (!runtime?.waitUntil) return;
  runtime.waitUntil((async () => {
    try {
      const result = await service.from('platform_review_receipts').upsert(receipt, {
        onConflict: 'invoice_id', ignoreDuplicates: true,
      });
      if (result.error) console.error('Review receipt unavailable');
    } catch { console.error('Review receipt unavailable'); }
  })());
}

function objectId(value: any) { return typeof value === 'string' ? value : typeof value?.id === 'string' ? value.id : null; }

async function resolveCharge(chargeLike: any) {
  const chargeId = objectId(chargeLike);
  if (!chargeId) return null;
  if (typeof chargeLike === 'object' && chargeLike && objectId(chargeLike.payment_intent)) return chargeLike;
  return stripeGet(`charges/${encodeURIComponent(chargeId)}`);
}

async function paymentIdentifiersForSession(session: any) {
  const paymentIntentId = objectId(session?.payment_intent);
  if (!paymentIntentId) return { paymentIntentId: null, chargeId: null };
  const embedded = typeof session.payment_intent === 'object' ? session.payment_intent : null;
  const paymentIntent = embedded && objectId(embedded.latest_charge)
    ? embedded : await stripeGet(`payment_intents/${encodeURIComponent(paymentIntentId)}`);
  return { paymentIntentId, chargeId: objectId(paymentIntent?.latest_charge) };
}

async function paymentCosts(chargeId: string | null, session: any) {
  let processingFeeCents = 0;
  if (chargeId) {
    const charge = await stripeGet(`charges/${encodeURIComponent(chargeId)}`);
    const balanceId = objectId(charge?.balance_transaction);
    if (balanceId) {
      const balance = await stripeGet(`balance_transactions/${encodeURIComponent(balanceId)}`);
      if (Number.isInteger(balance?.fee) && balance.fee >= 0) processingFeeCents = balance.fee;
    }
  }
  const taxCents = Number.isInteger(session?.total_details?.amount_tax) ? session.total_details.amount_tax : 0;
  return { processingFeeCents, taxCents };
}

async function recordMarketplacePurchase(session: any) {
  const metadata = session?.metadata || {};
  if (metadata.purchase_type !== 'marketplace_book') return false;
  if (session.payment_status !== 'paid') return false;
  const buyerId = metadata.buyer_user_id || session.client_reference_id;
  const listingId = metadata.community_story_id;
  if (!session.id || !buyerId || !listingId || !Number.isInteger(session.amount_total) || session.amount_total <= 0 || typeof session.currency !== 'string') throw new BillingError('STRIPE_EVENT_INVALID', 'Marketplace checkout payload is invalid.', 409);
  const { paymentIntentId, chargeId } = await paymentIdentifiersForSession(session);
  if (!paymentIntentId) throw new BillingError('STRIPE_EVENT_INVALID', 'Marketplace payment identifier is missing.', 409);
  const costs = await paymentCosts(chargeId, session);
  const recorded = await service.rpc('record_marketplace_purchase', { p_checkout_session_id: session.id, p_payment_intent_id: paymentIntentId, p_charge_id: chargeId, p_buyer_user_id: buyerId, p_listing_id: listingId, p_amount_cents: session.amount_total, p_currency: session.currency, p_processing_fee_cents: costs.processingFeeCents, p_tax_cents: costs.taxCents });
  if (recorded.error) throw new BillingError('DATABASE', 'Marketplace purchase could not be recorded.', 500);
  if (metadata.checkout_claim_id) await service.rpc('complete_marketplace_checkout_request', { p_id: metadata.checkout_claim_id, p_session_id: session.id, p_success: true });
  return true;
}

async function recordCreditPurchase(session: any) {
  const metadata=session?.metadata||{};
  if(metadata.purchase_type!=='ai_credits')return false;
  if(session.payment_status!=='paid')return false;
  const userId=metadata.user_id||session.client_reference_id;const productKey=metadata.product_key;
  if(!session.id||!userId||!productKey||!Number.isInteger(session.amount_total)||session.amount_total<=0||typeof session.currency!=='string')throw new BillingError('STRIPE_EVENT_INVALID','Credit checkout payload is invalid.',409);
  const {paymentIntentId,chargeId}=await paymentIdentifiersForSession(session);if(!paymentIntentId)throw new BillingError('STRIPE_EVENT_INVALID','Credit payment identifier is missing.',409);
  const recorded=await service.rpc('record_credit_purchase',{p_checkout_session_id:session.id,p_payment_intent_id:paymentIntentId,p_charge_id:chargeId,p_user_id:userId,p_product_key:productKey,p_amount_cents:session.amount_total,p_currency:session.currency});
  if(recorded.error)throw new BillingError('DATABASE','Purchased credits could not be recorded.',500);
  if(metadata.checkout_claim_id)await service.rpc('complete_credit_checkout_request',{p_id:metadata.checkout_claim_id,p_session_id:session.id,p_success:true});
  return true;
}

async function failCreditCheckout(session:any){if(session?.metadata?.purchase_type!=='ai_credits')return;const claimId=session.metadata.checkout_claim_id;if(!claimId)return;const failed=await service.rpc('complete_credit_checkout_request',{p_id:claimId,p_session_id:session.id||'',p_success:false});if(failed.error)throw new BillingError('DATABASE','Credit checkout failure could not be recorded.',500);}
async function completeSubscriptionCheckout(session:any,success:boolean){if(session?.metadata?.purchase_type!=='subscription')return;const claimId=session.metadata.checkout_claim_id;if(!claimId)return;const saved=await service.rpc('complete_subscription_checkout_request',{p_id:claimId,p_session_id:session.id||'',p_success:success});if(saved.error)throw new BillingError('DATABASE','Subscription checkout state could not be recorded.',500);}

async function failMarketplaceCheckout(session: any) {
  if (session?.metadata?.purchase_type !== 'marketplace_book') return;
  const claimId = session.metadata.checkout_claim_id;
  if (!claimId) return;
  const failed = await service.rpc('complete_marketplace_checkout_request', { p_id: claimId, p_session_id: session.id || '', p_success: false });
  if (failed.error) throw new BillingError('DATABASE', 'Marketplace checkout failure could not be recorded.', 500);
}

async function recordPaymentRisk(eventId: string, chargeLike: any, reason: 'refund'|'chargeback'|'fraud_warning', fullReversal: boolean) {
  const charge = await resolveCharge(chargeLike);
  const chargeId = objectId(charge);
  const paymentIntentId = objectId(charge?.payment_intent);
  if (!chargeId && !paymentIntentId) throw new BillingError('STRIPE_EVENT_INVALID', 'Payment risk identifier is missing.', 409);
  const recorded = await service.rpc('record_stripe_payment_risk', {
    p_stripe_event_id: eventId, p_payment_intent_id: paymentIntentId, p_charge_id: chargeId,
    p_reason: reason, p_refunded_amount_cents: Number.isInteger(charge?.amount_refunded) ? charge.amount_refunded : 0,
    p_full_reversal: fullReversal,
  });
  if (recorded.error) throw new BillingError('DATABASE', 'Payment risk event could not be recorded.', 500);
  const reversedCredits=await service.rpc('reverse_credit_purchase',{p_payment_intent_id:paymentIntentId,p_charge_id:chargeId,p_reason:reason});
  if(reversedCredits.error)throw new BillingError('DATABASE','Purchased credit reversal could not be recorded.',500);
  const reversedReferral=await service.rpc('reverse_customer_referral_rewards',{p_invoice_id:null,p_charge_id:chargeId,p_reason:reason});
  if(reversedReferral.error)throw new BillingError('DATABASE','Customer referral reversal could not be recorded.',500);
}

async function syncFailedInvoice(invoice: any) {
  const subscriptionId = objectId(invoice?.subscription || invoice?.parent?.subscription_details?.subscription);
  if (!subscriptionId) return;
  const subscription = await stripeGet(`subscriptions/${encodeURIComponent(subscriptionId)}`);
  await syncSubscription(subscription);
}

async function syncSellerAccount(account: any) {
  const accountId = objectId(account); if (!accountId) return;
  const state = stripeRecipientState(account);
  const saved = await service.from('seller_accounts').update({ status: state.status, transfers_capability_status: state.capability, requirements_due: state.requirements, disabled_reason: state.disabledReason, details_submitted: Boolean(account?.details_submitted || state.status === 'eligible'), onboarding_completed_at: state.status === 'eligible' ? new Date().toISOString() : null, last_stripe_sync_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('stripe_connected_account_id', accountId);
  if (saved.error) throw new BillingError('DATABASE', 'Seller account sync failed.', 500);
}

async function syncTransfer(transfer: any, reversed = false) {
  const payoutId = transfer?.metadata?.payout_id; if (!payoutId || !transfer?.id) return;
  const saved = await service.rpc('record_financial_transfer_status', { p_payout_id: payoutId, p_transfer_id: transfer.id, p_reversed: reversed });
  if (saved.error) throw new BillingError('DATABASE', 'Transfer status sync failed.', 500);
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return response({ error: { code: 'VALIDATION', message: 'Only POST requests are supported.' } }, 405);
  const raw = await request.text();
  const signature = request.headers.get('Stripe-Signature');
  let signatureValid = false;
  for (const secret of webhookSecrets) if (await verifyStripeSignature(raw, signature, secret)) { signatureValid = true; break; }
  if (!signatureValid) return response({ error: { code: 'SIGNATURE_INVALID', message: 'Webhook signature is invalid.' } }, 400);
  let event: any; try { event = JSON.parse(raw); } catch { return response({ error: { code: 'VALIDATION', message: 'Webhook body is invalid.' } }, 400); }
  const eventCreated=timestamp(event.created);const eventLivemode=event.livemode;
  if(billingStateEvents.has(event.type)){
    if(typeof eventLivemode!=='boolean'||!eventCreated)return response({error:{code:'STRIPE_EVENT_INVALID',message:'Webhook environment metadata is missing.'}},400);
    const environment=await service.rpc('stripe_event_environment_allowed',{p_livemode:eventLivemode,p_created_at:eventCreated});
    if(environment.error)return response({error:{code:'DATABASE',message:'Webhook environment could not be verified.'}},500);
    if(!environment.data)return response({received:true,ignored:true,reason:'environment_mismatch'},200);
  }
  const claim = await service.rpc('claim_stripe_webhook_event', { p_event_id: event.id, p_event_type: event.type });
  if (claim.error) return response({ error: { code: 'DATABASE', message: 'Webhook event could not be claimed.' } }, 500);
  if (!claim.data) return response({ received: true, duplicate: true }, 200);
  try {
    let receipt: Awaited<ReturnType<typeof recordPaidInvoice>>;
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const session = event.data?.object; const userId = session?.client_reference_id || session?.metadata?.supabase_user_id; const customerId = typeof session?.customer === 'string' ? session.customer : session?.customer?.id;
      if (userId && customerId) { const mode=stripeMode();const saved = await service.from('stripe_customers').upsert({ user_id: userId, stripe_customer_id: customerId,stripe_mode:mode }, { onConflict: 'user_id,stripe_mode' }); if (saved.error) throw new BillingError('DATABASE', 'Customer mapping failed.', 500); }
      await recordMarketplacePurchase(session);
      await recordCreditPurchase(session);
      if(session?.payment_status!=='unpaid')await completeSubscriptionCheckout(session,true);
      // Checkout completion is reconciliation only for subscriptions. Subscription entitlement still comes only from a valid subscription event.
    } else if (event.type === 'checkout.session.async_payment_failed') { await failMarketplaceCheckout(event.data?.object); await failCreditCheckout(event.data?.object);await completeSubscriptionCheckout(event.data?.object,false); }
    else if (subscriptionEvents.has(event.type)) await syncSubscription(event.data?.object);
    else if (event.type === 'invoice.paid') receipt = await recordPaidInvoice(event.data?.object);
    else if (event.type === 'invoice.payment_failed') await syncFailedInvoice(event.data?.object);
    else if (event.type === 'account.updated') await syncSellerAccount(event.data?.object);
    else if (typeof event.type === 'string' && event.type.startsWith('v2.core.account')) { const id=objectId(event.related_object) || objectId(event.data?.object);if(id)await syncSellerAccount(await stripeV2(`core/accounts/${encodeURIComponent(id)}?include[]=configuration.recipient&include[]=requirements&include[]=identity&include[]=defaults`)); }
    else if (event.type === 'transfer.created') await syncTransfer(event.data?.object,false);
    else if (event.type === 'transfer.reversed') await syncTransfer(event.data?.object,true);
    else if (event.type === 'charge.refunded') await recordPaymentRisk(event.id,event.data?.object,'refund',false);
    else if (event.type === 'charge.dispute.created') await recordPaymentRisk(event.id,event.data?.object?.charge,'chargeback',true);
    else if (event.type === 'radar.early_fraud_warning.created') await recordPaymentRisk(event.id,event.data?.object?.charge,'fraud_warning',true);
    await service.rpc('complete_stripe_webhook_event', { p_event_id: event.id, p_success: true, p_error: null });
    if (receipt && eventLivemode === true) {
      try { saveReviewEvidence(receipt); } catch { console.error('Review receipt task unavailable'); }
    }
    return response({ received: true }, 200);
  } catch (caught) {
    const error = safeFailure(caught); await service.rpc('complete_stripe_webhook_event', { p_event_id: event.id, p_success: false, p_error: error.code });
    return response({ error: { code: error.code, message: error.message } }, error.status);
  }
});
