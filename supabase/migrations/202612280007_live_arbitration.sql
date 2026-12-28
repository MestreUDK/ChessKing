-- ChessKing Live 3.8.2 — additive migration over 006.
begin;
alter table chessking_live.invites
 add column permissions text[] not null default array['result']::text[],
 add column first_table integer,
 add column last_table integer,
 add column policy_version bigint not null default 0,
 add column code_digest text unique check(code_digest ~ '^[a-f0-9]{64}$'),
 add column code_expires_at timestamptz,
 add constraint ck_live_invite_scope check (
 (first_table is null and last_table is null) or
 (first_table is not null and last_table is not null and first_table between 1 and 384 and last_table between first_table and 384));
alter table chessking_live.receipts add column actor_label text;
create table chessking_live.code_attempts(
 actor_id uuid primary key references auth.users(id) on delete cascade,
 window_start timestamptz not null, attempts integer not null check(attempts>0)
);
create table chessking_live.access_audit(
 id bigint generated always as identity primary key,
 session_id uuid not null references chessking_live.sessions(id) on delete cascade,
 actor_id uuid not null references auth.users(id),
 action text not null,
 detail jsonb not null,
 created_at timestamptz not null default clock_timestamp()
);
create index ck_live_access_audit_session on chessking_live.access_audit(session_id,id desc);
alter table chessking_live.code_attempts enable row level security;
alter table chessking_live.access_audit enable row level security;
revoke all on chessking_live.code_attempts,chessking_live.access_audit from public,anon,authenticated,service_role;

create function chessking_live.v7_scope(p_kind text,p_permissions text[],p_first integer,p_last integer)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if p_permissions is null or cardinality(p_permissions)>8
 or exists(select 1 from unnest(p_permissions) p where p is null or p not in ('result','correct','advance','review','reopen','generate','incident','resolveIncident'))
 or (select count(distinct p) from unnest(p_permissions) p)<>cardinality(p_permissions)
 or ((p_first is null)<>(p_last is null)) or (p_first is not null and (p_first<1 or p_last<p_first or p_last>384))
 or (p_first is not null and p_permissions && array['review','reopen','generate','incident','resolveIncident'])
 or (p_kind='team' and p_permissions && array['advance','review','reopen','incident','resolveIncident'])
 then raise exception 'Permissões ou intervalo inválidos' using errcode='22023';end if;
end $$;

create function chessking_live.v7_member(p_actor uuid,p_session uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare i chessking_live.invites;
begin
 select v.* into i from chessking_live.members m join chessking_live.invites v on v.id=m.invitation_id
 where m.session_id=p_session and m.actor_id=p_actor and not m.revoked and not v.revoked;
 if not found then raise exception 'Acesso indisponível' using errcode='42501';end if;
 return jsonb_build_object('memberName',i.name,'member',jsonb_build_object('id',i.id,'name',i.name,'permissions',i.permissions,'firstTable',i.first_table,'lastTable',i.last_table));
end $$;

create function public.ck_live_v7_invites(p_actor uuid,p_session uuid,p_action text,p_id uuid default null,p_digest text default null,p_name text default null,p_permissions text[] default array['result']::text[],p_first integer default null,p_last integer default null,p_code_digest text default null,p_version bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s chessking_live.sessions; i chessking_live.invites;
begin
 perform chessking_live.require_permanent(p_actor);
 select * into s from chessking_live.sessions where id=p_session and owner_id=p_actor for update;
 if not found then raise exception 'Sessão indisponível' using errcode='42501';end if;
 if p_action in ('create','edit') then perform chessking_live.v7_scope(s.kind,p_permissions,p_first,p_last);end if;
 if p_action='create' then
  if (select count(*) from chessking_live.invites where session_id=p_session)>=100 then raise exception 'Limite de convites' using errcode='22023';end if;
  if p_digest is null or p_code_digest is null or p_name is null then raise exception 'Convite inválido' using errcode='22023';end if;
  insert into chessking_live.invites(id,session_id,digest,name,permissions,first_table,last_table,code_digest,code_expires_at)
  values(p_id,p_session,p_digest,btrim(p_name),p_permissions,p_first,p_last,p_code_digest,clock_timestamp()+interval '15 minutes') returning * into i;
 elsif p_action in ('edit','revoke') then
  select * into i from chessking_live.invites where id=p_id and session_id=p_session and not revoked;
  if not found then raise exception 'Convite indisponível' using errcode='42501';end if;
  if p_action='edit' then
   if p_version is distinct from i.policy_version then raise exception 'Permissões alteradas' using errcode='40001';end if;
   if i.redeemed_by is null and i.expires_at<=clock_timestamp() then raise exception 'Convite expirado' using errcode='22023';end if;
   update chessking_live.invites set permissions=p_permissions,first_table=p_first,last_table=p_last,policy_version=policy_version+1 where id=i.id returning * into i;
  else
   update chessking_live.invites set revoked=true,policy_version=policy_version+1 where id=i.id returning * into i;
   update chessking_live.members set revoked=true where invitation_id=i.id;
  end if;
 elsif p_action is distinct from 'list' then raise exception 'Ação inválida' using errcode='22023';end if;
 if p_action<>'list' then
  -- Permission changes invalidate outstanding structural edits, even across tabs.
  update chessking_live.sessions set revision=revision+1,updated_at=clock_timestamp() where id=s.id;
  insert into chessking_live.access_audit(session_id,actor_id,action,detail) values(s.id,p_actor,'invite-'||p_action,
   jsonb_build_object('inviteId',i.id,'name',i.name,'permissions',i.permissions,'firstTable',i.first_table,'lastTable',i.last_table));
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'name',v.name,'expiresAt',v.expires_at,'redeemed',v.redeemed_by is not null,
 'revoked',v.revoked,'permissions',v.permissions,'firstTable',v.first_table,'lastTable',v.last_table,'version',v.policy_version) order by v.created_at desc)
 from chessking_live.invites v where v.session_id=p_session),'[]'::jsonb);
