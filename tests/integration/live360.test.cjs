'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {service}=require('../../server/live/foundation.cjs');
const {config,checkLive}=require('../../scripts/check-live.cjs');
const {randomUUID}=require('node:crypto');
const actor=randomUUID(),id=randomUUID();
const request=(revision,command)=>({revision,operationId:randomUUID().replaceAll('-',''),command});
function mock(){
 let state=null,creation=null,receipts=new Map(),calls=[];
 const copy=x=>structuredClone(x);
 async function rpc(name,a){
  calls.push(name);assert.equal(a.p_actor,actor);assert.equal(a.p_session,id);
  if(name==='ck_live_create'){
   if(!state){state={id,kind:a.p_kind,revision:0,payload:copy(a.p_payload)};creation=copy(a.p_request);return {...copy(state),replayed:false};}
   assert.deepEqual(a.p_request,creation);return {...copy(state),replayed:true};
  }
  if(name==='ck_live_read_for_owner')return copy(state);
  const old=receipts.get(a.p_operation);
  if(old){assert.equal(old.revision,a.p_revision);assert.deepEqual(old.command,a.p_command);return {...copy(state),operation:{id:a.p_operation,appliedRevision:old.revision+1,replayed:true}};}
  if(name==='ck_live_receipt')return null;
  assert.equal(name,'ck_live_commit');assert.equal(a.p_revision,state.revision);
  receipts.set(a.p_operation,{revision:a.p_revision,command:copy(a.p_command)});
  state={...state,revision:state.revision+1,payload:copy(a.p_payload)};
  return {...copy(state),operation:{id:a.p_operation,appliedRevision:state.revision,replayed:false}};
 }
 return {rpc,calls};
}
const settings={name:'Copa Live',format:'swiss',mode:'manual',color:'white',limit:2};
test('fundação: organização cria e executa comandos pelo motor compartilhado; replay não recalcula',async()=>{
 const m=mock(),s=service({rpc:m.rpc,verifiedActorId:actor});
 let x=await s.create({creationId:id,settings});assert.equal(x.revision,0);
 assert.equal((await s.create({creationId:id,settings})).replayed,true);
 for(const name of ['Ana','João'])x=await s.execute(id,request(x.revision,{type:'addPlayer',player:{name,elo:1500}}));
 const generate=request(x.revision,{type:'generate'});x=await s.execute(id,generate);assert.equal(x.projection.games.length,1);
 x=await s.execute(id,request(x.revision,{type:'result',round:1,game:0,result:'1-0'}));assert.equal(x.projection.games[0].result,'1-0');
 const replay=await s.execute(id,generate);assert.equal(replay.operation.replayed,true);assert.equal(replay.revision,x.revision);
 assert.equal(m.calls.filter(x=>x==='ck_live_commit').length,4);
 assert.match(JSON.stringify(x.payload),/Operação no Live/);
 await assert.rejects(s.execute(id,request(0,{type:'generate'})),/desatualizada/);
 await assert.rejects(s.execute(id,request(x.revision,{type:'saveLocal',raw:'{}'})),/inválido/);
 await assert.rejects(s.execute(id,request(x.revision,{type:'linkRegistry'})),/Identidade Live inválida/);
});
test('regras rejeitam comandos inválidos antes de escrita e não expõem função de snapshot',async()=>{
 const m=mock(),s=service({rpc:m.rpc,verifiedActorId:actor});
 await s.create({creationId:id,settings});
 await assert.rejects(s.execute(id,request(0,{type:'generate'})));
 assert.equal(m.calls.includes('ck_live_commit'),false);
 assert.throws(()=>service({rpc:m.rpc,verifiedActorId:'guest'}));
 assert.deepEqual(Object.keys(s),['create','read','execute','importCopy']);
});
test('sonda HTTPS aceita chave pública, não segue redirects e recusa chave privilegiada',async()=>{
 assert.throws(()=>config('https://evil.example','sb_publishable_abc'));
 assert.throws(()=>config('https://abc.supabase.co','sb_secret_abc'));
 const jwt=role=>'a.'+Buffer.from(JSON.stringify({role})).toString('base64url')+'.z';
 assert.throws(()=>config('https://abc.supabase.co',jwt('service_role')));
 assert.equal(config('https://abc.supabase.co',jwt('anon')).url,'https://abc.supabase.co');
 const status={protocol:1,schema:1,phase:'foundation',collaboration:false};
 assert.deepEqual(await checkLive('https://abc.supabase.co','sb_publishable_test',async(url,options)=>{
  assert.equal(url,'https://abc.supabase.co/rest/v1/rpc/ck_live_status');assert.equal(options.redirect,'error');assert.equal(options.headers.apikey,'sb_publishable_test');return {ok:true,json:async()=>status};
 }),status);
 await assert.rejects(checkLive('https://abc.supabase.co','sb_publishable_test',async()=>({ok:true,json:async()=>({schema:2})})),/incompatível/);
});
test('publicação Web não inclui a infraestrutura privada ou sonda',()=>{
 const {entries}=require('../../scripts/build-web.cjs');for(const item of ['supabase','server','scripts','tests'])assert(!entries.includes(item));
 const base=path.resolve(__dirname,'../..');
 const migration=fs.readFileSync(path.join(base,'supabase/migrations/202612260001_live_foundation.sql'),'utf8');
 assert.match(migration,/sessions enable row level security/);assert.match(migration,/receipts enable row level security/);
 assert.match(migration,/for update/);assert.match(migration,/set search_path = ''/);
 assert.match(migration,/ck_live_commit\(uuid,uuid,bigint,text,jsonb,jsonb\) to service_role/);
});
test('coletivo usa o motor comum, sem aceitar estado arbitrário enviado pelo cliente',async()=>{
 const m=mock(),s=service({rpc:m.rpc,verifiedActorId:actor});
 let x=await s.create({creationId:id,kind:'team',settings:{name:'Equipes',format:'rr',boards:2,limit:2},payload:{injected:true}});
 assert.equal(x.kind,'team');assert.equal(x.payload.injected,undefined);
 for(const name of ['Azul','Verde'])x=await s.execute(id,request(x.revision,{type:'addTeam',team:{name,captain:'',members:[name+' A',name+' B']}}));
 x=await s.execute(id,request(x.revision,{type:'generate'}));assert.equal(x.projection.games.length,2);
});
