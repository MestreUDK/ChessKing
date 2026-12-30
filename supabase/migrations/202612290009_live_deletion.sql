-- Opt-in permanent deletion of one archived tournament; never mass-delete.
begin;
create function public.ck_live_v9_delete(p_actor uuid,p_session uuid,p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s chessking_live.sessions;
begin
 perform chessking_live.require_permanent(p_actor);
 select * into s from chessking_live.sessions where id=p_session and owner_id=p_actor for update;
 if not found then raise exception 'Sessão indisponível' using errcode='42501';end if;
 if s.archived_at is null then raise exception 'Arquive antes de excluir' using errcode='22023';end if;
 if p_revision is null or s.revision is distinct from p_revision then raise exception 'Revisão desatualizada' using errcode='40001';end if;
 -- All tournament-specific dependents use ON DELETE CASCADE. Registry remains.
 delete from chessking_live.sessions where id=s.id;
 return jsonb_build_object('id',s.id,'deleted',true);
end $$;
create function public.ck_live_v9_status() returns jsonb language sql immutable security invoker set search_path='' as $$
 select '{"protocol":1,"schema":9,"phase":"deletion","collaboration":true,"display":true,"backup":true,"arbitration":true,"registry":true,"deletion":true}'::jsonb
$$;
revoke all on function public.ck_live_v9_delete(uuid,uuid,bigint),public.ck_live_v9_status() from public,anon,authenticated,service_role;
grant execute on function public.ck_live_v9_delete(uuid,uuid,bigint) to service_role;
grant execute on function public.ck_live_v9_status() to anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
