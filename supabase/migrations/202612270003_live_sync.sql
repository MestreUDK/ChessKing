-- v3.6.2 — only a minimal revision signal is exposed to authenticated members.
begin;
create table public.ck_live_signal (
 session_id uuid primary key references chessking_live.sessions(id) on delete cascade,
 revision bigint not null check(revision>=0)
);
alter table public.ck_live_signal enable row level security;
revoke all on public.ck_live_signal from public,anon,authenticated,service_role;
grant select on public.ck_live_signal to authenticated;
create function public.ck_live_can_observe(p_session uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from chessking_live.sessions s where s.id=p_session and
 ((s.owner_id=auth.uid() and exists(select 1 from auth.users u where u.id=auth.uid() and not u.is_anonymous))
 or exists(select 1 from chessking_live.members m where m.session_id=s.id and m.actor_id=auth.uid() and not m.revoked)))
$$;
revoke all on function public.ck_live_can_observe(uuid) from public,anon,authenticated,service_role;
grant execute on function public.ck_live_can_observe(uuid) to authenticated;
create policy ck_live_signal_read on public.ck_live_signal for select to authenticated using (public.ck_live_can_observe(session_id));
create function chessking_live.signal_revision() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into public.ck_live_signal(session_id,revision) values(new.id,new.revision)
 on conflict(session_id) do update set revision=excluded.revision;
 return new;
end $$;
revoke all on function chessking_live.signal_revision() from public,anon,authenticated,service_role;
insert into public.ck_live_signal select id,revision from chessking_live.sessions;
create trigger ck_live_signal_revision after insert or update of revision on chessking_live.sessions
 for each row execute function chessking_live.signal_revision();
-- Supabase supplies this publication. CI creates a dedicated equivalent.
alter publication supabase_realtime add table public.ck_live_signal;

-- A stale result may cross ONLY results on other games/boards. Structural
-- commands, same game/board, and missing audit history require human review.
-- The original request is retained in the audit receipt; the actual CAS
-- revision stays in expected_revision to preserve the v1 receipt invariant.
create function public.ck_live_v3_result(p_actor uuid,p_session uuid,p_role text,p_base bigint,p_operation text,p_command jsonb,p_revision bigint default null,p_payload jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s chessking_live.sessions; r chessking_live.receipts; n text; recorded jsonb; snap jsonb;
begin
 if p_base is null or p_base<0 or p_operation is null or p_operation !~ '^[a-f0-9]{32}$'
 or p_command is null or jsonb_typeof(p_command)<>'object' or p_command->>'type' is distinct from 'result'
 or jsonb_typeof(p_command->'round') is distinct from 'number' or p_command->>'game' is null
 or octet_length(p_command::text)>65000 then raise exception 'Comando inválido' using errcode='22023'; end if;
 select * into s from chessking_live.sessions where id=p_session for update;
 if not found then raise exception 'Sessão indisponível' using errcode='42501'; end if;
 if p_role='admin' then
  perform chessking_live.require_permanent(p_actor);
  if s.owner_id is distinct from p_actor then raise exception 'Acesso indisponível' using errcode='42501'; end if;
 elsif p_role='arbiter' then n:=chessking_live.member_name(p_actor,p_session);
 else raise exception 'Perfil inválido' using errcode='42501'; end if;
 recorded:=p_command||jsonb_build_object('baseRevision',p_base);
 snap:=chessking_live.snapshot(s)||case when n is null then '{}'::jsonb else jsonb_build_object('memberName',n) end;
 select * into r from chessking_live.receipts where session_id=p_session and operation_id=p_operation;
 if found then
  if r.actor_id is distinct from p_actor or r.command is distinct from recorded then raise exception 'Identificador em uso' using errcode='23505'; end if;
  return snap||jsonb_build_object('operation',jsonb_build_object('id',p_operation,'replayed',true,'appliedRevision',r.applied_revision));
 end if;
 if p_base>s.revision or s.revision-p_base>500 or
 (select count(*) from chessking_live.receipts where session_id=p_session and applied_revision>p_base)<>s.revision-p_base
 or exists(select 1 from chessking_live.receipts where session_id=p_session and applied_revision>p_base and
  (command->>'type' is distinct from 'result' or command->>'round' is distinct from p_command->>'round'
   or command->>'game' is null or (command->>'game'=p_command->>'game' and
   (command->>'board' is null or p_command->>'board' is null or command->>'board'=p_command->>'board'))))
 then raise exception 'Conflito na partida ou rodada' using errcode='40001'; end if;
 if p_payload is null then return snap; end if;
 if p_revision is distinct from s.revision then raise exception 'Revisão mudou durante gravação' using errcode='40001'; end if;
 update chessking_live.sessions set revision=revision+1,payload=p_payload,updated_at=clock_timestamp() where id=p_session returning * into s;
 insert into chessking_live.receipts(session_id,operation_id,actor_id,expected_revision,command,applied_revision)
 values(p_session,p_operation,p_actor,p_revision,recorded,s.revision);
 return chessking_live.snapshot(s)||case when n is null then '{}'::jsonb else jsonb_build_object('memberName',n) end
 ||jsonb_build_object('operation',jsonb_build_object('id',p_operation,'replayed',false,'appliedRevision',s.revision));
end $$;
revoke all on function public.ck_live_v3_result(uuid,uuid,text,bigint,text,jsonb,bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ck_live_v3_result(uuid,uuid,text,bigint,text,jsonb,bigint,jsonb) to service_role;
create function public.ck_live_v3_status() returns jsonb language sql immutable security invoker set search_path='' as $$
 select '{"protocol":1,"schema":3,"phase":"sync","collaboration":true}'::jsonb
$$;
revoke all on function public.ck_live_v3_status() from public,anon,authenticated,service_role;
grant execute on function public.ck_live_v3_status() to anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
