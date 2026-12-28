-- Read-only verification after migration 006.
do $$
begin
 if public.ck_live_v6_status() is distinct from '{"protocol":1,"schema":6,"phase":"data","collaboration":true,"display":true,"backup":true}'::jsonb then raise exception 'Versão incorreta';end if;
 if not exists(select 1 from information_schema.columns where table_schema='chessking_live' and table_name='sessions' and column_name='archived_at') then raise exception 'Arquivamento indisponível';end if;
 if has_function_privilege('anon','public.ck_live_v6_archive(uuid,uuid,boolean)','EXECUTE') or has_function_privilege('authenticated','public.ck_live_v6_archive(uuid,uuid,boolean)','EXECUTE') or not has_function_privilege('service_role','public.ck_live_v6_archive(uuid,uuid,boolean)','EXECUTE') then raise exception 'Privilégio de arquivo incorreto';end if;
 if has_function_privilege('anon','public.ck_live_v6_list(uuid)','EXECUTE') or has_function_privilege('authenticated','public.ck_live_v6_list(uuid)','EXECUTE') or not has_function_privilege('service_role','public.ck_live_v6_list(uuid)','EXECUTE') then raise exception 'Privilégio de catálogo incorreto';end if;
end $$;
select 'OK — Live dados, catálogo e arquivamento protegido' as resultado,public.ck_live_v6_status() as protocolo;
