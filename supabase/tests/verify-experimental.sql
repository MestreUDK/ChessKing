-- Read-only. Run in the Supabase SQL Editor after migration 002.
do $$
declare r text; t text; f text;
begin
 if public.ck_live_v2_status() is distinct from '{"protocol":1,"schema":2,"phase":"experimental","collaboration":true}'::jsonb then raise exception 'Versão Live incorreta'; end if;
 foreach t in array array['invites','members'] loop
  if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='chessking_live' and c.relname=t and c.relrowsecurity) then raise exception 'RLS ausente: %',t; end if;
  foreach r in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(r,'chessking_live.'||t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') then raise exception 'Acesso direto indevido: %',r; end if;
  end loop;
 end loop;
 foreach f in array array['ck_live_v2_list(uuid)','ck_live_v2_invites(uuid,uuid,text,uuid,text,text)','ck_live_v2_join(uuid,text)','ck_live_v2_member_read(uuid,uuid)','ck_live_v2_member_commit(uuid,uuid,bigint,text,jsonb,jsonb)'] loop
  if has_function_privilege('anon','public.'||f,'EXECUTE') or has_function_privilege('authenticated','public.'||f,'EXECUTE') or not has_function_privilege('service_role','public.'||f,'EXECUTE') then raise exception 'Permissão indevida: %',f; end if;
 end loop;
end $$;
select 'OK — Live experimental, convites e isolamento' as resultado, public.ck_live_v2_status() as protocolo;
