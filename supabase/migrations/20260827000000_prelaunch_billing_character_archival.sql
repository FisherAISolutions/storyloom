-- Final prelaunch billing visibility, duplicate-checkout protection, and safe character archival.

alter table public.subscriptions
  add column if not exists scheduled_plan_key text references public.billing_plans(plan_key),
  add column if not exists scheduled_change_at timestamptz;

alter table public.child_characters
  add column if not exists archived_at timestamptz;
create index if not exists child_characters_active_owner_idx
  on public.child_characters(user_id, created_at desc) where archived_at is null;

create or replace function public.archive_character(p_character_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid();v_changed integer;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED';end if;
 update public.child_characters set archived_at=coalesce(archived_at,now()),updated_at=now()
 where id=p_character_id and user_id=v_user;
 get diagnostics v_changed=row_count;
 if v_changed=0 then raise exception 'CHARACTER_NOT_FOUND';end if;
end;$$;
revoke all on function public.archive_character(uuid) from public,anon,authenticated;
grant execute on function public.archive_character(uuid) to authenticated;

create table public.subscription_checkout_requests(
 id uuid primary key default gen_random_uuid(),request_id uuid not null unique,
 user_id uuid not null references auth.users(id) on delete cascade,
 plan_key text not null references public.billing_plans(plan_key),
 stripe_checkout_session_id text unique,
 status text not null default 'pending' check(status in('pending','completed','failed','expired')),
 expires_at timestamptz not null default now()+interval '30 minutes',
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create unique index subscription_checkout_one_pending_idx on public.subscription_checkout_requests(user_id) where status='pending';
alter table public.subscription_checkout_requests enable row level security;
revoke all on public.subscription_checkout_requests from public,anon,authenticated;

create or replace function public.claim_subscription_checkout(p_plan_key text,p_request_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid();v_id uuid;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED';end if;
 if p_plan_key not in('family','creator') or not exists(select 1 from public.billing_plans where plan_key=p_plan_key and active and stripe_price_id is not null) then raise exception 'PLAN_UNAVAILABLE';end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text,1));
 if exists(select 1 from public.subscriptions where user_id=v_user and status in('active','trialing') and current_period_end>now()) then raise exception 'USE_PORTAL';end if;
 update public.subscription_checkout_requests set status='expired',updated_at=now() where user_id=v_user and status='pending' and expires_at<=now();
 insert into public.subscription_checkout_requests(request_id,user_id,plan_key) values(p_request_id,v_user,p_plan_key) returning id into v_id;
 return v_id;
exception when unique_violation then raise exception 'CHECKOUT_PENDING';end;$$;

create or replace function public.complete_subscription_checkout_request(p_id uuid,p_session_id text,p_success boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.role()<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED';end if;
 update public.subscription_checkout_requests set stripe_checkout_session_id=case when length(p_session_id)>0 then p_session_id else stripe_checkout_session_id end,
 status=case when p_success then 'completed' else 'failed' end,updated_at=now() where id=p_id;
end;$$;

create or replace function public.get_checkout_fulfillment(p_session_id text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_user uuid:=auth.uid();v_credit record;v_subscription record;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED';end if;
 select r.status,r.product_key,g.purchased_story_units,g.purchased_image_units
 into v_credit from public.credit_checkout_requests r left join public.purchased_credit_grants g on g.stripe_checkout_session_id=r.stripe_checkout_session_id and g.user_id=r.user_id
 where r.user_id=v_user and r.stripe_checkout_session_id=p_session_id;
 if found then return jsonb_build_object('kind','credits','status',case when v_credit.status='completed' and v_credit.purchased_story_units is not null then 'fulfilled' else v_credit.status end,
  'product_key',v_credit.product_key,'story_units',coalesce(v_credit.purchased_story_units,0),'image_units',coalesce(v_credit.purchased_image_units,0));end if;
 select r.status,r.plan_key,s.plan_key active_plan into v_subscription
 from public.subscription_checkout_requests r left join public.subscriptions s on s.user_id=r.user_id and s.status in('active','trialing') and s.current_period_end>now()
 where r.user_id=v_user and r.stripe_checkout_session_id=p_session_id order by s.current_period_end desc nulls last limit 1;
 if found then return jsonb_build_object('kind','subscription','status',case when v_subscription.status='completed' and v_subscription.active_plan=v_subscription.plan_key then 'fulfilled' else v_subscription.status end,'plan_key',v_subscription.plan_key);end if;
 return jsonb_build_object('kind','unknown','status','pending');
end;$$;

revoke all on function public.claim_subscription_checkout(text,uuid),public.complete_subscription_checkout_request(uuid,text,boolean),public.get_checkout_fulfillment(text) from public,anon,authenticated;
grant execute on function public.claim_subscription_checkout(text,uuid),public.get_checkout_fulfillment(text) to authenticated;
grant execute on function public.complete_subscription_checkout_request(uuid,text,boolean) to service_role;

create or replace function public.has_billing_feature(p_user_id uuid,p_feature text)
returns boolean language sql stable security definer set search_path='' as $$
 select public.is_admin()
 or exists(select 1 from public.subscriptions s join public.billing_plans bp on bp.plan_key=s.plan_key and bp.active where s.user_id=p_user_id and s.status in('active','trialing') and s.current_period_end>now() and case p_feature when 'publish_free' then bp.can_publish_free when 'sell_paid' then bp.can_sell_paid when 'personalize' then bp.can_personalize when 'buy_credits' then bp.can_buy_credit_packs else false end)
 or (p_feature='publish_free' and exists(select 1 from public.profiles p left join public.admin_ai_test_limits l on l.user_id=p.id where p.id=p_user_id and p.role in('owner','admin','tester') and coalesce(l.enabled,true)))
 or (p_feature='publish_free' and exists(select 1 from public.promotional_credit_grants g where g.user_id=p_user_id and g.revoked_at is null and g.expires_at>now() and (g.remaining_story_units>0 or g.remaining_image_units>0)));
$$;
revoke all on function public.has_billing_feature(uuid,text) from public,anon,authenticated;
grant execute on function public.has_billing_feature(uuid,text) to authenticated,service_role;

create or replace function public.reserve_ai_entitlement(
 p_user_id uuid,p_request_id uuid,p_operation text,p_story_id uuid default null,
 p_requested_page_count integer default null,p_requested_image_count integer default null)
returns table(reservation_id uuid,plan_key text,bucket text,amount integer,remaining integer,period_start timestamptz,period_end timestamptz)
language plpgsql security definer set search_path='' as $$
declare v_role text;v_enabled boolean;v_limit integer;v_estimate integer;v_used bigint;v_start timestamptz:=date_trunc('month',now());v_end timestamptz:=v_start+interval '1 month';
 v_bucket text;v_amount integer;v_reservation uuid;v_grant public.promotional_credit_grants%rowtype;
begin
 if p_user_id is null or p_request_id is null then raise exception 'ENTITLEMENT_INVALID';end if;
 select p.role into v_role from public.profiles p where p.id=p_user_id;
 if v_role in('owner','admin','tester') then
  select coalesce(l.enabled,true),coalesce(l.monthly_spend_limit_cents,case when v_role='tester' then 300 else 1000 end) into v_enabled,v_limit from public.admin_ai_test_limits l where l.user_id=p_user_id;
  if not found then v_enabled:=true;v_limit:=case when v_role='tester' then 300 else 1000 end;end if;
  if v_enabled then
   if p_operation='generate-story' then v_bucket:='story';v_amount:=public.story_unit_cost(p_requested_page_count);v_estimate:=greatest(coalesce(p_requested_page_count,0),6)*3;
   elsif p_operation='continue-story' then v_bucket:='story';v_amount:=public.continuation_story_unit_cost(p_requested_page_count);v_estimate:=greatest(coalesce(p_requested_page_count,0),3)*3;
    if p_story_id is null or not exists(select 1 from public.stories s where s.id=p_story_id and s.user_id=p_user_id and s.page_count+p_requested_page_count<=30) then raise exception 'ENTITLEMENT_LIMIT';end if;
   elsif p_operation in('generate-character-image','generate-page-image','generate-page-image-initial','generate-page-image-repaint','generate-cover') then v_bucket:='image';v_amount:=greatest(coalesce(p_requested_image_count,1),1);v_estimate:=v_amount*25;
   elsif p_operation='analyze-character' then v_bucket:='lightweight';v_amount:=0;v_estimate:=5;
   elsif p_operation in('suggest-continuation','translate-story') then v_bucket:='lightweight';v_amount:=0;v_estimate:=5;
   else raise exception 'ENTITLEMENT_OPERATION';end if;
   if v_amount is null or coalesce(p_requested_page_count,0)>30 then raise exception 'ENTITLEMENT_LIMIT';end if;
   perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,0));
   select coalesce(sum(t.estimated_cost_cents),0) into v_used from public.admin_ai_test_usage t where t.user_id=p_user_id and t.period_start=v_start and t.period_end=v_end and t.status in('reserved','consumed');
   if v_used+v_estimate<=v_limit then
    insert into public.entitlement_usage(request_id,user_id,operation,bucket,amount,story_id,requested_page_count,requested_image_count,billing_period_start,billing_period_end,plan_key,source)
    values(p_request_id,p_user_id,p_operation,v_bucket,v_amount,p_story_id,p_requested_page_count,p_requested_image_count,v_start,v_end,'staff_test','staff_test') returning id into v_reservation;
    insert into public.admin_ai_test_usage(request_id,reservation_id,user_id,operation,estimated_cost_cents,period_start,period_end) values(p_request_id,v_reservation,p_user_id,p_operation,v_estimate,v_start,v_end);
    return query select v_reservation,'staff_test'::text,v_bucket,v_amount,(v_limit-v_used-v_estimate)::integer,v_start,v_end;return;
   end if;
  end if;
 end if;
 begin
  return query select * from public.reserve_ai_entitlement_customer(p_user_id,p_request_id,p_operation,p_story_id,p_requested_page_count,p_requested_image_count);return;
 exception when raise_exception then if sqlerrm<>'ENTITLEMENT_LIMIT' then raise;end if;end;
 if p_operation='generate-story' then v_bucket:='story';v_amount:=public.story_unit_cost(p_requested_page_count);
 elsif p_operation='continue-story' then v_bucket:='story';v_amount:=public.continuation_story_unit_cost(p_requested_page_count);
 elsif p_operation in('generate-character-image','generate-page-image','generate-page-image-initial','generate-page-image-repaint','generate-cover','analyze-character') then v_bucket:='image';v_amount:=greatest(coalesce(p_requested_image_count,1),1);
 elsif p_operation in('suggest-continuation','translate-story') then v_bucket:='story';v_amount:=1;
 else raise exception 'ENTITLEMENT_LIMIT';end if;
 if v_amount is null or coalesce(p_requested_page_count,0)>6 then raise exception 'ENTITLEMENT_LIMIT';end if;
 if p_operation='continue-story' and (p_story_id is null or not exists(select 1 from public.stories s where s.id=p_story_id and s.user_id=p_user_id and s.page_count+p_requested_page_count<=6)) then raise exception 'ENTITLEMENT_LIMIT';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,0));
 select * into v_grant from public.promotional_credit_grants g where g.user_id=p_user_id and g.revoked_at is null and g.expires_at>now() and case when v_bucket='story' then g.remaining_story_units>=v_amount else g.remaining_image_units>=v_amount end order by g.expires_at,g.created_at for update skip locked limit 1;
 if v_grant.id is null then raise exception 'ENTITLEMENT_LIMIT';end if;
 update public.promotional_credit_grants set remaining_story_units=remaining_story_units-case when v_bucket='story' then v_amount else 0 end,remaining_image_units=remaining_image_units-case when v_bucket='image' then v_amount else 0 end where id=v_grant.id;
 insert into public.entitlement_usage(request_id,user_id,operation,bucket,amount,story_id,requested_page_count,requested_image_count,billing_period_start,billing_period_end,plan_key,source)
 values(p_request_id,p_user_id,p_operation,v_bucket,v_amount,p_story_id,p_requested_page_count,p_requested_image_count,v_start,v_end,'complimentary','promotion') returning id into v_reservation;
 insert into public.promotional_credit_reservations(reservation_id,grant_id,bucket,amount) values(v_reservation,v_grant.id,v_bucket,v_amount);
 return query select v_reservation,'complimentary'::text,v_bucket,v_amount,case when v_bucket='story' then v_grant.remaining_story_units-v_amount else v_grant.remaining_image_units-v_amount end,v_start,v_end;
