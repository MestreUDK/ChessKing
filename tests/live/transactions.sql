-- ONLY ephemeral CI PostgreSQL, after bootstrap and migration.
begin;
set local role anon;
do $$ begin
 if public.ck_live_status()->>'phase' <> 'foundation' then raise exception 'status'; end if;
 begin perform public.ck_live_list(); raise exception 'anon read'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$ begin
 if public.ck_live_list()<>'[]'::jsonb then raise exception 'unexpected sessions'; end if;
 begin perform public.ck_live_create('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000010','individual','{}','{}'); raise exception 'client create'; exception when insufficient_privilege then null; end;
 begin perform public.ck_live_commit('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000010',0,repeat('a',32),'{"type":"generate"}','{}'); raise exception 'client commit'; exception when insufficient_privilege then null; end;
 begin perform count(*) from chessking_live.sessions; raise exception 'direct read'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
do $$
declare actor uuid:='00000000-0000-4000-8000-000000000001'; other uuid:='00000000-0000-4000-8000-000000000002';
 guest uuid:='00000000-0000-4000-8000-000000000003'; sid uuid:='00000000-0000-4000-8000-000000000010'; res jsonb;
begin
 begin perform public.ck_live_create(guest,sid,'individual','{}','{}'); raise exception 'guest create'; exception when insufficient_privilege then null; end;
 res:=public.ck_live_create(actor,sid,'individual','{"name":"T"}','{"initial":true}');
 if res->>'replayed'<>'false' or res->>'revision'<>'0' then raise exception 'create'; end if;
 res:=public.ck_live_create(actor,sid,'individual','{"name":"T"}','{"initial":false}');
 if res->>'replayed'<>'true' or res->'payload'<>'{"initial":true}'::jsonb then raise exception 'recreate'; end if;
 begin perform public.ck_live_create(actor,sid,'individual','{"name":"other"}','{}'); raise exception 'creation reuse'; exception when unique_violation then null; end;
 begin perform public.ck_live_create(other,sid,'individual','{"name":"T"}','{}'); raise exception 'foreign create'; exception when insufficient_privilege then null; end;
 if public.ck_live_receipt(actor,sid,0,repeat('a',32),'{"type":"generate"}') is not null then raise exception 'phantom receipt'; end if;
 res:=public.ck_live_commit(actor,sid,0,repeat('a',32),'{"type":"generate"}','{"round":1}');
 if res->>'revision'<>'1' or res#>>'{operation,replayed}'<>'false' then raise exception 'commit'; end if;
 begin perform public.ck_live_commit(other,sid,1,repeat('b',32),'{"type":"result"}','{}'); raise exception 'foreign commit'; exception when insufficient_privilege then null; end;
 begin perform public.ck_live_commit(actor,sid,0,repeat('b',32),'{"type":"result"}','{}'); raise exception 'stale commit'; exception when serialization_failure then null; end;
 begin perform public.ck_live_commit(actor,sid,0,repeat('a',32),'{"type":"result"}','{}'); raise exception 'receipt reuse'; exception when unique_violation then null; end;
 begin perform public.ck_live_commit(actor,sid,1,repeat('b',32),'{"type":"result"}',to_jsonb(repeat('x',2097153))); raise exception 'oversized payload'; exception when check_violation then null; end;
 res:=public.ck_live_commit(actor,sid,1,repeat('b',32),'{"type":"result"}','{"round":1,"done":true}');
 if res->>'revision'<>'2' then raise exception 'rollback after rejected payload'; end if;
 res:=public.ck_live_receipt(actor,sid,0,repeat('a',32),'{"type":"generate"}');
 if res->>'revision'<>'2' or res#>>'{operation,appliedRevision}'<>'1' or res#>>'{operation,replayed}'<>'true' then raise exception 'receipt replay'; end if;
 res:=public.ck_live_commit(actor,sid,0,repeat('a',32),'{"type":"generate"}','{"mustNotOverwrite":true}');
 if res->'payload'<>'{"round":1,"done":true}'::jsonb then raise exception 'replay overwrote'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$ begin
 if jsonb_array_length(public.ck_live_list())<>1 or public.ck_live_read('00000000-0000-4000-8000-000000000010')->>'revision'<>'2' then raise exception 'owner read'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if public.ck_live_list()<>'[]'::jsonb then raise exception 'foreign list'; end if;
 begin perform public.ck_live_read('00000000-0000-4000-8000-000000000010'); raise exception 'foreign read'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin perform public.ck_live_list(); raise exception 'guest list'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from chessking_live.receipts)<>2 then raise exception 'receipt count'; end if;
end $$;
rollback;
select 'OK — isolamento, revisões e recibos testados' as resultado;
