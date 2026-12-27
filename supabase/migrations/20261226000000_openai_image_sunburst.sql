-- Add a distinct standard Images API rate card. Never relabel prior requests.
insert into public.ai_provider_pricing
  (provider,model,image_size,image_quality,text_input_usd_per_million,
   cached_text_input_usd_per_million,image_input_usd_per_million,
   cached_image_input_usd_per_million,image_output_usd_per_million,
   currency,config_version,effective_from,source_url,verified_at)
values
  ('openai','gpt-image-2.6-sunburst','1024x1024','medium',5,1.25,8,2,30,
   'USD','official-standard-2026-12-26',now(),
   'https://developers.openai.com/api/docs/models/gpt-image-2.6-sunburst',now()),
  ('openai','gpt-image-2.6-flare','1024x1024','medium',5,1.25,8,2,30,
   'USD','official-standard-2026-12-26',now(),
   'https://developers.openai.com/api/docs/models/gpt-image-2.6-flare',now())
on conflict (provider,model,image_size,image_quality,effective_from) do nothing;

-- Preserve owner policy, quota limits, audit logging and existing function ACLs.
create or replace function public.admin_update_image_provider_setting(
  p_provider_key text,p_enabled boolean,p_priority integer,p_model_key text,p_selection_mode text,
  p_allow_paid_fallback boolean,p_daily_request_limit integer,p_daily_spend_limit_usd numeric,p_daily_neuron_limit numeric,p_reason text
) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_actor uuid:=auth.uid();
begin
  if not exists(select 1 from public.profiles p where p.id=v_actor and p.role='owner') then raise exception 'OWNER_REQUIRED'; end if;
  if p_provider_key is null or p_provider_key not in ('policy','openai','cloudflare') or char_length(trim(coalesce(p_reason,'')))<3 then raise exception 'VALIDATION'; end if;
  if p_provider_key='policy' and (p_selection_mode is null or p_selection_mode not in ('openai_only','free_first','manual')) then raise exception 'VALIDATION'; end if;
  if p_provider_key<>'policy' and (p_model_key is null or not (
    (p_provider_key='openai' and p_model_key in ('gpt-image-2','gpt-image-2.6-sunburst','gpt-image-2.6-flare')) or
    (p_provider_key='cloudflare' and p_model_key in ('@cf/black-forest-labs/flux-1-schnell','@cf/black-forest-labs/flux-2-klein-4b','@cf/black-forest-labs/flux-2-klein-9b','@cf/leonardo/lucid-origin','@cf/leonardo/phoenix-1.0'))
  )) then raise exception 'VALIDATION'; end if;
  if p_provider_key='cloudflare' and p_allow_paid_fallback then raise exception 'FALLBACK_ONLY_ON_POLICY_AND_OPENAI'; end if;
  if p_provider_key='openai' and p_allow_paid_fallback and coalesce(p_daily_spend_limit_usd,0)<0.08 then raise exception 'FALLBACK_SPEND_CAP_REQUIRED'; end if;
  if p_provider_key='cloudflare' and p_enabled and p_daily_neuron_limit is null then raise exception 'NEURON_LIMIT_REQUIRED';end if;
  update public.image_provider_settings set enabled=p_enabled,priority=p_priority,model_key=p_model_key,
    selection_mode=case when p_provider_key='policy' then p_selection_mode else null end,
    allow_paid_fallback=p_allow_paid_fallback,daily_request_limit=p_daily_request_limit,
    daily_spend_limit_usd=p_daily_spend_limit_usd,daily_neuron_limit=p_daily_neuron_limit,updated_at=now(),updated_by=v_actor where provider_key=p_provider_key;
  if not found then raise exception 'PROVIDER_NOT_FOUND'; end if;
  insert into public.admin_audit_log(actor_id,action,details)
  values(v_actor,'image_provider_setting_updated',jsonb_build_object('provider',p_provider_key,'reason',trim(p_reason),'enabled',p_enabled,'model',p_model_key,'mode',p_selection_mode,'paid_fallback',p_allow_paid_fallback));
end; $$;

-- Do not change any saved model, including the original GPT Image 2 seed.

