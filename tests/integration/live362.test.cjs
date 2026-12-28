'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {watch,outbox}=require('../../modules/live/sync.js');
const {createHandler}=require('../../server/live/experimental.cjs');
const O=require('../../modules/connectivity/operations.js');
const {client}=require('../../modules/live/client.js');
const id=randomUUID(),actor=randomUUID(),url='https://fake.supabase.co',jwt='eyJ.valid.token-123456789012345';
test('Realtime uses scoped UPDATE notifications, JWT, and closes cleanly',async()=>{
 let ws,changed=0,states=[];
 class Socket{constructor(u){this.url=u;ws=this;this.sent=[];}send(s){this.sent.push(JSON.parse(s));}close(){this.closed=true;}}
 const stop=watch({url,key:'sb_publishable_x',id,token:async()=>jwt,onChange:()=>changed++,onState:s=>states.push(s),WebSocketImpl:Socket});
 await Promise.resolve();ws.onopen();const join=ws.sent[0];assert.match(ws.url,/^wss:/);assert(!ws.url.includes(jwt));assert.equal(join.payload.access_token,jwt);assert.equal(join.payload.config.postgres_changes[0].filter,'session_id=eq.'+id);
 ws.onmessage({data:JSON.stringify({event:'phx_reply',ref:join.ref,payload:{status:'ok',response:{postgres_changes:[{id:1}]}}})});
 assert.equal(states.at(-1),'live');assert.equal(changed,1);
 ws.onmessage({data:JSON.stringify({topic:join.topic,event:'postgres_changes',payload:{data:{revision:44}}})});assert.equal(changed,2);
 ws.onmessage({data:JSON.stringify({topic:'other',event:'postgres_changes'})});assert.equal(changed,2);
 stop();assert(ws.closed);ws.onmessage({data:JSON.stringify({topic:join.topic,event:'postgres_changes'})});assert.equal(changed,2);
});
test('outbox persists separate operations across reloads and principals',()=>{
 const map=new Map(),storage={get length(){return map.size;},key:i=>[...map.keys()][i],getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const a=outbox(storage,'a'),b=outbox(storage,'b'),item={revision:1,operationId:'a'.repeat(32),command:{type:'result'},queuedAt:1};
 a.put(item);a.put({...item,operationId:'b'.repeat(32),queuedAt:2});assert.equal(outbox(storage,'a').list().length,2);assert.equal(b.list().length,0);a.remove(item.operationId);assert.equal(a.list()[0].operationId,'b'.repeat(32));
});
test('signal reads minimal authenticated REST and detects revoked membership',async()=>{
 const m=new Map();let revoked=false;const c=client({url,key:'sb_publishable_x'},{getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)},async(p,o)=>{
 if(p.includes('/auth/v1/token'))return Response.json({access_token:jwt,refresh_token:'r',expires_in:3600,user:{id:actor,is_anonymous:true}});
 assert(p.includes('ck_live_signal?select=revision&session_id=eq.'+id));assert.equal(o.headers.Authorization,'Bearer '+jwt);return Response.json(revoked?[]:[{revision:4}]);
 });await c.signIn('x','y');assert.equal(await c.signal(id),4);revoked=true;await assert.rejects(c.signal(id),e=>e.status===403);
});
test('result3 retries CAS, preserves original base and does not expose guest backup',async()=>{
 const t=O.N.create({name:'Sync',format:'swiss',mode:'manual',color:'white',limit:2},id);
 let payload=O.F.payload({events:[t],registry:[],meetings:[],teamEvents:[]},'individual',id);
 for(const name of ['Ana','Beto','Carlos','Dora'])payload=O.apply(payload,'individual',{type:'addPlayer',player:{name,elo:1500}});
 payload=O.apply(payload,'individual',{type:'generate'});
 let state={id,kind:'individual',revision:3,payload,memberName:'Árbitro',member:{id:actor,name:'Árbitro',permissions:['result'],firstTable:null,lastTable:null}},failed=false,receipt=null;
 const fetcher=async(path,opts)=>{
 if(path.endsWith('/auth/v1/user'))return Response.json({id:actor,is_anonymous:true});
 assert(path.endsWith('ck_live_v7_result'));const a=JSON.parse(opts.body);assert.equal(a.p_actor,actor);assert.equal(a.p_base,3);assert.equal(a.p_command.game,0);
 if(receipt)return Response.json({...state,operation:{...receipt,replayed:true}});
 if(!a.p_payload)return Response.json(state);
 if(!failed){failed=true;state={...state,revision:4,payload:O.apply(state.payload,'individual',{type:'result',round:1,game:1,result:'0-1'})};return Response.json({code:'40001'},{status:400});}
 assert.equal(a.p_revision,4);state={...state,revision:5,payload:a.p_payload};receipt={id:a.p_operation,appliedRevision:5,replayed:false};return Response.json({...state,operation:receipt});
 };
 const h=createHandler({url,publicKey:'p',serviceKey:'s',fetcher});const input={revision:3,operationId:'c'.repeat(32),command:{type:'result',round:1,game:0,result:'1-0'}};
 const call=()=>h(new Request(url,{method:'POST',headers:{Authorization:'Bearer '+jwt},body:JSON.stringify({action:'result3',id,role:'arbiter',input})}));
 const r=await call();assert.equal(r.status,200);const x=await r.json();assert.equal(x.payload,undefined);assert.deepEqual(x.projection.games.map(g=>g.result),['1-0','0-1']);assert.equal((await(await call()).json()).operation.replayed,true);
});
