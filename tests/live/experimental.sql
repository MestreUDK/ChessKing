-- CI ONLY; simulated Auth users from bootstrap.sql.
begin;
set local role service_role;
do $$
declare a uuid:='00000000-0000-4000-8000-000000000001'; b uuid:='00000000-0000-4000-8000-000000000002'; g uuid:='00000000-0000-4000-8000-000000000003'; s uuid:='00000000-0000-4000-8000-000000000010'; i uuid:='00000000-0000-4000-8000-000000000011'; x jsonb;
begin
 x:=public.ck_live_create(a,s,'individual','{}','{}');
 begin perform public.ck_live_v2_invites(b,s,'create',i,repeat('a',64),'B');raise exception 'foreign invite';exception when insufficient_privilege then null;end;
 x:=public.ck_live_v2_invites(a,s,'create',i,repeat('a',64),'Árbitro');
 if x#>>'{0,name}' is distinct from 'Árbitro' or x#>'{0,digest}' is not null then raise exception 'invite projection';end if;
 begin perform public.ck_live_v2_member_read(g,s);raise exception 'uninvited read';exception when insufficient_privilege then null;end;
 x:=public.ck_live_v2_join(g,repeat('a',64));
 if x->>'role' is distinct from 'arbiter' then raise exception 'join';end if;
 perform public.ck_live_v2_join(g,repeat('a',64));
 begin perform public.ck_live_v2_join(b,repeat('a',64));raise exception 'invite reused';exception when insufficient_privilege then null;end;
 if jsonb_array_length(public.ck_live_v2_list(g))<>1 then raise exception 'member list';end if;
 begin perform public.ck_live_v2_member_commit(g,s,0,repeat('a',32),'{"type":"generate"}','{}');raise exception 'unauthorized command';exception when invalid_parameter_value then null;end;
 x:=public.ck_live_v2_member_commit(g,s,0,repeat('a',32),'{"type":"result"}','{"test":true}');
 if x->>'revision' is distinct from '1' then raise exception 'commit';end if;
 x:=public.ck_live_v2_member_commit(g,s,0,repeat('a',32),'{"type":"result"}');
 if x#>>'{operation,replayed}' is distinct from 'true' then raise exception 'replay';end if;
 begin perform public.ck_live_v2_member_commit(g,s,0,repeat('b',32),'{"type":"result"}','{}');raise exception 'stale';exception when serialization_failure then null;end;
 perform public.ck_live_v2_invites(a,s,'revoke',i);
 begin perform public.ck_live_v2_member_read(g,s);raise exception 'revoked read';exception when insufficient_privilege then null;end;
 begin perform public.ck_live_v2_member_commit(g,s,0,repeat('a',32),'{"type":"result"}');raise exception 'revoked replay';exception when insufficient_privilege then null;end;
 if public.ck_live_v2_list(g) is distinct from '[]'::jsonb then raise exception 'revoked list';end if;
end $$;
reset role;
set local role authenticated;
do $$ begin
 begin perform public.ck_live_v2_list('00000000-0000-4000-8000-000000000001'); raise exception 'direct service RPC';exception when insufficient_privilege then null;end;
end $$;
rollback;
select 'OK — convites, revogação e comandos de árbitros' as resultado;
