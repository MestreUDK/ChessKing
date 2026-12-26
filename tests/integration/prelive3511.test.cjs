'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {randomUUID,webcrypto}=require('node:crypto');
const {openStore}=require('../../server/host/database'),O=require('../../modules/connectivity/operations'),U=require('../../core/interface'),P=require('../../modules/connectivity/providers'),X=require('../../server/host/exports');
const root=path.resolve(__dirname,'../..');
test('motor operacional único funciona em Node e navegador, sem SQLite ou HTTP',()=>{
 assert.equal(require('../../server/host/core'),O);
 const ctx=vm.createContext({crypto:webcrypto,TextEncoder,TextDecoder});
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 for(const [,file] of html.matchAll(/<script src="([^"]+)"/g)){if(file==='core/app.js')break;vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});}
 const d={events:[{id:'t',name:'Teste',format:'swiss',limit:1,byePoints:1,tie:'bh',k:20,firstWhite:true,players:[{id:'a',name:'Ana',seed:1,elo:1500,club:'',active:true},{id:'b',name:'Beto',seed:2,elo:1400,club:'',active:true}],rounds:[]}],registry:[]};
 assert.deepEqual(JSON.parse(JSON.stringify(ctx.ChessOperations.projection(d,'individual'))),O.projection(d,'individual'));
 const command={type:'generate'};
 const normalize=x=>JSON.parse(JSON.stringify(x,(k,v)=>k==='at'?'timestamp':v));assert.deepEqual(normalize(ctx.ChessOperations.apply(d,'individual',command)),normalize(O.apply(d,'individual',command)));
});
test('CSV único mantém valores numéricos, acentos e proteção de fórmula',()=>{
 assert.equal(X.csv,U.csv);
 assert.equal(U.csv([[1.5,-2,'=1','João']]),'\ufeff1,5;-2;"\'=1";"João"\r\n');
});
test('catálogo calcula mesas sobre o estado atual, protege revisão e registra recibo; indicador de backup inclui cadastro',async t=>{
 const s=openStore(':memory:');t.after(()=>s.stop());const before=s.backupStatus();assert.equal(before.hasData,false);
 s.catalogCommand({revision:0,operationId:randomUUID(),command:{type:'saveRegistry',record:{id:randomUUID(),name:'Ana',club:'',baseElo:1500,archived:false}}});
 assert.equal(s.backupStatus().hasData,true);assert.notEqual(s.backupStatus().fingerprint,before.fingerprint);
 const newEvent=()=>s.createNative({creationId:randomUUID(),settings:{name:'Individual',format:'swiss',mode:'manual',limit:1,color:'white'}});
 let a=await newEvent(),b=await newEvent();const id=randomUUID();
 let c=s.catalogCommand({revision:1,operationId:randomUUID(),command:{type:'saveMeeting',meeting:{id,name:'Festival',refs:[{kind:'individual',id:a.id,start:1},{kind:'individual',id:b.id,start:1}]}}});
 const fingerprint=s.backupStatus().fingerprint;
 for(let i=0;i<6;i++)a=s.command(a.id,a.revision,{type:'addPlayer',player:{name:'Jogador '+i,elo:1500}},randomUUID().replaceAll('-',''));
 assert.notEqual(s.backupStatus().fingerprint,fingerprint);
 const request={revision:c.revision,operationId:randomUUID(),command:{type:'allocateMeeting',id}};
 c=s.catalogCommand(request);assert.deepEqual(c.meetings[0].refs.map(r=>r.start),[1,4]);assert(s.catalogCommand(request).operation.replayed);
 assert.throws(()=>s.catalogCommand({...request,operationId:randomUUID()}),/Catálogo alterado/);
 assert.equal(U.backupReminder({lastFull:1,changes:0},true,2),false);
 assert.equal(U.backupReminder({lastFull:1,changes:10},true,2),true);
 assert.equal(U.backupReminder({lastFull:0,changes:10},false,2),false);
});
test('contrato e namespaces distinguem Host e futura autoridade Live',()=>{
 const cmd={revision:1,operationId:'a'.repeat(32),command:{type:'result'}};
 assert.equal(P.commandEnvelope(cmd,'arbiter'),cmd);
 assert.throws(()=>P.commandEnvelope(cmd,'viewer'));assert.throws(()=>P.commandEnvelope(cmd,'unknown'));
 assert.throws(()=>P.commandEnvelope({...cmd,command:{type:'removePlayer'}},'arbiter'));
 assert.equal(P.queueNamespace('host'),'chessking-host-outbox-v1:');
 assert.notEqual(P.queueNamespace('live','project.a'),P.queueNamespace('live','project.b'));
 assert.throws(()=>P.queueNamespace('live',''));assert.throws(()=>P.queueNamespace('live','https://example.com'));
});
