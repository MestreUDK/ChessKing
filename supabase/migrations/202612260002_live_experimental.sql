-- ChessKing Live v3.6.1. Additive to foundation 001. Apply once.
begin;
create table chessking_live.invites (
 id uuid primary key,
 session_id uuid not null references chessking_live.sessions(id) on delete cascade,
 digest text not null unique check(digest ~ '^[a-f0-9]{64}$'),
 name text not null check(length(btrim(name)) between 1 and 80),
 expires_at timestamptz not null default now()+interval '24 hours',
 redeemed_by uuid references auth.users(id) on delete restrict,
 revoked boolean not null default false,
 created_at timestamptz not null default now()
);
create index ck_live_invite_session on chessking_live.invites(session_id);
create table chessking_live.members (
 session_id uuid not null references chessking_live.sessions(id) on delete cascade,
 actor_id uuid not null references auth.users(id) on delete restrict,
 name text not null check(length(btrim(name)) between 1 and 80),
 invitation_id uuid not null unique references chessking_live.invites(id) on delete cascade,
 revoked boolean not null default false,
 primary key(session_id,actor_id)
);
create index ck_live_members_actor on chessking_live.members(actor_id);
alter table chessking_live.invites enable row level security;
alter table chessking_live.members enable row level security;
revoke all on chessking_live.invites,chessking_live.members from public,anon,authenticated,service_role;

create function chessking_live.member_name(p_actor uuid,p_session uuid)
returns text language plpgsql security invoker set search_path='' as $$
declare n text;
begin
 select name into n from chessking_live.members where actor_id=p_actor and session_id=p_session and not revoked;
 if not found then raise exception 'Acesso de árbitro indisponível' using errcode='42501'; end if;
 return n;
end $$;

create function public.ck_live_v2_list(p_actor uuid)
returns jsonb language sql security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'kind',s.kind,'revision',s.revision,
 'name',case when s.kind='individual' then s.payload#>>'{events,0,name}' else s.payload#>>'{teamEvents,0,name}' end,
 'role',case when s.owner_id=p_actor then 'admin' else 'arbiter' end) order by s.updated_at desc,s.id),'[]'::jsonb)
 from chessking_live.sessions s
 where (s.owner_id=p_actor and exists(select 1 from auth.users u where u.id=p_actor and u.is_anonymous is false))
 or exists(select 1 from chessking_live.members m where m.session_id=s.id and m.actor_id=p_actor and not m.revoked)
$$;

-- Serialize invitation/revocation against joins and writes using the session lock.
create function public.ck_live_v2_invites(p_actor uuid,p_session uuid,p_action text,p_id uuid default null,p_digest text default null,p_name text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s chessking_live.sessions;
begin
 perform chessking_live.require_permanent(p_actor);
 select * into s from chessking_live.sessions where id=p_session and owner_id=p_actor for update;
 if not found then raise exception 'Sessão indisponível' using errcode='42501'; end if;
 if p_action='create' then
   if (select count(*) from chessking_live.invites where session_id=p_session)>=100 then raise exception 'Limite experimental de 100 convites por torneio' using errcode='22023'; end if;
   insert into chessking_live.invites(id,session_id,digest,name) values(p_id,p_session,p_digest,btrim(p_name));
 elsif p_action='revoke' then
   update chessking_live.invites set revoked=true where id=p_id and session_id=p_session;
   if not found then raise exception 'Convite indisponível' using errcode='42501'; end if;
   update chessking_live.members set revoked=true where invitation_id=p_id and session_id=p_session;
 elsif p_action is distinct from 'list' then raise exception 'Ação inválida' using errcode='22023';
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'expiresAt',i.expires_at,
 'redeemed',i.redeemed_by is not null,'revoked',i.revoked) order by i.created_at desc)
 from chessking_live.invites i where i.session_id=p_session),'[]'::jsonb);
end $$;

