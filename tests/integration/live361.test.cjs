'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {randomUUID}=require('node:crypto'),O=require('../../modules/connectivity/operations'),{createHandler}=require('../../server/live/experimental.cjs');
const {bundle,normalizeEol}=require('../../scripts/build-live-edge.cjs'),client=require('../../modules/live/client.js');
const owner=randomUUID(),guest=randomUUID(),sid=randomUUID(),TOKEN='eyJ.test.jwt-valid-1234567890';
const url='https://fake.supabase.co';
const t=O.N.create({name:'Ao vivo',format:'swiss',mode:'manual',color:'white',limit:2},sid);
let base=O.F.payload({events:[t],registry:[],meetings:[],teamEvents:[]},'individual',sid);
for(const name of ['Ana','Beto'])base=O.apply(base,'individual',{type:'addPlayer',player:{name,elo:1500}});
base=O.apply(base,'individual',{type:'generate'});
function mock(actor=guest){
 let state={id:sid,kind:'individual',revision:1,payload:structuredClone(base),memberName:'Árbitro',member:{id:guest,name:'Árbitro',permissions:['result'],firstTable:null,lastTable:null}},calls=[],old=null;
 const rpc=async(path,opt)=>{
  calls.push({path,auth:opt.headers.Authorization,body:opt.body?JSON.parse(opt.body):null});
  if(path.endsWith('/auth/v1/user'))return Response.json({id:actor,is_anonymous:actor===guest});
  assert.equal(opt.headers.Authorization,'Bearer secret-only-server');
  const a=JSON.parse(opt.body);if(a.p_actor)assert.equal(a.p_actor,actor);
  if(path.endsWith('ck_live_v2_status'))return Response.json({schema:2,collaboration:true});
  if(path.endsWith('ck_live_v7_member_read'))return Response.json(state);
  if(path.endsWith('ck_live_v7_member_commit')){
   if(old&&old.operation.id===a.p_operation)return Response.json({...state,operation:{...old.operation,replayed:true}});
   if(a.p_payload===undefined){if(a.p_command.type!=='result')return Response.json({code:'42501'},{status:403});return Response.json(state);}
   assert.equal(a.p_revision,state.revision);state={...state,revision:state.revision+1,payload:a.p_payload};old={...state,operation:{id:a.p_operation,appliedRevision:state.revision,replayed:false}};return Response.json(old);
  }
  if(path.endsWith('ck_live_v7_invites')){assert.match(a.p_digest,/^[a-f0-9]{64}$/);return Response.json([{id:a.p_id,name:a.p_name}]);}
  if(path.endsWith('ck_live_v7_join'))return Response.json({id:sid,role:'arbiter'});
  throw Error('unexpected '+path);
 };
 const handle=createHandler({url,publicKey:'public',serviceKey:'secret-only-server',fetcher:rpc});
 const invoke=(b,token=TOKEN)=>handle(new Request(url,{method:'POST',headers:token?{Authorization:'Bearer '+token}:{},body:JSON.stringify(b)}));
 return {invoke,calls};
}
test('Edge verifica JWT no Auth, ignora ator forjado e não retorna backup ao árbitro',async()=>{
 const m=mock();assert.equal((await m.invoke({action:'read',role:'arbiter',id:sid},null)).status,401);
 const r=await m.invoke({action:'read',role:'arbiter',id:sid,actorId:owner});assert.equal(r.status,200);const x=await r.json();assert.equal(x.payload,undefined);assert.equal(x.projection.games.length,1);
 assert.equal((await m.invoke({action:'read',role:'admin',id:sid})).status,403);
 assert.equal(m.calls.filter(c=>c.path.endsWith('/auth/v1/user')).length,2);
});
test('árbitro registra placar pendente, reenviará recibo e não tem privilégios administrativos',async()=>{
 const m=mock();const input={revision:1,operationId:'a'.repeat(32),command:{type:'result',round:1,game:0,result:'1-0'}};
 const call=async(input)=>m.invoke({action:'command',role:'arbiter',id:sid,input});
 assert.equal((await call({...input,command:{type:'generate'}})).status,403);
 const saved=await(await call(input)).json();assert.equal(saved.projection.games[0].result,'1-0');assert.equal(saved.payload,undefined);
 const again=await(await call(input)).json();assert.equal(again.operation.replayed,true);
 assert.equal((await call({...input,revision:2,operationId:'b'.repeat(32)})).status,409);
});
test('convite aleatório contém somente hash na RPC e posse da conta não é determinada pelo cliente',async()=>{
 const m=mock(owner);const r=await m.invoke({action:'invites',id:sid,mode:'create',name:'Árbitro A'});assert.equal(r.status,200);const x=await r.json();assert.match(x.token,/^[a-f0-9]{48}$/);assert(!JSON.stringify(m.calls).includes(x.token));
 const g=mock();assert.equal((await g.invoke({action:'join',token:x.token})).status,200);assert(!JSON.stringify(g.calls).includes(x.token));
});
test('bundle ESM reproduz exatamente fontes, e pode ser importado',async()=>{
 const f=path.resolve(__dirname,'../../supabase/functions/chessking-live/engine.mjs');assert.equal(normalizeEol(fs.readFileSync(f,'utf8')),bundle());const edge=await import(require('node:url').pathToFileURL(f));assert.equal(typeof edge.createHandler,'function');
});
test('cliente publica somente chave pública e usa sessão isolada por projeto',async()=>{
 assert.throws(()=>client.config(url,'sb_secret_test'));assert.throws(()=>client.config('https://evil.test','sb_publishable_x'));
 const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const c=client.client({url,key:'sb_publishable_x'},storage,async(p,o)=>{assert(p.startsWith(url));assert.equal(o.redirect,'error');if(p.includes('/auth/v1/token'))return Response.json({access_token:TOKEN,refresh_token:'refresh',expires_in:3600,user:{id:owner,is_anonymous:false}});assert.equal(o.headers.Authorization,'Bearer '+TOKEN);return Response.json([]);});
 await c.signIn('a@test.invalid','senha');assert.equal(c.user().id,owner);assert(!JSON.stringify([...store.values()]).includes('senha'));assert.deepEqual(await c.api('list'),[]);
 assert.equal(client.client({url:'https://other.supabase.co',key:'sb_publishable_x'},storage).user(),null);await c.signOut();assert.equal(store.size,0);
});

test('bundle ignora apenas CRLF, preservando a verificação estrita de conteúdo',()=>{
 const canonical=bundle();
 assert(!canonical.includes('\r\n'));
 assert.equal(normalizeEol(canonical.replace(/\n/g,'\r\n')),canonical);
 assert.notEqual(normalizeEol(canonical.replace('const modules =','const altered =').replace(/\n/g,'\r\n')),canonical);
});
