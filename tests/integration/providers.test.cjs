'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const os = require('node:os');
const {openStore} = require('../../server/host/database');
const {createServer} = require('../../server/host/http');
const {F} = require('../../server/host/core');

async function setup(t) {
  const store = openStore(':memory:');
  const lan = createServer(store,{admin:false});
  const admin = createServer(store,{lanPort:8081});
  t.after(async () => {
    await Promise.all([admin,lan].map(s=>new Promise(done=>{s.close(done);s.closeAllConnections();})));
    store.stop();
  });
  for (const s of [lan,admin]) {
    await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve);});
  }
  const base = s => 'http://127.0.0.1:'+s.address().port;
  return {store, admin:base(admin), lan:base(lan)};
}

async function client(base, page) {
  const ctx = vm.createContext({
    document:{getElementById:()=>null}, window:{}, crypto:globalThis.crypto,
    AbortController, AbortSignal, setTimeout, clearTimeout,
    fetch:(url,options)=>fetch(base+url,{...options,headers:{Origin:base,...options.headers}})
  });
  const html = await (await fetch(base+page)).text();
  const scripts = [...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(scripts.slice(0,2), ['/providers.js','/common.js']);
  for (const path of scripts.slice(0,2)) {
    const source = await (await fetch(base+path)).text();
    if (path === '/providers.js') assert.equal(source,fs.readFileSync(require.resolve('../../modules/connectivity/providers'),'utf8'));
    vm.runInContext(source,ctx);
  }
  return ctx;
}

test('HTTP e SQLite pela camada dos painéis: duas mesas, conflito, recibo recuperado e leitura pública', async t=>{
  const {store,admin,lan} = await setup(t);
  const players = Array.from({length:4},(_,i)=>({id:'p'+i,name:'Pessoa '+i,seed:i+1,elo:1500,active:true,club:''}));
  const db = {registry:[],meetings:[],teamEvents:[],events:[{
    id:'t',name:'Copa',format:'swiss',firstWhite:true,byePoints:1,tie:'bh',k:20,limit:2,players,rounds:[]
  }]};
  const {id} = await store.importRequest(F.serialize(await F.createRequest(db,'individual','t')));
  const org = await client(admin,'/');
  const {csrf} = await org.api('/config');
  const host = org.sessionProvider('admin',write=>write?{'X-ChessKing-CSRF':csrf}:{},id);
  await host.execute({revision:0,operationId:'1'.repeat(32),command:{type:'generate'}});
  const invite = store.invite(id,1,null,null,['result']);
  const member = store.join(invite.token,'Ana');
  const share = store.viewer(id,store.get(id).revision,true);
  const arb = await client(lan,'/arbiter'), pub = await client(lan,'/display');
  const guest = arb.sessionProvider('arbiter',()=>({Authorization:'Bearer '+member.token}));
  const display = pub.sessionProvider('viewer',()=>({Authorization:'Bearer '+share.token}));
  const {data:view,revision} = await guest.read();
  const result = game => ({type:'result',game,round:1,gameRevision:view.games[game].gameRevision,result:'1-0',confirm:false});
  const body = JSON.stringify({revision,operationId:'a'.repeat(32),command:result(0)});
  await org.sendConfirmed(host,body);
  const second = await guest.execute({revision,operationId:'b'.repeat(32),command:result(1)});
  assert.equal(second.revision,revision+2);
  const retry = await org.sendConfirmed(host,body);
  assert.equal(retry.operation.replayed,true);
  assert.equal(retry.revision,revision+2);
  assert.equal(retry.operation.appliedRevision,revision+1);
  await assert.rejects(guest.execute({revision,operationId:'c'.repeat(32),command:result(0)}),e=>e.status===409);
  assert.equal(guest.state().confirmed.revision,revision+2);
  const official = (await host.read()).data;
  assert.equal(official.members[0].id,member.id);
  const publicView = (await display.read()).data;
  assert.deepEqual(publicView.games.map(g=>g.result),['1-0','1-0']);
  assert.equal(publicView.members,undefined);
  await assert.rejects(display.execute(body), /leitura/);
  store.revoke(id,official.revision,member.id);
  await assert.rejects(guest.read(),e=>e.status===403);
});

test('sem permissão para listar interfaces o painel abre, sem autorizar novos endereços',async t=>{
  const {admin,lan} = await setup(t);
  t.mock.method(os,'networkInterfaces',()=>{throw Object.assign(Error('restrito'),{code:'EPERM'});});
  const config = await (await fetch(admin+'/api/v1/config')).json();
  assert.equal(config.lanEnabled,true);
  assert.deepEqual(config.lan,[]);
  assert.equal((await fetch(lan+'/api/v1/health')).status,200);
  assert.equal((await fetch(lan+'/api/v1/config')).status,403);
});

test('situação do jogador passa pelo provedor HTTP administrativo, com recibo e sem acesso LAN',async t=>{
 const {store,admin,lan}=await setup(t);
 const x=await store.createNative({creationId:crypto.randomUUID(),settings:{name:'Paridade',format:'swiss',mode:'manual',limit:2,color:'white'}});
 store.command(x.id,x.revision,{type:'enroll',list:'Ana\nBeto\nCris',columns:[]},'a'.repeat(32));
 const org=await client(admin,'/'),{csrf}=await org.api('/config'),host=org.sessionProvider('admin',write=>write?{'X-ChessKing-CSRF':csrf}:{},x.id);
 const {data,revision}=await host.read(),id=data.players[0].id;
 const request={revision,operationId:'b'.repeat(32),command:{type:'playerActive',id,active:false}};
 await host.execute(request);
 assert.equal((await host.read()).data.players[0].active,false);
 const retry=await host.execute(request);assert.equal(retry.operation.replayed,true);
 const invite=store.invite(x.id,store.get(x.id).revision,null,null,['result']),member=store.join(invite.token,'Árbitro');
 const arb=await client(lan,'/arbiter'),guest=arb.sessionProvider('arbiter',()=>({Authorization:'Bearer '+member.token}));
 await assert.rejects(guest.execute({...request,operationId:'c'.repeat(32),command:{type:'playerActive',id,active:true}}));
 assert.equal(store.get(x.id).players[0].active,false);
});

test('perfil consulta backup autorizado e correção de nome usa comando idempotente; paleta compartilhada é servida',async t=>{
 const {store,admin,lan}=await setup(t);
 const x=await store.createNative({creationId:crypto.randomUUID(),settings:{name:'Perfil',format:'swiss',mode:'manual',limit:2,color:'white'}});
 store.command(x.id,x.revision,{type:'enroll',list:'Ana;1500\nBeto;1500',columns:['elo']},'a'.repeat(32));
 let s=store.get(x.id);store.command(x.id,s.revision,{type:'generate'},'b'.repeat(32));s=store.get(x.id);const p=s.players[0];
 const org=await client(admin,'/'),{csrf}=await org.api('/config'),host=org.sessionProvider('admin',write=>write?{'X-ChessKing-CSRF':csrf}:{},x.id);
 const change={revision:s.revision,operationId:'c'.repeat(32),command:{type:'editPlayer',id:p.id,player:{...p,name:'Ana corrigida'}}};
 await host.execute(change);assert.equal((await host.execute(change)).operation.replayed,true);
 const data=await org.api('/sessions/'+x.id+'/backup');assert.equal(data.events[0].players.find(q=>q.id===p.id).name,'Ana corrigida');
 assert.equal((await fetch(lan+'/api/v1/sessions/'+x.id+'/backup')).status,403);
 const theme=fs.readFileSync(require('node:path').join(__dirname,'../../assets/css/theme.css'),'utf8');
 for(const base of [admin,lan])assert.equal(await (await fetch(base+'/theme.css')).text(),theme);
 assert.equal(await (await fetch(admin+'/local/assets/css/theme.css')).text(),theme);
});
