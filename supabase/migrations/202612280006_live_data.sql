-- ChessKing Live 3.8: non-destructive catalog retention; no existing rows removed.
begin;
alter table chessking_live.sessions add column archived_at timestamptz;
create function public.ck_live_v6_archive(p_actor uuid,p_session uuid,p_archived boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s chessking_live.sessions;
begin
 perform chessking_live.require_permanent(p_actor);
 if p_archived is null then raise exception 'Estado inválido' using errcode='22023';end if;
 update chessking_live.sessions set archived_at=case when p_archived then coalesce(archived_at,now()) else null end
 where id=p_session and owner_id=p_actor returning * into s;
 if not found then raise exception 'Sessão indisponível' using errcode='42501';end if;
 return jsonb_build_object('id',s.id,'archivedAt',s.archived_at);
end $$;
-- Reuse the existing membership/ownership filter, adding metadata for owners only.
create function public.ck_live_v6_list(p_actor uuid)
returns jsonb language sql security definer set search_path='' as $$
 select coalesce(jsonb_agg(e.item || case when e.item->>'role'='admin' then jsonb_build_object('archivedAt',s.archived_at) else '{}'::jsonb end order by e.ord),'[]'::jsonb)
 from jsonb_array_elements(public.ck_live_v2_list(p_actor)) with ordinality as e(item,ord)
 join chessking_live.sessions s on s.id=(e.item->>'id')::uuid
$$;
create function public.ck_live_v6_status() returns jsonb language sql immutable security invoker set search_path='' as $$
 select '{"protocol":1,"schema":6,"phase":"data","collaboration":true,"display":true,"backup":true}'::jsonb
$$;
revoke all on function public.ck_live_v6_archive(uuid,uuid,boolean),public.ck_live_v6_list(uuid),public.ck_live_v6_status() from public,anon,authenticated,service_role;
grant execute on function public.ck_live_v6_archive(uuid,uuid,boolean),public.ck_live_v6_list(uuid) to service_role;
grant execute on function public.ck_live_v6_status() to anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
