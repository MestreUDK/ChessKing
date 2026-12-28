begin;
set local role service_role;
do $$
declare a uuid:='00000000-0000-4000-8000-000000000001';b uuid:='00000000-0000-4000-8000-000000000002';g uuid:='00000000-0000-4000-8000-000000000003';s uuid:='00000000-0000-4000-8000-000000000050';cop uuid:='00000000-0000-4000-8000-000000000051';x jsonb;y jsonb;inv uuid:='00000000-0000-4000-8000-000000000052';
begin
 perform public.ck_live_create(a,s,'individual','{}','{"events":[{"name":"Original"}]}');
 perform public.ck_live_create(a,cop,'individual','{"import":"test"}','{"events":[{"name":"Copia"}]}');
 perform public.ck_live_v2_invites(a,s,'create',inv,repeat('d',64),'Árbitro');
 perform public.ck_live_v2_join(g,repeat('d',64));
 x:=public.ck_live_v6_archive(a,s,true);
 if x->>'archivedAt' is null then raise exception 'archive missing';end if;
 y:=public.ck_live_v6_archive(a,s,true);if x is distinct from y then raise exception 'archive not idempotent';end if;
 begin perform public.ck_live_v6_archive(b,s,false);raise exception 'cross owner archive';exception when insufficient_privilege then null;end;
 begin perform public.ck_live_v6_archive(g,s,false);raise exception 'guest archive';exception when insufficient_privilege then null;end;
 if exists(select 1 from jsonb_array_elements(public.ck_live_v6_list(b)) e where e->>'id'=s::text) then raise exception 'owner leak';end if;
 if not exists(select 1 from jsonb_array_elements(public.ck_live_v6_list(a)) e where e->>'id'=s::text and e->>'archivedAt' is not null) then raise exception 'archive list missing';end if;
 if not exists(select 1 from jsonb_array_elements(public.ck_live_v6_list(g)) e where e->>'id'=s::text and not(e ? 'archivedAt')) then raise exception 'guest membership changed';end if;
 x:=public.ck_live_read_for_owner(a,s);if x->'payload' is distinct from '{"events":[{"name":"Original"}]}'::jsonb or x->>'revision' is distinct from '0' then raise exception 'archive mutated data';end if;
 perform public.ck_live_v6_archive(a,s,false);
 if not exists(select 1 from jsonb_array_elements(public.ck_live_v6_list(a)) e where e->>'id'=s::text and e->>'archivedAt' is null) then raise exception 'restore missing';end if;
 begin perform public.ck_live_create(a,cop,'individual','{"import":"different"}','{}');raise exception 'overwrote copy';exception when unique_violation then null;end;
end $$;
rollback;
select 'OK — arquivo reversível, isolamento e cópias não destrutivas' as resultado;
