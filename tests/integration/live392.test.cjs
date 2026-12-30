'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm'),{randomUUID}=require('node:crypto');
const C=require('../../modules/connectivity/catalog.js'),K=require('../../scripts/configure-live.cjs'),E=require('../../core/engine.js'),T=require('../../modules/teams/teams.js');
const ref='abcdefghijklmnopqrst',key='sb_publishable_test_only';
test('build binds public GitHub variables, allows configured repository, fails before native packaging when missing',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ck-config-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const file=path.join(dir,'project-config.js');
 fs.writeFileSync(file,'globalThis.ChessLiveProject={url:"",key:""};');
 assert.throws(()=>K.write(file,{}),/Live não configurado/);
 assert.throws(()=>K.write(file,{SUPABASE_PROJECT_REF:ref,SUPABASE_PUBLISHABLE_KEY:'sb_secret_invalid'}),/publishable/);
 assert.throws(()=>K.write(file,{SUPABASE_PROJECT_REF:'https://'+ref+'.supabase.co',SUPABASE_PUBLISHABLE_KEY:key}),/identificador/);
 const expected={url:'https://'+ref+'.supabase.co',key};assert.deepEqual(K.write(file,{SUPABASE_PROJECT_REF:ref,SUPABASE_PUBLISHABLE_KEY:key}),expected);
 assert.deepEqual(K.read(file),expected);assert.deepEqual(K.configured({},K.read(file)),expected);
 assert.throws(()=>K.configured({SUPABASE_PROJECT_REF:'zzzzzzzzzzzzzzzzzzzz'},K.read(file)),/Live não configurado/);
 const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(file,'utf8'),ctx);assert.equal(ctx.ChessLiveProject.key,key);
});
test('catalog indexes local/host/live with source identity and filters, no merge even when ids coincide',()=>{
 const id=randomUUID(),other=randomUUID(),row={id,kind:'individual',name:'Torneio Árbitro',role:'admin'};
 const local=C.local(JSON.stringify({events:[{...row,format:'swiss',players:[],rounds:[],limit:5}],teamEvents:[]}),E,T);
 const host=C.remote([{...row,archivedAt:'yesterday'},{id:other,kind:'team',name:'Equipes',network:true}],'host');
 const live=C.remote([row,{...row,id:other,role:'arbiter',kind:'team'}],'live');
 assert.equal(local.length,1);assert.equal(host.length,2);assert.equal(live.length,2);assert.equal(local[0].source,'local');
 assert(C.matches(local[0],'arbitro','local',false));assert(!C.matches(live[0],'arbitro','local',false));assert(C.matches(host[0],'arbitro','local',true));assert(C.matches(host[1],'equipes','host'));assert(!C.matches(host[1],'equipes','local'));assert.equal(C.merge(local,[...host,...live]).length,5);assert(!C.matches(host[0],'arbitro','all',false));
 assert.deepEqual(C.requested(new URL(C.localHref(local[0],false),'https://example.org/chessking/live.html').search),{id,kind:'individual'});
 assert.equal(new URL(C.localHref(host[1],true),'http://127.0.0.1:8080/live/live.html').pathname,'/');
 assert.throws(()=>C.localHref(live[0],true));assert.throws(()=>C.localHref(local[0],true));
 assert.deepEqual(C.remote([{...row,id:'https://malicious.invalid'}],'live'),[]);
 assert.equal(C.requested('?ckTournament=foo&ckKind=bogus'),null);
});
test('manual compilation validates public configuration before runtime; normal tests are independent',()=>{
 const read=n=>fs.readFileSync(path.join(__dirname,'../..',n),'utf8');
 const a=read('.github/workflows/build-android.yml'),w=read('.github/workflows/build-windows.yml'),t=read('.github/workflows/tests.yml');
 assert.match(a,/runtime:\s*\n\s*needs: live-config/);
 for(const s of [a,w])assert.match(s,/SUPABASE_PUBLISHABLE_KEY: \$\{\{ vars\.SUPABASE_PUBLISHABLE_KEY \}\}/);
 assert(!t.includes('scripts/configure-live.cjs'));assert(!read('modules/live/project-config.js').includes('sb_secret_'));
 assert.match(read('live.html'),/id="sessions"/);assert.doesNotMatch(read('live.html'),/id="(?:local-sessions|local-catalog|online-catalog)"/);
});
test('catalog controller: bound APK starts with login, local metadata independent of auth, common search and source filter',async()=>{
 const html=fs.readFileSync(path.join(__dirname,'../../live.html'),'utf8'),script=fs.readFileSync(path.join(__dirname,'../../modules/live/page.js'),'utf8');
 class Node{
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.value='';this.hidden=false;this.textContent='';this.classList={toggle(){}};}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(k,v){this[k]=v;}
  querySelectorAll(q){return this.children.filter(e=>q==='[data-catalog-index]'?e.dataset.catalogIndex!==undefined:false);}
  querySelector(q){return q==='[data-catalog-empty]'?this.children.find(e=>e.dataset.catalogEmpty!==undefined):null;}
  contains(){return false;}
 }
 const dom=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Node()]));dom.get('catalog-mode').value='all';
 const document={getElementById:id=>dom.get(id),createElement:tag=>new Node(tag),documentElement:{dataset:{}},addEventListener(){}};
 let user=null;const localId=randomUUID(),liveId=randomUUID(),requests=[];
 const client={user:()=>user,signIn:async()=>{user={id:randomUUID(),is_anonymous:false};},api:async(action)=>{requests.push(action);if(action==='list')return [{id:liveId,name:'Copa Live',kind:'individual',role:'admin'}];throw Error('unexpected action');}};
 const store=()=>{const d=new Map();return {getItem:k=>d.get(k)??null,setItem:(k,v)=>d.set(k,v),removeItem:k=>d.delete(k)};};
 const context=vm.createContext({document,window:{addEventListener(){}},location:new URL('http://127.0.0.1:8080/live/live.html'),history:{replaceState(){}},navigator:{},URL,URLSearchParams,AbortSignal,matchMedia:()=>({matches:false}),sessionStorage:store(),localStorage:store(),setTimeout,clearTimeout,console,ChessInterface:require('../../core/interface'),ChessCatalog:C,ChessEngine:E,ChessTeams:T,ChessManagerView:require('../../modules/connectivity/manager-view'),ChessManagerEditor:require('../../modules/connectivity/manager-editor'),ChessManagerRound:require('../../modules/connectivity/manager-round'),ChessLivePlatform:require('../../modules/live/platform.js'),ChessLiveProject:{url:'https://'+ref+'.supabase.co',key},ChessLive:{...require('../../modules/live/client.js'),client:()=>client},fetch:async(url)=>{assert.equal(url,'/api/v1/catalog/entries');return Response.json([{id:localId,name:'Copa Local',kind:'individual',state:'active'}]);}});
 vm.runInContext(script,context);
 await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
 assert.equal(dom.get('setup').hidden,true);assert.equal(dom.get('auth').hidden,false);
 assert.equal(dom.get('catalog').hidden,false);assert.equal(dom.get('sessions').children[0].children[0].href,'/?ckTournament='+localId+'&ckKind=individual');
 assert.deepEqual(requests,[]);
 dom.get('login').onsubmit({preventDefault(){}});await new Promise(r=>setImmediate(r));
 assert.equal(dom.get('auth').hidden,true);assert.equal(dom.get('sessions').hidden,false);assert.deepEqual(requests,['list']);
 const cards=()=>dom.get('sessions').children;
 const labels=()=>cards().map(c=>c.children[0]?.children[0]?.children.map(x=>x.textContent));
 assert.deepEqual(labels(),[['Copa Live','Live'],['Copa Local','Local']]);
 dom.get('catalog-search').value='local';dom.get('catalog-search').oninput();assert.deepEqual(labels(),[['Copa Local','Local']]);
 dom.get('catalog-search').value='';dom.get('catalog-mode').value='live';dom.get('catalog-mode').onchange();assert.deepEqual(labels(),[['Copa Live','Live']]);
 dom.get('archive-filter').onclick();assert.equal(cards()[0].textContent,'Nenhum torneio neste filtro.');
 dom.get('archive-filter').onclick();dom.get('catalog-mode').value='all';user={id:randomUUID(),is_anonymous:true};vm.runInContext('update()',context);
 assert.equal(dom.get('return-local').hidden,true);assert.equal(dom.get('new').hidden,true);assert(!JSON.stringify(cards()).includes(localId));
 user=null;vm.runInContext('update()',context);assert.deepEqual(labels(),[['Copa Local','Local']]);
 const tournament=require('../../core/tournament').create({name:'Copa',format:'swiss',mode:'manual',limit:3,color:'white'},randomUUID());
 context.testTournament=tournament;
 vm.runInContext("selection={role:'admin'};current={kind:'individual',revision:1,payload:{events:[testTournament]},projection:{format:'Suíço',round:0,games:[]}};renderSummary()",context);
 assert.deepEqual(dom.get('metrics').children.map(c=>c.children[0].textContent),['Jogadores ativos','Rodadas concluídas','Partidas concluídas','Pendentes']);
 vm.runInContext("selection={role:'arbiter'};current={kind:'individual',revision:1,projection:{format:'Suíço',round:0,games:[]}};renderSummary()",context);
 assert.deepEqual(dom.get('metrics').children.map(c=>c.children[0].textContent),['Rodada','Resultados','Situação']);
 const card=vm.runInContext("renderGame({game:0,table:'1',white:'Ana',black:'Bia',result:null},{round:1,knockout:false,reviewed:false},true,1)",context);
 const actions=card.children[3],select=actions.children[0],save=actions.children[1];
 assert.equal(select.value,'');assert.equal(save.disabled,true);
 select.value='½-½';select.onchange();assert.equal(save.disabled,false);assert.equal(vm.runInContext('drafts.size',context),1);
 select.value='';select.onchange();assert.equal(save.disabled,true);assert.equal(vm.runInContext('drafts.size',context),0);
});
test('catalog HTTP sends metadata only and is not exposed to the LAN',async t=>{
 const {openStore}=require('../../server/host/database'),{createServer}=require('../../server/host/http');
 const store=openStore(':memory:'),admin=createServer(store),enabled=createServer(store,{lanPort:8081}),lan=createServer(store,{admin:false});
 t.after(async()=>{await Promise.all([admin,enabled,lan].map(s=>new Promise(r=>{s.close(r);s.closeAllConnections();})));store.stop();});
 const x=await store.createNative({creationId:randomUUID(),settings:{name:'Copa local',format:'swiss',mode:'manual',limit:2,color:'white'}});
 await Promise.all([admin,enabled,lan].map(s=>new Promise(r=>s.listen(0,'127.0.0.1',r))));
 const url=s=>'http://127.0.0.1:'+s.address().port+'/api/v1/catalog/entries';
 const rows=await(await fetch(url(admin))).json();assert.equal(rows[0].id,x.id);assert.equal(rows[0].network,false);
 assert.deepEqual(Object.keys(rows[0]).sort(),['archivedAt','finished','id','kind','name','network','round','state']);
 assert.equal((await fetch(url(lan))).status,403);assert.equal((await(await fetch(url(enabled))).json())[0].network,true);
});
test('shared manager cards and classification use the canonical tournament engines',()=>{
 const N=require('../../core/tournament'),M=require('../../modules/connectivity/manager-view');
 const t=N.create({name:'Individual',format:'swiss',mode:'manual',limit:3,color:'white'},randomUUID());
 assert.deepEqual(M.metrics(t,'individual'),N.metrics(t));
 assert.deepEqual(M.cards(M.metrics(t,'individual'),'individual'),[['Jogadores ativos',0],['Rodadas concluídas','0/3'],['Partidas concluídas',0],['Pendentes',0]]);
 assert.deepEqual(M.ranking(t,'individual'),N.rankingRows(t));
 const team={name:'Equipes',format:'swiss',limit:3,boards:2,teams:[],rounds:[]};
 assert.deepEqual(M.cards(M.metrics(team,'team'),'team'),[['Equipes',0],['Rodadas concluídas','0/3'],['Partidas concluídas',0],['Pendentes',0]]);
 assert.deepEqual(M.ranking(team,'team'),T.rankingRows(team));
});
test('central entry is common to browser and native shells; manager model is precached',()=>{
 const read=n=>fs.readFileSync(path.join(__dirname,'../..',n),'utf8');
 assert.match(read('core/app.js'),/location\.replace\('live\.html'\)/);
 assert.match(read('platforms/desktop/main.cjs'),/loadURL\(ORIGIN\+'\/live\/live\.html'\);main\.maximize/);
 assert.match(read('platforms/android/app/src/main/java/br/com/mestreudk/chessking/HostPanel.java'),/admin\.loadUrl\(MobileHostRuntime\.ORIGIN\+"\/live\/live\.html"\);/);
 for(const f of ['index.html','live.html','server/host/frontend/index.html','sw.js'])assert.match(read(f),/modules\/connectivity\/manager-view\.js/);
 assert.match(read('live.html'),/id="creation-choice"/);
 assert.match(read('live.html'),/id="local-team-create"/);
});
