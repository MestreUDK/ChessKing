-- Run after migration in the Supabase SQL Editor. Read-only verification.
-- Fails loudly if any client can bypass the RPC boundary.
do $$
declare r text; t text; f text;
begin
  if public.ck_live_status() <> '{"protocol":1,"schema":1,"phase":"foundation","collaboration":false}'::jsonb then
    raise exception 'Protocolo Live inesperado';
  end if;
  foreach r in array array['anon','authenticated','service_role'] loop
    if has_schema_privilege(r,'chessking_live','USAGE') then raise exception 'Schema privado exposto: %',r; end if;
    foreach t in array array['sessions','receipts'] loop
      if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='chessking_live' and c.relname=t and c.relrowsecurity) then
        raise exception 'RLS ausente: %',t;
      end if;
      if has_table_privilege(r,'chessking_live.'||t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') then
        raise exception 'Acesso direto indevido: % %',r,t;
      end if;
    end loop;
  end loop;
  foreach f in array array['ck_live_read_for_owner(uuid,uuid)','ck_live_create(uuid,uuid,text,jsonb,jsonb)','ck_live_receipt(uuid,uuid,bigint,text,jsonb)','ck_live_commit(uuid,uuid,bigint,text,jsonb,jsonb)'] loop
    if has_function_privilege('anon','public.'||f,'EXECUTE') or has_function_privilege('authenticated','public.'||f,'EXECUTE') or not has_function_privilege('service_role','public.'||f,'EXECUTE') then
      raise exception 'Permissão de escrita indevida: %',f;
    end if;
  end loop;
  if has_function_privilege('anon','public.ck_live_read(uuid)','EXECUTE') or has_function_privilege('anon','public.ck_live_list()','EXECUTE')
     or not has_function_privilege('authenticated','public.ck_live_read(uuid)','EXECUTE')
     or not has_function_privilege('authenticated','public.ck_live_list()','EXECUTE') then raise exception 'Permissões de leitura incorretas'; end if;
end $$;
select 'OK — fundação ChessKing Live, RLS e privilégios' as resultado, public.ck_live_status() as protocolo;
