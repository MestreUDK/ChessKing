'use strict';
// Trusted-server orchestration, NOT an HTTP endpoint. The dependency rpc must
// execute with service_role on a trusted backend after verifying the user JWT.
// Never accept actorId or a replacement payload from a browser's request body.
const O=require('../../modules/connectivity/operations');
const {createHash}=require('node:crypto');
const P=require('../../modules/connectivity/providers');
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const MAX=2*1024*1024;
function check(ok,msg){if(!ok)throw Error(msg);}
function identity(value){check(typeof value==='string'&&uuid.test(value),'Identidade Live inválida.');return value;}
function size(value,max){const raw=JSON.stringify(value);check(typeof raw==='string'&&Buffer.byteLength(raw,'utf8')<=max,'Dados Live acima do limite.');return raw;}
function service({rpc,verifiedActorId}){
 check(typeof rpc==='function','Transporte de servidor obrigatório.');
 const actor=identity(verifiedActorId);
 const args=id=>({p_actor:actor,p_session:identity(id)});
 function projection(response,id,kind,operation){
  check(response?.id===id&&['individual','team'].includes(response.kind)&&(!kind||response.kind===kind)&&Number.isSafeInteger(response.revision)&&response.revision>=0,'Resposta Live inválida.');
  const parsed=O.B.parse(JSON.stringify(response.payload));
  check(parsed.version===O.B.VERSION&&parsed.scope===(response.kind==='individual'?'event':'full')&&!parsed.meetings.length&&parsed.events.length===(response.kind==='individual'?1:0)&&parsed.teamEvents.length===(response.kind==='team'?1:0),'Carga Live inválida.');
  const data=O.F.payload(parsed,response.kind,id);
  if(operation)check(response.operation?.id===operation.operationId&&typeof response.operation.replayed==='boolean'&&response.operation.appliedRevision===operation.revision+1&&response.operation.appliedRevision<=response.revision,'Recibo Live inválido.');
  return {...response,payload:data,projection:O.projection(data,response.kind)};
 }
 async function create(input){
  const id=identity(input?.creationId),kind=input.kind??'individual';
  check(['individual','team'].includes(kind),'Tipo de competição inválido.');
  const settings=kind==='individual'?O.N.settings(input.settings):O.teamSettings(input.settings);
  const tournament=kind==='individual'?O.N.create(settings,id):O.makeTeam(settings,id);
  const payload=O.F.payload({events:kind==='individual'?[tournament]:[],teamEvents:kind==='team'?[tournament]:[],registry:[],meetings:[]},kind,id);
  size(payload,MAX);
  const result=await rpc('ck_live_create',{...args(id),p_kind:kind,p_request:{kind,settings},p_payload:payload});
  return projection(result,id,kind);
 }
 // Import is a new identity, never a replacement of an existing session.
 async function importCopy(input){
  const newId=identity(input?.creationId),raw=size(input?.backup,MAX);
  const parsed=O.B.parse(raw);
  check(parsed.version===O.B.VERSION&&!parsed.meetings.length&&parsed.events.length+parsed.teamEvents.length===1,'Selecione um backup v10 com uma única competição.');
  const kind=parsed.events.length?'individual':'team',original=O.competition(parsed,kind);
  check(newId!==original.id,'A cópia precisa de uma nova identidade.');
  const normalized=O.F.payload(parsed,kind,original.id);
  // Preserve the origin (including rating source) via the common backup planner.
  const copy=O.B.plan({events:[],teamEvents:[],registry:[],meetings:[]},normalized,'copy',()=>newId).db;
  const payload=O.F.payload(copy,kind,newId);
  size(payload,MAX);
  const fingerprint=createHash('sha256').update(O.F.canonical(normalized)).digest('hex');
  const result=await rpc('ck_live_create',{...args(newId),p_kind:kind,p_request:{kind,import:fingerprint},p_payload:payload});
  return projection(result,newId,kind);
 }
 async function read(id){return projection(await rpc('ck_live_read_for_owner',args(id)),id);}
 async function execute(id,input){
  const request=P.commandEnvelope(input,'admin'),command=request.command;
  const linked=['enrollRegistry','linkRegistry'].includes(command.type);
  if(linked){check(Object.keys(command).every(k=>['type','registryId','registryVersion',...(command.type==='linkRegistry'?['id','confirm']:['rating'])].includes(k)),'Comando de cadastro inválido.');if(command.type==='enrollRegistry'||command.registryId!==null){identity(command.registryId);check(Number.isSafeInteger(command.registryVersion)&&command.registryVersion>=0,'Versão do cadastro inválida.');}}
  size(command,65536);
  const a={...args(id),p_revision:request.revision,p_operation:request.operationId,p_command:command};
  const old=await rpc('ck_live_receipt',a);
  if(old!==null)return projection(old,id,null,request);
  const current=await read(id);
  if(current.revision!==request.revision){
   // A parallel retry may have committed between receipt lookup and read.
   const replay=await rpc('ck_live_receipt',a);
   if(replay!==null)return projection(replay,id,null,request);
   throw Error('Revisão Live desatualizada. Consulte o estado confirmado.');
  }
  let effective=command,commit='ck_live_commit';
  if(linked&&command.registryId!==null){
   const row=await rpc('ck_live_v8_registry',{p_actor:actor,p_action:'read',p_id:command.registryId});
   check(row.id===command.registryId&&row.version===command.registryVersion&&!row.archived,'Cadastro alterado ou arquivado. Atualize.');
   const record=O.R.validate({id:row.id,name:row.name,club:row.club,baseElo:row.baseElo,archived:row.archived});
   effective={...command,record};commit='ck_live_v8_commit_registry';
  }
  const next=O.apply(current.payload,current.kind,effective,'Organizador (Live)','Live');
  size(next,MAX);
  return projection(await rpc(commit,{...a,p_payload:next}),id,current.kind,request);
 }
 return Object.freeze({create,read,execute,importCopy});
}
module.exports={service};
