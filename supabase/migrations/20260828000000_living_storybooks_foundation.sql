-- Disabled-by-default foundation for optional premium narration and Living Storybooks.
-- No provider call, purchase, or generation is enabled by this migration.

create table public.premium_media_settings (
  id boolean primary key default true check (id),
  narration_enabled boolean not null default false,
  living_storybooks_enabled boolean not null default false,
  paid_video_generation_enabled boolean not null default false,
  public_demo_enabled boolean not null default false,
  narration_provider text,
  narration_model text,
  video_provider text,
  video_model text,
  supported_page_counts integer[] not null default array[6,10,15,24,30],
  minimum_clip_seconds integer not null default 5 check (minimum_clip_seconds between 3 and 30),
  maximum_clip_seconds integer not null default 10 check (maximum_clip_seconds between 3 and 30),
  narration_price_cents jsonb not null default '{}'::jsonb,
  living_price_cents jsonb not null default '{}'::jsonb,
  monthly_spend_limit_cents integer check (monthly_spend_limit_cents is null or monthly_spend_limit_cents >= 0),
  max_concurrent_jobs integer not null default 1 check (max_concurrent_jobs between 1 and 20),
  retry_limit integer not null default 2 check (retry_limit between 0 and 5),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  check (minimum_clip_seconds <= maximum_clip_seconds)
);
insert into public.premium_media_settings(id) values(true) on conflict do nothing;
alter table public.premium_media_settings enable row level security;
revoke all on public.premium_media_settings from public,anon,authenticated;

create table public.premium_provider_allowlist (
  provider_key text primary key,
  media_kind text not null check (media_kind in ('narration','video')),
  enabled boolean not null default false,
  model_key text,
  estimated_unit_cost_cents numeric(12,4),
  pricing_unit text,
  pricing_verified_at timestamptz,
  official_pricing_url text,
  commercial_terms_reviewed boolean not null default false,
  child_privacy_reviewed boolean not null default false,
  data_retention_reviewed boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.premium_provider_allowlist enable row level security;
revoke all on public.premium_provider_allowlist from public,anon,authenticated;

create table public.premium_voice_presets (
  voice_key text primary key,
  provider_key text not null references public.premium_provider_allowlist(provider_key) on delete restrict,
  display_name text not null,
  provider_voice_id text not null,
  language_code text not null default 'en-US',
  sample_path text,
  enabled boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.premium_voice_presets enable row level security;
revoke all on public.premium_voice_presets from public,anon,authenticated;

create table public.premium_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  story_id uuid not null,
  purchase_kind text not null check (purchase_kind in ('narration','living_storybook')),
  status text not null default 'pending' check (status in ('pending','paid','fulfilled','failed','refunded','disputed','canceled')),
  page_count integer not null check (page_count between 1 and 30),
  amount_cents integer not null check (amount_cents >= 0),
  estimated_provider_cost_cents integer not null check (estimated_provider_cost_cents >= 0),
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text unique,
  stripe_charge_id text unique,
  idempotency_key uuid not null unique,
  paid_at timestamptz,
  fulfilled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint premium_purchase_story_owner_fk foreign key (story_id,user_id)
    references public.stories(id,user_id) on delete restrict
);
alter table public.premium_purchases enable row level security;
revoke all on public.premium_purchases from public,anon,authenticated;
grant select on public.premium_purchases to authenticated;
create policy "Owners read premium purchases" on public.premium_purchases for select to authenticated
using ((select auth.uid())=user_id or public.is_admin());

create table public.premium_books (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null unique,
  user_id uuid not null,
  purchase_id uuid not null references public.premium_purchases(id) on delete restrict,
  status text not null default 'queued' check (status in ('queued','generating','partial','ready','failed','canceled','access_revoked')),
  voice_key text references public.premium_voice_presets(voice_key) on delete restrict,
  completed_pages integer not null default 0 check (completed_pages >= 0),
  total_pages integer not null check (total_pages between 1 and 30),
  official_demo_approved boolean not null default false,
  official_demo_published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint premium_book_story_owner_fk foreign key (story_id,user_id)
    references public.stories(id,user_id) on delete restrict
);
alter table public.premium_books enable row level security;
revoke all on public.premium_books from public,anon,authenticated;
grant select on public.premium_books to authenticated;
create policy "Owners read premium books" on public.premium_books for select to authenticated
using ((select auth.uid())=user_id or public.is_admin());

create table public.premium_page_media (
  id uuid primary key default gen_random_uuid(),
  premium_book_id uuid not null references public.premium_books(id) on delete cascade,
  story_page_id uuid not null references public.story_pages(id) on delete restrict,
  media_kind text not null check (media_kind in ('narration','video','music','sound_effect')),
  status text not null default 'pending' check (status in ('pending','generating','ready','failed','canceled')),
  storage_path text,
  poster_path text,
  duration_ms integer check (duration_ms is null or duration_ms > 0),
  timing_metadata jsonb not null default '[]'::jsonb,
  provider_key text,
  model_key text,
  provider_asset_id text,
  estimated_cost_cents numeric(12,4),
  actual_cost_cents numeric(12,4),
  failure_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(premium_book_id,story_page_id,media_kind),
  check (storage_path is null or storage_path !~ '^(https?:|data:)')
);
alter table public.premium_page_media enable row level security;
revoke all on public.premium_page_media from public,anon,authenticated;
grant select on public.premium_page_media to authenticated;
create policy "Owners read premium page media" on public.premium_page_media for select to authenticated
using (exists(select 1 from public.premium_books b where b.id=premium_book_id and ((select auth.uid())=b.user_id or public.is_admin())));

create table public.premium_generation_jobs (
  id uuid primary key default gen_random_uuid(),
  premium_book_id uuid not null references public.premium_books(id) on delete cascade,
  story_page_id uuid references public.story_pages(id) on delete restrict,
  media_kind text not null check (media_kind in ('narration','video','music','sound_effect')),
  status text not null default 'queued' check (status in ('queued','running','provider_pending','completed','failed','canceled')),
  idempotency_key uuid not null unique,
  provider_key text,
  model_key text,
  provider_job_id text unique,
  callback_event_id text unique,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  max_attempts integer not null default 2 check (max_attempts between 1 and 6),
  estimated_cost_cents numeric(12,4),
  actual_cost_cents numeric(12,4),
  requested_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  canceled_at timestamptz,
  last_error_code text,
  lease_expires_at timestamptz,
  unique(premium_book_id,story_page_id,media_kind)
);
create index premium_generation_queue_idx on public.premium_generation_jobs(status,requested_at)
where status in ('queued','running','provider_pending');
alter table public.premium_generation_jobs enable row level security;
revoke all on public.premium_generation_jobs from public,anon,authenticated;
grant select on public.premium_generation_jobs to authenticated;
create policy "Owners read premium jobs" on public.premium_generation_jobs for select to authenticated
using (exists(select 1 from public.premium_books b where b.id=premium_book_id and ((select auth.uid())=b.user_id or public.is_admin())));

create or replace function public.get_premium_media_settings()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'narration_enabled',s.narration_enabled,
  'living_storybooks_enabled',s.living_storybooks_enabled,
  'supported_page_counts',s.supported_page_counts,
  'minimum_clip_seconds',s.minimum_clip_seconds,
  'maximum_clip_seconds',s.maximum_clip_seconds,
  'narration_price_cents',case when s.narration_enabled then s.narration_price_cents else '{}'::jsonb end,
  'living_price_cents',case when s.living_storybooks_enabled then s.living_price_cents else '{}'::jsonb end
 ) from public.premium_media_settings s where s.id=true;
