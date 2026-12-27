-- Isolated fixture DB only. Requires the local auth.uid()/auth.role() test doubles.
do $$begin if current_user <> 'rehearsal' or inet_server_addr() <> '127.0.0.1'::inet then raise exception 'LOCAL_ONLY'; end if; end;$$;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000003');
insert into public.profiles select id,case right(id::text,1) when '3' then 'owner' else 'user' end from auth.users;
set local smoke.actor='00000000-0000-0000-0000-000000000001';
set local role authenticated;
do $$
declare v uuid; msg text:='The editor worked well but the preview was very slow.';
begin
 begin perform public.admin_platform_reviews();raise exception 'customer can read queue';exception when others then if sqlerrm<>'ADMIN_REQUIRED' then raise;end if;end;
 assert not has_table_privilege('anon','public.platform_reviews','select');
 assert not has_table_privilege('authenticated','public.platform_reviews','update');
 assert not has_function_privilege('anon','public.save_platform_review(text,integer,text,text,boolean,boolean,boolean,integer)','execute');
 assert not has_function_privilege('authenticated','public.review_verified(uuid)','execute');
 assert public.public_platform_reviews()->>'total'='0';
 begin perform public.save_platform_review('Mint Owl',1,'Too slow',msg,false,true,true,0);raise exception 'adult bypass';exception when others then if sqlerrm not like '%REQUIRED' then raise;end if;end;
 begin perform public.save_platform_review('Mint Owl',1,'Too slow',msg,true,true,false,0);raise exception 'consent bypass';exception when others then if sqlerrm not like '%REQUIRED' then raise;end if;end;
 begin perform public.save_platform_review('Mint Owl',1,'Too slow','Email me at author@example.com for details',true,true,true,0);raise exception 'PII accepted';exception when others then if sqlerrm<>'REVIEW_PRIVACY' then raise;end if;end;
 begin perform public.save_platform_review('Mint Owl',1,'Too slow','My daughter Ava loved the bright pictures.',true,true,true,0);raise exception 'name accepted';exception when others then if sqlerrm<>'REVIEW_PRIVACY' then raise;end if;end;
 perform public.save_platform_review('Mint Owl',1,'Too slow',msg,true,true,true,0);
 v:=(public.my_platform_review()->>'id')::uuid;
 assert v is not null and public.public_platform_reviews()->>'total'='0';
 begin perform public.save_platform_review('Mint Owl',5,'Repeated',msg,true,true,true,0);raise exception 'duplicate';exception when others then if sqlerrm<>'REVIEW_CHANGED' then raise;end if;end;
 begin perform public.moderate_platform_review(v,1,'publish','checked');raise exception 'privilege bypass';exception when others then if sqlerrm<>'ADMIN_REQUIRED' then raise;end if;end;
 perform set_config('smoke.actor','00000000-0000-0000-0000-000000000002',true);
 assert public.my_platform_review() is null;
 begin perform public.delete_platform_review(v);raise exception 'cross deletion';exception when others then if sqlerrm<>'REVIEW_UNAVAILABLE' then raise;end if;end;
 perform public.save_platform_review('Sunny Wren',5,'Excellent','The illustrations look vivid in my copy.',true,true,true,0);
 perform set_config('smoke.actor','00000000-0000-0000-0000-000000000003',true);
 assert public.admin_platform_reviews()->>'pending'='2';
 perform public.moderate_platform_review(v,1,'publish','checked');
 perform public.moderate_platform_review((public.admin_platform_reviews()->'items'->0->>'id')::uuid,1,'publish','checked');
 assert (public.public_platform_reviews()->>'average')::numeric=3;
 assert (public.public_platform_reviews()->'items'->0) ? 'verified';
 assert not (public.public_platform_reviews()::text ~ 'author_id|user_id|charge_id|history|reporter|invoice_id|customer_id|@');
 perform set_config('smoke.actor','00000000-0000-0000-0000-000000000002',true);
 perform public.report_platform_review(v,'privacy',2);
 perform public.report_platform_review(v,'privacy',2);
 perform set_config('smoke.actor','00000000-0000-0000-0000-000000000003',true);
 assert public.admin_platform_reviews('reported')->>'reported'='1';
 perform public.moderate_platform_review(v,2,'hide','privacy');
 assert public.public_platform_reviews()->>'total'='1';
 perform public.moderate_platform_review(v,3,'restore','checked');
 assert public.public_platform_reviews()->>'total'='2';
 perform set_config('smoke.actor','00000000-0000-0000-0000-000000000001',true);
 perform public.save_platform_review('Mint Owl',2,'Updated',msg,true,true,true,4);
 assert public.public_platform_reviews()->>'total'='1';
 assert public.my_platform_review()->>'status'='pending';
 perform public.delete_platform_review(v);
 assert public.my_platform_review() is null;
