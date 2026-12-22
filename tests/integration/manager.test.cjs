'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {openStore}=require('../../server/host/database'),{B,N,E,F}=require('../../server/host/core'),X=require('../../modules/exchange/exchange'),I=require('../../server/host/frontend/import-sources');
const settings={name:'Copa de teste',format:'swiss',mode:'manual',limit:3,color:'white'};
function fixture(){const t=N.create(settings,'local-old');t.players=['Ana','Beto','Cris','Dani'].map((name,i)=>({id:'p'+i,name,seed:i+1,elo:1500,club:'',active:true}));const r=E.nextRound(t);r.games.forEach(g=>{if(g.black)g.result='1-0';});t.rounds.push(r);return {events:[t],registry:[],teamEvents:[],meetings:[],selected:t.id};}
async function importRaw(s,raw,id=randomUUID()){const p=s.backupPreview(raw,'merge');return s.backupImport(raw,'merge',p.token,id);}
test('migração direta preserva o Local, não duplica e não sobrescreve resultados no SQLite',async t=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'ck343-'));let s=openStore(path.join(folder,'db'));t.after(()=>{s.stop();fs.rmSync(folder,{recursive:true,force:true});});
 const original=JSON.stringify(fixture()),converted=I.local(original);assert.equal(converted.raw,I.local(original).raw);assert.throws(()=>I.local(null));
 const p=s.backupPreview(converted.raw,'merge'),id=randomUUID();assert.equal(p.stats.individualAdded,1);const r=await s.backupImport(converted.raw,'merge',p.token,id);assert.equal(r.stats.individualAdded,1);const session=s.list()[0];assert.equal(session.games[0].result,'1-0');assert.equal(s.get(session.id).native,true);
 s.command(session.id,session.revision,{type:'result',round:1,game:0,result:'0-1',confirm:true});s.stop();s=openStore(path.join(folder,'db'));
 assert.equal(s.get(session.id).games[0].result,'0-1');assert.equal((await s.backupImport(converted.raw,'merge',p.token,id)).replayed,true);assert.equal((await importRaw(s,converted.raw)).stats.competitionsSkipped,1);assert.equal(s.list().length,1);assert.equal(s.get(session.id).games[0].result,'0-1');assert.equal(JSON.parse(original).events[0].rounds[0].games[0].result,'1-0');
});
test('TRF convertido de modo determinístico, prévia sem escrita, reconciliação e histórico preservado',async t=>{
 const s=openStore(':memory:');t.after(()=>s.stop());const d=fixture(),trf=X.exportTRF(d.events[0],{version:'26',localRating:true}).data;
 const r=await I.trf(trf,{mode:'swiss',limit:3});assert.equal(r.raw,(await I.trf(trf,{mode:'swiss',limit:3})).raw);assert.equal(B.parse(r.raw).events[0].rounds[0].games[0].result,'1-0');
 const roster=await I.trf(trf,{mode:'roster',limit:3});assert.equal(B.parse(roster.raw).events[0].rounds.length,0);assert.equal(B.parse(roster.raw).events[0].id,B.parse(r.raw).events[0].id);
 const p=s.backupPreview(r.raw,'merge');assert.equal(s.list().length,0);await s.backupImport(r.raw,'merge',p.token,randomUUID());assert.equal(s.list()[0].round,1);assert.equal((await importRaw(s,r.raw)).stats.competitionsSkipped,1);assert.equal(s.list().length,1);await assert.rejects(I.trf('not a TRF',{mode:'roster',limit:5}));
});
test('vincular após a rodada preserva identidade, Elo inicial, resultados, auditoria; duplicado e transferência rejeitados',async t=>{
 const s=openStore(':memory:');t.after(()=>s.stop());let x=await s.createNative({creationId:randomUUID(),settings});const cmd=c=>x=s.command(x.id,x.revision,c);
 cmd({type:'enroll',list:'Ana\nBeto',columns:[]});cmd({type:'generate'});cmd({type:'result',round:1,game:0,result:'1-0'});const before=B.parse(s.exportData(x.id,'backup')).events[0],id=randomUUID();
 s.catalogCommand({revision:0,operationId:randomUUID(),command:{type:'saveRegistry',record:{id,name:'Ana Cadastrada',club:'Clube',baseElo:1800,archived:false}}});const p=s.get(x.id).players[0],q=s.get(x.id).players[1];
 assert.throws(()=>cmd({type:'linkRegistry',id:p.id,registryId:id}),/Confirme/);cmd({type:'linkRegistry',id:p.id,registryId:id,confirm:true});assert.equal(s.get(x.id).players[0].registryId,id);assert.throws(()=>cmd({type:'linkRegistry',id:q.id,registryId:id,confirm:true}),/já está inscrito/);
 const after=B.parse(s.exportData(x.id,'backup')).events[0];assert.deepEqual(after.rounds,before.rounds);assert.equal(after.players[0].elo,before.players[0].elo);assert.equal(after.players[0].name,before.players[0].name);assert.match(s.get(x.id).audit[0].detail,/after/);cmd({type:'linkRegistry',id:p.id,registryId:null,confirm:true});assert.equal(s.get(x.id).players[0].registryId,undefined);
 const d=fixture(),req=await F.createRequest(d,'individual',d.events[0].id),trans=await s.importRequest(F.serialize(req));assert.throws(()=>s.command(trans.id,trans.revision,{type:'linkRegistry',id:d.events[0].players[0].id,registryId:id,confirm:true}),/transferências/);
});