$$;

create or replace function public.admin_get_premium_media_settings()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED';end if;
 return jsonb_build_object(
  'settings',(select to_jsonb(s) from public.premium_media_settings s where s.id=true),
  'providers',(select coalesce(jsonb_agg(to_jsonb(p) order by p.media_kind,p.provider_key),'[]'::jsonb) from public.premium_provider_allowlist p),
  'voices',(select coalesce(jsonb_agg(to_jsonb(v) order by v.display_name),'[]'::jsonb) from public.premium_voice_presets v),
  'jobs',(select coalesce(jsonb_agg(to_jsonb(j) order by j.requested_at desc),'[]'::jsonb) from (select * from public.premium_generation_jobs order by requested_at desc limit 50) j)
 );
end;$$;

create or replace function public.admin_update_premium_media_settings(p_changes jsonb,p_reason text)
returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=auth.uid();
begin
 if not exists(select 1 from public.profiles p where p.id=v_actor and p.role='owner') then raise exception 'OWNER_REQUIRED';end if;
 if p_reason is null or char_length(btrim(p_reason))<3 then raise exception 'REASON_REQUIRED';end if;
 update public.premium_media_settings set
  narration_enabled=coalesce((p_changes->>'narration_enabled')::boolean,narration_enabled),
  living_storybooks_enabled=coalesce((p_changes->>'living_storybooks_enabled')::boolean,living_storybooks_enabled),
  paid_video_generation_enabled=coalesce((p_changes->>'paid_video_generation_enabled')::boolean,paid_video_generation_enabled),
  public_demo_enabled=coalesce((p_changes->>'public_demo_enabled')::boolean,public_demo_enabled),
  minimum_clip_seconds=coalesce((p_changes->>'minimum_clip_seconds')::integer,minimum_clip_seconds),
  maximum_clip_seconds=coalesce((p_changes->>'maximum_clip_seconds')::integer,maximum_clip_seconds),
  max_concurrent_jobs=coalesce((p_changes->>'max_concurrent_jobs')::integer,max_concurrent_jobs),
  retry_limit=coalesce((p_changes->>'retry_limit')::integer,retry_limit),
  updated_at=now(),updated_by=v_actor where id=true;
 insert into public.admin_audit_log(actor_id,action,details)
 values(v_actor,'premium_media_settings_updated',jsonb_build_object('changes',p_changes,'reason',btrim(p_reason)));
end;$$;

revoke all on function public.get_premium_media_settings(),public.admin_get_premium_media_settings(),public.admin_update_premium_media_settings(jsonb,text) from public,anon,authenticated;
grant execute on function public.get_premium_media_settings() to anon,authenticated;
grant execute on function public.admin_get_premium_media_settings(),public.admin_update_premium_media_settings(jsonb,text) to authenticated;
grant all on public.premium_media_settings,public.premium_provider_allowlist,public.premium_voice_presets,public.premium_purchases,public.premium_books,public.premium_page_media,public.premium_generation_jobs to service_role;
