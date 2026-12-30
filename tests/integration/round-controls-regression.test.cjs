'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const M=require('../../modules/connectivity/manager-round');
const common=fs.readFileSync(path.join(__dirname,'../../server/host/frontend/common.js'),'utf8');
// Strict DOM fixture for the production renderer, not merely the pure filter.
// Reject unsupported/malformed selectors instead of silently returning null.
function fixture(){
 let document;
 class Node {
  constructor(tag){this.ownerDocument=document;this.tagName=tag.toUpperCase();this.children=[];this.parentNode=null;this.dataset={};this.value='';this.textContent='';this.hidden=false;this.disabled=false;this.checked=false;this.listeners={};}
  get firstChild(){return this.children[0]??null;}
  get nextSibling(){return this.parentNode?.children[this.parentNode.children.indexOf(this)+1]??null;}
  get options(){return this.children;}
  get all(){return [this,...this.children.flatMap(c=>c.all)];}
  contains(n){return this.all.includes(n);}
  remove(){if(this.parentNode){const p=this.parentNode;p.children.splice(p.children.indexOf(this),1);this.parentNode=null;}}
  insertBefore(n,ref){if(n===ref)return;n.remove();const i=ref===null?this.children.length:this.children.indexOf(ref);assert(i>=0);this.children.splice(i,0,n);n.parentNode=this;}
  append(...nodes){for(const n of nodes)this.insertBefore(n,null);}
  prepend(n){this.insertBefore(n,this.firstChild);}
  replaceChildren(...nodes){for(const n of [...this.children])n.remove();this.append(...nodes);}
  replaceWith(n){const p=this.parentNode;p.insertBefore(n,this);this.remove();}
  setAttribute(k,v){this[k]=String(v);}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  dispatchEvent(e){this['on'+e.type]?.(e);for(const f of this.listeners[e.type]??[])f(e);}
  querySelectorAll(selector){
   const m=/^(?:([a-z]+))?(?:\[data-([a-z-]+)\])?$/.exec(selector);
   if(!m||!m[1]&&!m[2])throw new SyntaxError('Unsupported or invalid selector: '+selector);
   const key=m[2]?.replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
   return this.all.slice(1).filter(n=>(!m[1]||n.tagName===m[1].toUpperCase())&&(!key||Object.hasOwn(n.dataset,key)));
  }
  querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
 }
 document={createElement:tag=>new Node(tag),getElementById:()=>null};
 const ctx=vm.createContext({document,ChessManagerRound:M,confirm:()=>true,Event:class {constructor(type){this.type=type;}}});
 vm.runInContext(common,ctx);
 return {document,content:document.createElement('div'),standings:document.createElement('div'),render:vm.runInContext('renderProjection',ctx),queue:vm.runInContext('markQueuedResults',ctx),draft:vm.runInContext('hasResultDraft',ctx)};
}
const id='00000000-0000-4000-8000-000000000001',pathKey='/sessions/'+id+'/command';
function state(){
 return {id,name:'Teste',kind:'individual',format:'Sistema suíço',state:'active',round:1,revision:3,standings:[],games:[
  {game:0,table:'1',white:'Ana',black:'Bruno',result:'1-0',gameRevision:2},
  {game:1,table:'2',white:'Carla',black:'Davi',result:null,gameRevision:1},
  {game:2,table:'3',white:'Érica',black:'Felipe',result:null,gameRevision:1},
  {game:3,table:'Folga',white:'Gabriel',black:null,result:'BYE'}
 ]};
}
const cards=f=>f.content.querySelectorAll('[data-game-key]'),sel=c=>c.querySelector('select[data-saved]'),save=c=>c.all.find(n=>n.tagName==='BUTTON'&&n.textContent==='Salvar');
const check=f=>f.content.all.find(n=>n.type==='checkbox'),search=f=>f.content.all.find(n=>n.type==='search');
function visible(f){return cards(f).map(c=>!c.hidden);}
function choose(c,value){sel(c).value=value;sel(c).dispatchEvent({type:'change'});}
function projection(f,s,edit,canEdit){f.render(f.content,s,edit,canEdit,()=>false,f.standings);}
test('Host: renderiza rodada com resultado confirmado; Salvar e Somente pendentes funcionam juntos',()=>{
 const f=fixture(),s=state(),commands=[];projection(f,s,c=>commands.push(c));
 assert.deepEqual(visible(f),[true,true,true,true]);
 assert(save(cards(f)[1]).disabled);choose(cards(f)[1],'0-1');assert(!save(cards(f)[1]).disabled);assert(f.draft(f.content));assert.equal(commands.length,0);
 check(f).checked=true;check(f).onchange();assert.deepEqual(visible(f),[false,true,true,false]);
 const control=sel(cards(f)[1]);const next=structuredClone(s);next.revision++;next.games[2].result='½-½';next.games[2].gameRevision++;
 projection(f,next,c=>commands.push(c));assert.strictEqual(sel(cards(f)[1]),control);assert.equal(control.value,'0-1');assert(!save(cards(f)[1]).disabled);assert.deepEqual(visible(f),[false,true,false,false]);
 save(cards(f)[1]).onclick();assert.equal(commands.length,1);assert.equal(commands[0].result,'0-1');assert.equal(commands[0].gameRevision,1);
 const confirmed=structuredClone(next);confirmed.revision++;confirmed.games[1].result='0-1';confirmed.games[1].gameRevision++;projection(f,confirmed,()=>{});assert.deepEqual(visible(f),[false,false,false,false]);assert(!f.draft(f.content));
 check(f).checked=false;check(f).onchange();assert.deepEqual(visible(f),[true,true,true,true]);
});
test('Host: filtro e busca conservam correções não salvas, fila real e não confundem atributo vazio',()=>{
 const f=fixture(),s=state();projection(f,s,()=>{});const first=cards(f)[0];
 choose(first,'0-1');search(f).value='Érica';search(f).oninput();check(f).checked=true;check(f).onchange();assert.deepEqual(visible(f),[true,false,true,false]);
 f.queue(f.content,[{path:pathKey,state:'pending',body:JSON.stringify({command:{type:'result',round:1,game:0,result:'0-1'}})}],pathKey);
 assert(sel(first).disabled);assert(save(first).disabled);assert(!f.draft(f.content));assert.deepEqual(visible(f),[true,false,true,false]);
 f.queue(f.content,[],pathKey);assert.equal(sel(first).dataset.queued,'');assert(!sel(first).disabled);assert(!save(first).disabled);
 choose(first,'1-0');assert.deepEqual(visible(f),[false,false,true,false]);assert(!f.draft(f.content));
 search(f).value='';search(f).oninput();assert.deepEqual(visible(f),[false,true,true,false]);
});
test('Árbitro sem permissão de corrigir: filtro funciona mesmo nas mesas sem seletor; conferência continua protegida',()=>{
 const f=fixture(),s=state();projection(f,s,()=>{},g=>!g.result);
 assert.equal(sel(cards(f)[0]),null);check(f).checked=true;check(f).onchange();assert.deepEqual(visible(f),[false,true,true,false]);
 choose(cards(f)[1],'½-½');assert(!save(cards(f)[1]).disabled);
 projection(f,{...s,reviewed:true,revision:4},()=>{},g=>!g.result);assert(cards(f).every(c=>!sel(c)));assert.deepEqual(visible(f),[false,true,true,false]);
});
test('Controle compartilhado atualiza botão antes de avisar o filtro, sem envio automático',()=>{
 const f=fixture(),g=state().games[1];let c,sends=0;
 c=M.resultControl(f.document,g,{onChange:()=>{assert(!c.save.disabled);throw Error('falha de apresentação');},onSave:()=>sends++});
 c.select.value='1-0';assert.throws(()=>c.select.onchange(),/falha de apresentação/);assert(!c.save.disabled);assert.equal(sends,0);c.save.onclick();assert.equal(sends,1);
});
