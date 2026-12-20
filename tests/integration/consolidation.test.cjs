'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {openStore}=require('../../server/host/database'),{createServer}=require('../../server/host/http'),{E,N,T,B,F}=require('../../server/host/core'),Docs=require('../../modules/documents/documents');
const dConfig={name:'Copa',format:'swiss',mode:'manual',limit:2,color:'white'};
const registryId=randomUUID();
function fixture(){
 const t=N.create(dConfig,'orig-ind'),p=(id,name,seed)=>({id,name,seed,elo:1500,club:'7A',active:true});t.players=[{...p('p1','Ana',1),registryId},p('p2','Bruno',2)];t.rounds.push(E.nextRound(t));t.rounds[0].games[0].result='1-0';
 const team={id:'orig-team',name:'Equipes',format:'rr',boards:2,limit:1,rounds:[],teams:[{id:'a',name:'Azul',captain:'A',members:[{id:'a1',name:'A1'},{id:'a2',name:'A2'}]},{id:'b',name:'Verde',captain:'',members:[{id:'b1',name:'B1'},{id:'b2',name:'B2'}]}]};T.generate(team);for(const m of team.rounds[0].matches)for(const g of m.boards)g.result='1-0';
 return {events:[t],teamEvents:[team],registry:[{id:registryId,name:'Ana',club:'7A',baseElo:1500,archived:false}],meetings:[{id:'meeting',name:'Festival',refs:[{id:t.id,kind:'individual',start:1},{id:team.id,kind:'team',start:20}]}]};
}
function raw(d=fixture()){return JSON.stringify(B.envelope(d));}
function setup(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ck332-')),file=path.join(dir,'db');let store=openStore(file);t.after(()=>{store.stop();fs.rmSync(dir,{recursive:true,force:true});});return {file,get store(){return store;},restart(){store.stop();store=openStore(file);}};}
test('prévia não grava; importação integral, recibo, referências e persistência; reimportação preserva resultados',async t=>{
 const env=setup(t);let s=env.store;const data=raw(),p=s.backupPreview(data,'merge'),id=randomUUID();
 assert.equal(p.stats.individualAdded,1);assert.equal(p.stats.teamAdded,1);assert.equal(p.stats.meetingsAdded,1);assert.equal(s.list().length,0);
 const [a,b]=await Promise.all([s.backupImport(data,'merge',p.token,id),s.backupImport(data,'merge',p.token,id)]);assert.equal(a.sessions.length,2);assert.deepEqual(a.sessions,b.sessions);assert(a.replayed||b.replayed);
 const full=s.catalogData(),ind=full.events[0],team=full.teamEvents[0];assert.equal(ind.ratingSource,'orig-ind');assert.equal(team.source,'orig-team');assert.equal(ind.rounds[0].games[0].result,'1-0');assert.equal(full.meetings[0].refs[0].id,ind.id);
 assert.equal(s.get(ind.id).native,true);assert.equal(s.get(team.id).members.length,0);assert.equal(s.get(team.id).viewer,false);
 env.restart();s=env.store;assert(s.backupReceipt(id).committed);assert((await s.backupImport(data,'merge',p.token,id)).replayed);
 const p2=s.backupPreview(data,'merge');assert.equal(p2.stats.competitionsSkipped,2);assert.equal(p2.stats.meetingsSkipped,1);await s.backupImport(data,'merge',p2.token,randomUUID());assert.equal(s.list().length,2);
 const backup=JSON.stringify(s.catalogData()),p3=s.backupPreview(backup,'merge');assert.equal(p3.stats.competitionsSkipped,2);
 await assert.rejects(s.backupImport(data,'copy',p.token,id),e=>e.status===409);
});
test('conflito de cadastro isola importado sem sobrescrever; modo copiar preserva origens e remapeia evento',async t=>{
 const {store:s}=setup(t),d=fixture(),data=raw(d);s.catalogCommand({revision:0,operationId:randomUUID(),command:{type:'saveRegistry',record:{...d.registry[0],name:'Outra pessoa'}}});let p=s.backupPreview(data,'merge');assert.equal(p.stats.registryIsolated,1);await s.backupImport(data,'merge',p.token,randomUUID());
 let full=s.catalogData();assert.equal(full.registry.length,2);assert.notEqual(full.events[0].players[0].registryId,registryId);assert.equal(full.registry.find(r=>r.id===registryId).name,'Outra pessoa');
 p=s.backupPreview(data,'copy');assert.equal(p.stats.registryReused,1);await s.backupImport(data,'copy',p.token,randomUUID());full=s.catalogData();assert.equal(full.events.length,2);assert.equal(full.registry.length,2);assert.equal(full.meetings.length,2);assert.notEqual(full.meetings[0].refs[0].id,full.meetings[1].refs[0].id);assert.equal(full.events[0].ratingSource,full.events[1].ratingSource);
});
test('prévia obsoleta, arquivo inválido, modo inválido e conflito de revisão não deixam importação parcial',async t=>{
 const {store:s}=setup(t),data=raw(),p=s.backupPreview(data,'merge');await s.createNative({creationId:randomUUID(),settings:dConfig});
 await assert.rejects(s.backupImport(data,'merge',p.token,randomUUID()),e=>e.status===409);assert.equal(s.list().length,1);assert.equal(s.catalog().registry.length,0);
 assert.throws(()=>s.backupPreview('{','merge'));assert.throws(()=>s.backupPreview(data,'restore'));
 const d=fixture();d.teamEvents[0].rounds[0].matches[0].boards[0].a='invalido';assert.throws(()=>s.backupPreview(raw(d),'merge'));assert.equal(s.list().length,1);
 const next=s.backupPreview(data,'merge');s.catalogCommand({revision:0,operationId:randomUUID(),command:{type:'saveRegistry',record:{id:randomUUID(),name:'Teste',club:'',baseElo:null,archived:false}}});await assert.rejects(s.backupImport(data,'merge',next.token,randomUUID()),e=>e.status===409);assert.equal(s.list().length,1);
});
test('backup por evento e legado, sem perda de dados; recuperação em Host vazio',async t=>{
 const {store:s}=setup(t),d=fixture(),partial=JSON.stringify(B.meetingEnvelope(d,d.meetings[0])),p=s.backupPreview(partial,'merge');await s.backupImport(partial,'merge',p.token,randomUUID());assert.equal(s.catalogData().meetings.length,1);
 const old=fixture().events[0];delete old.players[0].registryId;old.id='legacy';const legacy=JSON.stringify({format:'ChessKing',version:1,events:[old]});const l=s.backupPreview(legacy,'merge');await s.backupImport(legacy,'merge',l.token,randomUUID());assert.equal(s.catalogData().events.length,2);
});
test('documentos coletivos usam motor real, escapam nomes e bloqueiam certificados antes da conclusão',()=>{
 const team=fixture().teamEvents[0];team.name='<script>alert(1)</script>';for(const type of Object.keys(Docs.TEAM_TYPES)){const model=Docs.teamModel(team,type);assert(model.count>=1);const html=Docs.html(model);assert(!html.includes('<script>'));assert(html.includes('&lt;script&gt;'));}
 const pending=structuredClone(team);pending.rounds=[];assert.throws(()=>Docs.teamModel(pending,'award'),/Conclua/);assert.throws(()=>Docs.teamModel(pending,'participation'),/Conclua/);
});
test('disponibilidade, manual pendente e proteção contra revisão antiga do árbitro',async t=>{
 const {store:s}=setup(t);let x=await s.createNative({creationId:randomUUID(),settings:dConfig});
 x=s.command(x.id,x.revision,{type:'enroll',list:'Ana\nBruno\nCarla\nDavi',columns:[]});let d=s.get(x.id);const [a,b,c,f]=d.players;
 x=s.command(x.id,x.revision,{type:'availability',players:[{id:f.id,active:true,points:.5}]});
 assert.throws(()=>s.command(x.id,x.revision,{type:'manualPairing',games:[{white:a.id,black:f.id},{white:b.id,black:null,byePoints:1}]}));
 x=s.command(x.id,x.revision,{type:'manualPairing',games:[{white:a.id,black:b.id},{white:c.id,black:null,byePoints:1}]});
 d=s.get(x.id);assert.equal(d.pairing.filter(g=>g.byeKind==='requested').length,1);assert.equal(d.players.find(p=>p.id===f.id).nextBye,undefined);
 const invite=s.invite(x.id,x.revision,null,null,['result']),member=s.join(invite.token,'Árbitro'),v=s.arbiterView(member.token),g=v.games.find(g=>g.black);d=s.get(x.id);
 x=s.command(x.id,d.revision,{type:'manualPairing',replace:true,round:1,games:[{white:b.id,black:c.id},{white:a.id,black:null,byePoints:1}]});
 assert.throws(()=>s.arbiterCommand(member.token,v.revision,{type:'result',round:1,game:g.game,gameRevision:g.gameRevision,result:'1-0'}),e=>e.status===409);
 assert.throws(()=>s.arbiterCommand(member.token,x.revision,{type:'availability',players:[]}),e=>e.status===403);
});
test('HTTP backup preview/import/receipt restritos e CSRF obrigatório',async t=>{
 const {store}=setup(t),admin=createServer(store),lan=createServer(store,{admin:false});t.after(async()=>{await Promise.all([admin,lan].map(s=>new Promise(r=>{s.close(r);s.closeAllConnections();})));});for(const s of [admin,lan])await new Promise(r=>s.listen(0,'127.0.0.1',r));const a='http://127.0.0.1:'+admin.address().port,l='http://127.0.0.1:'+lan.address().port;
 const csrf=(await(await fetch(a+'/api/v1/config')).json()).csrf;
 const post=(base,p,token)=>fetch(base+'/api/v1/catalog/'+p,{method:'POST',headers:{Origin:base,'Content-Type':'application/json',...(token?{'X-ChessKing-CSRF':token}:{})},body:raw()});
 assert.equal((await post(a,'backup-preview?mode=merge')).status,403);assert.equal((await post(l,'backup-preview?mode=merge',csrf)).status,403);
 // Use the same raw bytes, including export timestamp.
 const data=raw(),send=p=>fetch(a+'/api/v1/catalog/'+p,{method:'POST',headers:{Origin:a,'Content-Type':'application/json','X-ChessKing-CSRF':csrf},body:data});
 const r=await send('backup-preview?mode=merge');assert.equal(r.status,200);const p=await r.json(),id=randomUUID();assert.equal((await send('backup-import?mode=merge&preview='+p.token+'&operation='+id)).status,200);
 assert.equal((await(await fetch(a+'/api/v1/catalog/backup-receipt?operation='+id)).json()).committed,true);assert.equal((await fetch(l+'/api/v1/catalog/backup-receipt?operation='+id)).status,403);
});

test('migração aditiva do banco v3.3.1 preserva sessões, catálogo e resultados',async t=>{const env=setup(t);let s=env.store;let x=await s.createNative({creationId:randomUUID(),settings:dConfig});x=s.command(x.id,x.revision,{type:'enroll',list:'A\nB',columns:[]});x=s.command(x.id,x.revision,{type:'generate'});x=s.command(x.id,x.revision,{type:'result',round:1,game:0,result:'1-0'});s.catalogCommand({revision:0,operationId:randomUUID(),command:{type:'saveRegistry',record:{id:randomUUID(),name:'Cadastro',club:'',baseElo:null,archived:false}}});s.stop();const db=new (require('node:sqlite').DatabaseSync)(env.file);db.exec('DROP TABLE backup_receipts; ALTER TABLE sessions DROP COLUMN backup_source_id;');db.close();env.restart();s=env.store;assert.equal(s.get(x.id).games[0].result,'1-0');assert.equal(s.catalog().registry.length,1);const data=raw(),preview=s.backupPreview(data,'merge');await s.backupImport(data,'merge',preview.token,randomUUID());assert.equal(s.list().length,3);});

test('recuperação mantém a ordem histórica de cópias da mesma origem sem duplicar Elo',async t=>{const {store:s}=setup(t),d=fixture();d.events[0].limit=1;d.events[0].ratingSource='same-source';const copy=structuredClone(d.events[0]);copy.id='copy';copy.rounds[0].games[0].result='0-1';d.events.push(copy);const data=raw(d),preview=s.backupPreview(data,'merge');await s.backupImport(data,'merge',preview.token,randomUUID());const restored=s.catalogData();assert.equal(restored.events[0].rounds[0].games[0].result,'1-0');assert.equal(restored.events[1].rounds[0].games[0].result,'0-1');const R=require('../../modules/players/registry');assert.equal(R.summaries(restored).get(registryId).events,1);});
