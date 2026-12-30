'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const E=require('../../core/engine.js'),T=require('../../modules/teams/teams.js'),N=require('../../core/tournament.js'),O=require('../../modules/connectivity/operations.js'),C=require('../../modules/live/client.js');
const {createHandler}=require('../../server/live/experimental.cjs');
function make(n){return {id:randomUUID(),name:'Suíço',format:'swiss',limit:8,firstWhite:true,byePoints:1,k:20,players:Array.from({length:n},(_,i)=>({id:'p'+i,name:'P'+i,seed:i+1,elo:1500,active:true})),rounds:[]};}
test('four players: third completed round finishes in shared engine, metrics and live projection; reopening restores ongoing status',()=>{
 const t=make(4);
 for(let i=0;i<3;i++){const r=E.nextRound(t);t.rounds.push(r);assert(!E.finished(t));r.games.forEach(g=>g.result='½-½');}
 assert(E.exhausted(t));assert(E.finished(t));assert.equal(N.metrics(t).roundLimit,3);assert.throws(()=>E.nextRound(t),/concluído/);
 const payload={events:[t],registry:[],teamEvents:[],meetings:[]};assert.equal(O.projection(payload,'individual').finished,true);
 t.rounds.at(-1).games[0].result=null;assert(!E.finished(t));t.rounds.at(-1).games[0].result='½-½';t.players.push({id:'late',name:'Late',seed:5,elo:null,active:true});assert(!E.finished(t));
});
test('requested absence and unplayed forfeit do not prematurely exhaust pairings',()=>{
 const t=make(2);t.rounds.push({no:1,games:[{white:'p0',black:'p1',result:'1F-0F'}]});assert(!E.finished(t));
 t.rounds[0].games[0].result='1-0';assert(E.finished(t));
});
test('team Swiss stops after all distinct opponents',()=>{
 const t={id:'team',name:'Teams',format:'swiss',limit:8,boards:1,teams:Array.from({length:4},(_,i)=>({id:'t'+i,name:'T'+i,captain:'',members:[{id:'m'+i,name:'Member '+i}]})),rounds:[]};
 for(let i=0;i<3;i++){const r=T.generate(t);assert(!T.finished(t));r.matches.forEach(m=>m.boards.forEach(b=>b.result='½-½'));}
 assert(T.finished(t));assert.throws(()=>T.generate(t),/concluído/);T.validate(t);
});
test('public config pins project and rejects foreign invite and secret key',()=>{
 const c=C.boundProject({url:'https://abc.supabase.co',key:'sb_publishable_test'});
 assert.equal(C.boundProject({url:'',key:''}),null);
 assert.deepEqual(C.resolveProject(c,{url:'https://abc.supabase.co',key:'old'}),c);
 assert.throws(()=>C.resolveProject(c,{url:'https://other.supabase.co',key:'sb_publishable_test'}),/outro projeto/);
 assert.throws(()=>C.boundProject({url:'https://abc.supabase.co',key:'sb_secret_test'}));
});
test('Edge delete checks permanent identity and expected revision; RPC derives owner from verified identity',async()=>{
 const actor=randomUUID(),other=randomUUID(),id=randomUUID();let anon=true,calls=0;
 const handler=createHandler({url:'https://abc.supabase.co',publicKey:'sb_publishable_test',serviceKey:'secret',fetcher:async(url,opt)=>{
  if(url.endsWith('/auth/v1/user'))return Response.json({id:actor,is_anonymous:anon});
  assert(url.endsWith('ck_live_v9_delete'));assert.deepEqual(JSON.parse(opt.body),{p_actor:actor,p_session:id,p_revision:3});calls++;return Response.json({id,deleted:true});
 }});
 const call=body=>handler(new Request('https://abc.supabase.co',{method:'POST',headers:{Authorization:'Bearer eyJ.test.jwt-valid-1234567890'},body:JSON.stringify({action:'delete',id,...body})}));
 assert.equal((await call({revision:3})).status,403);anon=false;assert.equal((await call({revision:null})).status,400);assert.equal(calls,0);
 const r=await call({revision:3,actorId:other});assert.equal(r.status,200);assert.equal((await r.json()).deleted,true);assert.equal(calls,1);
});