create function public.ck_live_v2_join(p_actor uuid,p_digest text)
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
   -- New invitation may replace an earlier revoked membership, but never a live one.
   if exists(select 1 from chessking_live.members where session_id=s.id and actor_id=p_actor and not revoked) then raise exception 'Árbitro já vinculado' using errcode='23505'; end if;
   insert into chessking_live.members(session_id,actor_id,name,invitation_id) values(s.id,p_actor,i.name,i.id)
   on conflict(session_id,actor_id) do update set name=excluded.name,invitation_id=excluded.invitation_id,revoked=false;
   update chessking_live.invites set redeemed_by=p_actor where id=i.id;
 end if;
 return jsonb_build_object('id',s.id,'role','arbiter');
end $$;

-- Private data is returned only to the trusted Edge function. It projects the
-- games/standings and discards the backup before responding to the arbiter.
create function public.ck_live_v2_member_read(p_actor uuid,p_session uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s chessking_live.sessions; n text;
begin
 select * into s from chessking_live.sessions where id=p_session for share;
 if not found then raise exception 'Sessão indisponível' using errcode='42501'; end if;
 n:=chessking_live.member_name(p_actor,p_session);
 return chessking_live.snapshot(s)||jsonb_build_object('memberName',n);
end $$;

-- Same receipt table/revision as owner. Membership is checked under the lock
-- even when replaying. No client role may invoke this function.
create function public.ck_live_v2_member_commit(p_actor uuid,p_session uuid,p_revision bigint,p_operation text,p_command jsonb,p_payload jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s chessking_live.sessions; r chessking_live.receipts; n text;
begin
 if p_revision is null or p_revision<0 or p_revision>=9007199254740991 or p_operation is null or p_operation !~ '^[a-f0-9]{32}$'
 or p_command is null or jsonb_typeof(p_command)<>'object' or p_command->>'type' is distinct from 'result'
 or octet_length(p_command::text)>65536 then raise exception 'Comando inválido' using errcode='22023'; end if;
 select * into s from chessking_live.sessions where id=p_session for update;
 if not found then raise exception 'Sessão indisponível' using errcode='42501'; end if;
 n:=chessking_live.member_name(p_actor,p_session);
 select * into r from chessking_live.receipts where session_id=p_session and operation_id=p_operation;
 if found then
   if r.actor_id is distinct from p_actor or r.expected_revision is distinct from p_revision or r.command is distinct from p_command then raise exception 'Identificador de operação já utilizado' using errcode='23505'; end if;
   return chessking_live.snapshot(s)||jsonb_build_object('memberName',n,'operation',jsonb_build_object('id',p_operation,'replayed',true,'appliedRevision',r.applied_revision));
 end if;
 if p_payload is null then return null; end if;
 if s.revision<>p_revision then raise exception 'Revisão desatualizada' using errcode='40001'; end if;
 update chessking_live.sessions set payload=p_payload,revision=revision+1,updated_at=clock_timestamp() where id=p_session returning * into s;
 insert into chessking_live.receipts(session_id,operation_id,actor_id,expected_revision,command,applied_revision) values(p_session,p_operation,p_actor,p_revision,p_command,s.revision);
 return chessking_live.snapshot(s)||jsonb_build_object('memberName',n,'operation',jsonb_build_object('id',p_operation,'replayed',false,'appliedRevision',s.revision));
end $$;
revoke all on function chessking_live.member_name(uuid,uuid) from public,anon,authenticated,service_role;
revoke all on function public.ck_live_v2_list(uuid),public.ck_live_v2_invites(uuid,uuid,text,uuid,text,text),public.ck_live_v2_join(uuid,text),public.ck_live_v2_member_read(uuid,uuid),public.ck_live_v2_member_commit(uuid,uuid,bigint,text,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ck_live_v2_list(uuid),public.ck_live_v2_invites(uuid,uuid,text,uuid,text,text),public.ck_live_v2_join(uuid,text),public.ck_live_v2_member_read(uuid,uuid),public.ck_live_v2_member_commit(uuid,uuid,bigint,text,jsonb,jsonb) to service_role;
create function public.ck_live_v2_status() returns jsonb language sql immutable security invoker set search_path='' as $$
 select '{"protocol":1,"schema":2,"phase":"experimental","collaboration":true}'::jsonb
$$;
revoke all on function public.ck_live_v2_status() from public,anon,authenticated,service_role;
grant execute on function public.ck_live_v2_status() to anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
