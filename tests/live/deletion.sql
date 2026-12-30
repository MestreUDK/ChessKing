begin;
set local role service_role;
do $$
declare a uuid:='00000000-0000-4000-8000-000000000001';b uuid:='00000000-0000-4000-8000-000000000002';g uuid:='00000000-0000-4000-8000-000000000003';s uuid:='00000000-0000-4000-8000-000000000090';other uuid:='00000000-0000-4000-8000-000000000091';inv uuid:='00000000-0000-4000-8000-000000000092';x jsonb;
begin
 perform public.ck_live_create(a,s,'individual','{}','{"events":[{"name":"Excluir"}]}');
 perform public.ck_live_create(a,other,'individual','{}','{"events":[{"name":"Preservar"}]}');
 perform public.ck_live_v2_invites(a,s,'create',inv,repeat('e',64),'Árbitro');
 perform public.ck_live_v2_join(g,repeat('e',64));
 begin perform public.ck_live_v9_delete(a,s,0);raise exception 'deleted active';exception when invalid_parameter_value then null;end;
 perform public.ck_live_v6_archive(a,s,true);
 begin perform public.ck_live_v9_delete(b,s,0);raise exception 'cross owner delete';exception when insufficient_privilege then null;end;
 begin perform public.ck_live_v9_delete(g,s,0);raise exception 'guest delete';exception when insufficient_privilege then null;end;
 begin perform public.ck_live_v9_delete(a,s,1);raise exception 'stale delete';exception when serialization_failure then null;end;
 x:=public.ck_live_v9_delete(a,s,0);
 if x->>'deleted' is distinct from 'true' then raise exception 'delete not acknowledged';end if;
 if exists(select 1 from jsonb_array_elements(public.ck_live_v6_list(a)) e where e->>'id'=s::text) then raise exception 'owner still sees deleted';end if;
 if exists(select 1 from jsonb_array_elements(public.ck_live_v6_list(g)) e where e->>'id'=s::text) then raise exception 'guest still sees deleted';end if;
 if not exists(select 1 from jsonb_array_elements(public.ck_live_v6_list(a)) e where e->>'id'=other::text) then raise exception 'other tournament deleted';end if;
 begin perform public.ck_live_read_for_owner(a,s);raise exception 'deleted readable';exception when insufficient_privilege then null;end;
end $$;
rollback;
