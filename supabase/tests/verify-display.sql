do $$
begin
 if public.ck_live_v5_status() is distinct from '{"protocol":1,"schema":5,"phase":"display","collaboration":true,"display":true}'::jsonb then raise exception 'Versão incorreta';end if;
 if has_function_privilege('anon','public.ck_live_v5_display_read(text,bigint)','EXECUTE') or has_function_privilege('authenticated','public.ck_live_v5_display_read(text,bigint)','EXECUTE') or not has_function_privilege('service_role','public.ck_live_v5_display_read(text,bigint)','EXECUTE') then raise exception 'Privilégio de leitura incorreto';end if;
 if has_function_privilege('anon','public.ck_live_v5_display_manage(uuid,uuid,text,text)','EXECUTE') or has_function_privilege('authenticated','public.ck_live_v5_display_manage(uuid,uuid,text,text)','EXECUTE') or not has_function_privilege('service_role','public.ck_live_v5_display_manage(uuid,uuid,text,text)','EXECUTE') then raise exception 'Privilégio de gestão incorreto';end if;
 if not (select relrowsecurity from pg_class where oid='chessking_live.display_links'::regclass) or has_table_privilege('anon','chessking_live.display_links','SELECT') or has_table_privilege('authenticated','chessking_live.display_links','SELECT') or has_table_privilege('service_role','chessking_live.display_links','SELECT') then raise exception 'Isolamento incorreto';end if;
end $$;
select 'OK — Live Display, acesso somente leitura e isolamento' as resultado, public.ck_live_v5_status() as protocolo;
