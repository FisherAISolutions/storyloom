-- Private sources only. Even the author uses a restricted RPC, never table DML.
create table public.platform_reviews (
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null unique references auth.users(id) on delete cascade,
 alias text not null check (alias ~ '^(Amber|Blue|Coral|Golden|Green|Indigo|Lilac|Mint|Silver|Sunny|Violet|Wild) (Badger|Bear|Finch|Fox|Hare|Heron|Lynx|Owl|Otter|Panda|Robin|Wren)$'),
 rating smallint not null check (rating between 1 and 5),
 title text not null check (char_length(btrim(title)) between 3 and 80),
 body text not null check (char_length(btrim(body)) between 20 and 1000),
 consented_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','published','rejected','hidden')),
 revision integer not null default 1,
 published_at timestamptz,
 updated_at timestamptz not null default now(),
 check ((status='published')=(published_at is not null))
);
create index platform_review_order on public.platform_reviews(published_at desc,id) where status='published';
create table public.platform_review_reports (
 review_id uuid not null references public.platform_reviews(id) on delete cascade,
 reporter uuid not null references auth.users(id) on delete cascade,
 reason text not null, created_at timestamptz not null default now(),
 primary key(review_id,reporter)
);
create index platform_review_report_time on public.platform_review_reports(reporter,created_at);
create table public.platform_review_history (
 id bigint generated always as identity primary key,
 review_id uuid not null references public.platform_reviews(id) on delete cascade,
 actor uuid references auth.users(id) on delete set null,
 action text not null, reason text not null, revision integer not null,
 created_at timestamptz not null default now()
);
create index platform_review_history_lookup on public.platform_review_history(review_id,id);
-- Keep throttling independent of review deletion. No content or IP addresses.
create table public.platform_review_throttle (
 actor uuid primary key references auth.users(id) on delete cascade,
 window_start timestamptz not null, attempts int not null
);
-- Only the signature-validated live invoice handler can supply this evidence.
create table public.platform_review_receipts (
 invoice_id text primary key, customer_id text not null, charge_id text not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 recorded_at timestamptz not null default now()
);
create index platform_review_receipt_user on public.platform_review_receipts(user_id);
alter table public.platform_reviews enable row level security;
alter table public.platform_review_reports enable row level security;
alter table public.platform_review_history enable row level security;
alter table public.platform_review_throttle enable row level security;
alter table public.platform_review_receipts enable row level security;
revoke all on public.platform_reviews,public.platform_review_reports,public.platform_review_history,
 public.platform_review_throttle,public.platform_review_receipts from public,anon,authenticated;
grant insert,select(invoice_id) on public.platform_review_receipts to service_role;
-- No direct-write policy, including for moderators. Read policies are defense in depth.
create policy review_owner_read on public.platform_reviews for select to authenticated using(author_id=(select auth.uid()));
create policy review_staff_history on public.platform_review_history for select to authenticated using(exists(select 1 from public.profiles where id=(select auth.uid()) and role='owner'));

create or replace function public.review_verified(p_actor uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.billing_runtime_environment where id and stripe_mode='live')
 and exists(select 1 from public.profiles where id=p_actor and role='user')
 and exists(
  select 1 from (
    select stripe_charge_id charge,stripe_payment_intent_id intent from public.purchased_credit_grants
    where user_id=p_actor and stripe_mode='live' and status='active' and gross_amount_cents>0
      and left(stripe_checkout_session_id,8)='cs_live_' and stripe_payment_intent_id ~ '^pi_[[:alnum:]]+$'
    union all
    select stripe_charge_id,stripe_payment_intent_id from public.marketplace_purchases
    where buyer_user_id=p_actor and status='active' and gross_amount_cents>0
      and left(stripe_checkout_session_id,8)='cs_live_' and stripe_payment_intent_id ~ '^pi_[[:alnum:]]+$'
    union all
    select r.charge_id,null::text from public.platform_review_receipts r
    join public.stripe_customers c on c.user_id=r.user_id and c.stripe_customer_id=r.customer_id and c.stripe_mode='live'
    where r.user_id=p_actor and r.charge_id ~ '^ch_[[:alnum:]]+$'
  ) evidence where not exists(select 1 from public.stripe_payment_risk_events risk
    where risk.stripe_payment_intent_id=evidence.intent or risk.stripe_charge_id=evidence.charge)
 );
$$;
revoke all on function public.review_verified(uuid) from public,anon,authenticated;

