do $$
declare sig text;
begin
 if public.ck_live_v7_status()->>'schema' is distinct from '7' then raise exception 'Schema 007 indisponível';end if;
 foreach sig in array array['public.ck_live_v7_invites(uuid,uuid,text,uuid,text,text,text[],integer,integer,text,bigint)','public.ck_live_v7_join(uuid,text,boolean)','public.ck_live_v7_member_read(uuid,uuid)','public.ck_live_v7_member_commit(uuid,uuid,bigint,text,jsonb,jsonb)','public.ck_live_v7_result(uuid,uuid,bigint,text,jsonb,bigint,jsonb)','public.ck_live_v7_audit(uuid,uuid)'] loop
  if has_function_privilege('anon',sig,'EXECUTE') or has_function_privilege('authenticated',sig,'EXECUTE') or not has_function_privilege('service_role',sig,'EXECUTE') then raise exception 'Privilégio incorreto: %',sig;end if;
 end loop;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='chessking_live' and c.relname in ('code_attempts','access_audit') and not c.relrowsecurity) then raise exception 'RLS ausente';end if;
 if has_table_privilege('authenticated','chessking_live.code_attempts','SELECT') or has_table_privilege('anon','chessking_live.access_audit','SELECT') then raise exception 'Dados privados expostos';end if;
end $$;
select 'OK — Live arbitragem, privilégios e códigos protegidos' as resultado,public.ck_live_v7_status() as protocolo;
