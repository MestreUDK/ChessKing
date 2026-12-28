-- ChessKing Live 3.8.3 — permanent organizer-owned registry; additive to 007.
begin;
create table chessking_live.registry (
 owner_id uuid not null references auth.users(id) on delete restrict,
 id uuid not null,
 name text not null check(length(btrim(name)) between 1 and 100),
 club text not null check(length(club)<=80),
 base_elo integer check(base_elo between 1 and 4000),
 archived boolean not null default false,
 version bigint not null default 0 check(version>=0),
 updated_at timestamptz not null default clock_timestamp(),
 primary key(owner_id,id)
);
alter table chessking_live.registry enable row level security;
revoke all on chessking_live.registry from public,anon,authenticated,service_role;
create function public.ck_live_v8_registry(p_actor uuid,p_action text,p_id uuid default null,p_record jsonb default null,p_version bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r chessking_live.registry;
begin
 perform chessking_live.require_permanent(p_actor);
 if p_action='list' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'name',v.name,'club',v.club,'baseElo',v.base_elo,'archived',v.archived,'version',v.version) order by lower(v.name),v.id) from chessking_live.registry v where v.owner_id=p_actor),'[]'::jsonb);
 end if;
 if p_id is null then raise exception 'Cadastro inválido' using errcode='22023';end if;
 if p_action='save' then
  if p_record is null or jsonb_typeof(p_record)<>'object' or jsonb_typeof(p_record->'name') is distinct from 'string' or jsonb_typeof(p_record->'club') is distinct from 'string'
  or jsonb_typeof(p_record->'archived') is distinct from 'boolean' or jsonb_typeof(p_record->'baseElo') not in ('number','null') or not (p_record ? 'baseElo') then raise exception 'Cadastro inválido' using errcode='22023';end if;
  -- Serialize per owner, including new IDs, for the record limit.
  perform pg_advisory_xact_lock(hashtextextended(p_actor::text,8));
  select * into r from chessking_live.registry where owner_id=p_actor and id=p_id for update;
  if found then
   if p_version is distinct from r.version then
    if p_version is null and r.name=btrim(p_record->>'name') and r.club=btrim(p_record->>'club') and r.base_elo is not distinct from (p_record->>'baseElo')::integer and r.archived=(p_record->>'archived')::boolean then
     return jsonb_build_object('id',r.id,'name',r.name,'club',r.club,'baseElo',r.base_elo,'archived',r.archived,'version',r.version);
    end if;
    raise exception 'Cadastro alterado' using errcode='40001';
   end if;
   update chessking_live.registry set name=btrim(p_record->>'name'),club=btrim(p_record->>'club'),base_elo=(p_record->>'baseElo')::integer,archived=(p_record->>'archived')::boolean,version=version+1,updated_at=clock_timestamp() where owner_id=p_actor and id=p_id returning * into r;
  else
   if p_version is not null then raise exception 'Cadastro indisponível' using errcode='40001';end if;
   if (select count(*) from chessking_live.registry where owner_id=p_actor)>=5000 then raise exception 'Limite de cadastros' using errcode='22023';end if;
   insert into chessking_live.registry(owner_id,id,name,club,base_elo,archived) values(p_actor,p_id,btrim(p_record->>'name'),btrim(p_record->>'club'),(p_record->>'baseElo')::integer,(p_record->>'archived')::boolean) returning * into r;
  end if;
 elsif p_action='read' then
  select * into r from chessking_live.registry where owner_id=p_actor and id=p_id;
  if not found then raise exception 'Cadastro indisponível' using errcode='42501';end if;
 else raise exception 'Ação inválida' using errcode='22023';end if;
 return jsonb_build_object('id',r.id,'name',r.name,'club',r.club,'baseElo',r.base_elo,'archived',r.archived,'version',r.version);
end $$;
-- Lock the canonical registry record during the tournament CAS. The server
-- computes the payload from the record; the client never supplies its fields.
create function public.ck_live_v8_commit_registry(p_actor uuid,p_session uuid,p_revision bigint,p_operation text,p_command jsonb,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r chessking_live.registry; replay jsonb;
begin
 perform chessking_live.require_permanent(p_actor);
 if coalesce(p_command->>'type','') not in ('enrollRegistry','linkRegistry') or p_command->>'registryId' is null or p_command->>'registryVersion' is null then raise exception 'Vínculo inválido' using errcode='22023';end if;
 -- Check idempotent receipts before checking the version of a record that may
 -- have subsequently been edited/archived. Lock order: registry then session.
 select * into r from chessking_live.registry where owner_id=p_actor and id=(p_command->>'registryId')::uuid for share;
 perform 1 from chessking_live.sessions where id=p_session and owner_id=p_actor for update;
 if not found then raise exception 'Sessão indisponível' using errcode='42501';end if;
 replay:=public.ck_live_receipt(p_actor,p_session,p_revision,p_operation,p_command);
 if replay is not null then return replay;end if;
 if r.id is null or r.archived or r.version is distinct from (p_command->>'registryVersion')::bigint then raise exception 'Cadastro alterado ou arquivado' using errcode='40001';end if;
 return public.ck_live_commit(p_actor,p_session,p_revision,p_operation,p_command,p_payload);
end $$;
create function public.ck_live_v8_status() returns jsonb language sql immutable security invoker set search_path='' as $$
 select '{"protocol":1,"schema":8,"phase":"reports","collaboration":true,"display":true,"backup":true,"arbitration":true,"registry":true}'::jsonb
$$;
revoke all on function public.ck_live_v8_registry(uuid,text,uuid,jsonb,bigint),public.ck_live_v8_commit_registry(uuid,uuid,bigint,text,jsonb,jsonb),public.ck_live_v8_status() from public,anon,authenticated,service_role;
grant execute on function public.ck_live_v8_registry(uuid,text,uuid,jsonb,bigint),public.ck_live_v8_commit_registry(uuid,uuid,bigint,text,jsonb,jsonb) to service_role;
grant execute on function public.ck_live_v8_status() to anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
