'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{randomUUID}=require('node:crypto');
const M=require('../../modules/live/meetings'),E=require('../../modules/events/events'),{createHandler}=require('../../server/live/experimental.cjs');
const a=randomUUID(),b=randomUUID(),g=randomUUID(),u=randomUUID(),record={id:g,name:' Copa ',refs:[{id:a,kind:'individual',start:1},{id:b,kind:'team',start:10}]};
test('Live grupos preservam identidade, ordem e início; rejeitam duplicatas, limites e versão inválida',()=>{
 assert.deepEqual(M.record(record),{...record,name:'Copa'});
 for(const refs of [[...record.refs,record.refs[0]],[{...record.refs[0],start:0}],[{...record.refs[0],start:1.1}],[{...record.refs[0],kind:'bad'}],Array.from({length:51},()=>({id:randomUUID(),kind:'team',start:1}))])assert.throws(()=>M.record({...record,refs}));
 assert.throws(()=>M.version(undefined));assert.throws(()=>M.version(-1));assert.equal(M.version(null),null);
});
test('mapa usa snapshots confirmados individuais e coletivos; falha integralmente se perder vínculo',async()=>{
 const items={[a]:{id:a,name:'Individual',players:[],rounds:[],limit:3,format:'swiss'},[b]:{id:b,name:'Equipes',teams:[],rounds:[],format:'swiss',limit:3,boards:4}};
 const api={api:async(action,{id,role})=>{assert.equal(action,'read');assert.equal(role,'admin');return {id,kind:id===a?'individual':'team',payload:{events:id===a?[items[a]]:[],teamEvents:id===b?[items[b]]:[]}};}};
 const db=await M.load(api,record);assert.deepEqual(db.events,[items[a]]);assert.deepEqual(db.teamEvents,[items[b]]);assert.deepEqual(E.allocate(db,record).map(r=>r.start),[1,2]);
 await assert.rejects(M.load({api:async()=>({id:b,kind:'individual',payload:{events:[],teamEvents:[]}})},record),/indisponível/);
});
test('Edge usa somente ator Auth e valida grupo antes de RPC; árbitro recusado',async()=>{
 let anon=false,calls=[];const handler=createHandler({url:'https://test.supabase.co',publicKey:'anon',serviceKey:'server',fetcher:async(url,req)=>{
  if(url.endsWith('/auth/v1/user'))return Response.json({id:u,is_anonymous:anon});
  calls.push([url,JSON.parse(req.body)]);return Response.json({id:g,version:0,refs:record.refs,name:'Copa'});
 }});
 const call=body=>handler(new Request('https://api.test',{method:'POST',headers:{authorization:'Bearer '+('a'.repeat(32))},body:JSON.stringify(body)}));
 assert.equal((await call({action:'meetings',mode:'save',actor:a,record,version:null})).status,200);
 assert.equal(calls[0][1].p_actor,u);assert.equal(calls[0][1].p_record.name,'Copa');assert.match(calls[0][0],/ck_live_v10_meetings$/);
 assert.equal((await call({action:'meetings',mode:'save',record,version:-1})).status,400);assert.equal(calls.length,1);
 anon=true;assert.equal((await call({action:'meetings',mode:'list'})).status,403);assert.equal(calls.length,1);
});
test('integração: painel privado, precache, SQL adicional, build manual e motor compartilhado',()=>{
 const read=f=>fs.readFileSync(f,'utf8');
 for(const f of ['live.html','sw.js'])for(const module of ['meetings.js','meetings-ui.js','events/events.js'])assert(read(f).includes(module));
 assert.match(read('modules/live/page.js'),/meetingsPrincipal/);assert.match(read('modules/live/meetings-ui.js'),/E\.tableRows/);
 assert.match(read('.github/workflows/tests.yml'),/verify-meetings\.sql/);
 for(const f of ['.github/workflows/build-windows.yml','.github/workflows/build-android.yml'])assert.doesNotMatch(read(f),/^  push:/m);
});
test('painel monta nomes sem HTML, consulta sob demanda e abre competição sem alterar resultado',async()=>{
 const vm=require('node:vm');
 class N{constructor(tag,v){this.tagName=tag;this.textContent=v??'';this.children=[];this.style={};this.dataset={};}append(...n){this.children.push(...n);}prepend(...n){this.children.unshift(...n);}replaceChildren(...n){this.children=n;}setAttribute(k,v){this[k]=v;}get all(){return [this,...this.children.flatMap(n=>n.all)];}}
 const panel=new N('div');let reads=0,opened=null;
 const group={id:g,name:'<Festival>',refs:[{id:a,kind:'individual',start:1}],version:0},t={id:a,name:'A',format:'swiss',players:[],rounds:[],limit:3};
 const api={api:async(action)=>{if(action==='meetings')return {items:[group]};if(action==='read'){reads++;return {id:a,kind:'individual',payload:{events:[t],teamEvents:[]}};}throw Error(action);}};
 const context=vm.createContext({ChessLiveMeetings:M,ChessEvents:E,crypto,confirm:()=>true});
 vm.runInContext(fs.readFileSync('modules/live/meetings-ui.js','utf8'),context);
 const node=(tag,v)=>new N(tag,v),button=(v,fn)=>Object.assign(node('button',v),{onclick:fn});
 await context.ChessLiveMeetingsUI.mount(panel,{api,node,button,active:()=>true,open:id=>opened=id,run:fn=>fn()});
 assert.equal(reads,0);await panel.all.find(n=>n.tagName==='button'&&n.textContent==='<Festival>').onclick();assert.equal(reads,1);
 assert(panel.all.some(n=>n.textContent==='Mapa das últimas rodadas')===false);
 await panel.all.find(n=>n.textContent==='Abrir torneio').onclick();assert.equal(opened,a);
});
test('health confirma 010 e erro de FK orienta desvincular torneio',async()=>{
 const calls=[];const h=createHandler({url:'https://test.supabase.co',publicKey:'anon',serviceKey:'server',fetcher:async url=>{
  calls.push(url);if(url.endsWith('/auth/v1/user'))return Response.json({id:u,is_anonymous:false});
  if(url.endsWith('ck_live_v10_status'))return Response.json({schema:10,meetings:true,collaboration:true});
  return Response.json({code:'23503'},{status:409});
 }});
 const call=body=>h(new Request('https://api.test',{method:'POST',headers:{authorization:'Bearer '+('a'.repeat(32))},body:JSON.stringify(body)}));
 const status=await call({action:'health'});assert.equal(status.status,200);assert.equal((await status.json()).schema,10);
 const del=await call({action:'delete',id:a,revision:0});assert.match((await del.json()).error,/Desvincule/);
});
