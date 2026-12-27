'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {refreshLoop,watch}=require('../../modules/live/sync.js');
const {client}=require('../../modules/live/client.js');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const eventually=async(fn)=>{for(let i=0;i<100;i++){if(fn())return;await wait(5);}assert.fail('timeout');};
test('Realtime avoids signal preflight and preserves notifications during an in-flight read',async()=>{
 let revision=0,signals=0,reads=0,release,serverRevision=1;
 const l=refreshLoop({revision:()=>revision,signal:async()=>{signals++;return revision;},read:async()=>{reads++;const snapshot=serverRevision;if(reads===1)await new Promise(r=>release=r);revision=snapshot;},interval:()=>60000});
 try{await eventually(()=>signals===1);l.notify(1);await eventually(()=>!!release);serverRevision=2;l.notify(2);release();await eventually(()=>revision===2);assert.equal(reads,2);assert.equal(signals,1);l.notify(2);await wait(20);assert.equal(reads,2);}finally{l.stop();}
});
test('Realtime forwards only validated revision hint',async()=>{
 let ws,seen=[];class Socket{constructor(){ws=this;}send(x){this.last=JSON.parse(x);}close(){}}
 const stop=watch({url:'https://fake.supabase.co',key:'sb_publishable_x',id:'s',token:async()=>'jwt',onState:()=>{},onChange:r=>seen.push(r),WebSocketImpl:Socket});
 try{await Promise.resolve();ws.onopen();let j=ws.last;ws.onmessage({data:JSON.stringify({event:'phx_reply',ref:j.ref,payload:{status:'ok',response:{postgres_changes:[{id:1}]}}})});
 ws.onmessage({data:JSON.stringify({topic:j.topic,event:'postgres_changes',payload:{data:{record:{session_id:'s',revision:5}}}})});assert.deepEqual(seen,[undefined,5]);}finally{stop();}
});
function storage(){const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),m};}
test('guest survives new tab; logout invalidates shared identity; organizer remains tab-only',async()=>{
 const local=storage(),tab=storage(),tab2=storage();let signups=0;
 const locks={request:async(_,f)=>f()},cfg={url:'https://fake.supabase.co',key:'sb_publishable_x'};
 const response=(id,anonymous)=>Response.json({access_token:'token-'+id,refresh_token:'refresh-'+id,expires_in:3600,user:{id,is_anonymous:anonymous}});
 const fetcher=async(p)=>{if(p.endsWith('/signup')){signups++;return response('guest',true);}if(p.includes('grant_type=password'))return response('owner',false);if(p.endsWith('/logout'))return Response.json({});return Response.json([]);};
 const options={guestStorage:local,locks};const a=client(cfg,tab,fetcher,options);
 await a.guest();assert.equal(local.m.size,0);await a.rememberGuest();assert.equal(tab.m.size,0);
 const b=client(cfg,tab2,fetcher,options);assert.equal(b.user().id,'guest');assert.equal(await b.token(),'token-guest');assert.equal(signups,1);
 await a.signOut();await assert.rejects(b.token(),e=>e.status===401);assert.equal(local.m.size,0);
 const c=client(cfg,tab,fetcher,options);await c.signIn('x','y');assert.equal(local.m.size,0);assert.equal(tab.m.size,1);
});