end $$;

-- Short code attempts are committed even when a code is invalid. The Edge
-- translates the returned error into HTTP 403/429 rather than rolling back SQL.
create function public.ck_live_v7_join(p_actor uuid,p_digest text,p_short boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare i chessking_live.invites; s chessking_live.sessions; d text; n integer; old_actor uuid; x jsonb;
begin
 if p_actor is null or not exists(select 1 from auth.users where id=p_actor) or p_short is null then raise exception 'Identidade inválida' using errcode='42501';end if;
 if p_short then
  insert into chessking_live.code_attempts(actor_id,window_start,attempts) values(p_actor,clock_timestamp(),1)
  on conflict(actor_id) do update set
    attempts=case when chessking_live.code_attempts.window_start<clock_timestamp()-interval '1 minute' then 1 else least(chessking_live.code_attempts.attempts+1,1000000) end,
    window_start=case when chessking_live.code_attempts.window_start<clock_timestamp()-interval '1 minute' then clock_timestamp() else chessking_live.code_attempts.window_start end
  returning attempts into n;
  if n>6 then return jsonb_build_object('error','rate');end if;
  select * into i from chessking_live.invites where code_digest=p_digest;
 else select * into i from chessking_live.invites where digest=p_digest;
 end if;
 if not found then return jsonb_build_object('error','denied');end if;
 select * into s from chessking_live.sessions where id=i.session_id for update;
 select v.* into i from chessking_live.invites v where v.id=i.id for update;
 if not found or i.revoked or (p_short and (i.code_expires_at is null or i.code_expires_at<=clock_timestamp())) then return jsonb_build_object('error','denied');end if;
 old_actor:=i.redeemed_by;d:=i.digest;
 begin x:=public.ck_live_v2_join(p_actor,d);exception when insufficient_privilege or unique_violation then return jsonb_build_object('error','denied');end;
 if old_actor is null then
  update chessking_live.sessions set revision=revision+1,updated_at=clock_timestamp() where id=s.id;
  insert into chessking_live.access_audit(session_id,actor_id,action,detail) values(s.id,p_actor,'invite-join',jsonb_build_object('inviteId',i.id,'name',i.name));
 end if;
 return x;
end $$;

create function public.ck_live_v7_member_read(p_actor uuid,p_session uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s chessking_live.sessions;
begin
 select * into s from chessking_live.sessions where id=p_session for share;
 if not found then raise exception 'Sessão indisponível' using errcode='42501';end if;
 return chessking_live.snapshot(s)||chessking_live.v7_member(p_actor,p_session);
end $$;

-- The trusted Edge computes and validates the payload using the common motor.
-- This authorization is checked again under the same lock as the CAS.
create function chessking_live.v7_authorize(p_member jsonb,p_command jsonb,p_kind text)
returns void language plpgsql security invoker set search_path='' as $$
declare perms jsonb:=p_member#>'{member,permissions}'; op text:=p_command->>'type'; needed text;
begin
 needed:=case when op='result' and p_command->'confirm'='true'::jsonb then 'correct' else op end;
 if op is null or op not in ('result','advance','review','reopen','generate','incident','resolveIncident')
 or not (perms ? needed)
 or (op='advance' and p_command->'confirm'='true'::jsonb and not (perms ? 'correct'))
 or (p_member#>>'{member,firstTable}' is not null and op in ('review','reopen','generate','incident','resolveIncident'))
 or (p_kind='team' and op in ('advance','review','reopen','incident','resolveIncident'))
 then raise exception 'Permissão insuficiente' using errcode='42501';end if;
end $$;

create function public.ck_live_v7_member_commit(p_actor uuid,p_session uuid,p_revision bigint,p_operation text,p_command jsonb,p_payload jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s chessking_live.sessions; r chessking_live.receipts; m jsonb;
begin
 if p_revision is null or p_revision<0 or p_operation is null or p_operation !~ '^[a-f0-9]{32}$'
 or p_command is null or jsonb_typeof(p_command)<>'object' or octet_length(p_command::text)>65000
 then raise exception 'Comando inválido' using errcode='22023';end if;
 select * into s from chessking_live.sessions where id=p_session for update;
 if not found then raise exception 'Sessão indisponível' using errcode='42501';end if;
 m:=chessking_live.v7_member(p_actor,p_session);
 select * into r from chessking_live.receipts where session_id=p_session and operation_id=p_operation;
 if found then
  if r.actor_id is distinct from p_actor or r.expected_revision is distinct from p_revision or r.command is distinct from p_command then raise exception 'Identificador em uso' using errcode='23505';end if;
  return chessking_live.snapshot(s)||m||jsonb_build_object('operation',jsonb_build_object('id',p_operation,'replayed',true,'appliedRevision',r.applied_revision));
 end if;
 if s.revision<>p_revision then raise exception 'Revisão desatualizada' using errcode='40001';end if;
 perform chessking_live.v7_authorize(m,p_command,s.kind);
 if p_payload is null then return chessking_live.snapshot(s)||m;end if;
 update chessking_live.sessions set revision=revision+1,payload=p_payload,updated_at=clock_timestamp() where id=p_session returning * into s;
 insert into chessking_live.receipts(session_id,operation_id,actor_id,expected_revision,command,applied_revision,actor_label)
 values(p_session,p_operation,p_actor,p_revision,p_command,s.revision,m->>'memberName');
 return chessking_live.snapshot(s)||m||jsonb_build_object('operation',jsonb_build_object('id',p_operation,'replayed',false,'appliedRevision',s.revision));
end $$;

-- Preserve the established fast path for independent pending results.
create function public.ck_live_v7_result(p_actor uuid,p_session uuid,p_base bigint,p_operation text,p_command jsonb,p_revision bigint default null,p_payload jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s chessking_live.sessions; m jsonb; x jsonb;
begin
 if p_command->>'type' is distinct from 'result' or p_command ? 'confirm' then raise exception 'Comando inválido' using errcode='22023';end if;
 select * into s from chessking_live.sessions where id=p_session for update;
 if not found then raise exception 'Sessão indisponível' using errcode='42501';end if;
 m:=chessking_live.v7_member(p_actor,p_session);
 perform chessking_live.v7_authorize(m,p_command,s.kind);
 x:=public.ck_live_v3_result(p_actor,p_session,'arbiter',p_base,p_operation,p_command,p_revision,p_payload);
 if x#>>'{operation,replayed}'='false' then update chessking_live.receipts set actor_label=m->>'memberName' where session_id=p_session and operation_id=p_operation;end if;
 return x||m;
end $$;

create function public.ck_live_v7_audit(p_actor uuid,p_session uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform chessking_live.owner_session(p_actor,p_session);
 return coalesce((select jsonb_agg(to_jsonb(q) order by q.at desc) from (
 select r.created_at as at,r.actor_id as "actorId",coalesce(r.actor_label,m.name,'Organizador') as actor,r.command->>'type' as action,r.applied_revision as revision,
 r.command as detail from chessking_live.receipts r left join chessking_live.members m on m.session_id=r.session_id and m.actor_id=r.actor_id where r.session_id=p_session
 union all
 select a.created_at,a.actor_id,case when a.action='invite-join' then a.detail->>'name' else 'Organizador' end,a.action,null::bigint,a.detail from chessking_live.access_audit a where a.session_id=p_session
 order by at desc limit 200
 ) q),'[]'::jsonb);
end $$;
create function public.ck_live_v7_status() returns jsonb language sql immutable security invoker set search_path='' as $$
 select '{"protocol":1,"schema":7,"phase":"arbitration","collaboration":true,"display":true,"backup":true,"arbitration":true}'::jsonb
$$;
revoke all on function chessking_live.v7_scope(text,text[],integer,integer),chessking_live.v7_member(uuid,uuid),chessking_live.v7_authorize(jsonb,jsonb,text) from public,anon,authenticated,service_role;
revoke all on function public.ck_live_v7_invites(uuid,uuid,text,uuid,text,text,text[],integer,integer,text,bigint),public.ck_live_v7_join(uuid,text,boolean),public.ck_live_v7_member_read(uuid,uuid),public.ck_live_v7_member_commit(uuid,uuid,bigint,text,jsonb,jsonb),public.ck_live_v7_result(uuid,uuid,bigint,text,jsonb,bigint,jsonb),public.ck_live_v7_audit(uuid,uuid),public.ck_live_v7_status() from public,anon,authenticated,service_role;
grant execute on function public.ck_live_v7_invites(uuid,uuid,text,uuid,text,text,text[],integer,integer,text,bigint),public.ck_live_v7_join(uuid,text,boolean),public.ck_live_v7_member_read(uuid,uuid),public.ck_live_v7_member_commit(uuid,uuid,bigint,text,jsonb,jsonb),public.ck_live_v7_result(uuid,uuid,bigint,text,jsonb,bigint,jsonb),public.ck_live_v7_audit(uuid,uuid) to service_role;
grant execute on function public.ck_live_v7_status() to anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
