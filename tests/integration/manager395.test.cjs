'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../../modules/connectivity/manager-round');
const game={table:'2',white:'Álvaro <script>',black:'Bia',result:null};
function fixture(){
 let doc;class Node{
  constructor(tag){this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.dataset={};this.value='';this.textContent='';this.hidden=false;}
  append(...nodes){this.children.push(...nodes);}
  setAttribute(k,v){this[k]=v;}
  get all(){return [this,...this.children.flatMap(c=>c.all)];}
 }
 doc={createElement:tag=>new Node(tag)};
 return {doc,root:doc.createElement('div')};
}
test('shared round outcome rules: W.O., BYE, knockout ties and accent-insensitive filters',()=>{
 assert.equal(M.options(false).length,6);assert.equal(M.options(true).length,5);assert(!M.options(true).some(([x])=>x==='0F-0F'));
 assert(M.pending(game,false));assert(!M.pending({...game,black:null,result:'BYE'},true));
 assert(M.pending({...game,result:'½-½'},true));assert(!M.pending({...game,result:'½-½',advance:'Bia'},true));
 assert(M.matches(game,'alvaro'));assert(M.matches(game,'mesa 2'));assert(!M.visible(game,{query:'mesa 20'}));
 assert(M.visible({...game,result:'1-0'},{query:'não existe',pendingOnly:true,draft:true}));
 assert.equal(M.resultLabel({...game,black:null,byePoints:.5},false),'BYE · 0,5 pt');
 assert.equal(M.roundStatus([game],false,true),'Conferida · protegida');assert.equal(M.generationBlock({complete:true}),'');assert.match(M.generationBlock({complete:false}),/Conclua/);assert.match(M.generationBlock({reviewRequired:true}),/Confira/);
});
test('rendered common result selector requires a deliberate save and never auto-submits',()=>{
 const {doc}=fixture(),calls=[];let held=0,released=0;
 const c=M.resultControl(doc,game,{knockout:true,onChange:v=>calls.push(['change',v]),onSave:v=>calls.push(['save',v]),onHold:()=>held++,onRelease:()=>released++});
 assert.equal(c.select.value,'');assert(c.save.disabled);c.save.onclick();assert.deepEqual(calls,[]);
 c.select.onpointerdown();assert.equal(held,1);
 c.select.value='½-½';c.select.onchange();assert.equal(released,1);assert(!c.save.disabled);assert.deepEqual(calls,[['change','½-½']]);
 c.save.onclick();assert.deepEqual(calls.at(-1),['save','½-½']);assert(c.hint.textContent.includes('não salva'));
 c.select.dataset.queued='Na fila';c.refresh();assert(c.select.disabled);assert(c.save.disabled);
 c.save.onclick();assert.equal(calls.length,2);
 const confirmed=M.resultControl(doc,{...game,result:'0-1'});assert(confirmed.save.disabled);assert.equal(confirmed.select.value,'0-1');
});
test('common game shell and review display text safely; no authority without provider callback',()=>{
 const {doc,root}=fixture();const c=M.card(doc,game,{knockout:false});assert(c.box.all.some(x=>x.textContent===game.white));assert(!c.box.all.some(x=>x.tagName==='SCRIPT'));
 M.mountReview(root,[game],{partial:true,allowReview:true});assert(root.all.some(n=>n.textContent.includes('somente as mesas autorizadas')));assert(root.all.find(n=>n.name==='checked').required);assert(!root.all.some(n=>n.name==='note'));
 const closed=fixture().root;M.mountReview(closed,[game],{reviewed:true,allowReopen:true});assert(closed.all.find(n=>n.name==='reason').required);assert(!closed.all.some(n=>n.name==='checked'));
 const local=fixture().root;M.mountReview(local,[game],{allowReview:true,noteInput:true});assert(local.all.some(n=>n.name==='note'));
 const tools=fixture().root;let action=0;M.boardActions(tools,game,{canSwap:true,swap:()=>action++,canClear:true});assert.equal(tools.all.filter(n=>n.tagName==='BUTTON').length,1);tools.all.find(n=>n.tagName==='BUTTON').onclick();assert.equal(action,1);
 const blocked=fixture().root;M.boardActions(blocked,game,{canSwap:false,swap:()=>action++});assert.equal(blocked.children.length,0);
});
test('common round component is loaded offline, by the Host and by Live, preserving concurrency checks',()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,'../..',f),'utf8');
 for(const f of ['index.html','live.html','sw.js','server/host/frontend/index.html','server/host/frontend/arbiter.html','server/host/frontend/viewer.html']){assert.match(read(f),/manager-round\.js/);assert.match(read(f),/manager-round\.css/);}
 for(const f of ['core/app.js','server/host/frontend/common.js','modules/live/page.js'])for(const n of ['card','resultControl','boardActions','mountReview'])assert(read(f).includes('ChessManagerRound.'+n),f+' '+n);
 assert(read('server/host/frontend/common.js').includes('gameRevision:g.gameRevision'));assert(read('server/host/frontend/common.js').includes('entry.signature!==signature'));
 assert(read('modules/live/page.js').includes('drafts.get(k)?.revision??viewRevision'));assert(read('modules/live/page.js').includes('heldKey===k'));
 assert(read('core/app.js').includes('localRoundDrafts.set(key,{baseline,value:v})'));
});
test('Host serves only the shared public code and CSS to both roles, not other local resources',async t=>{
 const {openStore}=require('../../server/host/database'),{createServer}=require('../../server/host/http');const store=openStore(':memory:');
 const admin=createServer(store),lan=createServer(store,{admin:false});
 t.after(async()=>{await Promise.all([admin,lan].map(s=>new Promise(r=>{s.close(r);s.closeAllConnections();})));store.stop();});
 for(const server of [admin,lan]){
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
  for(const [uri,file] of [['manager-round.js','modules/connectivity/manager-round.js'],['manager-round.css','assets/css/manager-round.css']]){
   const r=await fetch(base+'/'+uri);assert.equal(r.status,200);assert.equal(await r.text(),fs.readFileSync(path.join(__dirname,'../..',file),'utf8'));
  }
 }
 assert.equal((await fetch('http://127.0.0.1:'+lan.address().port+'/local/modules/live/project-config.js')).status,403);
});
