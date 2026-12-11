-- Align all internal estimates with standard synchronous API pricing, preserve
-- unknown actual billing as NULL, and separate complete/incomplete book samples.

insert into public.ai_provider_pricing
  (provider,model,image_size,image_quality,text_input_usd_per_million,
   cached_text_input_usd_per_million,image_input_usd_per_million,
   cached_image_input_usd_per_million,image_output_usd_per_million,
   currency,config_version,effective_from,source_url,verified_at)
values
  ('openai','gpt-image-2','1024x1024','medium',5,1.25,8,2,30,
   'USD','official-standard-2026-12-10','2026-12-03T00:00:00Z',
   'https://developers.openai.com/api/docs/pricing',now())
on conflict (provider,model,image_size,image_quality,effective_from)
do update set text_input_usd_per_million=excluded.text_input_usd_per_million,
 cached_text_input_usd_per_million=excluded.cached_text_input_usd_per_million,
 image_input_usd_per_million=excluded.image_input_usd_per_million,
 cached_image_input_usd_per_million=excluded.cached_image_input_usd_per_million,
 image_output_usd_per_million=excluded.image_output_usd_per_million,
 source_url=excluded.source_url,verified_at=excluded.verified_at,
 config_version=excluded.config_version,updated_at=now();

alter table public.image_provider_daily_usage
  add column unpriced_success_count integer not null default 0
    check(unpriced_success_count>=0);

alter table public.image_generation_requests
  add column output_path text;
alter table public.image_generation_requests
  add constraint image_generation_output_path_canonical_check
  check(output_path is null or output_path like user_id::text||'/%');

create or replace function public.record_image_provider_event(
  p_request_id uuid,p_provider_key text,p_model_key text,p_outcome text,
  p_estimated_cost_usd numeric default null,p_estimated_neurons numeric default 0,p_failure_reason text default null
) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if auth.role()<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
  insert into public.image_provider_events(request_id,provider_key,model_key,outcome,estimated_cost_usd,estimated_neurons,failure_reason)
  values(p_request_id,p_provider_key,p_model_key,p_outcome,p_estimated_cost_usd,p_estimated_neurons,left(p_failure_reason,200));
  insert into public.image_provider_daily_usage(provider_key,usage_date,request_count,success_count,failure_count,unpriced_success_count,estimated_cost_usd,estimated_neurons)
  values(p_provider_key,(now() at time zone 'utc')::date,1,(p_outcome='success')::integer,(p_outcome<>'success')::integer,
    (p_outcome='success' and p_estimated_cost_usd is null)::integer,
    case when p_outcome='success' then coalesce(p_estimated_cost_usd,0) else 0 end,
    case when p_outcome='success' then coalesce(p_estimated_neurons,0) else 0 end)
  on conflict(provider_key,usage_date) do update set request_count=image_provider_daily_usage.request_count+1,
    success_count=image_provider_daily_usage.success_count+excluded.success_count,
    failure_count=image_provider_daily_usage.failure_count+excluded.failure_count,
    unpriced_success_count=image_provider_daily_usage.unpriced_success_count+excluded.unpriced_success_count,
    estimated_cost_usd=image_provider_daily_usage.estimated_cost_usd+excluded.estimated_cost_usd,
    estimated_neurons=image_provider_daily_usage.estimated_neurons+excluded.estimated_neurons,updated_at=now();
end; $$;

revoke all on function public.record_image_provider_event(uuid,text,text,text,numeric,numeric,text) from public,anon,authenticated;
grant execute on function public.record_image_provider_event(uuid,text,text,text,numeric,numeric,text) to service_role;
grant execute on function public.estimate_ai_usage_cost_detailed(text,timestamptz,bigint,bigint,bigint,bigint,bigint,bigint,integer,text,text) to service_role;

create or replace function public.reconcile_admin_ai_test_cost(p_request_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_cost numeric;
begin
  if auth.role()<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
  select e.estimated_cost_usd into v_cost
  from public.ai_usage_cost_estimates e where e.request_id=p_request_id and e.success;
  if found and v_cost is not null then
    update public.admin_ai_test_usage
    set estimated_cost_cents=ceil(v_cost*100)
    where request_id=p_request_id and status in('reserved','consumed');
  end if;
end;$$;
revoke all on function public.reconcile_admin_ai_test_cost(uuid) from public,anon,authenticated;
grant execute on function public.reconcile_admin_ai_test_cost(uuid) to service_role;

create or replace function public.get_admin_ai_economics(p_range text default '30d')
returns jsonb language plpgsql security definer set search_path='' stable as $$
declare result jsonb;v_start timestamptz;prices_complete boolean;story_stats jsonb;guarded_plans jsonb;pricing_rows jsonb;
begin
  result:=public.get_admin_ai_economics_base(p_range);
  v_start:=case p_range when '7d' then now()-interval '7 days' when '30d' then now()-interval '30 days' when 'month' then date_trunc('month',now()) when 'all' then '-infinity'::timestamptz else null end;
  if v_start is null then raise exception 'RANGE_INVALID';end if;

  select exists(select 1 from public.ai_provider_pricing p where p.provider='openai' and p.model='gpt-5.6-sol' and p.input_usd_per_million is not null and p.output_usd_per_million is not null and p.cached_input_usd_per_million is not null)
    and exists(select 1 from public.ai_provider_pricing p where p.provider='openai' and p.model='gpt-image-2' and p.image_size='1024x1024' and p.image_quality='medium' and p.text_input_usd_per_million is not null and p.image_input_usd_per_million is not null and p.image_output_usd_per_million is not null)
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

revoke all on function public.get_admin_ai_economics(text) from public,anon,authenticated;
grant execute on function public.get_admin_ai_economics(text) to authenticated;

comment on function public.get_admin_ai_economics(text) is 'Admin-only standard API cost estimates. Actual provider charges and live revenue stay NULL unless supplied by an authoritative billing source.';
