-- Isolated fixture DB only. No real accounts or requests.
do $$begin if current_user <> 'rehearsal' or inet_server_addr() <> '127.0.0.1'::inet then raise exception 'LOCAL_ONLY';end if;end;$$;
set local smoke.actor='00000000-0000-0000-0000-000000000001';
set local role authenticated;
do $$begin
 begin perform public.admin_update_image_provider_setting('openai',true,100,'gpt-image-2',null,false,1,1,null,'offline');
 raise exception 'non-owner wrote';exception when others then if sqlerrm<>'OWNER_REQUIRED' then raise;end if;end;
end;$$;
set local smoke.actor='00000000-0000-0000-0000-000000000003';
do $$declare m text;begin
 assert exists(select 1 from jsonb_array_elements(public.admin_get_image_provider_settings()->'settings') item
   where item->>'provider_key'='openai' and item->>'model_key'='gpt-image-2' and item->>'updated_by' is null);
 foreach m in array array['gpt-image-2.6-flare','gpt-image-2','gpt-image-2.6-sunburst'] loop
 perform public.admin_update_image_provider_setting('openai',true,100,m,null,true,1,0.10,null,'local check');
 assert exists(select 1 from jsonb_array_elements(public.admin_get_image_provider_settings()->'settings') item
   where item->>'provider_key'='openai' and item->>'model_key'=m and item->>'daily_request_limit'='1');
 end loop;
 begin perform public.admin_update_image_provider_setting('openai',true,100,'unknown',null,false,1,1,null,'offline');
 raise exception 'bad model';exception when others then if sqlerrm<>'VALIDATION' then raise;end if;end;
 begin perform public.admin_update_image_provider_setting('openai',true,100,'gpt-image-2',null,true,1,null,null,'offline');
 raise exception 'uncapped fallback';exception when others then if sqlerrm<>'FALLBACK_SPEND_CAP_REQUIRED' then raise;end if;end;
 perform public.admin_update_image_provider_setting('policy',true,1,null,'free_first',true,null,null,null,'test only');
 assert not has_function_privilege('authenticated','public.reserve_image_provider_attempt(uuid,text,text,text,numeric,numeric,boolean)','execute');
end;$$;
reset role;
set local smoke.role='service_role';
insert into public.image_generation_requests(request_id,user_id,operation) select gen_random_uuid(),auth.uid(),'generate-page-image' from generate_series(1,2);
do $$declare a uuid; b uuid; m text:='gpt-image-2.6-sunburst';begin
 select request_id into a from public.image_generation_requests limit 1;
 select request_id into b from public.image_generation_requests where request_id<>a limit 1;
 assert not public.reserve_image_provider_attempt(a,'openai','gpt-image-2','free_first',0.08,0,true);
 assert public.reserve_image_provider_attempt(a,'openai',m,'free_first',0.08,0,true);
 assert not public.reserve_image_provider_attempt(a,'openai',m,'free_first',0.08,0,true);
 assert not public.reserve_image_provider_attempt(b,'openai',m,'free_first',0.08,0,true);
 perform public.record_image_provider_event(a,'openai',m,'success',0.052752,0,null);
 assert not exists(select 1 from public.image_provider_holds where request_id=a);
 assert not public.reserve_image_provider_attempt(b,'openai',m,'free_first',0.08,0,true);
 update public.image_provider_settings set daily_request_limit=10 where provider_key='openai';
 assert not public.reserve_image_provider_attempt(b,'openai',m,'free_first',0.08,0,true);
 update public.image_provider_settings set daily_spend_limit_usd=0.15 where provider_key='openai';
 assert not public.reserve_image_provider_attempt(a,'openai',m,'free_first',0.08,0,true);
 assert public.reserve_image_provider_attempt(b,'openai',m,'free_first',0.08,0,true);
 assert public.estimate_ai_usage_cost_detailed(m,clock_timestamp(),1242,1449,218,1024,0,1449,1,'1024x1024','medium')=0.052752;
 assert public.estimate_ai_usage_cost_detailed('gpt-image-2.6-flare',clock_timestamp(),195,1449,195,0,0,1449,1,'1024x1024','medium')=0.044445;
end;$$;
select 'Owner RPC, round trips, fallback caps, holds and pricing passed' as result;