create or replace function public.public_platform_reviews(p_page integer default 0)
returns jsonb language sql stable security definer set search_path='' as $$
 with visible as (select id,alias,rating,title,body,published_at,author_id,revision from public.platform_reviews where status='published'),
 batch as (select * from visible order by published_at desc,id limit 6 offset greatest(0,least(coalesce(p_page,0),1000000))*6)
 select jsonb_build_object('total',(select count(*) from visible),'average',(select round(avg(rating),2) from visible),
 'items',coalesce((select jsonb_agg(jsonb_build_object('id',id,'alias',alias,'rating',rating,'title',title,'body',body,
 'published_at',published_at,'revision',revision,'verified',public.review_verified(author_id)) order by published_at desc,id) from batch),'[]'::jsonb));
$$;
revoke all on function public.public_platform_reviews(integer) from public;
grant execute on function public.public_platform_reviews(integer) to anon,authenticated;

create or replace function public.my_platform_review()
returns jsonb language sql stable security definer set search_path='' as $$
 select (select jsonb_build_object('id',id,'alias',alias,'title',title,'body',body,'rating',rating,'status',status,
 'revision',revision,'verified',public.review_verified(author_id)) from public.platform_reviews where author_id=auth.uid());
$$;

create or replace function public.save_platform_review(p_alias text,p_rating integer,p_title text,p_body text,
 p_adult boolean,p_genuine boolean,p_consent boolean,p_revision integer)
returns void language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=auth.uid(); prior public.platform_reviews; writes integer; rid uuid;
begin
 if actor_id is null or not exists(select 1 from public.profiles p join auth.users u on u.id=p.id where p.id=actor_id and u.is_anonymous is false) then raise exception 'AUTH_REQUIRED';end if;
 if p_adult is not true or p_genuine is not true or p_consent is not true then raise exception 'CONFIRM_REQUIRED';end if;
 if p_revision is null or p_rating is null or p_rating not between 1 and 5 or char_length(btrim(coalesce(p_title,''))) not between 3 and 80
   or char_length(btrim(coalesce(p_body,''))) not between 20 and 1000 or p_alias is null then raise exception 'REVIEW_INVALID';end if;
 -- Text only. Automated screening is supplemental to mandatory human review.
 if (p_title||' '||p_body) ~ '(\m([Mm]y|[Oo]ur) (son|daughter|child|kid|baby|niece|nephew|grandchild|student|granddaughter|grandson)[ ,]+[[:upper:]][[:alpha:]]+|\m[A-Z][[:alpha:]]+[, ]+(aged?|[0-9]{1,2}[ -]year))'
   or (p_title||' '||replace(replace(p_body,chr(10),' '),chr(13),' ')) ~* '(@|https?:|www\.|[[:alnum:]]\.[[:alpha:]]{2,}\M|[[:digit:]]([ ()+.-]*[[:digit:]]){5}|<|>|[[:cntrl:]]|(\m(my |our )?(son|daughter|child|kid|baby|niece|nephew|grandchild|student)([ ’''s]+)(name|named|called|is named)\M))'
   or p_title ~ '^[[:space:]]*$' or p_body ~ '^[[:space:]]*$'
 then raise exception 'REVIEW_PRIVACY';end if;
 insert into public.platform_review_throttle as t(actor,window_start,attempts) values(actor_id,now(),1)
 on conflict(actor) do update set attempts=case when t.window_start<=now()-interval '1 hour' then 1 else t.attempts+1 end,
 window_start=case when t.window_start<=now()-interval '1 hour' then now() else t.window_start end returning attempts into writes;
 if writes>5 then raise exception 'REVIEW_LIMIT';end if;
 select * into prior from public.platform_reviews where author_id=actor_id for update;
 if coalesce(prior.revision,0) is distinct from p_revision then raise exception 'REVIEW_CHANGED'; end if;
 if prior.id is null then
   insert into public.platform_reviews(author_id,alias,rating,title,body) values(actor_id,p_alias,p_rating,trim(p_title),trim(p_body)) returning id into rid;
 else
   update public.platform_reviews set alias=p_alias,rating=p_rating,title=trim(p_title),body=trim(p_body),status='pending',
     published_at=null,updated_at=now(),consented_at=now(),revision=revision+1 where id=prior.id returning id into rid;
   delete from public.platform_review_reports where review_id=rid;
 end if;
 insert into public.platform_review_history(review_id,actor,action,reason,revision)
 values(rid,actor_id,case when prior.id is null then 'submitted' else 'edited' end,'awaiting review',p_revision+1);
end;$$;

