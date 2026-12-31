'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{randomUUID}=require('node:crypto');
const R=require('../../modules/connectivity/manager-reports'),C=require('../../modules/players/categories'),N=require('../../core/tournament'),{openStore}=require('../../server/host/database'),{B}=require('../../server/host/core');
const settings={name:'Copa José',format:'swiss',mode:'manual',limit:3,color:'white'};
const groups=[{id:'g',name:'Geral',type:'all',top:1},{id:'u',name:'Sub 14',type:'age',min:0,max:14,top:2},{id:'no',name:'Vazio',type:'club',value:'Outra turma',top:1}];
test('classificação e premiação do SQLite usam exatamente as mesmas linhas do motor offline/Live',async t=>{
 const store=openStore(':memory:');t.after(()=>store.stop());let x=await store.createNative({creationId:randomUUID(),settings});
 const cmd=command=>x=store.command(x.id,x.revision,command,randomUUID().replaceAll('-',''));
 for(const [name,age] of [['José, Silva',12],['Ana',13],['Bia',14],['Davi',15]])cmd({type:'addPlayer',player:{name,age,club:'8º A',elo:1500}});
 cmd({type:'awardSettings',groups,exclusive:true});cmd({type:'reportSettings',columns:['global','age','ties','status']});cmd({type:'generate'});for(const g of x.games.filter(g=>g.black))cmd({type:'result',round:1,game:g.game,result:'1-0'});
 const p=store.get(x.id),data=B.parse(store.exportData(x.id,'backup')).events[0],local=R.ranking(data),host=R.projectionRanking(p);
 assert.deepEqual(host.headers,local.headers);assert.deepEqual(host.rows,local.rows);assert.deepEqual(R.awardRows(R.projectedAwards(p)),R.awardRows(R.awardModel(data)));
 const model=R.awardModel(data);assert.equal(model.groups[0].rows.filter(p=>p.award!=null).length,1);const winners=model.groups.flatMap(g=>g.rows.filter(p=>p.award!=null));assert.equal(winners.length,new Set(winners.map(p=>p.id)).size);assert.equal(R.awardRows(model,{group:'no'}).length,2);assert.equal(R.awardRows(model,{group:'no',only:true}).length,1);assert(R.awardRows(model,{group:'u',only:true}).slice(1).every(row=>row[2]==='Sub 14'&&row[7]));
 assert.equal(store.view(store.viewer(x.id,x.revision,true).token).awardReport,undefined);
});
test('classificação coletiva tem as mesmas colunas e dados na projeção',async t=>{
 const store=openStore(':memory:');t.after(()=>store.stop());let x=await store.createNative({creationId:randomUUID(),kind:'team',settings:{name:'Coletivo',format:'swiss',boards:2,limit:2}});
 for(const name of ['Azul','Verde'])x=store.command(x.id,x.revision,{type:'addTeam',team:{name,captain:'',members:[name+' A',name+' B']}},randomUUID().replaceAll('-',''));
 const data=B.parse(store.exportData(x.id,'backup')).teamEvents[0],a=R.ranking(data,'team'),b=R.projectionRanking(store.get(x.id));assert.deepEqual(a.headers,b.headers);assert.deepEqual(a.rows.map(r=>r.values),b.rows.map(r=>r.values));
});
function fixture(){let doc;class Node{constructor(tag){this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.value='';this.textContent='';this.hidden=false;this.disabled=false;this.classList={add(){}};}append(...nodes){this.children.push(...nodes);for(const n of nodes)n.parent=this;}replaceChildren(...nodes){this.children=[];this.append(...nodes);}setAttribute(k,v){this[k]=v;}get all(){return [this,...this.children.flatMap(n=>n.all)];}}doc={createElement:tag=>new Node(tag)};return doc.createElement('div');}
test('busca ignora acentos, mantém estado e não modifica o CSV',()=>{
 const m={kind:'individual',finished:false,ties:[],headers:['Posição','Jogador'],rows:[{id:'a',values:[1,'José']},{id:'b',values:[2,'Ana']}]},root=fixture();R.mountRanking(root,m,{key:'test'});const search=root.all.find(e=>e.type==='search');search.value='jose';search.oninput();assert.deepEqual(root.all.filter(e=>e.tagName==='TBODY')[0].children.map(e=>e.hidden),[false,true]);R.mountRanking(root,m,{key:'test'});assert.equal(root.all.find(e=>e.type==='search').value,'jose');assert.equal(m.rows.length,2);
});
test('editor rejeita idade e quantidade vazias, conserva configuração válida',()=>{
 const root=fixture(),read=R.mountAwardEditor(root,{groups,exclusive:true,newId:()=>randomUUID()});assert.deepEqual(read(),{groups,exclusive:true});const numbers=root.all.filter(e=>e.type==='number');numbers[0].value='';assert.throws(read,/numéricos/);numbers[0].value='1';numbers[4].value='';assert.throws(read,/numéricos/);
});
test('o mesmo componente está carregado e em uso nas três interfaces e no cache offline',()=>{
 for(const path of ['index.html','live.html','server/host/frontend/index.html','sw.js']){const s=fs.readFileSync(path,'utf8');assert.match(s,/manager-reports\.js/);assert.match(s,/manager-reports\.css/);}
 for(const paths of [['core/app.js','modules/teams/teams-ui.js'],['server/host/frontend/common.js','server/host/frontend/app.js','server/host/frontend/advanced.js'],['modules/live/page.js']]){const s=paths.map(p=>fs.readFileSync(p,'utf8')).join('\n');for(const f of ['mountRanking','mountCross','mountIndividuals','mountBoard','mountAwards','mountAwardEditor','mountColumns'])assert(s.includes('ChessManagerReports.'+f+'('),paths.join(', ')+' '+f);}
});