end;$$;
reset role;
-- Test the disclosure against actual cascades in this isolated fixture.
do $$begin
 assert not exists(select 1 from public.platform_review_history h left join public.platform_reviews r on r.id=h.review_id where r.id is null);
 assert not exists(select 1 from public.platform_review_reports p left join public.platform_reviews r on r.id=p.review_id where r.id is null);
 assert exists(select 1 from public.platform_review_throttle where actor=auth.uid());
end;$$;
-- Review access is narrower than legacy is_admin. No global role grants.
set local smoke.actor='00000000-0000-0000-0000-000000000002';
do $$declare staff text;v uuid;begin
 select id into v from public.platform_reviews limit 1;
 foreach staff in array array['user','tester','support','moderator','admin'] loop
   update public.profiles set role=staff where id=auth.uid();
   set local role authenticated;
   begin perform public.admin_platform_reviews();raise exception 'queue leaked';exception when others then if sqlerrm<>'ADMIN_REQUIRED' then raise;end if;end;
   begin perform public.moderate_platform_review(v,1,'publish','checked');raise exception 'publish exposed';exception when others then if sqlerrm<>'ADMIN_REQUIRED' then raise;end if;end;
   reset role;
 end loop;
 update public.profiles set role='user' where id=auth.uid();
end;$$;
insert into public.purchased_credit_grants values(auth.uid(),'test','active',499,'cs_test_isolated','pi_test','ch_test');
do $$begin
 assert not public.review_verified(auth.uid());
 update public.billing_runtime_environment set stripe_mode='live';
 assert not public.review_verified(auth.uid());
 insert into public.purchased_credit_grants values(auth.uid(),'live','active',299,'cs_live_isolated','pi_live','ch_live');
 assert public.review_verified(auth.uid());
 assert exists(select 1 from public.purchased_credit_grants where user_id=auth.uid() and status='active' and gross_amount_cents=299);
 insert into public.stripe_payment_risk_events values('ch_live','pi_live');
 assert not public.review_verified(auth.uid());
 update public.purchased_credit_grants set status='refunded' where stripe_mode='live';
 insert into public.stripe_customers values(auth.uid(),'cus_demo','live');
 insert into public.platform_review_receipts(invoice_id,customer_id,charge_id,user_id) values('in_demo','cus_demo','ch_paid',auth.uid());
 assert public.review_verified(auth.uid());
 update public.profiles set role='tester' where id=auth.uid();
 assert not public.review_verified(auth.uid());
 delete from auth.users where id=auth.uid();
 assert public.public_platform_reviews()->>'total'='0';
 assert not exists(select 1 from public.platform_review_receipts where user_id=auth.uid());
 assert not exists(select 1 from public.platform_review_throttle where actor=auth.uid());
 assert not exists(select 1 from public.platform_review_reports where reporter=auth.uid());
end;$$;
select 'Review lifecycle, ratings, RLS, reporting, reversal and deletion passed' as result;
