begin;
set local role service_role;
do $$
declare a uuid:='00000000-0000-4000-8000-000000000001'; b uuid:='00000000-0000-4000-8000-000000000002'; g uuid:='00000000-0000-4000-8000-000000000003'; s uuid:='00000000-0000-4000-8000-000000000040'; x jsonb;
begin
 perform public.ck_live_create(a,s,'individual','{}','{}');
 x:=public.ck_live_v5_display_manage(a,s,'status');if x->>'enabled' is distinct from 'false' then raise exception 'public by default';end if;
 begin perform public.ck_live_v5_display_read(repeat('a',64));raise exception 'read without share';exception when insufficient_privilege then null;end;
 begin perform public.ck_live_v5_display_manage(b,s,'create',repeat('a',64));raise exception 'other owner';exception when insufficient_privilege then null;end;
 begin perform public.ck_live_v5_display_manage(g,s,'create',repeat('a',64));raise exception 'guest owner';exception when insufficient_privilege then null;end;
 x:=public.ck_live_v5_display_manage(a,s,'create',repeat('a',64));if x->>'enabled' is distinct from 'true' or x ? 'digest' then raise exception 'share status';end if;
 x:=public.ck_live_v5_display_read(repeat('a',64));if x->>'id' is distinct from s::text then raise exception 'wrong session';end if;
 x:=public.ck_live_v5_display_read(repeat('a',64),0);if x->>'unchanged' is distinct from 'true' or x ? 'payload' then raise exception 'unchanged payload';end if;
 perform public.ck_live_v5_display_manage(a,s,'create',repeat('b',64));
 begin perform public.ck_live_v5_display_read(repeat('a',64),0);raise exception 'old token accepted';exception when insufficient_privilege then null;end;
 perform public.ck_live_v5_display_manage(a,s,'revoke');
 begin perform public.ck_live_v5_display_read(repeat('b',64),0);raise exception 'revoked token accepted';exception when insufficient_privilege then null;end;
 perform public.ck_live_v5_display_manage(a,s,'create',repeat('c',64));
end $$;
reset role;
update chessking_live.display_links set expires_at=now()-interval '1 second' where digest=repeat('c',64);
set local role service_role;
do $$ begin
 begin perform public.ck_live_v5_display_read(repeat('c',64),0);raise exception 'expired token accepted';exception when insufficient_privilege then null;end;
end $$;
rollback;
select 'OK — Display privado por padrão, rotação, revogação e expiração' as resultado;
