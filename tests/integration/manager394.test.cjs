'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../../modules/connectivity/manager-editor'),N=require('../../core/tournament');
function form(obj,columns=[]){const f=new FormData();for(const [k,v] of Object.entries(obj))f.append(k,v);for(const c of columns)f.append('columns',c);return f;}
test('shared participant form preserves fields, optional values, and server-compatible validation',()=>{
 assert.deepEqual(M.readPlayer(form({name:'  Ana; Carla  ',elo:'',club:' 8º A ',age:'13'})),{name:'Ana; Carla',elo:null,club:'8º A',category:'',school:'',age:13});
 for(const f of [{name:' '},{name:'x',elo:'4001'},{name:'x',age:'12.5'},{name:'x',school:'A'.repeat(81)}])assert.throws(()=>M.readPlayer(form(f)));
});
test('bulk presets use selectable columns, enforce limits and keep names-only imports',()=>{
 assert.equal(M.bulkFormat(['age']).format,'Nome; Idade');
 assert.deepEqual(M.readBulk(form({list:'Ana;13\nBruno;'},['age'])).rows.map(x=>[x.name,x.age]),[['Ana',13],['Bruno',null]]);
 assert.deepEqual(M.readBulk(form({list:'Ana\nBruno'})).rows.map(x=>x.name),['Ana','Bruno']);
 assert.throws(()=>M.readBulk(form({list:'Ana\nBruno'}),199),/200/);
 assert.throws(()=>M.readBulk(form({list:'Ana;13'},[])));
});
function fixture(){
 let doc;class Node{
  constructor(tag){this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.nodeType=1;this.children=[];this.textContent='';this.listeners={};this.hidden=false;this.value='';}
  append(...items){this.children.push(...items);}
  setAttribute(k,v){this[k]=v;}
  addEventListener(k,fn){this.listeners[k]=fn;}
  fire(k){this.listeners[k]?.();}
  get all(){return [this,...this.children.flatMap(c=>c.all??[c])];}
 }
 doc={createElement:tag=>new Node(tag),createTextNode:text=>{const n=new Node('#text');n.textContent=text;return n;}};
 return {root:doc.createElement('div'),doc};
}
test('shared participant and batch DOM retain Elo protection, presets and validation counts',()=>{
 const {root,doc}=fixture();M.mountPlayer(root,{name:'Ana',elo:1250,age:13},{lockElo:true});
 const controls=root.all.filter(x=>x.tagName==='INPUT');assert.equal(controls.length,6);assert(controls.find(x=>x.name==='elo').readOnly);assert.equal(controls.find(x=>x.name==='elo').value,'1250');assert(controls.find(x=>x.name==='name').required);
 const b=doc.createElement('div');M.mountBulk(b,{existing:199});
 b.all.find(n=>n.tagName==='BUTTON'&&n.textContent==='Nome e idade').fire('click');
 assert.deepEqual(b.all.filter(n=>n.tagName==='INPUT'&&n.checked).map(n=>n.value),['age']);
 const ta=b.all.find(n=>n.tagName==='TEXTAREA');assert(ta.placeholder.includes('Ana;13'));ta.value='Ana;13\nBruno;14';ta.fire('input');assert(b.all.some(n=>n.textContent==='Limite de 200 jogadores por torneio.'));
 b.all.find(n=>n.tagName==='BUTTON'&&n.textContent==='Só nomes').fire('click');assert(!b.all.some(n=>n.tagName==='INPUT'&&n.checked));
});
test('shared roster uses safe text, stable sort, accent-insensitive filtering and provider callbacks',()=>{
 const {root}=fixture();let clicked,query;const people=[{id:'a',name:'Álvaro <script>',seed:1,elo:1000,age:13},{id:'b',name:'Bia',seed:2,elo:1500,active:false}];
 M.mountRoster(root,people,{profile:p=>clicked=p.id,onQuery:q=>query=q,actions:p=>[{label:'Editar',run:()=>clicked='edit:'+p.id}]});
 const search=root.all.find(n=>n.tagName==='INPUT'),tr=root.all.filter(n=>n.tagName==='TR').slice(1);
 assert.equal(tr.length,2);assert.equal(tr[0].children[0].textContent,'1');assert(tr[0].all.some(n=>n.textContent==='Bia'));assert(tr[1].all.some(n=>n.textContent==='Álvaro <script>'));
 search.value='alvaro';search.fire('input');assert.equal(query,'alvaro');assert(tr[0].hidden);assert(!tr[1].hidden);
 tr[1].all.find(n=>n.textContent==='Álvaro <script>').fire('click');assert.equal(clicked,'a');tr[1].all.find(n=>n.textContent==='Editar').fire('click');assert.equal(clicked,'edit:a');
 const t=N.create({name:'Copa',format:'swiss',mode:'manual',limit:3,color:'white'},'test');t.players.push({id:'p',name:'Ana',elo:1200,club:'',seed:1,active:true});const profile=fixture().root;M.mountProfile(profile,t,'p');assert(profile.all.some(n=>n.textContent==='1º'));assert(profile.all.some(n=>n.textContent==='Desempates'));
});
test('all organizer pages load the same widgets and offline cache includes them',()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,'../..',f),'utf8');
 for(const f of ['index.html','live.html','server/host/frontend/index.html','sw.js']){assert.match(read(f),/modules\/connectivity\/manager-editor\.js/);assert.match(read(f),/assets\/css\/manager-editor\.css/);}
 for(const f of ['core/app.js','server/host/frontend/tournaments.js','modules/live/page.js'])for(const name of ['mountPlayer','mountBulk','mountRoster','mountProfile'])assert(read(f).includes('ChessManagerEditor.'+name));
 const live=read('modules/live/page.js');assert(live.includes('current?.revision!==base'));assert(live.includes("s.value=d?.value??(g.result||'')"));assert(live.includes('drafts.has(card.dataset.game)'));
});
