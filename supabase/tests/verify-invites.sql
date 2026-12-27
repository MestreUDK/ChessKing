-- Read-only verification after migration 004.
do $$
begin
 if public.ck_live_v4_status() is distinct from '{"protocol":1,"schema":4,"phase":"sync","collaboration":true}'::jsonb then raise exception 'Versão incorreta';end if;
 if has_function_privilege('authenticated','public.ck_live_v2_join(uuid,text)','EXECUTE') or has_function_privilege('anon','public.ck_live_v2_join(uuid,text)','EXECUTE') or not has_function_privilege('service_role','public.ck_live_v2_join(uuid,text)','EXECUTE') then raise exception 'Privilégio de convite incorreto';end if;
end $$;
select 'OK — Live recuperação de convites' as resultado, public.ck_live_v4_status() as protocolo;
