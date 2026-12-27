-- CI only. Synthetic records, no production data.
begin;
set local role service_role;
do $$
declare a uuid:='00000000-0000-4000-8000-000000000001'; g uuid:='00000000-0000-4000-8000-000000000003'; s uuid:='00000000-0000-4000-8000-000000000020'; i uuid:='00000000-0000-4000-8000-000000000021'; x jsonb;
 c1 jsonb:='{"type":"result","round":1,"game":0,"result":"1-0"}'; c2 jsonb:='{"type":"result","round":1,"game":1,"result":"0-1"}';
begin
 perform public.ck_live_create(a,s,'individual','{}','{}');
 perform public.ck_live_v2_invites(a,s,'create',i,repeat('b',64),'Teste');
 perform public.ck_live_v2_join(g,repeat('b',64));
 x:=public.ck_live_v3_result(a,s,'admin',0,repeat('a',32),c1,0,'{}');
 if x->>'revision' <> '1' then raise exception 'first commit';end if;
 x:=public.ck_live_v3_result(g,s,'arbiter',0,repeat('b',32),c2);
 if x->>'revision' <> '1' or x ? 'operation' then raise exception 'probe';end if;
 x:=public.ck_live_v3_result(g,s,'arbiter',0,repeat('b',32),c2,1,'{}');
 if x->>'revision' <> '2' then raise exception 'independent game';end if;
 x:=public.ck_live_v3_result(g,s,'arbiter',0,repeat('b',32),c2);
 if x#>>'{operation,replayed}' <> 'true' then raise exception 'replay';end if;
 begin perform public.ck_live_v3_result(a,s,'admin',0,repeat('c',32),c1,2,'{}');raise exception 'same game';exception when serialization_failure then null;end;
 perform public.ck_live_commit(a,s,2,repeat('d',32),'{"type":"review"}','{}');
 begin perform public.ck_live_v3_result(a,s,'admin',2,repeat('e',32),c1,3,'{}');raise exception 'structural conflict';exception when serialization_failure then null;end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 if (select revision from public.ck_live_signal where session_id='00000000-0000-4000-8000-000000000020') is distinct from 3::bigint then raise exception 'member signal';end if;
 begin update public.ck_live_signal set revision=99;raise exception 'write allowed';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin if exists(select 1 from public.ck_live_signal) then raise exception 'foreign signal';end if;end $$;
reset role;
set local role service_role;
select public.ck_live_v2_invites('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000020','revoke','00000000-0000-4000-8000-000000000021');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin if exists(select 1 from public.ck_live_signal) then raise exception 'revoked signal';end if;end $$;
rollback;
select 'OK — sincronização e concorrência por partida' as resultado;
