/* Organizer-owned groups, separate from tournament authority. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ChessLiveMeetings=api;})(globalThis,function(){
'use strict';
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const validId=id=>typeof id==='string'&&UUID.test(id);
function record(input){
 if(!input||!validId(input.id)||typeof input.name!=='string'||!input.name.trim()||input.name.trim().length>100||!Array.isArray(input.refs)||input.refs.length>50)throw Error('Evento inválido (até 50 competições).');
 const seen=new Set(),refs=input.refs.map(r=>{
  if(!r||!validId(r.id)||seen.has(r.id)||!['individual','team'].includes(r.kind)||!Number.isSafeInteger(r.start)||r.start<1||r.start>1000000)throw Error('Vínculo ou numeração de mesas inválida.');
  seen.add(r.id);return {id:r.id,kind:r.kind,start:r.start};
 });
 return {id:input.id,name:input.name.trim(),refs};
}
function version(v){if(v!==null&&(!Number.isSafeInteger(v)||v<0))throw Error('Versão do evento inválida.');return v;}
async function load(api,g){const db={events:[],teamEvents:[],registry:[],meetings:[]};let bytes=0;
 for(const r of record(g).refs){
  const x=await api.api('read',{id:r.id,role:'admin'});
  if(x.id!==r.id||x.kind!==r.kind||!x.payload||!Array.isArray(x.payload.events)||!Array.isArray(x.payload.teamEvents))throw Error('Competição indisponível. Atualize o evento.');
  bytes+=new TextEncoder().encode(JSON.stringify(x.payload)).length;if(bytes>32*1024*1024)throw Error('Evento acima de 32 MiB. Reduza o número de competições.');
  const items=r.kind==='team'?x.payload.teamEvents:x.payload.events;
  if(items.length!==1||items[0].id!==r.id)throw Error('Identidade da competição inválida.');
  db[r.kind==='team'?'teamEvents':'events'].push(items[0]);
 }
 return db;
}
return {record,version,validId,load};
});
