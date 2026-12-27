-- ChessKing Live v3.6.0: isolated, deny-by-default persistence.
-- Apply once to the dedicated development project, as postgres.
-- No existing schemas, permissions or application data are modified.
begin;
create schema chessking_live;
revoke all on schema chessking_live from public, anon, authenticated, service_role;

create table chessking_live.sessions (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete restrict,
  kind text not null check (kind in ('individual','team')),
  revision bigint not null default 0 check (revision between 0 and 9007199254740991),
  payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=2097152),
  creation_request jsonb not null check (jsonb_typeof(creation_request)='object' and octet_length(creation_request::text)<=32768),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ck_live_owner_idx on chessking_live.sessions(owner_id, updated_at desc, id);

create table chessking_live.receipts (
  session_id uuid not null references chessking_live.sessions(id) on delete cascade,
  operation_id text not null check (operation_id ~ '^[a-f0-9]{32}$'),
  actor_id uuid not null references auth.users(id) on delete restrict,
  expected_revision bigint not null check(expected_revision>=0),
  command jsonb not null check (jsonb_typeof(command)='object' and octet_length(command::text)<=65536),
  applied_revision bigint not null check(applied_revision=expected_revision+1),
  created_at timestamptz not null default now(),
  primary key(session_id, operation_id),
  unique(session_id, applied_revision)
);
-- Receipts double as an append-only command audit trail. The payload is not
-- copied into every receipt. No user, including an organizer, can erase them.
alter table chessking_live.sessions enable row level security;
alter table chessking_live.receipts enable row level security;
revoke all on all tables in schema chessking_live from public, anon, authenticated, service_role;
-- No RLS policies granting direct access in foundation. Only scoped RPC below.

create function chessking_live.require_permanent(p_actor uuid)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_actor is null or not exists (
    select 1 from auth.users u where u.id=p_actor and u.is_anonymous is false
  ) then
    raise exception 'Organizador autenticado necessário' using errcode='42501';
  end if;
end;
$$;

create function chessking_live.owner_session(p_actor uuid, p_session uuid)
returns chessking_live.sessions language plpgsql security invoker set search_path = '' as $$
declare s chessking_live.sessions;
begin
  perform chessking_live.require_permanent(p_actor);
  select * into s from chessking_live.sessions where id=p_session and owner_id=p_actor;
  if not found then raise exception 'Sessão indisponível' using errcode='42501'; end if;
  return s;
end;
$$;

create function chessking_live.snapshot(s chessking_live.sessions)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('id',s.id,'kind',s.kind,'revision',s.revision,'payload',s.payload);
$$;

-- Public diagnostic: static version marker only, no private data or secrets.
create function public.ck_live_status()
returns jsonb language sql immutable security invoker set search_path = '' as $$
  select jsonb_build_object('protocol',1,'schema',1,'phase','foundation','collaboration',false);
$$;

-- Owners can list/read their own confirmed data using their authenticated JWT.
-- Anonymous Auth accounts cannot become organizers in this foundation.
create function public.ck_live_list()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor uuid:=auth.uid();
begin
  perform chessking_live.require_permanent(actor);
  return coalesce((select jsonb_agg(jsonb_build_object(
    'id',s.id,'kind',s.kind,'revision',s.revision,'updatedAt',s.updated_at
  ) order by s.updated_at desc,s.id) from chessking_live.sessions s where s.owner_id=actor),'[]'::jsonb);
end;
$$;

