'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {ORIGIN,isLivePage,isLiveNetwork,isPage,isResource}=require('../../platforms/desktop/policy.cjs');
const P=require('../../modules/live/platform.js'),{openStore}=require('../../server/host/database'),{createServer}=require('../../server/host/http'),{createDownloads}=require('../../server/host/downloads');
test('native navigation and Supabase network are allowlisted, isolated from Local and LAN',()=>{
 const source=ORIGIN+'/live/live.html';
 assert(isLivePage(source));assert(isPage(ORIGIN+'/live/documents.html?live=1'));assert(!isPage('https://example.supabase.co/auth/v1/token'));
 for(const x of ['https://abc.supabase.co/auth/v1/token?grant_type=password','https://abc.supabase.co/functions/v1/chessking-live','https://abc.supabase.co/rest/v1/ck_live_signal?select=revision','wss://abc.supabase.co/realtime/v1/websocket?apikey=public']){
  assert(isLiveNetwork(x));assert(isResource(x,source));assert(!isResource(x,ORIGIN+'/'));assert(!isResource(x));
 }
 for(const x of ['http://abc.supabase.co/auth/v1/token','https://abc.supabase.co.evil.org/auth/v1/token','https://abc.supabase.co@evil.org/auth/v1/token','https://user@abc.supabase.co/auth/v1/token','https://abc.supabase.co:8443/auth/v1/token','https://abc.supabase.co/rest/v1/private','wss://abc.supabase.co/other','https://example.org/auth/v1/token'])assert(!isResource(x,source),x);
});
test('native shares public HTTPS invite and display links, accepts a pasted token without navigating to external site',()=>{
 const native=new URL(ORIGIN+'/live/live.html'),web=new URL('https://example.org/ChessKing/live.html');
 assert(P.native(native));assert.equal(P.shareBase(native,'live.html'),P.PUBLIC+'live.html');assert.equal(P.shareBase(native,'live-display.html'),P.PUBLIC+'live-display.html');assert.equal(P.shareBase(web,'live.html'),web.href);
 const token='a'.repeat(48),u=new URL(P.shareBase(native,'live.html'));u.hash=new URLSearchParams({url:'https://abc.supabase.co',key:'sb_publishable_test',invite:token});
 assert.deepEqual(P.invite(u.href),{url:'https://abc.supabase.co',key:'sb_publishable_test',token});
 assert.throws(()=>P.invite(u.href.replace('https:','http:')));assert.throws(()=>P.invite(u.href.replace('live.html','other.html')));assert.throws(()=>P.shareBase(native,'index.html'));
});
test('Live pages use shared source, stay on admin port and have distinct CSP; download tickets preserve JSON and TRF',async t=>{
 const store=openStore(':memory:'),secret='a'.repeat(64),admin=createServer(store,{adminSecret:secret}),lan=createServer(store,{admin:false});
 t.after(async()=>{await Promise.all([admin,lan].map(s=>new Promise(r=>{s.close(r);s.closeAllConnections();})));store.stop();});
 await Promise.all([admin,lan].map(s=>new Promise(r=>s.listen(0,'127.0.0.1',r))));const url=s=>'http://127.0.0.1:'+s.address().port,h={Cookie:'ck_mobile_admin='+secret};
 for(const file of ['live.html','live-display.html','documents.html?live=1','statistics.html?live=1','modules/live/platform.js']){
  const p='/live/'+file;assert.equal((await fetch(url(admin)+p)).status,403);assert.equal((await fetch(url(lan)+p,{headers:h})).status,403);
  const r=await fetch(url(admin)+p,{headers:h});assert.equal(r.status,200,p);assert.match(r.headers.get('content-security-policy'),/https:\/\/\*\.supabase\.co/);
 }
 assert.doesNotMatch((await fetch(url(admin)+'/local/index.html',{headers:h})).headers.get('content-security-policy'),/supabase/);
 assert.equal((await fetch(url(admin)+'/live/index.html',{headers:h})).status,404);
 const d=createDownloads();t.after(()=>d.clear());
 for(const [name,mime,data] of [['ck.json','application/json','{"a":1}'],['ck-TRF26.txt','text/plain','012 Torneio']]){
  const key=d.put({name,mime,base64:Buffer.from(data).toString('base64')});assert.equal(d.take(key).data.toString(),data);
 }
 assert.equal(store.list().length,0);
});
