do $$
begin
 if public.ck_live_v10_status()->>'schema' is distinct from '10' then raise exception 'Schema 010 indisponível';end if;
 if has_function_privilege('anon','public.ck_live_v10_meetings(uuid,text,uuid,bigint,jsonb)','EXECUTE') or has_function_privilege('authenticated','public.ck_live_v10_meetings(uuid,text,uuid,bigint,jsonb)','EXECUTE') or not has_function_privilege('service_role','public.ck_live_v10_meetings(uuid,text,uuid,bigint,jsonb)','EXECUTE') then raise exception 'Privilégio de eventos incorreto';end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='chessking_live' and c.relname in ('meetings','meeting_refs') and not c.relrowsecurity) then raise exception 'RLS ausente';end if;
 if has_table_privilege('authenticated','chessking_live.meetings','SELECT') or has_table_privilege('anon','chessking_live.meeting_refs','SELECT') or has_table_privilege('service_role','chessking_live.meetings','INSERT') then raise exception 'Acesso direto indevido';end if;
end $$;
select 'OK — Live eventos multicategorias, isolamento e privilégios' as resultado,public.ck_live_v10_status() as protocolo;