create or replace function public.delete_platform_review(p_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 delete from public.platform_reviews where id=p_id and author_id=auth.uid();
 if not found then raise exception 'REVIEW_UNAVAILABLE';end if;
end;$$;

create or replace function public.report_platform_review(p_id uuid,p_reason text,p_revision integer)
returns void language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=auth.uid();
begin
 if actor_id is null or not exists(select 1 from auth.users where id=actor_id and is_anonymous is false) or p_reason is null or p_reason not in ('spam','harassment','fraud','inappropriate','privacy') then raise exception 'VALIDATION';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor_id::text,22));
 if (select count(*) from public.platform_review_reports where reporter=actor_id and created_at>now()-interval '1 hour')>=5 then raise exception 'REVIEW_LIMIT';end if;
 perform 1 from public.platform_reviews where id=p_id and status='published' and author_id<>actor_id and revision=p_revision for update;
 if not found then raise exception 'REVIEW_UNAVAILABLE';end if;
 insert into public.platform_review_reports(review_id,reporter,reason) values(p_id,actor_id,p_reason) on conflict do nothing;
end;$$;

create or replace function public.admin_platform_reviews(p_status text default 'pending',p_search text default '',p_page int default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and role='owner') then raise exception 'ADMIN_REQUIRED';end if;
 if char_length(p_search)>80 or p_status not in ('all','pending','published','reported','hidden','rejected') then raise exception 'VALIDATION';end if;
 with entries as (
   select r.*,array(select reason from public.platform_review_reports where review_id=r.id) reports
   from public.platform_reviews r
 ), filtered as (
   select * from entries where (p_status='all' or status=p_status or (p_status='reported' and cardinality(reports)>0))
    and strpos(lower(alias||' '||title||' '||body),lower(coalesce(trim(p_search),'')))>0
 ), batch as (
   select * from filtered order by case when p_status='pending' then updated_at end asc,updated_at desc,id limit 15 offset greatest(0,least(p_page,1000000))*15
 )
 select jsonb_build_object('total',count(*),'average',round(avg(rating),2),'pending',count(*) filter(where status='pending'),
   'published',count(*) filter(where status='published'),'reported',count(*) filter(where cardinality(reports)>0),
   'distribution',array(select (select count(*) from entries where rating=n) from generate_series(1,5) n),
   'matches',(select count(*) from filtered),
   'items',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'alias',b.alias,'title',b.title,'body',b.body,'status',b.status,
     'rating',b.rating,'revision',b.revision,'updated_at',b.updated_at,'reports',b.reports,'own',b.author_id=auth.uid(),
     'verified',public.review_verified(b.author_id),'history',(select jsonb_agg(jsonb_build_object('action',h.action,'reason',h.reason,
      'at',h.created_at,'revision',h.revision) order by h.id desc) from public.platform_review_history h where h.review_id=b.id))
     order by case when p_status='pending' then b.updated_at end asc,b.updated_at desc,b.id) from batch b),'[]'::jsonb))
 into result from entries;
 return result;
end;$$;

create or replace function public.moderate_platform_review(p_id uuid,p_revision int,p_action text,p_reason text)
returns void language plpgsql security definer set search_path='' as $$
declare r public.platform_reviews; next_status text;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and role='owner') then raise exception 'ADMIN_REQUIRED';end if;
 select * into r from public.platform_reviews where id=p_id for update;
 if not found or r.author_id=auth.uid() or r.revision is distinct from p_revision then raise exception 'REVIEW_CHANGED';end if;
 next_status:=case
   when p_action='publish' and r.status='pending' then 'published'
   when p_action='restore' and r.status in ('hidden','rejected') then 'published'
   when p_action='dismiss' and r.status='published' and exists(select 1 from public.platform_review_reports where review_id=r.id) then 'published'
   when p_action='hide' and r.status='published' then 'hidden'
   when p_action='reject' and r.status='pending' then 'rejected' end;
 if next_status is null or p_reason is null or
   (next_status='published' and p_reason<>'checked') or
   (next_status<>'published' and p_reason not in ('spam','harassment','fraud','inappropriate','privacy'))
 then raise exception 'VALIDATION';end if;
 insert into public.platform_review_history(review_id,actor,action,reason,revision) values(r.id,auth.uid(),p_action,p_reason,r.revision);
 update public.platform_reviews set status=next_status, revision=revision+1, updated_at=now(),
   published_at=case when next_status='published' then coalesce(published_at,now()) end where id=r.id;
 delete from public.platform_review_reports where review_id=r.id;
end;$$;

revoke all on function public.my_platform_review(),public.save_platform_review(text,integer,text,text,boolean,boolean,boolean,integer),
 public.delete_platform_review(uuid),public.report_platform_review(uuid,text,integer),public.admin_platform_reviews(text,text,int),
 public.moderate_platform_review(uuid,int,text,text) from public,anon,authenticated;
grant execute on function public.my_platform_review(),public.save_platform_review(text,integer,text,text,boolean,boolean,boolean,integer),
 public.delete_platform_review(uuid),public.report_platform_review(uuid,text,integer),public.admin_platform_reviews(text,text,int),
 public.moderate_platform_review(uuid,int,text,text) to authenticated;
