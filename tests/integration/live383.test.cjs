'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {service}=require('../../server/live/foundation.cjs'),{createHandler}=require('../../server/live/experimental.cjs'),O=require('../../modules/connectivity/operations.js'),R=require('../../modules/live/reports-source.js'),UI=require('../../modules/live/complement.js');
const actor=randomUUID(),sid=randomUUID(),rid=randomUUID(),guest=randomUUID();
const settings={name:'Copa Live',format:'swiss',mode:'manual',color:'white',limit:2};
const cmd=(revision,command)=>({revision,operationId:randomUUID().replaceAll('-',''),command});
test('registry enrollment uses canonical server fields, version, privileged CAS and idempotent receipts',async()=>{
 let state,receipt=null,record={id:rid,name:'Ana',club:'Clube',baseElo:1500,archived:false,version:0},writes=0;
 const rpc=async(name,a)=>{
  assert.equal(a.p_actor,actor);
  if(name==='ck_live_create')return state={id:sid,kind:'individual',revision:0,payload:a.p_payload};
  if(name==='ck_live_receipt')return receipt?.operation.id===a.p_operation?{...state,operation:{...receipt.operation,replayed:true}}:null;
  if(name==='ck_live_read_for_owner')return state;
  if(name==='ck_live_v8_registry'){assert.equal(a.p_id,rid);return record;}
  assert.equal(name,'ck_live_v8_commit_registry');writes++;assert.equal(a.p_command.record,undefined);
  state={...state,revision:state.revision+1,payload:a.p_payload};return receipt={...state,operation:{id:a.p_operation,replayed:false,appliedRevision:state.revision}};
 };
 const s=service({rpc,verifiedActorId:actor});await s.create({creationId:sid,settings});
 const command={type:'enrollRegistry',registryId:rid,registryVersion:0};
 await assert.rejects(s.execute(sid,cmd(0,{...command,record:{name:'Falsificado'}})),/inválido/);
 await assert.rejects(s.execute(sid,cmd(0,{...command,registryVersion:1})),/alterado/);
 const operation=cmd(0,command),x=await s.execute(sid,operation);
 assert.equal(x.payload.events[0].players[0].name,'Ana');assert.equal(x.payload.events[0].players[0].registryId,rid);
 record={...record,version:1,archived:true};assert.equal((await s.execute(sid,operation)).operation.replayed,true);
 await assert.rejects(s.execute(sid,cmd(1,{...command,registryVersion:1})),/arquivado/);assert.equal(writes,1);
});
test('registry endpoint checks verified owner, ignores external actor and forbids ambiguous input',async()=>{
 let anonymous=true,calls=0;
 const url='https://example.supabase.co',h=createHandler({url,publicKey:'sb_publishable_test',serviceKey:'secret',fetcher:async(path,opt)=>{
  if(path.endsWith('/auth/v1/user'))return Response.json({id:anonymous?guest:actor,is_anonymous:anonymous});
  assert(path.endsWith('ck_live_v8_registry'));const a=JSON.parse(opt.body);assert.equal(a.p_actor,actor);calls++;return Response.json([]);
 }});
 const call=body=>h(new Request(url,{method:'POST',headers:{Authorization:'Bearer eyJ.test.jwt-valid-1234567890'},body:JSON.stringify(body)}));
 assert.equal((await call({action:'registry',mode:'list'})).status,403);assert.equal(calls,0);anonymous=false;
 assert.equal((await call({action:'registry',mode:'list',actorId:guest})).status,200);assert.equal(calls,1);
 assert.notEqual((await call({action:'registry',mode:'save',record:{id:rid,name:'Ana'},version:null})).status,200);assert.equal(calls,1);
});
test('reports use owner snapshots only and reject foreign events, enforce bounded history',async()=>{
 const t=O.N.create(settings,sid),payload=O.F.payload({events:[t],registry:[],teamEvents:[],meetings:[]},'individual',sid);
 const api={api:async(action,body)=>{
  if(action==='list')return [{id:sid,role:'admin'},{id:guest,role:'arbiter'}];
  if(action==='registry')return {items:[]};
  assert.equal(action,'read');assert.deepEqual(body,{id:sid,role:'admin'});return {id:sid,kind:'individual',payload};
 }};
 const d=await R.dataset(api);assert.equal(d.events.length,1);assert.equal(d.events[0].id,sid);
 await assert.rejects(R.dataset(api,guest),/indisponível/);
 await assert.rejects(R.dataset({api:async()=>Array.from({length:51},()=>({id:randomUUID(),role:'admin'}))}),/50 torneios/);
 const rows=UI.awardRows(t,require('../../modules/players/categories.js'),require('../../core/engine.js'));assert.equal(rows[0][0],'Grupo');
});
