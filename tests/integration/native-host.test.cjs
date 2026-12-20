'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {randomUUID}=require('node:crypto');
const {openStore}=require('../../server/host/database'),{F,B,N,E}=require('../../server/host/core'),{createServer}=require('../../server/host/http');
const {host}=require('../../modules/connectivity/providers');
const config=(format='swiss')=>({name:'Copa Escolar',format,mode:'manual',limit:2,color:'white'});
const input=(format)=>({creationId:randomUUID(),settings:config(format)});
const enroll={type:'enroll',list:'Ana;1600;8A\nBruno;1500;8B\nCarla;1400;7A\nDavi;1300;7B',columns:['elo','club']};
const op=()=>randomUUID().replaceAll('-','');
async function setup(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ck-native-')),file=path.join(dir,'db');
 let store=openStore(file);
 t.after(()=>{store.stop();fs.rmSync(dir,{recursive:true,force:true});});
 return {file,get store(){return store;},restart(){store.stop();store=openStore(file);}};
}
test('construtor compartilhado preserva formatos e identidade do Core',()=>{
 assert.strictEqual(N,require('../../core/tournament.js'));
 for(const format of Object.keys(E.FORMATS)){
  const t=N.create(config(format),'t');assert.equal(t.firstWhite,true);assert.equal(t.id,'t');
  assert.doesNotThrow(()=>B.parse(JSON.stringify(B.envelope({events:[t],registry:[]}))));
 }
 assert.throws(()=>N.create({...config(),name:''},'a'),/nome/);
 assert.throws(()=>N.create({...config(),limit:51},'a'),/rodadas/);
});
test('criação nativa idempotente, inscrições confirmadas, resultados e backup sem transferência',async t=>{
 const env=await setup(t),request=input();let store=env.store;
 const [s1,s2]=await Promise.all([store.createNative(request),store.createNative(request)]);
 assert.equal(s1.id,s2.id);assert.equal(store.list().length,1);assert(s1.native);
 await assert.rejects(store.createNative({...request,settings:{...request.settings,name:'Outro'}}),e=>e.status===409);
 assert.throws(()=>store.command(s1.id,0,{type:'generate'}),/dois jogadores/);
 let s=store.command(s1.id,0,enroll,op());
 const add={type:'addPlayer',player:{name:'Eva; Silva',elo:null,age:13}};
 const addId=op();s=store.command(s.id,s.revision,add,addId);
 const replay=store.command(s.id,s.revision-1,add,addId);
 assert(replay.operation.replayed);assert.equal(store.get(s.id).players.length,5);
 const p=store.get(s.id).players.at(-1);s=store.command(s.id,s.revision,{type:'editPlayer',id:p.id,player:{name:'Eva',elo:1450}});
 assert.equal(store.get(s.id).players.at(-1).elo,1450);
 s=store.command(s.id,s.revision,{type:'removePlayer',id:p.id});
 assert.throws(()=>store.command(s.id,s.revision-1,enroll),e=>e.status===409);
 s=store.command(s.id,s.revision,{type:'generate'});
 assert.throws(()=>store.command(s.id,s.revision,{type:'removePlayer',id:store.get(s.id).players[0].id}),/primeira rodada/);
 assert.throws(()=>store.command(s.id,s.revision,enroll),/Inscrições fechadas/);
 const invite=store.invite(s.id,s.revision,null,null,['result']),member=store.join(invite.token,'Ana'),v=store.arbiterView(member.token);
 assert.equal(v.players,undefined);assert.equal(v.native,undefined);
 assert.throws(()=>store.arbiterCommand(member.token,v.revision,add,op()),e=>e.status===403);
 const g=v.games[0];store.arbiterCommand(member.token,v.revision,{type:'result',round:1,game:g.game,gameRevision:g.gameRevision,result:'1-0'},op());
 const backup=B.parse(store.exportData(s.id,'backup'));assert.equal(backup.events[0].rounds[0].games[0].result,'1-0');
 env.restart();store=env.store;assert.equal((await store.createNative(request)).id,s.id);assert.equal(store.get(s.id).players.length,4);
 const close=store.close(s.id,store.get(s.id).revision);assert.equal(close.state,'closed');
 await assert.rejects(store.exportReturn(s.id),/backup JSON/);
 assert.equal(B.parse(store.exportData(s.id,'backup')).events.length,1);
 assert.equal(store.get(s.id).audit.filter(a=>a.action==='create').length,1);
});
test('todos os formatos aceitam criação nativa e rodada inicial; suíço permite novas inscrições entre rodadas',async t=>{
 const {store}=await setup(t);
 for(const format of Object.keys(E.FORMATS)){
  let s=await store.createNative(input(format));
  s=store.command(s.id,s.revision,enroll);
  s=store.command(s.id,s.revision,{type:'generate'});
  assert.equal(s.games.length,2,format);
  for(const g of s.games)s=store.command(s.id,s.revision,{type:'result',round:1,game:g.game,gameRevision:g.gameRevision,result:'1-0'});
  if(format==='swiss'){assert(store.get(s.id).canEnroll);store.command(s.id,s.revision,{type:'addPlayer',player:{name:'Tardio',elo:null}});assert.equal(store.get(s.id).players.length,5);}
  else assert(!store.get(s.id).canEnroll);
 }
});
test('limite, validação atômica e nenhuma alteração na competição em tentativa inválida',async t=>{
 const {store}=await setup(t),s=await store.createNative(input());
 for(const cmd of [{type:'enroll',list:'Ana;1000\nBruno;9999',columns:['elo']},{type:'enroll',list:Array.from({length:201},(_,i)=>'P'+i).join('\n'),columns:[]},{type:'addPlayer',player:{name:'X',age:121}},{type:'editPlayer',id:'inválido',player:{name:'Ana'}},{type:'addPlayer',player:{name:'',elo:null}}]){
  assert.throws(()=>store.command(s.id,0,cmd,op()));assert.equal(store.get(s.id).revision,0);assert.equal(store.get(s.id).players.length,0);
 }
});
test('migração aditiva do SQLite preserva sessões antigas e retorno por transferência',async t=>{
 const env=await setup(t),tournament=N.create(config(),'old');
 const req=await F.createRequest({events:[tournament],registry:[],teamEvents:[],meetings:[]},'individual','old');
 const s=await env.store.importRequest(F.serialize(req));env.store.command(s.id,0,enroll);
 env.store.stop();const db=new (require('node:sqlite').DatabaseSync)(env.file);
 db.exec('ALTER TABLE sessions DROP COLUMN creation_hash');db.close();env.restart();
 const existing=env.store.get(s.id);assert.equal(existing.native,false);assert.equal(existing.players.length,4);assert.equal(existing.revision,1);
 const closed=env.store.close(s.id,existing.revision);assert.equal(closed.state,'closed');
 await assert.doesNotReject(async()=>await env.store.exportReturn(s.id));
 const created=await env.store.createNative(input());assert(created.native);assert.equal(env.store.list().length,2);
});
test('HTTP: criação e dados do editor restritos ao loopback, API de criação idempotente e modo Local completo',async t=>{
 const {store}=await setup(t),admin=createServer(store,{lanPort:8081}),lan=createServer(store,{admin:false});
 t.after(async()=>{await Promise.all([admin,lan].map(s=>new Promise(r=>{s.close(r);s.closeAllConnections();})));});
 for(const s of [admin,lan])await new Promise(r=>s.listen(0,'127.0.0.1',r));
 const a='http://127.0.0.1:'+admin.address().port,l='http://127.0.0.1:'+lan.address().port;
 const csrf=(await(await fetch(a+'/api/v1/config')).json()).csrf;
 const post=(base,p,data,headers={})=>fetch(base+'/api/v1'+p,{method:'POST',headers:{Origin:base,'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
 const request=input();
 assert.equal((await post(a,'/sessions/create',request)).status,403);
 assert.equal((await post(l,'/sessions/create',request,{'X-ChessKing-CSRF':csrf})).status,403);
 const r=await post(a,'/sessions/create',request,{'X-ChessKing-CSRF':csrf});assert.equal(r.status,201);const s=await r.json();
 const provider=host({role:'admin',sessionId:s.id,query:async p=>(await fetch(a+'/api/v1'+p)).json(),send:async(p,b)=>{const res=await post(a,p,JSON.parse(b),{'X-ChessKing-CSRF':csrf});if(!res.ok)throw Object.assign(Error((await res.json()).error),{status:res.status});return res.json();}});
 await provider.execute({revision:0,operationId:op(),command:enroll});assert.equal((await provider.read()).data.players.length,4);
 const src=fs.readFileSync(path.resolve(__dirname,'../../sw.js'),'utf8');
 for(const [,p] of src.matchAll(/'\.\/([^']*)'/g)){
  assert.equal((await fetch(a+'/local/'+p)).status,200,p);
  assert([403,404].includes((await fetch(l+'/local/'+p)).status),p);
 }
 for(const p of ['/local/package.json','/local/server.js','/local/data/chessking-host.db','/local/.github/workflows/build-windows.yml','/core/engine.js'])assert.equal((await fetch(a+p)).status,404,p);
 for(const p of ['/tournaments.js','/host-core/engine.js','/host-core/tournament.js','/local/'])assert([403,404].includes((await fetch(l+p)).status),p);
 const nav=await new Promise((resolve,reject)=>require('node:http').get(a+'/',{headers:{'sec-fetch-site':'cross-site','sec-fetch-mode':'navigate','sec-fetch-dest':'document'}},res=>{res.resume();resolve(res.statusCode);}).on('error',reject));assert.equal(nav,200);
 assert.equal((await fetch(a+'/api/v1/config',{headers:{'sec-fetch-site':'cross-site'}})).status,403);
});
