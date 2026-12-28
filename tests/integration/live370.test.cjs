'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID,createHash}=require('node:crypto');
const O=require('../../modules/connectivity/operations.js'),{createHandler}=require('../../server/live/experimental.cjs'),{client}=require('../../modules/live/client.js');
const D=require('../../server/live/display.cjs');
const sid=randomUUID(),actor=randomUUID(),url='https://fake.supabase.co',key='sb_publishable_test',base='https://example.test/ChessKing/live-display.html';
const t=O.N.create({name:'Teste Display',format:'swiss',mode:'manual',color:'white',limit:2},sid);
let payload=O.F.payload({events:[t],registry:[],meetings:[],teamEvents:[]},'individual',sid);
for(const name of ['Ana','Beto'])payload=O.apply(payload,'individual',{type:'addPlayer',player:{name,elo:1500}});
payload=O.apply(payload,'individual',{type:'generate'});
function mock(anonymous=false){
 let digest=null,calls=[];
 const handler=createHandler({url,publicKey:key,serviceKey:'private-server-key',fetcher:async(p,opt)=>{
  const a=opt.body?JSON.parse(opt.body):null;calls.push({p,a});
  if(p.endsWith('/auth/v1/user'))return Response.json({id:actor,is_anonymous:anonymous});
  assert.equal(opt.headers.Authorization,'Bearer private-server-key');
  if(p.endsWith('ck_live_v5_display_manage')){assert.equal(a.p_actor,actor);assert.equal(a.p_session,sid);if(a.p_action==='create')digest=a.p_digest;if(a.p_action==='revoke')digest=null;return Response.json({enabled:!!digest,expiresAt:'2027-01-03T00:00:00Z'});}
  if(p.endsWith('ck_live_v5_display_read')){if(a.p_digest!==digest)return Response.json({code:'42501'},{status:403});return Response.json(a.p_since===1?{revision:1,unchanged:true}:{id:sid,kind:'individual',revision:1,payload});}
  throw Error('unexpected');
 }});
 const invoke=(body,auth=false)=>handler(new Request(url,{method:'POST',headers:auth?{authorization:'Bearer eyJ.test.jwt-valid-1234567890'}:{},body:JSON.stringify(body)}));
 return {invoke,calls};
}
test('Display owner creates QR locally in Edge, hashes token and rotates/revokes it',async()=>{
 const m=mock(),manage=(mode)=>m.invoke({action:'display-manage',id:sid,mode,base},true);
 assert.equal((await m.invoke({action:'display-manage',id:sid,mode:'create',base})).status,401);
 const x=await(await manage('create')).json(),q=new URLSearchParams(new URL(x.link).hash.slice(1)),watch=q.get('watch');
 assert.match(watch,/^[a-f0-9]{48}$/);assert.equal(q.get('key'),key);assert.equal(q.get('url'),url);assert(x.matrix.length>20);assert(x.matrix.every(r=>r.length===x.matrix.length&&/^[01]+$/.test(r)));assert.deepEqual(x.matrix,D.matrix(x.link));
 assert.equal(m.calls.at(-1).a.p_digest,createHash('sha256').update(watch).digest('hex'));assert(!JSON.stringify(m.calls).includes(watch));
 const before=m.calls.length;const res=await m.invoke({action:'display-read',watch});assert.equal(res.status,200);assert.equal(m.calls.length,before+1);
 const data=await res.json();assert.deepEqual(Object.keys(data).sort(),['projection','revision']);assert.equal(data.projection.games.length,1);assert(!JSON.stringify(data).includes(sid));assert(!('advanceChoices' in data.projection.games[0]));
 assert.deepEqual(await(await m.invoke({action:'display-read',watch,since:1})).json(),{revision:1,unchanged:true});
 await manage('create');assert.equal((await m.invoke({action:'display-read',watch,since:1})).status,403);
 await manage('revoke');assert.equal((await m.invoke({action:'display-read',watch})).status,403);
});
test('Guest cannot manage Display and spectator cannot execute commands',async()=>{
 const m=mock(true);assert.equal((await m.invoke({action:'display-manage',id:sid,mode:'create',base},true)).status,403);
 assert.equal((await m.invoke({action:'command',id:sid,role:'admin',watch:'a'.repeat(48)})).status,401);
 assert.equal((await m.invoke({action:'display-read',watch:'bad'})).status,403);
 assert.equal((await m.invoke({action:'display-read',watch:'a'.repeat(48),since:-1})).status,400);
});
test('Display transport is credential-free, accepts only public project config',async()=>{
 const c=client({url,key},null,async(p,o)=>{assert.equal(p,url+'/functions/v1/chessking-live');assert.equal(o.headers.Authorization,undefined);assert.equal(o.headers.apikey,key);assert.equal(JSON.parse(o.body).action,'display-read');return Response.json({revision:1,unchanged:true});});
 assert.deepEqual(await c.api('display-read',{watch:'a'.repeat(48),since:1}),{revision:1,unchanged:true});
 assert.throws(()=>D.link('https://example.test/other.html',url,key,'a'.repeat(48)));
 assert.throws(()=>D.link('http://example.test/live-display.html',url,key,'a'.repeat(48)));
 assert.throws(()=>D.link(base,url,'sb_secret_test','a'.repeat(48)));
});
