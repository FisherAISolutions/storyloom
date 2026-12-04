-- Price provider-reported token modalities without treating unknown costs as zero.
-- Prices are effective-dated and sourced from OpenAI's official pricing pages.

alter table public.ai_provider_pricing
  add column cached_input_usd_per_million numeric(18,8)
    check (cached_input_usd_per_million is null or cached_input_usd_per_million >= 0),
  add column text_input_usd_per_million numeric(18,8)
    check (text_input_usd_per_million is null or text_input_usd_per_million >= 0),
  add column cached_text_input_usd_per_million numeric(18,8)
    check (cached_text_input_usd_per_million is null or cached_text_input_usd_per_million >= 0),
  add column image_input_usd_per_million numeric(18,8)
    check (image_input_usd_per_million is null or image_input_usd_per_million >= 0),
  add column cached_image_input_usd_per_million numeric(18,8)
    check (cached_image_input_usd_per_million is null or cached_image_input_usd_per_million >= 0),
  add column image_output_usd_per_million numeric(18,8)
    check (image_output_usd_per_million is null or image_output_usd_per_million >= 0);

insert into public.ai_provider_pricing
  (provider,model,input_usd_per_million,cached_input_usd_per_million,
   output_usd_per_million,currency,config_version,effective_from,source_url,verified_at)
values
  ('openai','gpt-5.6-sol',5,0.5,30,'USD','official-2026-12-03',
   '2026-12-01T00:00:00Z','https://developers.openai.com/api/docs/models/gpt-5.6-sol',now())
on conflict (provider,model,image_size,image_quality,effective_from)
do update set input_usd_per_million=excluded.input_usd_per_million,
 cached_input_usd_per_million=excluded.cached_input_usd_per_million,
 output_usd_per_million=excluded.output_usd_per_million,
 source_url=excluded.source_url,verified_at=excluded.verified_at,
 config_version=excluded.config_version,updated_at=now();

insert into public.ai_provider_pricing
  (provider,model,image_size,image_quality,text_input_usd_per_million,
   cached_text_input_usd_per_million,image_input_usd_per_million,
   cached_image_input_usd_per_million,image_output_usd_per_million,
   currency,config_version,effective_from,source_url,verified_at)
values
  ('openai','gpt-image-2','1024x1024','medium',2.5,0.625,4,1,15,
   'USD','official-2026-12-03','2026-12-03T00:00:00Z',
   'https://developers.openai.com/api/docs/pricing',now())
on conflict (provider,model,image_size,image_quality,effective_from)
do update set text_input_usd_per_million=excluded.text_input_usd_per_million,
 cached_text_input_usd_per_million=excluded.cached_text_input_usd_per_million,
 image_input_usd_per_million=excluded.image_input_usd_per_million,
 cached_image_input_usd_per_million=excluded.cached_image_input_usd_per_million,
 image_output_usd_per_million=excluded.image_output_usd_per_million,
 source_url=excluded.source_url,verified_at=excluded.verified_at,
 config_version=excluded.config_version,updated_at=now();

create or replace function public.estimate_ai_usage_cost_detailed(
  p_model text,p_created_at timestamptz,p_input_tokens bigint,p_output_tokens bigint,
  p_input_text_tokens bigint,p_input_image_tokens bigint,p_cached_input_tokens bigint,
  p_image_output_tokens bigint,p_image_count integer,p_image_size text,p_image_quality text
)
returns numeric language plpgsql stable security definer set search_path='' as $$
declare
  p public.ai_provider_pricing%rowtype;
  total numeric:=0;
  measurable boolean:=false;
  noncached bigint;
begin
  select * into p from public.ai_provider_pricing c
  where c.provider='openai' and c.model=p_model and c.effective_from<=p_created_at
    and (c.effective_to is null or p_created_at<c.effective_to)
    and (c.image_size is null or c.image_size is not distinct from p_image_size)
    and (c.image_quality is null or c.image_quality is not distinct from p_image_quality)
  order by (c.image_size is not null) desc,c.effective_from desc limit 1;
  if not found then return null; end if;

  if coalesce(p_image_count,0)>0 then
    -- Direct Images API calls do not receive cached-input pricing. If a future
    -- provider response reports an undifferentiated cached total, fail closed.
    if coalesce(p_cached_input_tokens,0)>0 then return null; end if;
    if p_input_text_tokens is null or p_input_image_tokens is null or p_image_output_tokens is null then return null; end if;
    if p_input_text_tokens>0 then
      if p.text_input_usd_per_million is null then return null; end if;
      total:=total+(p_input_text_tokens::numeric/1000000)*p.text_input_usd_per_million;
      measurable:=true;
    end if;
    if p_input_image_tokens>0 then
      if p.image_input_usd_per_million is null then return null; end if;
      total:=total+(p_input_image_tokens::numeric/1000000)*p.image_input_usd_per_million;
      measurable:=true;
    end if;
    if p_image_output_tokens>0 then
      if p.image_output_usd_per_million is null then return null; end if;
      total:=total+(p_image_output_tokens::numeric/1000000)*p.image_output_usd_per_million;
      measurable:=true;
    end if;
  else
    noncached:=greatest(coalesce(p_input_tokens,0)-coalesce(p_cached_input_tokens,0),0);
    if noncached>0 then
      if p.input_usd_per_million is null then return null; end if;
      total:=total+(noncached::numeric/1000000)*p.input_usd_per_million;
      measurable:=true;
    end if;
    if coalesce(p_cached_input_tokens,0)>0 then
      if p.cached_input_usd_per_million is null then return null; end if;
      total:=total+(p_cached_input_tokens::numeric/1000000)*p.cached_input_usd_per_million;
      measurable:=true;
    end if;
    if coalesce(p_output_tokens,0)>0 then
      if p.output_usd_per_million is null then return null; end if;
      total:=total+(p_output_tokens::numeric/1000000)*p.output_usd_per_million;
      measurable:=true;
    end if;
  end if;
  return case when measurable then total else null end;
end;$$;

revoke all on function public.estimate_ai_usage_cost_detailed(text,timestamptz,bigint,bigint,bigint,bigint,bigint,bigint,integer,text,text)
  from public,anon,authenticated;

create or replace view public.ai_usage_cost_estimates with (security_invoker=true) as
select
  u.id,u.user_id,u.operation,u.story_id,u.model,u.success,u.input_tokens,
  u.output_tokens,u.image_count,u.created_at,u.request_id,u.reservation_id,
  u.parent_request_id,u.resource_id,u.generation_kind,u.page_count,u.image_size,
  u.image_quality,u.entitlement_bucket,u.entitlement_amount,u.plan_key,u.failure_stage,
  public.estimate_ai_usage_cost_detailed(
    u.model,u.created_at,u.input_tokens,u.output_tokens,u.input_text_tokens,
    u.input_image_tokens,u.cached_input_tokens,u.image_output_tokens,
    u.image_count,u.image_size,u.image_quality
  ) estimated_cost_usd,
  u.input_text_tokens,u.input_image_tokens,u.cached_input_tokens,u.image_output_tokens
from public.ai_usage u;

revoke all on public.ai_usage_cost_estimates from public,anon,authenticated;

comment on function public.estimate_ai_usage_cost_detailed(text,timestamptz,bigint,bigint,bigint,bigint,bigint,bigint,integer,text,text)
  is 'Estimates provider cost from reported modality tokens and effective-dated official rates; returns NULL when any required usage or price is unavailable.';