-- Check the configured model rather than treating a historical price as current.
create or replace function public.get_admin_ai_economics(p_range text default '30d')
returns jsonb language plpgsql security definer set search_path='' stable as $$
declare result jsonb;v_start timestamptz;prices_complete boolean;story_stats jsonb;guarded_plans jsonb;pricing_rows jsonb;
begin
  result:=public.get_admin_ai_economics_base(p_range);
  v_start:=case p_range when '7d' then now()-interval '7 days' when '30d' then now()-interval '30 days' when 'month' then date_trunc('month',now()) when 'all' then '-infinity'::timestamptz else null end;
  if v_start is null then raise exception 'RANGE_INVALID';end if;

  select exists(select 1 from public.ai_provider_pricing p where p.provider='openai' and p.model='gpt-5.6-sol' and p.input_usd_per_million is not null and p.output_usd_per_million is not null and p.cached_input_usd_per_million is not null)
    and exists(select 1 from public.ai_provider_pricing p where p.provider='openai' and p.model=coalesce((select model_key from public.image_provider_settings where provider_key='openai'),'gpt-image-2.6-sunburst') and p.image_size='1024x1024' and p.image_quality='medium' and p.text_input_usd_per_million is not null and p.image_input_usd_per_million is not null and p.image_output_usd_per_million is not null)
  into prices_complete;

  with usage as(select * from public.ai_usage_cost_estimates where created_at>=v_start),
  initial_books as(
    select t.story_id,t.page_count,
      case when t.estimated_cost_usd is null or count(i.id) filter(where i.success and i.estimated_cost_usd is null)>0 then null
        else t.estimated_cost_usd+coalesce(sum(i.estimated_cost_usd) filter(where i.success),0) end cost,
      count(i.id) filter(where i.success) successful_images
    from usage t left join usage i on i.story_id=t.story_id and i.generation_kind='initial_page_illustration'
    where t.generation_kind='initial_story' and t.success and t.story_id is not null
    group by t.id,t.story_id,t.page_count,t.estimated_cost_usd
  ), sizes(page_count) as(values(6),(10),(15),(24),(30)), size_rows as(
    select s.page_count,
      count(b.story_id) filter(where b.successful_images>=s.page_count) complete_samples,
      count(b.story_id) filter(where b.successful_images<s.page_count) incomplete_samples,
      (select count(*) from usage f where f.generation_kind='initial_story' and not f.success and f.page_count=s.page_count) failed_samples,
      avg(b.cost) filter(where b.successful_images>=s.page_count) avg_complete_cost_usd,
      avg(b.cost) filter(where b.successful_images<s.page_count) avg_incomplete_cost_usd,
      avg(b.successful_images) filter(where b.successful_images>=s.page_count) avg_complete_images,
      avg(b.successful_images) filter(where b.successful_images<s.page_count) avg_incomplete_images
    from sizes s left join initial_books b on b.page_count=s.page_count group by s.page_count
  )
  select jsonb_agg(to_jsonb(size_rows) order by page_count) into story_stats from size_rows;

  select coalesce(jsonb_agg(
    case when prices_complete and (plan->>'estimated_max_ai_cost_usd') is not null then plan || jsonb_build_object(
      'standard_api_max_margin_per_subscription_usd',(plan->>'monthly_price_cents')::numeric/100-(plan->>'estimated_max_ai_cost_usd')::numeric,
      'standard_api_max_margin_pct',case when (plan->>'monthly_price_cents')::numeric>0 then 100*((plan->>'monthly_price_cents')::numeric/100-(plan->>'estimated_max_ai_cost_usd')::numeric)/((plan->>'monthly_price_cents')::numeric/100) end
    ) else plan || jsonb_build_object('estimated_max_ai_cost_usd',null,'standard_api_max_margin_per_subscription_usd',null,'standard_api_max_margin_pct',null) end
  ),'[]'::jsonb) into guarded_plans from jsonb_array_elements(result->'plans') plan;

  select coalesce(jsonb_agg(jsonb_build_object(
    'model',model,'image_size',image_size,'image_quality',image_quality,
    'input_usd_per_million',input_usd_per_million,'cached_input_usd_per_million',cached_input_usd_per_million,'output_usd_per_million',output_usd_per_million,
    'text_input_usd_per_million',text_input_usd_per_million,'cached_text_input_usd_per_million',cached_text_input_usd_per_million,
    'image_input_usd_per_million',image_input_usd_per_million,'cached_image_input_usd_per_million',cached_image_input_usd_per_million,'image_output_usd_per_million',image_output_usd_per_million,
    'config_version',config_version,'effective_from',effective_from,'source_url',source_url,'verified_at',verified_at
  ) order by model,image_size nulls first),'[]'::jsonb) into pricing_rows from public.ai_provider_pricing;

  result:=jsonb_set(result,'{story_sizes}',coalesce(story_stats,'[]'::jsonb));
  result:=jsonb_set(result,'{plans}',guarded_plans);
  result:=jsonb_set(result,'{pricing}',pricing_rows);
  result:=result || jsonb_build_object(
    'cost_basis','ESTIMATED_STANDARD_API','actual_provider_charges_usd',null,
    'discount_note','Complimentary tokens, negotiated discounts, and provider billing adjustments are not available from generation responses.',
    'revenue_mode','STRIPE_TEST','actual_live_revenue_usd',null);
  return result;
