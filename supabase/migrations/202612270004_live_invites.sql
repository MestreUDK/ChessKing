-- v3.6.3: replace only the join RPC; preserves all tournament data.
begin;
create or replace function public.ck_live_v2_join(p_actor uuid,p_digest text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare i chessking_live.invites; s chessking_live.sessions;
begin
 if p_actor is null or not exists(select 1 from auth.users where id=p_actor) then raise exception 'Identidade inválida' using errcode='42501'; end if;
 select * into i from chessking_live.invites where digest=p_digest;
 if not found then raise exception 'Convite indisponível' using errcode='42501'; end if;
 select * into s from chessking_live.sessions where id=i.session_id for update;
 select v.* into i from chessking_live.invites v where v.digest=p_digest for update;
 if not found or i.revoked or (i.redeemed_by is null and i.expires_at<=now()) or (i.redeemed_by is not null and i.redeemed_by<>p_actor) or s.owner_id=p_actor then raise exception 'Convite indisponível' using errcode='42501'; end if;
 if i.redeemed_by=p_actor then
   perform chessking_live.member_name(p_actor,s.id);
 else
   -- A fresh organizer-issued invitation can replace the actor's own membership.
   -- Revoke the previous invitation under the same session lock, so an old link
   -- cannot be used to restore/revoke the replacement membership.
   update chessking_live.invites set revoked=true where id in
    (select m.invitation_id from chessking_live.members m where m.session_id=s.id and m.actor_id=p_actor);

   insert into chessking_live.members(session_id,actor_id,name,invitation_id) values(s.id,p_actor,i.name,i.id)
   on conflict(session_id,actor_id) do update set name=excluded.name,invitation_id=excluded.invitation_id,revoked=false;
   update chessking_live.invites set redeemed_by=p_actor where id=i.id;
 end if;
 return jsonb_build_object('id',s.id,'role','arbiter');
end $$;

revoke all on function public.ck_live_v2_join(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.ck_live_v2_join(uuid,text) to service_role;
create function public.ck_live_v4_status() returns jsonb language sql immutable security invoker set search_path='' as $$
 select '{"protocol":1,"schema":4,"phase":"sync","collaboration":true}'::jsonb
$$;
revoke all on function public.ck_live_v4_status() from public,anon,authenticated,service_role;
grant execute on function public.ck_live_v4_status() to anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
