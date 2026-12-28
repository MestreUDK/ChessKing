do $$
declare sig text;
begin
 if public.ck_live_v8_status()->>'schema' is distinct from '8' then raise exception 'Schema 008 indisponível';end if;
 foreach sig in array array['public.ck_live_v8_registry(uuid,text,uuid,jsonb,bigint)','public.ck_live_v8_commit_registry(uuid,uuid,bigint,text,jsonb,jsonb)'] loop
  if has_function_privilege('anon',sig,'EXECUTE') or has_function_privilege('authenticated',sig,'EXECUTE') or not has_function_privilege('service_role',sig,'EXECUTE') then raise exception 'Privilégio incorreto: %',sig;end if;
 end loop;
 if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='chessking_live' and c.relname='registry' and c.relrowsecurity) then raise exception 'RLS ausente';end if;
 if has_table_privilege('authenticated','chessking_live.registry','SELECT') or has_table_privilege('anon','chessking_live.registry','SELECT') or has_table_privilege('service_role','chessking_live.registry','SELECT') then raise exception 'Cadastro exposto';end if;
end $$;
select 'OK — Live relatórios e cadastro permanente protegido' as resultado,public.ck_live_v8_status() as protocolo;
