-- CI only. Synthetic data.
begin;
set local role service_role;
do $$
declare a uuid:='00000000-0000-4000-8000-000000000001'; b uuid:='00000000-0000-4000-8000-000000000002'; g uuid:='00000000-0000-4000-8000-000000000003'; s uuid:='00000000-0000-4000-8000-000000000030'; i uuid:='00000000-0000-4000-8000-000000000031'; j uuid:='00000000-0000-4000-8000-000000000032'; x jsonb;
begin
 perform public.ck_live_create(a,s,'individual','{}','{}');
 perform public.ck_live_v2_invites(a,s,'create',i,repeat('a',64),'Original');
 perform public.ck_live_v2_join(g,repeat('a',64));
 perform public.ck_live_v2_join(g,repeat('a',64));
 begin perform public.ck_live_v2_join(b,repeat('a',64));raise exception 'reuse by other actor';exception when insufficient_privilege then null;end;
 perform public.ck_live_v2_invites(a,s,'create',j,repeat('b',64),'Novo');
 x:=public.ck_live_v2_join(g,repeat('b',64));
 if x->>'id' is distinct from s::text then raise exception 'replacement failed';end if;
 x:=public.ck_live_v2_member_read(g,s);if x->>'memberName' is distinct from 'Novo' then raise exception 'wrong member';end if;
 begin perform public.ck_live_v2_join(g,repeat('a',64));raise exception 'old token restored';exception when insufficient_privilege then null;end;
 perform public.ck_live_v2_invites(a,s,'revoke',i);
 perform public.ck_live_v2_member_read(g,s);
 perform public.ck_live_v2_invites(a,s,'revoke',j);
 begin perform public.ck_live_v2_member_read(g,s);raise exception 'revoked member read';exception when insufficient_privilege then null;end;
end $$;
rollback;
select 'OK — convite substituto, posse e revogação' as resultado;