end;$$;

-- Serialize short reservations, not HTTP calls. A lost response leaves a conservative
-- hold through midnight UTC. One claim per provider/request, including fallback.
create table public.image_provider_holds (
  request_id uuid not null references public.image_generation_requests(request_id) on delete cascade,
  provider_key text not null references public.image_provider_settings(provider_key),
  usage_date date not null, reserved_usd numeric(12,6) not null, reserved_neurons numeric(14,2) not null,
  primary key (request_id,provider_key)
);
create index image_hold_day on public.image_provider_holds(provider_key,usage_date);
alter table public.image_provider_holds enable row level security;
revoke all on public.image_provider_holds from public,anon,authenticated;

create or replace function public.reserve_image_provider_attempt(
 p_request_id uuid,p_provider text,p_model text,p_mode text,p_usd numeric,p_neurons numeric,p_fallback boolean
) returns boolean language plpgsql security definer set search_path='' as $$
declare
 cfg public.image_provider_settings; policy public.image_provider_settings; used public.image_provider_daily_usage;
 today date:=(clock_timestamp() at time zone 'utc')::date; pending record;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED';end if;
 select * into policy from public.image_provider_settings where provider_key='policy' for share;
 select * into cfg from public.image_provider_settings where provider_key=p_provider for update;
 if not found or p_mode is null or p_fallback is null or not cfg.enabled or cfg.model_key is distinct from p_model or policy.selection_mode is distinct from p_mode
   or p_provider not in ('openai','cloudflare') or p_usd is null or p_usd<0 or p_neurons is null or p_neurons<0
   or (p_provider='openai' and p_usd<0.08) or (p_mode='openai_only' and p_provider<>'openai')
   or (p_fallback and (p_mode<>'free_first' or p_provider<>'openai' or not policy.allow_paid_fallback
    or not cfg.allow_paid_fallback or cfg.daily_spend_limit_usd is null))
 then return false;end if;
 select * into used from public.image_provider_daily_usage where provider_key=p_provider and usage_date=today;
 select count(*) requests,coalesce(sum(reserved_usd),0) usd,coalesce(sum(reserved_neurons),0) neurons
 into pending from public.image_provider_holds where provider_key=p_provider and usage_date=today;
 if coalesce(used.request_count,0)+pending.requests>=cfg.daily_request_limit
    or coalesce(used.estimated_neurons,0)+pending.neurons+p_neurons>cfg.daily_neuron_limit
    or (p_provider='cloudflare' and cfg.daily_neuron_limit is null)
    or (p_provider='openai' and cfg.daily_spend_limit_usd is not null and
       (coalesce(used.unpriced_success_count,0)>0 or coalesce(used.estimated_cost_usd,0)+pending.usd+p_usd>cfg.daily_spend_limit_usd))
    or exists(select 1 from public.image_provider_events where provider_key=p_provider
      and created_at >= (today::timestamp at time zone 'utc') and outcome='quota_exhausted')
 then return false; end if;
 if exists(select 1 from public.image_provider_events where request_id=p_request_id and provider_key=p_provider)
    or not exists(select 1 from public.image_generation_requests where request_id=p_request_id and status='processing')
 then return false;end if;
 insert into public.image_provider_holds values(p_request_id,p_provider,today,p_usd,p_neurons)
 on conflict do nothing;
 return found;
end;$$;
revoke all on function public.reserve_image_provider_attempt(uuid,text,text,text,numeric,numeric,boolean) from public,anon,authenticated;
grant execute on function public.reserve_image_provider_attempt(uuid,text,text,text,numeric,numeric,boolean) to service_role;

create or replace function public.settle_image_provider_hold() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 delete from public.image_provider_holds where request_id=new.request_id and provider_key=new.provider_key;
 return new;
end;$$;
revoke all on function public.settle_image_provider_hold() from public,anon,authenticated;
create trigger settle_image_provider_hold after insert on public.image_provider_events
 for each row execute function public.settle_image_provider_hold();
