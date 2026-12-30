do $$
begin
 if public.ck_live_v9_status()->>'schema' is distinct from '9' then raise exception 'Schema 009 indisponível';end if;
 if has_function_privilege('anon','public.ck_live_v9_delete(uuid,uuid,bigint)','EXECUTE') or has_function_privilege('authenticated','public.ck_live_v9_delete(uuid,uuid,bigint)','EXECUTE') or not has_function_privilege('service_role','public.ck_live_v9_delete(uuid,uuid,bigint)','EXECUTE') then raise exception 'Privilégio de exclusão incorreto';end if;
end $$;
select 'OK — Live exclusão protegida de torneios arquivados' as resultado,public.ck_live_v9_status() as protocolo;
