-- Live multicategorias: agrupamentos privados, sem duplicação de resultados.
begin;
create table chessking_live.meetings (
 owner_id uuid not null references auth.users(id) on delete restrict,
 id uuid not null,
 name text not null check(length(btrim(name)) between 1 and 100),
 version bigint not null default 0 check(version between 0 and 9007199254740991),
 primary key(owner_id,id)
);
alter table chessking_live.sessions add constraint ck_live_session_owner_kind unique(owner_id,id,kind);
create table chessking_live.meeting_refs (
 owner_id uuid not null,
 meeting_id uuid not null,
 session_id uuid not null,
 kind text not null check(kind in ('individual','team')),
 start_table integer not null check(start_table between 1 and 1000000),
 position integer not null check(position between 1 and 50),
 primary key(owner_id,meeting_id,session_id),
 unique(owner_id,meeting_id,position),
 foreign key(owner_id,meeting_id) references chessking_live.meetings(owner_id,id) on delete cascade,
 foreign key(owner_id,session_id,kind) references chessking_live.sessions(owner_id,id,kind) on delete restrict
);
create index ck_live_meeting_session on chessking_live.meeting_refs(owner_id,session_id,kind);
alter table chessking_live.meetings enable row level security;
alter table chessking_live.meeting_refs enable row level security;
revoke all on chessking_live.meetings,chessking_live.meeting_refs from public,anon,authenticated,service_role;
create function chessking_live.meeting_json(m chessking_live.meetings) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',m.id,'name',m.name,'version',m.version,'refs',coalesce(
 (select jsonb_agg(jsonb_build_object('id',r.session_id,'kind',r.kind,'start',r.start_table) order by r.position)
 from chessking_live.meeting_refs r where r.owner_id=m.owner_id and r.meeting_id=m.id),'[]'::jsonb))
$$;
revoke all on function chessking_live.meeting_json(chessking_live.meetings) from public,anon,authenticated,service_role;
create function public.ck_live_v10_meetings(p_actor uuid,p_action text,p_id uuid default null,p_version bigint default null,p_record jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m chessking_live.meetings; refs jsonb; r jsonb; cleaned jsonb:='[]'::jsonb; n text; pos integer:=0;
begin
 perform chessking_live.require_permanent(p_actor);
 if p_action='list' then
  return coalesce((select jsonb_agg(chessking_live.meeting_json(v) order by lower(v.name),v.id) from chessking_live.meetings v where v.owner_id=p_actor),'[]'::jsonb);
 end if;
 if p_id is null or p_action not in ('save','delete') or p_action is null then raise exception 'Evento inválido' using errcode='22023';end if;
 -- Serialize all changes to the grouping catalogue of this organizer.
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,10));
 select * into m from chessking_live.meetings where owner_id=p_actor and id=p_id for update;
 if p_action='delete' then
  if m.id is null then raise exception 'Evento indisponível' using errcode='42501';end if;
  if p_version is distinct from m.version then raise exception 'Evento alterado' using errcode='40001';end if;
  delete from chessking_live.meetings where owner_id=p_actor and id=p_id;
  return jsonb_build_object('id',p_id,'deleted',true);
 end if;
 if jsonb_typeof(p_record) is distinct from 'object' or jsonb_typeof(p_record->'name') is distinct from 'string' or jsonb_typeof(p_record->'refs') is distinct from 'array' then raise exception 'Evento inválido' using errcode='22023';end if;
 n:=btrim(p_record->>'name');refs:=p_record->'refs';
 if length(n) not between 1 and 100 or jsonb_array_length(refs)>50 then raise exception 'Evento inválido' using errcode='22023';end if;
 for r in select value from jsonb_array_elements(refs) loop
  if jsonb_typeof(r) is distinct from 'object' or jsonb_typeof(r->'id') is distinct from 'string' or coalesce(r->>'kind','') not in ('individual','team') or jsonb_typeof(r->'start') is distinct from 'number' or (r->>'start') !~ '^[0-9]{1,7}$' or (r->>'start')::integer not between 1 and 1000000 then raise exception 'Vínculo inválido' using errcode='22023';end if;
  if exists(select 1 from jsonb_array_elements(cleaned) e where e->>'id'=(r->>'id')::uuid::text) then raise exception 'Vínculo duplicado' using errcode='22023';end if;
  perform 1 from chessking_live.sessions where owner_id=p_actor and id=(r->>'id')::uuid and kind=r->>'kind' for key share;
  if not found then raise exception 'Competição indisponível' using errcode='42501';end if;
  cleaned:=cleaned||jsonb_build_array(jsonb_build_object('id',(r->>'id')::uuid,'kind',r->>'kind','start',(r->>'start')::integer));
 end loop;
 if m.id is not null then
  if p_version is distinct from m.version then
   if p_version is null and m.version=0 and m.name=n and chessking_live.meeting_json(m)->'refs'=cleaned then return chessking_live.meeting_json(m);end if;
   raise exception 'Evento alterado' using errcode='40001';
  end if;
  update chessking_live.meetings set name=n,version=version+1 where owner_id=p_actor and id=p_id returning * into m;
  delete from chessking_live.meeting_refs where owner_id=p_actor and meeting_id=p_id;
 else
  if p_version is not null then raise exception 'Evento indisponível' using errcode='40001';end if;
  if (select count(*) from chessking_live.meetings where owner_id=p_actor)>=200 then raise exception 'Limite de eventos' using errcode='22023';end if;
  insert into chessking_live.meetings(owner_id,id,name) values(p_actor,p_id,n) returning * into m;
 end if;
 for r in select value from jsonb_array_elements(cleaned) loop
  pos:=pos+1;
  insert into chessking_live.meeting_refs values(p_actor,p_id,(r->>'id')::uuid,r->>'kind',(r->>'start')::integer,pos);
 end loop;
 return chessking_live.meeting_json(m);
end $$;
-- Preserve existing delete safeguards and require explicit unlinking first.
create or replace function public.ck_live_v9_delete(p_actor uuid,p_session uuid,p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s chessking_live.sessions;
begin
 perform chessking_live.require_permanent(p_actor);
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,10));
 select * into s from chessking_live.sessions where id=p_session and owner_id=p_actor for update;
 if not found then raise exception 'Sessão indisponível' using errcode='42501';end if;
 if s.archived_at is null then raise exception 'Arquive antes de excluir' using errcode='22023';end if;
 if p_revision is null or s.revision is distinct from p_revision then raise exception 'Revisão desatualizada' using errcode='40001';end if;
 if exists(select 1 from chessking_live.meeting_refs where owner_id=p_actor and session_id=p_session) then raise exception 'Desvincule o torneio dos eventos primeiro' using errcode='23503';end if;
 delete from chessking_live.sessions where id=s.id;
 return jsonb_build_object('id',s.id,'deleted',true);
end $$;
create function public.ck_live_v10_status() returns jsonb language sql immutable security invoker set search_path='' as $$
 select '{"protocol":1,"schema":10,"phase":"meetings","collaboration":true,"display":true,"backup":true,"arbitration":true,"registry":true,"deletion":true,"meetings":true}'::jsonb
$$;
revoke all on function public.ck_live_v10_meetings(uuid,text,uuid,bigint,jsonb),public.ck_live_v10_status() from public,anon,authenticated,service_role;
grant execute on function public.ck_live_v10_meetings(uuid,text,uuid,bigint,jsonb) to service_role;
grant execute on function public.ck_live_v10_status() to anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
