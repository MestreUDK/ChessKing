'use strict';
const {randomBytes}=require('node:crypto');
const P=require('../host/permissions.js'),O=require('../../modules/connectivity/operations.js');
const alphabet='0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // 32 equally likely values
function shortCode(){const raw=[...randomBytes(12)].map(x=>alphabet[x&31]).join('');return 'CK-'+raw.match(/.{4}/g).join('-');}
function normalizeCode(value){if(typeof value!=='string'||value.length>32)return null;const s=value.trim().toUpperCase().replace(/[-\s]/g,'');return /^CK[0-9A-HJKMNP-TV-Z]{12}$/.test(s)&&[...s.slice(2)].every(x=>alphabet.includes(x))?s:null;}
function member(s){const m=s.member;if(!m||!Array.isArray(m.permissions))throw Error('Permissões indisponíveis.');return m;}
function allowed(m,g){return !!g?.black&&Number.isSafeInteger(Number(g.table))&&(m.firstTable===null||Number(g.table)>=m.firstTable&&Number(g.table)<=m.lastTable);}
function rule(s,cmd){
 const m=member(s),has=k=>m.permissions.includes(k),p=O.projection(s.payload,s.kind);
 const denied=()=>{const e=Error('Operação não autorizada pelas permissões do árbitro.');e.status=403;throw e;};
 const conflict=msg=>{const e=Error(msg);e.status=409;throw e;};
 const keys={result:['type','round','game','board','result','confirm'],advance:['type','round','game','advance','confirm'],review:['type','round'],reopen:['type','round','reason'],generate:['type'],incident:['type','category','round','description'],resolveIncident:['type','id','resolution','reopen']};
 if(!cmd||!Object.hasOwn(keys,cmd.type)||Object.keys(cmd).some(k=>!keys[cmd.type].includes(k)))denied();
 if(cmd.type==='result'||cmd.type==='advance'){
  if(!Number.isSafeInteger(cmd.game)||cmd.game<0||(s.kind==='team'?(!Number.isSafeInteger(cmd.board)||cmd.board<0):cmd.board!==undefined))denied();
  const g=p.games.find(x=>x.game===cmd.game&&x.board===cmd.board);
  if(cmd.round!==p.round||!allowed(m,g))denied();
  if(p.reviewed)conflict('Rodada conferida. Reabra antes de alterar.');
  if(cmd.type==='result'){
   if(g.result!=null){if(!has('correct'))conflict('Resultado já registrado; solicite correção.');if(cmd.confirm!==true)conflict('Confirme a correção.');}
   else if(!has('result')||cmd.confirm!==undefined)denied();
  }else{
   if(!has('advance')||s.kind!=='individual'||(g.advance||cmd.confirm===true)&&!has('correct'))denied();
   if(g.advance&&cmd.confirm!==true)conflict('Confirme a correção do avanço.');
  }
 }else{
  if(!has(cmd.type)||m.firstTable!==null||(s.kind==='team'&&P.INDIVIDUAL.includes(cmd.type)))denied();
  if(['review','reopen'].includes(cmd.type)&&cmd.round!==p.round)denied();
 }
 return p;
}
function projection(s){
 const m=member(s),p=O.projection(s.payload,s.kind);
 p.games=p.games.filter(g=>allowed(m,g)).map(g=>{if(!m.permissions.includes('advance'))delete g.advanceChoices;return g;});
 const incidents=s.kind==='individual'&&m.permissions.some(k=>['incident','resolveIncident'].includes(k))?O.competition(s.payload,s.kind).arbitration?.incidents??[]:undefined;
 return {id:s.id,kind:s.kind,revision:s.revision,role:'arbiter',name:m.name,member:m,projection:p,...(incidents?{incidents}:{}),...(s.operation?{operation:s.operation}:{})};
}
module.exports={shortCode,normalizeCode,rule,projection,scope:P.scope};
