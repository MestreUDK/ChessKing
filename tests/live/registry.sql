begin;
set local role service_role;
do $$
declare a uuid:='00000000-0000-4000-8000-000000000001';b uuid:='00000000-0000-4000-8000-000000000002';g uuid:='00000000-0000-4000-8000-000000000003';s uuid:='00000000-0000-4000-8000-000000000070';r uuid:='00000000-0000-4000-8000-000000000071';x jsonb; rec jsonb:='{"name":"Ana","club":"A","baseElo":1500,"archived":false}'; cmd jsonb;
begin
 x:=public.ck_live_v8_registry(a,'save',r,rec,null);
 if x->>'version' is distinct from '0' then raise exception 'Versão incorreta';end if;
 x:=public.ck_live_v8_registry(a,'save',r,rec,null);if x->>'version' is distinct from '0' then raise exception 'Criação duplicada';end if;
 if public.ck_live_v8_registry(b,'list') is distinct from '[]'::jsonb then raise exception 'Cadastro exposto a terceiro';end if;
 begin perform public.ck_live_v8_registry(b,'read',r);raise exception 'Leitura cruzada';exception when insufficient_privilege then null;end;
 begin perform public.ck_live_v8_registry(g,'list');raise exception 'Árbitro leu cadastro';exception when insufficient_privilege then null;end;
 perform public.ck_live_create(a,s,'individual','{}','{"events":[{"name":"Teste"}]}');
 cmd:=jsonb_build_object('type','enrollRegistry','registryId',r,'registryVersion',0);
 x:=public.ck_live_v8_commit_registry(a,s,0,repeat('a',32),cmd,'{"events":[{"name":"Teste"}]}');
 if x#>>'{operation,replayed}' is distinct from 'false' then raise exception 'Recibo incorreto';end if;
 perform public.ck_live_v8_registry(a,'save',r,rec||'{"archived":true}',0);
 x:=public.ck_live_v8_commit_registry(a,s,0,repeat('a',32),cmd,'{"events":[{"name":"Teste"}]}');
 if x#>>'{operation,replayed}' is distinct from 'true' then raise exception 'Não recuperou recibo após arquivar';end if;
 begin perform public.ck_live_v8_commit_registry(a,s,1,repeat('b',32),cmd,'{"events":[{"name":"Teste"}]}');raise exception 'Cadastro arquivado permitido';exception when serialization_failure then null;end;
 begin perform public.ck_live_v8_registry(a,'save',r,rec,0);raise exception 'Versão antiga aceita';exception when serialization_failure then null;end;
 perform public.ck_live_v8_registry(a,'save',r,rec,1);
 x:=public.ck_live_v8_registry(a,'read',r);if x->>'version' is distinct from '2' or x->>'archived' is distinct from 'false' then raise exception 'Reativação falhou';end if;
end $$;
rollback;
select 'OK — registry isolado, versionamento, arquivamento e recibos' as resultado;
