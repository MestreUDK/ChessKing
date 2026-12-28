'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID,createHash}=require('node:crypto');
const A=require('../../server/live/arbitration.cjs'),O=require('../../modules/connectivity/operations.js'),UI=require('../../modules/live/arbitration.js'),{createHandler}=require('../../server/live/experimental.cjs');
const sid=randomUUID(),actor=randomUUID(),other=randomUUID(),url='https://example.supabase.co',key='sb_publishable_test_public',jwt='eyJ.test.jwt-valid-1234567890';
function payload(){
 const t=O.N.create({name:'Teste',format:'swiss',mode:'manual',color:'white',limit:2},sid);
 let d=O.F.payload({events:[t],teamEvents:[],registry:[],meetings:[]},'individual',sid);
 for(const name of ['Ana','Beto','Caio','Dani'])d=O.apply(d,'individual',{type:'addPlayer',player:{name,elo:1500}});
 return O.apply(d,'individual',{type:'generate'});
}
function state(permissions=['result'],first=null,last=null){return {id:sid,kind:'individual',revision:1,payload:payload(),memberName:'Árbitro',member:{id:other,name:'Árbitro',permissions,firstTable:first,lastTable:last}};}
const result=(game=0)=>({type:'result',round:1,game,result:'1-0'});
test('individual scoped arbiters cannot see or edit other tables, inject privileges, review, or change owner data',()=>{
 const s=state(['result'],1,1),x=A.projection(s);
 assert.equal(x.projection.games.length,1);assert.equal(x.payload,undefined);assert.equal(x.incidents,undefined);
 assert.doesNotThrow(()=>A.rule(s,result()));
 for(const cmd of [result(1),{...result(),confirm:true},{...result(),permissions:['correct']},{type:'generate'},{type:'tournamentSettings',settings:{}},{type:'review',round:1}])assert.throws(()=>A.rule(s,cmd),e=>e.status===403);
 assert.throws(()=>A.scope(1,2,['review'],'individual'));assert.throws(()=>A.scope(null,null,['review'],'team'));
});
test('correction, review and incident privileges are independently enforced',()=>{
 const s=state(['result','review','reopen','incident','resolveIncident','correct','generate']);
 s.payload=O.apply(s.payload,'individual',result());
 assert.throws(()=>A.rule(s,result()),e=>e.status===409);
 A.rule(s,{...result(),confirm:true});
 const without=structuredClone(s);without.member.permissions=['result'];assert.throws(()=>A.rule(without,{...result(),confirm:true}),e=>e.status===409);
 const only=state(['correct']);assert.throws(()=>A.rule(only,result()),e=>e.status===403);
 const cmd={type:'incident',round:1,category:'result',description:'Conferir súmula'};A.rule(s,cmd);s.payload=O.apply(s.payload,'individual',cmd);
 const [i]=A.projection(s).incidents;assert.equal(i.description,'Conferir súmula');
 A.rule(s,{type:'resolveIncident',id:i.id,resolution:'Resolvido',reopen:false});
 assert.throws(()=>A.rule(without,cmd),e=>e.status===403);
 s.payload=O.apply(s.payload,'individual',result(1));s.payload=O.apply(s.payload,'individual',{type:'review',round:1});
 assert.throws(()=>A.rule(s,{...result(),confirm:true}),e=>e.status===409);A.rule(s,{type:'reopen',round:1,reason:'Rever súmula'});
});
test('short code has 60 random bits, normalizes, and matches browser validation',()=>{
 const codes=new Set();
 for(let i=0;i<500;i++){const code=A.shortCode();assert.match(code,/^CK-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);assert.equal(A.normalizeCode(code.toLowerCase()),code.replaceAll('-',''));assert(UI.validInvite(code));codes.add(code);}
 assert.equal(codes.size,500);assert.equal(A.normalizeCode('CK-12345'),null);assert.equal(UI.validInvite('CK-12345'),false);
});
test('Edge issues QR and code, only hashes reach Postgres, and denial/rate are distinct',async()=>{
 let guest=false,created,calls=[],rate=false;
 const fetcher=async(path,opt)=>{
  if(path.endsWith('/auth/v1/user'))return Response.json({id:guest?other:actor,is_anonymous:guest});
  const a=JSON.parse(opt.body);calls.push(a);
  if(path.endsWith('ck_live_v7_invites')){created=a;return Response.json([]);}
  if(path.endsWith('ck_live_v7_join')){assert.equal(a.p_actor,other);assert.equal(a.p_short,true);assert.equal(a.p_digest,created.p_code_digest);return Response.json(rate?{error:'rate'}:{id:sid,role:'arbiter'});}
  throw Error(path);
 };
 const h=createHandler({url,publicKey:key,serviceKey:'server-secret',fetcher});
 const call=b=>h(new Request(url,{method:'POST',headers:{Authorization:'Bearer '+jwt},body:JSON.stringify(b)}));
 const r=await call({action:'invites',id:sid,mode:'create',name:'Árbitro',base:'https://example.com/ChessKing/live.html',permissions:['result','correct'],firstTable:1,lastTable:2});assert.equal(r.status,200);
 const x=await r.json();assert(x.matrix.length>20);assert.equal(new URLSearchParams(new URL(x.link).hash.slice(1)).get('invite'),x.token);
 const digest=createHash('sha256').update(A.normalizeCode(x.code)).digest('hex');assert.equal(created.p_code_digest,digest);assert(!JSON.stringify(calls).includes(x.code));assert(!JSON.stringify(calls).includes(x.token));
 guest=true;assert.equal((await call({action:'join',token:x.code})).status,200);rate=true;assert.equal((await call({action:'join',token:x.code})).status,429);assert.equal((await call({action:'audit',id:sid})).status,403);
});
test('Edge stops authorization changes between validation and commit, and strips complete snapshots',async()=>{
 let s=state(['result','correct']),writes=0,change=false;
 s.payload=O.apply(s.payload,'individual',result());
 const fetcher=async(path,opt)=>{
  if(path.endsWith('/auth/v1/user'))return Response.json({id:actor,is_anonymous:true});
  const a=JSON.parse(opt.body);
  if(path.endsWith('ck_live_v7_member_commit')){
   if(!a.p_payload)return Response.json(s);
   if(change)return Response.json({code:'40001'},{status:400});
   writes++;s={...s,revision:s.revision+1,payload:a.p_payload};return Response.json({...s,operation:{id:a.p_operation}});
  }throw Error(path);
 };
 const h=createHandler({url,publicKey:key,serviceKey:'secret',fetcher});
 const call=cmd=>h(new Request(url,{method:'POST',headers:{Authorization:'Bearer '+jwt},body:JSON.stringify({action:'command',id:sid,role:'arbiter',input:{revision:s.revision,operationId:randomUUID().replaceAll('-',''),command:cmd}})}));
 change=true;assert.equal((await call({...result(),result:'0-1',confirm:true})).status,409);assert.equal(writes,0);
 change=false;const r=await call({...result(),result:'0-1',confirm:true});assert.equal(r.status,200);const x=await r.json();assert.equal(x.payload,undefined);assert.equal(x.projection.games[0].result,'0-1');assert.equal(writes,1);
});