exception when unique_violation then raise exception 'ENTITLEMENT_DUPLICATE';end;$$;
revoke all on function public.reserve_ai_entitlement(uuid,uuid,text,uuid,integer,integer) from public,anon,authenticated;

create or replace function public.get_billing_summary()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_user uuid:=auth.uid();v_plan public.billing_plans%rowtype;v_selected record;v_start timestamptz:=date_trunc('month',now());v_end timestamptz:=v_start+interval '1 month';
 v_story bigint:=0;v_image bigint:=0;v_ps bigint:=0;v_pi bigint:=0;v_pack_max integer:=6;v_status text:='free';v_cancel boolean:=false;v_manage boolean:=false;v_starter boolean:=false;
 v_promo_story bigint:=0;v_promo_image bigint:=0;v_promo_expiry timestamptz;v_role text:='user';v_test_enabled boolean:=false;v_test_limit integer:=0;v_test_used bigint:=0;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED';end if;
 select p.role into v_role from public.profiles p where p.id=v_user;
 select s.plan_key,s.current_period_start,s.current_period_end,s.status,s.cancel_at_period_end,s.scheduled_plan_key,s.scheduled_change_at into v_selected
 from public.subscriptions s join public.billing_plans bp on bp.plan_key=s.plan_key where s.user_id=v_user and s.status in('active','trialing') and s.current_period_end>now() order by s.current_period_end desc limit 1;
 if found then select * into v_plan from public.billing_plans where plan_key=v_selected.plan_key;v_start:=v_selected.current_period_start;v_end:=v_selected.current_period_end;v_status:=v_selected.status;v_cancel:=v_selected.cancel_at_period_end;
 else select * into v_plan from public.billing_plans where plan_key='free';end if;
 select exists(select 1 from public.stripe_customers where user_id=v_user),exists(select 1 from public.purchased_credit_grants where user_id=v_user and product_key='starter') into v_manage,v_starter;
 select coalesce(sum(case when monthly_amount>0 then monthly_amount when source in('subscription','override','free') then amount else 0 end) filter(where bucket='story' and status in('reserved','consumed')),0),coalesce(sum(case when monthly_amount>0 then monthly_amount when source in('subscription','override','free') then amount else 0 end) filter(where bucket='image' and status in('reserved','consumed')),0) into v_story,v_image from public.entitlement_usage where user_id=v_user and billing_period_start=v_start and billing_period_end=v_end;
 select coalesce(sum(pcg.remaining_story_units),0),coalesce(sum(pcg.remaining_image_units),0),coalesce(max(cp.max_story_pages),6) into v_ps,v_pi,v_pack_max from public.purchased_credit_grants pcg join public.credit_products cp on cp.product_key=pcg.product_key where pcg.user_id=v_user and pcg.status='active';
 select coalesce(sum(remaining_story_units),0),coalesce(sum(remaining_image_units),0),min(expires_at) filter(where remaining_story_units>0 or remaining_image_units>0) into v_promo_story,v_promo_image,v_promo_expiry from public.promotional_credit_grants where user_id=v_user and revoked_at is null and expires_at>now();
 if v_role in('owner','admin','tester') then select coalesce(l.enabled,true),coalesce(l.monthly_spend_limit_cents,case when v_role='tester' then 300 else 1000 end) into v_test_enabled,v_test_limit from public.admin_ai_test_limits l where l.user_id=v_user;if not found then v_test_enabled:=true;v_test_limit:=case when v_role='tester' then 300 else 1000 end;end if;end if;
 select coalesce(sum(estimated_cost_cents),0) into v_test_used from public.admin_ai_test_usage where user_id=v_user and period_start=date_trunc('month',now()) and period_end=date_trunc('month',now())+interval '1 month' and status in('reserved','consumed');
 return jsonb_build_object('plan_key',v_plan.plan_key,'display_name',v_plan.display_name,'status',v_status,'cancel_at_period_end',v_cancel,'can_manage_billing',v_manage,
  'period_start',case when v_selected.plan_key is null then null else v_start end,'period_end',case when v_selected.plan_key is null then null else v_end end,
  'scheduled_plan_key',case when v_cancel then null else v_selected.scheduled_plan_key end,'scheduled_change_at',case when v_cancel then null else v_selected.scheduled_change_at end,
  'story_units_limit',v_plan.story_units_limit,'story_units_used',v_story,'story_units_remaining',greatest(v_plan.story_units_limit-v_story,0),
  'image_units_limit',v_plan.image_units_limit,'image_units_used',v_image,'image_units_remaining',greatest(v_plan.image_units_limit-v_image,0),
  'purchased_story_units',v_ps,'purchased_image_units',v_pi,'complimentary_story_units',v_promo_story,'complimentary_image_units',v_promo_image,'complimentary_expires_at',v_promo_expiry,
  'total_story_units',greatest(v_plan.story_units_limit-v_story,0)+v_ps+v_promo_story,'total_image_units',greatest(v_plan.image_units_limit-v_image,0)+v_pi+v_promo_image,
  'tester_access',jsonb_build_object('eligible',v_role in('owner','admin','tester'),'enabled',v_test_enabled,'limit_cents',v_test_limit,'used_cents',v_test_used,'remaining_cents',greatest(v_test_limit-v_test_used,0)),
  'starter_purchased',v_starter,'max_story_pages',case when v_test_enabled then 30 else greatest(v_plan.max_story_pages,v_pack_max) end,'can_buy_credit_packs',v_plan.can_buy_credit_packs,'can_personalize',v_plan.can_personalize,
  'can_publish_free',public.has_billing_feature(v_user,'publish_free'),'can_sell_paid',v_plan.can_sell_paid);
end;$$;
revoke all on function public.get_billing_summary() from public,anon,authenticated;
grant execute on function public.get_billing_summary() to authenticated;