create function public.ck_live_read(p_session uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  return chessking_live.snapshot(chessking_live.owner_session(auth.uid(),p_session));
end;
$$;

-- Trusted server reads current state with the verified actor identity.
create function public.ck_live_read_for_owner(p_actor uuid,p_session uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  return chessking_live.snapshot(chessking_live.owner_session(p_actor,p_session));
end;
$$;

-- Trusted backend only. It must authenticate the real caller and validate
-- settings/payload through the ChessKing motor, NEVER forward a client snapshot.
-- Foundation allows organizer-only writes; invitations and arbitration are later.
create function public.ck_live_create(p_actor uuid,p_session uuid,p_kind text,p_request jsonb,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s chessking_live.sessions; inserted boolean;
begin
  perform chessking_live.require_permanent(p_actor);
  insert into chessking_live.sessions(id,owner_id,kind,creation_request,payload)
    values(p_session,p_actor,p_kind,p_request,p_payload)
    on conflict(id) do nothing;
  inserted:=found;
  s:=chessking_live.owner_session(p_actor,p_session);
  if s.kind is distinct from p_kind or s.creation_request is distinct from p_request then
    raise exception 'Identificador de criação já utilizado' using errcode='23505';
  end if;
  return chessking_live.snapshot(s)||jsonb_build_object('replayed',not inserted);
end;
$$;

-- Probe before executing a command so even a retried generate can be confirmed
-- after the state has advanced. Exact request comparison prevents ID reuse.
create function public.ck_live_receipt(p_actor uuid,p_session uuid,p_revision bigint,p_operation text,p_command jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s chessking_live.sessions; r chessking_live.receipts;
begin
  s:=chessking_live.owner_session(p_actor,p_session);
  -- Lock in the same order as commit; obtain a consistent latest snapshot.
  select * into s from chessking_live.sessions where id=p_session and owner_id=p_actor for share;
  select * into r from chessking_live.receipts where session_id=p_session and operation_id=p_operation;
  if not found then return null; end if;
  if r.actor_id is distinct from p_actor or r.expected_revision is distinct from p_revision or r.command is distinct from p_command then
    raise exception 'Identificador de operação já utilizado' using errcode='23505';
  end if;
  return chessking_live.snapshot(s)||jsonb_build_object('operation',jsonb_build_object(
    'id',r.operation_id,'replayed',true,'appliedRevision',r.applied_revision));
end;
$$;

-- Transactional compare-and-swap. The new payload has been computed by the
-- trusted backend using the same motor as Host. Clients have NO execute grant.
create function public.ck_live_commit(p_actor uuid,p_session uuid,p_revision bigint,p_operation text,p_command jsonb,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s chessking_live.sessions; r chessking_live.receipts;
begin
  perform chessking_live.require_permanent(p_actor);
  if p_revision is null or p_revision<0 or p_revision>=9007199254740991
    or p_operation is null or p_operation !~ '^[a-f0-9]{32}$'
    or p_command is null or jsonb_typeof(p_command) <> 'object'
    or octet_length(p_command::text)>65536 or coalesce(p_command->>'type','')='' then
    raise exception 'Comando inválido' using errcode='22023';
  end if;
  select * into s from chessking_live.sessions where id=p_session and owner_id=p_actor for update;
  if not found then raise exception 'Sessão indisponível' using errcode='42501'; end if;
  select * into r from chessking_live.receipts where session_id=p_session and operation_id=p_operation;
  if found then
    if r.actor_id is distinct from p_actor or r.expected_revision is distinct from p_revision or r.command is distinct from p_command then
      raise exception 'Identificador de operação já utilizado' using errcode='23505';
    end if;
    return chessking_live.snapshot(s)||jsonb_build_object('operation',jsonb_build_object(
      'id',r.operation_id,'replayed',true,'appliedRevision',r.applied_revision));
  end if;
  if s.revision<>p_revision then raise exception 'Revisão desatualizada' using errcode='40001'; end if;
  update chessking_live.sessions set revision=revision+1,payload=p_payload,updated_at=clock_timestamp()
    where id=p_session returning * into s;
  insert into chessking_live.receipts(session_id,operation_id,actor_id,expected_revision,command,applied_revision)
    values(p_session,p_operation,p_actor,p_revision,p_command,s.revision);
  return chessking_live.snapshot(s)||jsonb_build_object('operation',jsonb_build_object(
    'id',p_operation,'replayed',false,'appliedRevision',s.revision));
end;
$$;

-- Explicit grants override Supabase's default public schema execute grants.
revoke all on all functions in schema chessking_live from public, anon, authenticated, service_role;
revoke all on function public.ck_live_status(),public.ck_live_list(),public.ck_live_read(uuid),
 public.ck_live_read_for_owner(uuid,uuid),public.ck_live_create(uuid,uuid,text,jsonb,jsonb),public.ck_live_receipt(uuid,uuid,bigint,text,jsonb),
 public.ck_live_commit(uuid,uuid,bigint,text,jsonb,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.ck_live_status() to anon,authenticated,service_role;
grant execute on function public.ck_live_list(),public.ck_live_read(uuid) to authenticated;
grant execute on function public.ck_live_read_for_owner(uuid,uuid),public.ck_live_create(uuid,uuid,text,jsonb,jsonb),
 public.ck_live_receipt(uuid,uuid,bigint,text,jsonb),public.ck_live_commit(uuid,uuid,bigint,text,jsonb,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
