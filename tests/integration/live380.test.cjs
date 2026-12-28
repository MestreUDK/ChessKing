'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {service}=require('../../server/live/foundation.cjs'),{createHandler}=require('../../server/live/experimental.cjs'),O=require('../../modules/connectivity/operations.js');
const actor=randomUUID(),oldId=randomUUID(),newId=randomUUID(),url='https://fake.supabase.co',key='sb_publishable_test';
const create=kind=>kind==='individual'?O.N.create({name:'Original',format:'swiss',mode:'manual',color:'white',limit:2},oldId):O.makeTeam({name:'Equipes',format:'swiss',boards:1,limit:2},oldId);
function backup(kind){
 const t=create(kind),d=O.F.payload({events:kind==='individual'?[t]:[],teamEvents:kind==='team'?[t]:[],registry:[],meetings:[]},kind,oldId);
 if(kind==='individual'){
  let x=O.apply(d,kind,{type:'enroll',list:'Ana;1500;A\nBeto;1400;B',columns:['elo','club']});
  const p=x.events[0].players[0];x=O.apply(x,kind,{type:'editPlayer',id:p.id,player:{...p,name:'Ana Maria',category:'A',school:'Escola',age:11}});
  x=O.apply(x,kind,{type:'playerActive',id:p.id,active:false});assert.equal(x.events[0].players[0].active,false);
  x=O.apply(x,kind,{type:'playerActive',id:p.id,active:true});x=O.apply(x,kind,{type:'generate'});return O.apply(x,kind,{type:'result',round:1,game:0,result:'1-0'});
 }
 let x=O.apply(d,kind,{type:'addTeam',team:{name:'Azul',captain:'Ana',members:['Ana']}});
 x=O.apply(x,kind,{type:'editTeam',id:x.teamEvents[0].teams[0].id,team:{name:'Azul FC',captain:'Ana',members:['Ana']}});
 x=O.apply(x,kind,{type:'addTeam',team:{name:'Verde',captain:'Beto',members:['Beto']}});x=O.apply(x,kind,{type:'generate'});
 return O.apply(x,kind,{type:'result',round:1,game:0,board:0,result:'1-0'});
}
test('restore copies individual and team snapshots, preserving results and origin; no overwrite',async()=>{
 for(const kind of ['individual','team']){
  const b=backup(kind),before=JSON.stringify(b);let stored,request,commits=0;
  const svc=service({verifiedActorId:actor,rpc:async(name,a)=>{
   assert.equal(name,'ck_live_create');assert.equal(a.p_actor,actor);assert.equal(a.p_session,newId);
   if(stored){assert.deepEqual(a.p_request,request);return {...stored,replayed:true};}
   commits++;request=structuredClone(a.p_request);stored={id:newId,kind,revision:0,payload:structuredClone(a.p_payload)};return {...stored,replayed:false};
  }});
  const x=await svc.importCopy({creationId:newId,backup:b}),t=O.competition(x.payload,kind);
  assert.equal(t.id,newId);assert.equal(t.ratingSource??t.source,oldId);assert.equal(x.projection.games[0].result,'1-0');assert.equal(JSON.stringify(b),before);
  assert.equal(O.B.parse(JSON.stringify(x.payload)).version,10);
  assert.equal((await svc.importCopy({creationId:newId,backup:b})).replayed,true);assert.equal(commits,1);
  await assert.rejects(svc.importCopy({creationId:oldId,backup:b}),/nova identidade/);
  await assert.rejects(svc.importCopy({creationId:newId,backup:{...b,version:9}}),/v10/);
  await assert.rejects(svc.importCopy({creationId:newId,backup:{...b,events:[...b.events,...b.events],teamEvents:[...b.teamEvents,...b.teamEvents]}}));
 }
});
test('data APIs forbid guests, derive actor from Auth and enforce normal request limit',async()=>{
 let anonymous=true,calls=[];
 const handler=createHandler({url,publicKey:key,serviceKey:'server-secret',fetcher:async(p,o)=>{const a=o.body?JSON.parse(o.body):null;calls.push({p,a});
  if(p.endsWith('/auth/v1/user'))return Response.json({id:actor,is_anonymous:anonymous});
  if(p.endsWith('ck_live_v6_archive')){assert.equal(a.p_actor,actor);return Response.json({id:oldId,archivedAt:'2026-12-28'});}
  if(p.endsWith('ck_live_v6_list'))return Response.json([]);
  throw Error('unexpected');
 }});
 const invoke=(body,auth=true)=>handler(new Request(url,{method:'POST',headers:auth?{authorization:'Bearer eyJ.test.jwt-valid-1234567890'}:{},body:JSON.stringify(body)}));
 assert.equal((await invoke({action:'import-copy',input:{creationId:newId,backup:backup('individual')}})).status,403);
 assert.equal((await invoke({action:'archive',id:oldId,archived:true})).status,403);
 assert.equal((await invoke({action:'archive',id:oldId,archived:true},false)).status,401);
 anonymous=false;assert.equal((await invoke({action:'archive',id:oldId,archived:true,actor:'forged'})).status,200);
 assert.equal((await invoke({action:'archive',id:oldId,archived:true,extra:'x'.repeat(100000)})).status,413);
 assert.equal((await invoke({action:'list'})).status,200);
});
