-- Launch-readiness corrections: provider-reported usage detail and effective-dated pricing.
-- Referral reward execution is exposed only through the service-role RPC and the
-- separately authenticated referral-rewards-runner Edge Function.

alter table public.ai_usage
  add column input_text_tokens bigint check (input_text_tokens is null or input_text_tokens >= 0),
  add column input_image_tokens bigint check (input_image_tokens is null or input_image_tokens >= 0),
  add column cached_input_tokens bigint check (cached_input_tokens is null or cached_input_tokens >= 0),
  add column image_output_tokens bigint check (image_output_tokens is null or image_output_tokens >= 0);

alter table public.ai_provider_pricing
  add column effective_to timestamptz,
  add column source_url text,
  add column verified_at timestamptz,
  add constraint ai_provider_pricing_effective_range_check
    check (effective_to is null or effective_to > effective_from);

-- Official Standard-tier prices verified 2026-11-27. This does not change the
-- configured application model. The successor row is available only when usage
-- actually reports that model ID.
insert into public.ai_provider_pricing
  (provider,model,input_usd_per_million,output_usd_per_million,currency,config_version,effective_from,effective_to,source_url,verified_at)
values
  ('openai','gpt-5.6-sol',4,20,'USD','official-2026-11-27','2026-08-01T00:00:00Z','2026-12-01T00:00:00Z','https://developers.openai.com/api/docs/pricing',now()),
  ('openai','gpt-6.2-sol',2,10,'USD','official-2026-11-27','2026-11-27T00:00:00Z',null,'https://developers.openai.com/api/docs/models/gpt-6.2-sol',now())
on conflict (provider,model,image_size,image_quality,effective_from)
do update set input_usd_per_million=excluded.input_usd_per_million,
 output_usd_per_million=excluded.output_usd_per_million,effective_to=excluded.effective_to,
 source_url=excluded.source_url,verified_at=excluded.verified_at,config_version=excluded.config_version,updated_at=now();

create or replace function public.estimate_ai_usage_cost(
  p_model text,p_created_at timestamptz,p_input_tokens bigint,p_output_tokens bigint,
  p_image_count integer,p_image_size text,p_image_quality text
)
returns numeric language plpgsql stable security definer set search_path='' as $$
declare p public.ai_provider_pricing%rowtype; total numeric:=0; measurable boolean:=false;
begin
  select * into p from public.ai_provider_pricing c
  where c.model=p_model and c.effective_from<=p_created_at
    and (c.effective_to is null or p_created_at<c.effective_to)
    and (c.image_size is null or c.image_size is not distinct from p_image_size)
    and (c.image_quality is null or c.image_quality is not distinct from p_image_quality)
  order by (c.image_size is not null) desc,c.effective_from desc limit 1;
  if not found then return null; end if;
  if coalesce(p_input_tokens,0)>0 then if p.input_usd_per_million is null then return null;end if;total:=total+(p_input_tokens::numeric/1000000)*p.input_usd_per_million;measurable:=true;end if;
  if coalesce(p_output_tokens,0)>0 then if p.output_usd_per_million is null then return null;end if;total:=total+(p_output_tokens::numeric/1000000)*p.output_usd_per_million;measurable:=true;end if;
  if coalesce(p_image_count,0)>0 then if p.image_usd_per_unit is null then return null;end if;total:=total+p_image_count*p.image_usd_per_unit;measurable:=true;end if;
  return case when measurable then total else null end;
end;$$;

revoke all on function public.estimate_ai_usage_cost(text,timestamptz,bigint,bigint,integer,text,text) from public,anon,authenticated;

comment on column public.ai_usage.input_text_tokens is 'Provider-reported text input tokens only; NULL when unavailable.';
comment on column public.ai_usage.input_image_tokens is 'Provider-reported image input tokens only; NULL when unavailable.';
comment on column public.ai_usage.cached_input_tokens is 'Provider-reported cached input tokens only; NULL when unavailable.';
comment on column public.ai_usage.image_output_tokens is 'Provider-reported image output tokens only; NULL when unavailable.';
