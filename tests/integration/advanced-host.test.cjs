'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {openStore}=require('../../server/host/database'),{createServer}=require('../../server/host/http'),{B,F,N}=require('../../server/host/core');
const Docs=require('../../modules/documents/documents'),Stats=require('../../modules/statistics/statistics');
const individual=()=>({creationId:randomUUID(),settings:{name:'Individual',format:'swiss',mode:'manual',limit:1,color:'white'}});
const team=()=>({creationId:randomUUID(),kind:'team',settings:{name:'Coletivo',format:'rr',boards:2,limit:1}});
const op=()=>randomUUID().replaceAll('-','');
function setup(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ck331-')),file=path.join(dir,'db');let store=openStore(file);t.after(()=>{store.stop();fs.rmSync(dir,{recursive:true,force:true});});return {get store(){return store;},restart(){store.stop();store=openStore(file);}};}
function teamCmd(name){return {type:'addTeam',team:{name,captain:'',members:[name+' A',name+' B',name+' C']}};}
test('equipes nativas idempotentes, edição, escalação, revisão por tabuleiro e colaboração',async t=>{
 const {store}=setup(t),req=team();let s=await store.createNative(req);assert.equal(s.kind,'team');assert.equal((await store.createNative(req)).id,s.id);
 await assert.rejects(store.createNative({...req,settings:{...req.settings,boards:3}}),e=>e.status===409);
 assert.throws(()=>store.command(s.id,0,{type:'addTeam',team:{name:'Incompleta',captain:'',members:['A']}}));
 for(const name of ['Azul','Verde'])s=store.command(s.id,s.revision,teamCmd(name),op());
 let d=store.get(s.id);s=store.command(s.id,s.revision,{type:'editTeam',id:d.teams[0].id,team:{name:'Azul 2',captain:'A',members:['A','B','C']}});
 s=store.command(s.id,s.revision,{type:'generate'});d=store.get(s.id);const m=d.lineups[0],a=d.teams.find(x=>x.id===m.a),b=d.teams.find(x=>x.id===m.b),g=d.games[0],revision=d.revision;
 s=store.command(s.id,s.revision,{type:'lineup',round:1,game:0,a:[a.members[2].id,a.members[1].id],b:[b.members[0].id,b.members[2].id]});
 assert.throws(()=>store.command(s.id,revision,{type:'result',round:1,game:g.game,board:g.board,gameRevision:g.gameRevision,result:'1-0'}),e=>e.status===409);
 const invite=store.invite(s.id,s.revision,null,null,['result']),member=store.join(invite.token,'Árbitro'),v=store.arbiterView(member.token);
 assert.equal(v.teams,undefined);assert.throws(()=>store.arbiterCommand(member.token,v.revision,teamCmd('X'),op()),e=>e.status===403);
 const game=v.games[0];store.arbiterCommand(member.token,v.revision,{type:'result',round:1,game:game.game,board:game.board,gameRevision:game.gameRevision,result:'1-0'},op());d=store.get(s.id);
 assert.throws(()=>store.command(s.id,d.revision,{type:'lineup',round:1,game:0,a:[a.members[0].id,a.members[1].id],b:[b.members[0].id,b.members[1].id]}),/resultados/);
 assert.throws(()=>store.command(s.id,d.revision,{type:'removeTeam',id:a.id}),/primeira rodada/);
 assert.equal(B.parse(store.exportData(s.id,'backup')).teamEvents[0].teams.length,2);
});
test('cadastro, recibo, vínculo nativo, Elo histórico, eventos e backup geral persistem',async t=>{
 const env=setup(t);let store=env.store;
 const record={id:randomUUID(),name:'Ana',club:'8 A',baseElo:1500,archived:false},request={revision:0,operationId:randomUUID(),command:{type:'saveRegistry',record}};
 assert.equal(store.catalogCommand(request).revision,1);assert(store.catalogCommand(request).operation.replayed);
 assert.throws(()=>store.catalogCommand({...request,operationId:randomUUID()}),e=>e.status===409);
 let s=await store.createNative(individual()),u=await store.createNative(individual());
 for(const id of [s.id,u.id]){
  store.command(id,0,{type:'enrollRegistry',registryId:record.id});assert.throws(()=>store.command(id,1,{type:'enrollRegistry',registryId:record.id}),/já está inscrito/);
  store.command(id,1,{type:'addPlayer',player:{name:'Bruno',elo:1500}});
 }
 const meeting={id:randomUUID(),name:'Festival',refs:[{kind:'individual',id:s.id,start:1},{kind:'individual',id:u.id,start:1}]};
 let c=store.catalogCommand({revision:1,operationId:randomUUID(),command:{type:'saveMeeting',meeting}});assert.equal(c.meetings[0].overlaps.length,1);assert.equal(c.meetings[0].conflicts.confirmed.length,1);
 s=store.command(s.id,2,{type:'generate'});const g=s.games[0];s=store.command(s.id,s.revision,{type:'result',round:1,game:g.game,result:g.white==='Ana'?'1-0':'0-1'});assert(s.finished);c=store.catalog();assert.equal(c.registry[0].rating,1510);assert.equal(c.meetings[0].tables.length,1);
 s=store.command(s.id,s.revision,{type:'awardSettings',groups:[{id:'a',type:'club',name:'8 A',value:'8 A',top:1}],exclusive:true});assert.equal(store.get(s.id).awardReport[0].rows[0].award,1);
 const data=store.catalogData();assert.equal(data.events.length,2);assert.equal(data.meetings.length,1);assert.equal(data.registry.length,1);assert.equal(Stats.build(data).games.length,1);assert.match(Docs.html(Docs.model(data.events[0],'participation')),/Ana/);
 env.restart();store=env.store;assert.equal(store.catalog().revision,2);assert(store.catalogCommand(request).operation.replayed);
 const update={...record,name:'Ana Nova',archived:true};store.catalogCommand({revision:2,operationId:randomUUID(),command:{type:'saveRegistry',record:update}});assert.equal(store.get(s.id).players[0].name,'Ana');assert.equal(store.catalogData().registry[0].name,'Ana Nova');
});
test('transferências antigas não adquirem vínculos novos e cadastros conflitantes são isolados no backup',async t=>{
 const {store}=setup(t),id=randomUUID(),record={id,name:'Original',club:'',baseElo:1500,archived:false};store.catalogCommand({revision:0,operationId:randomUUID(),command:{type:'saveRegistry',record}});
 const old=N.create(individual().settings,'old');old.players=[{id:'p1',name:'Outro',seed:1,elo:1500,club:'',active:true,registryId:id}];const req=await F.createRequest({events:[old],registry:[{...record,name:'Outro'}]},'individual','old');
 const s=await store.importRequest(F.serialize(req));assert.throws(()=>store.command(s.id,0,{type:'enrollRegistry',registryId:id}),/criados no Host/);
 const b=store.catalogData();assert.equal(b.registry.length,2);assert.notEqual(b.events[0].players[0].registryId,id);store.close(s.id,0);assert(await store.exportReturn(s.id));
});
test('HTTP: catálogo, backup e relatórios somente no administrador; proteção CSRF',async t=>{
 const {store}=setup(t),admin=createServer(store),lan=createServer(store,{admin:false});t.after(async()=>{await Promise.all([admin,lan].map(s=>new Promise(r=>{s.close(r);s.closeAllConnections();})));});
 for(const s of [admin,lan])await new Promise(r=>s.listen(0,'127.0.0.1',r));const a='http://127.0.0.1:'+admin.address().port,l='http://127.0.0.1:'+lan.address().port;
 for(const p of ['/api/v1/catalog','/api/v1/catalog/data','/api/v1/catalog/backup','/reports/documents.html','/reports/statistics.html','/advanced.js']){assert.equal((await fetch(a+p)).status,200,p);assert([403,404].includes((await fetch(l+p)).status),p);}
 assert.equal((await fetch(a+'/reports/sw.js')).status,404);assert.equal((await fetch(a+'/reports/package.json')).status,404);
 const post=(headers)=>fetch(a+'/api/v1/catalog/command',{method:'POST',headers:{Origin:a,'Content-Type':'application/json',...headers},body:JSON.stringify({revision:0,operationId:randomUUID(),command:{type:'saveRegistry',record:{id:randomUUID(),name:'Ana',club:'',baseElo:null,archived:false}}})});
 assert.equal((await post({})).status,403);const csrf=(await(await fetch(a+'/api/v1/config')).json()).csrf;assert.equal((await post({'X-ChessKing-CSRF':csrf})).status,200);
});
