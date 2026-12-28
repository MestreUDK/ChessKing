-- ChessKing Live 3.7: private, optional, revocable read-only display links.
begin;
create table chessking_live.display_links (
 session_id uuid primary key references chessking_live.sessions(id) on delete cascade,
 digest text not null unique check(digest ~ '^[a-f0-9]{64}$'),
 expires_at timestamptz not null,
 created_at timestamptz not null default now()
);
alter table chessking_live.display_links enable row level security;
revoke all on chessking_live.display_links from public,anon,authenticated,service_role;

create function public.ck_live_v5_display_manage(p_actor uuid,p_session uuid,p_action text,p_digest text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare l chessking_live.display_links;
begin
 perform chessking_live.require_permanent(p_actor);
 perform 1 from chessking_live.sessions where id=p_session and owner_id=p_actor for update;
 if not found then raise exception 'Sessão indisponível' using errcode='42501'; end if;
 if p_action='create' then
  insert into chessking_live.display_links(session_id,digest,expires_at) values(p_session,p_digest,now()+interval '7 days')
  on conflict(session_id) do update set digest=excluded.digest,expires_at=excluded.expires_at,created_at=now();
 elsif p_action='revoke' then
  delete from chessking_live.display_links where session_id=p_session;
 elsif p_action is distinct from 'status' then raise exception 'Ação inválida' using errcode='22023'; end if;
 select * into l from chessking_live.display_links where session_id=p_session and expires_at>now();
 return jsonb_build_object('enabled',found,'expiresAt',l.expires_at);
end $$;

-- Only the trusted Edge Function receives a snapshot; its explicit projection
-- is the only response to a spectator. Check the token on *every* request,
-- even when the revision is unchanged.
create function public.ck_live_v5_display_read(p_digest text,p_since bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s chessking_live.sessions;
begin
 select t.* into s from chessking_live.sessions t join chessking_live.display_links l on l.session_id=t.id
 where l.digest=p_digest and l.expires_at>now();
 if not found then raise exception 'Link indisponível' using errcode='42501'; end if;
 if p_since=s.revision then return jsonb_build_object('revision',s.revision,'unchanged',true); end if;
 return chessking_live.snapshot(s);
end $$;
create function public.ck_live_v5_status() returns jsonb language sql immutable security invoker set search_path='' as $$
 select '{"protocol":1,"schema":5,"phase":"display","collaboration":true,"display":true}'::jsonb
$$;
revoke all on function public.ck_live_v5_display_manage(uuid,uuid,text,text),public.ck_live_v5_display_read(text,bigint),public.ck_live_v5_status() from public,anon,authenticated,service_role;
grant execute on function public.ck_live_v5_display_manage(uuid,uuid,text,text),public.ck_live_v5_display_read(text,bigint) to service_role;
grant execute on function public.ck_live_v5_status() to anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
