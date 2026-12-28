'use strict';
const O=require('../../modules/connectivity/operations.js');
const QRCode=require('../../vendor/qr/QRCode/index.js');
const levels=require('../../vendor/qr/QRCode/QRErrorCorrectLevel.js');
const matrix=text=>{const qr=new QRCode(-1,levels.M);qr.addData(text);qr.make();return Array.from({length:qr.getModuleCount()},(_,y)=>Array.from({length:qr.getModuleCount()},(_,x)=>qr.isDark(y,x)?'1':'0').join(''));};
function link(base,url,key,token){
 const u=new URL(base);
 // Fail closed if the server credential is accidentally not a public key.
 let publicKey=/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key);
 if(!publicKey)try{publicKey=JSON.parse(Buffer.from(key.split('.')[1],'base64url')).role==='anon';}catch{}
 if(!publicKey)throw Error('Chave pública inválida.');
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!u.pathname.endsWith('/live-display.html')||u.href.length>512)throw Error('Endereço Display inválido.');
 u.hash=new URLSearchParams({url,key,watch:token});
 return u.href;
}
// Explicit allowlist: never forward the admin/arbiter projection or payload.
function projection(s){
 const p=O.projection(s.payload,s.kind);
 return {revision:s.revision,projection:{name:p.name,kind:p.kind,format:p.format,round:p.round,finished:p.finished,
 games:p.games.map(g=>({table:g.table,white:g.white,black:g.black,result:g.result,advance:g.advance??null})),
 standings:p.standings.map(x=>({position:x.position,name:x.name,points:x.points,...(x.boards===undefined?{}:{boards:x.boards})}))}};
}
module.exports={matrix,link,projection};
