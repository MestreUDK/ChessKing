-- Read-only validation after migration 003.
do $$
begin
 if public.ck_live_v3_status() is distinct from '{"protocol":1,"schema":3,"phase":"sync","collaboration":true}'::jsonb then raise exception 'Versão incorreta'; end if;
 if not exists(select 1 from pg_class where oid='public.ck_live_signal'::regclass and relrowsecurity) then raise exception 'RLS ausente'; end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='ck_live_signal' and policyname='ck_live_signal_read') then raise exception 'Política ausente'; end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='ck_live_signal') then raise exception 'Realtime ausente'; end if;
 if has_table_privilege('anon','public.ck_live_signal','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') or
 not has_table_privilege('authenticated','public.ck_live_signal','SELECT') or
 has_table_privilege('authenticated','public.ck_live_signal','INSERT,UPDATE,DELETE,TRUNCATE')
 then raise exception 'Privilégios do sinal incorretos'; end if;
 if has_function_privilege('authenticated','public.ck_live_v3_result(uuid,uuid,text,bigint,text,jsonb,bigint,jsonb)','EXECUTE') or
 has_function_privilege('anon','public.ck_live_v3_result(uuid,uuid,text,bigint,text,jsonb,bigint,jsonb)','EXECUTE') or
 not has_function_privilege('service_role','public.ck_live_v3_result(uuid,uuid,text,bigint,text,jsonb,bigint,jsonb)','EXECUTE') then raise exception 'Privilégio RPC incorreto'; end if;
 if exists(select 1 from chessking_live.sessions s left join public.ck_live_signal t on t.session_id=s.id where t.revision is distinct from s.revision) then raise exception 'Sinal inconsistente'; end if;
end $$;
select 'OK — Live sincronização, Realtime e isolamento' as resultado, public.ck_live_v3_status() as protocolo;
