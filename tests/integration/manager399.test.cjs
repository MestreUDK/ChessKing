'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{randomUUID}=require('node:crypto');
const M=require('../../modules/connectivity/manager-registry'),R=require('../../modules/players/registry'),V=require('../../modules/connectivity/manager-view'),L=require('../../modules/live/reports-source'),Client=require('../../modules/live/client'),{openStore}=require('../../server/host/database');
const records=[{id:'a',name:'José, Silva',club:'São João',baseElo:1500,archived:false,rating:1510,events:1,wins:1,draws:0,losses:0},{id:'b',name:'Ana',club:'São João',baseElo:null,archived:true},{id:'c',name:'Bia',club:'Outra',baseElo:1400,archived:false,rating:1400}];
function fixture(){let doc;class Node{constructor(tag){this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.value='';this.textContent='';this.hidden=false;this.disabled=false;}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}setAttribute(k,v){this[k]=v;}addEventListener(k,fn){this['on'+k]=fn;}get all(){return [this,...this.children.flatMap(n=>n.all)];}}doc={createElement:tag=>new Node(tag)};return doc.createElement('div');}
test('cadastro: busca sem acentos, situação, ordem global e CSV filtrado',()=>{
 assert.deepEqual(M.filter(records,'sao joao','active').map(p=>p.id),['a']);
 assert.deepEqual(M.filter(records,'','archived').map(p=>p.id),['b']);
 const root=fixture();let csv;M.mountList(root,records,{key:'test',csv:rows=>csv=rows});const q=root.all.find(n=>n.type==='search');q.value='bia';q.oninput();const tr=root.all.find(n=>n.tagName==='TBODY').children[0];assert.equal(tr.children[0].textContent,'2');root.all.find(n=>n.textContent==='CSV do filtro').onclick();assert.equal(csv.length,2);assert.equal(csv[1][0],'Bia');M.mountList(root,records,{key:'test'});assert.equal(root.all.find(n=>n.type==='search').value,'bia');assert.equal(records.length,3);
});
test('cadastro: editor comum conserva ID, aceita Elo vazio e rejeita valores inválidos',()=>{
 const root=fixture(),read=M.mountEditor(root,records[0],'a');assert.deepEqual(read(),{id:'a',name:'José, Silva',club:'São João',baseElo:1500,archived:false});const elo=root.all.find(n=>n.type==='number');elo.value='';assert.equal(read().baseElo,null);elo.value='4001';assert.throws(read,/inválido/);elo.value='12.5';assert.throws(read,/inválido/);assert.throws(()=>M.record('z',{name:' ',baseElo:null}),/inválido/);
});
test('perfil sem histórico não simula partidas ou rating; perfil confirmado mostra os dados',()=>{
 const x=fixture();M.mountProfile(x,records[1]);assert(x.all.some(n=>n.textContent.includes('Histórico não carregado')));const y=fixture();M.mountProfile(y,{...records[0],history:[{name:'Copa',format:'Suíço',position:1,points:1,initial:1500,delta:10,finished:true,counted:true}]});assert(y.all.some(n=>n.textContent==='Copa'));
});
test('SQLite e motor local calculam cadastro pelo mesmo histórico; arquivar não altera a competição',async t=>{
 const store=openStore(':memory:');t.after(()=>store.stop());const id=randomUUID();store.catalogCommand({revision:0,operationId:randomUUID(),command:{type:'saveRegistry',record:M.record(id,{name:'José',club:'A',baseElo:1500,archived:false})}});
 let x=await store.createNative({creationId:randomUUID(),settings:{name:'Copa',format:'swiss',limit:1,mode:'manual',color:'white'}});const cmd=command=>x=store.command(x.id,x.revision,command,randomUUID().replaceAll('-',''));
 cmd({type:'enrollRegistry',registryId:id});cmd({type:'enroll',list:'Ana;1500',columns:['elo']});cmd({type:'generate'});cmd({type:'result',round:1,game:x.games[0].game,result:'1-0'});
 const before=store.catalogData(),local=[...R.summaries(before).values()],host=store.catalog().registry;
 assert.deepEqual(M.csvRows(local),M.csvRows(host));assert.equal(local[0].events,1);
 store.catalogCommand({revision:store.catalog().revision,operationId:randomUUID(),command:{type:'saveRegistry',record:M.record(id,{...host[0],archived:true})}});assert.equal(store.catalog().registry[0].archived,true);assert.deepEqual(store.catalogData().events,before.events);
});
test('projeção pública coletiva preserva PC e PT sem expor dados administrativos',()=>{
 assert.deepEqual(V.publicRanking({standings:[{position:1,name:'Equipe A',points:3,boards:5.5,private:'segredo'}]},'team'),[['Pos.','Equipe','PC','PT'],[1,'Equipe A',3,5.5]]);
 assert.deepEqual(V.publicRanking({standings:[{position:1,name:'Ana',points:2,elo:1500}]},'individual'),[['Pos.','Jogador','Pontos'],[1,'Ana',2]]);
});
test('relatórios Live respeitam projeto vinculado, mesmo sem configuração local ou com projeto antigo',()=>{
 const fixed={url:'https://fixed.supabase.co',key:'sb_publishable_test'},old={url:'https://old.supabase.co',key:'sb_publishable_old'};
 assert.deepEqual(L.reportConfig(Client,fixed,null),fixed);assert.deepEqual(L.reportConfig(Client,fixed,old),fixed);assert.deepEqual(L.reportConfig(Client,null,old),old);assert.throws(()=>L.reportConfig(Client,null,null),/Configure/);
});
test('integração: cadastro comum offline, privacidade do Live, aba de premiação exclusiva do organizador',()=>{
 for(const path of ['index.html','live.html','server/host/frontend/index.html','sw.js'])assert.match(fs.readFileSync(path,'utf8'),/manager-registry\.js/);
 for(const path of ['core/app.js','server/host/frontend/advanced.js','modules/live/complement.js']){const s=fs.readFileSync(path,'utf8');for(const fn of ['mountList','mountEditor','mountProfile'])assert(s.includes('ChessManagerRegistry.'+fn+'('));}
 const host=fs.readFileSync('server/host/frontend/index.html','utf8'),app=fs.readFileSync('server/host/frontend/app.js','utf8');
 assert.match(host,/data-tab="awards"/);assert.match(host,/data-tab-panel="awards"/);assert(!app.includes("$('standings').append(box)"));
 for(const file of ['server/host/frontend/arbiter.html','server/host/frontend/viewer.html']){const s=fs.readFileSync(file,'utf8');assert(!s.includes('manager-registry.js'));assert(!s.includes('data-tab="awards"'));}
 for(const file of ['documents.html','statistics.html'])assert.match(fs.readFileSync(file,'utf8'),/project-config\.js/);
});
test('estatísticas abrem o recorte correto, inclusive identidades iguais de tipos distintos',()=>{
 const S=require('../../modules/statistics/statistics'),db={events:[{id:'a'}],teamEvents:[{id:'a'},{id:'b'}]};
 assert.equal(S.initialScope(db,'a','individual'),S.key('event','a'));assert.equal(S.initialScope(db,'a','team'),S.key('team','a'));assert.equal(S.initialScope(db,'b'),S.key('team','b'));assert.equal(S.initialScope(db,'inexistente'),'all');assert.equal(S.initialScope(db,'b','individual'),'all');
});
test('Live consulta histórico sob demanda sem alterar cadastro nem renderizar após perda de acesso',async t=>{
 const UI=require('../../modules/live/complement'),root=fixture();let active=true,loads=0,release,historyResult;
 const old={ChessManagerRegistry:global.ChessManagerRegistry,ChessRegistry:global.ChessRegistry,ChessLiveReports:global.ChessLiveReports};
 t.after(()=>Object.assign(global,old));global.ChessManagerRegistry=M;global.ChessRegistry=R;global.ChessLiveReports={dataset:async()=>{loads++;return new Promise(r=>release=r);}};
 const record={id:randomUUID(),name:'Ana',club:'A',baseElo:1500,archived:false,version:0};
 const api={user:()=>({id:'organizador'}),api:async(action,body)=>{assert.equal(action,'registry');assert.equal(body.mode,'list');return {items:[record]};}};
 const ui={api,active:()=>active,run:fn=>fn(),node:(tag,txt,cls)=>{const n=root.ownerDocument.createElement(tag);n.textContent=txt??'';n.className=cls;return n;},button:(txt,fn)=>{const n=root.ownerDocument.createElement('button');n.textContent=txt;n.onclick=fn;return n;}};
 await UI.registryPanel(root,ui);assert.equal(loads,0);const start=root.all.find(n=>n.textContent==='Consultar histórico / Elo local');historyResult=start.onclick();assert.equal(loads,1);release({events:[],teamEvents:[],registry:[]});await historyResult;assert(root.all.some(n=>n.textContent.includes('Histórico consultado: 0')));
 const again=root.all.find(n=>n.textContent==='Consultar histórico / Elo local');historyResult=again.onclick();active=false;root.replaceChildren();release({events:[],teamEvents:[],registry:[]});await historyResult;assert.equal(root.children.length,0);assert.equal(record.baseElo,1500);
});
