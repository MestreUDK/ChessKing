'use strict';
const {service}=require('./foundation.cjs');
const O=require('../../modules/connectivity/operations.js');
const D=require('./display.cjs');
const A=require('./arbitration.cjs');
const M=require('../../modules/live/meetings.js');
const P=require('../../modules/connectivity/providers.js');
const {randomUUID,randomBytes,createHash}=require('node:crypto');
const MAX=96*1024,IMPORT_MAX=2*1024*1024+65536;
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const TOKEN=/^[a-f0-9]{48}$/;
class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}
function check(ok,msg,status=400){if(!ok)throw new ApiError(status,msg);}
function id(value){check(typeof value==='string'&&UUID.test(value),'Identidade inválida.');return value;}
const hash=token=>createHash('sha256').update(token).digest('hex');
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','X-Content-Type-Options':'nosniff'}});
async function readBody(req){
 check(!req.headers.get('content-length')||Number(req.headers.get('content-length'))<=IMPORT_MAX,'Pedido grande demais.',413);
 check(req.body,'Pedido vazio.');const reader=req.body.getReader();let size=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>IMPORT_MAX){await reader.cancel();throw new ApiError(413,'Pedido grande demais.');}chunks.push(value);}}finally{reader.releaseLock();}
 let data;try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new ApiError(400,'JSON inválido.');}
 check(data&&typeof data==='object'&&!Array.isArray(data),'Pedido inválido.');check(size<=MAX||data.action==='import-copy','Pedido grande demais.',413);return data;
}
function createHandler({url,publicKey,serviceKey,fetcher=fetch}){
 check(typeof url==='string'&&typeof publicKey==='string'&&publicKey&&typeof serviceKey==='string'&&serviceKey,'Configuração de servidor indisponível.',503);
 url=url.replace(/\/$/,'');
 const call=async(path,key,token,body)=>{
  let r;try{r=await fetcher(url+path,{method:body===undefined?'GET':'POST',headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(15000)});}catch{throw new ApiError(503,'Serviço Live indisponível.');}
  let data;try{data=await r.json();}catch{throw new ApiError(503,'Resposta Live indisponível.');}
  if(!r.ok){const code=data?.code;throw new ApiError(code==='42501'||r.status===403?403:code==='23505'||code==='40001'?409:r.status===401?401:r.status===429?429:r.status>=500?503:400,code==='40001'?'Revisão desatualizada. Atualize e confira antes de salvar.':code==='23503'?'Desvincule o torneio dos eventos multicategorias antes de excluir.':code==='23505'?'Operação ou vínculo já utilizado.':r.status===429?'Muitas tentativas. Aguarde.':r.status===401?'Sessão expirada. Entre novamente.':code==='42501'||r.status===403?'Acesso indisponível.':'Operação recusada pelo serviço Live.');}
  return data;
 };
 const rpc=(name,args)=>call('/rest/v1/rpc/'+name,serviceKey,serviceKey,args);
 return async req=>{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Max-Age':'600'}});
  if(req.method!=='POST')return json({error:'Método inválido.'},405);
  try{
   const body=await readBody(req);
   if(body.action==='health'){const status=await rpc('ck_live_v10_status',{});check(status?.schema===10&&status.meetings===true&&status.collaboration===true,'Migração 010 não confirmada.',503);return json({protocol:1,schema:10,phase:'meetings'});}
   if(body.action==='display-read'){
    check(typeof body.watch==='string'&&TOKEN.test(body.watch),'Link indisponível.',403);
    check(body.since===undefined||Number.isSafeInteger(body.since)&&body.since>=0,'Revisão inválida.');
    const x=await rpc('ck_live_v5_display_read',{p_digest:hash(body.watch),p_since:body.since??null});
    return json(x.unchanged===true?{revision:x.revision,unchanged:true}:D.projection(x));
   }
   const token=req.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_.-]{20,8192})$/i)?.[1];
   check(token,'Autenticação necessária.',401);
   // Never trust decoded claims or the caller's actor field.
   const user=await call('/auth/v1/user',publicKey,token);
   const actor=id(user.id),permanent=user.is_anonymous===false;
   const args=()=>({p_actor:actor,p_session:id(body.id)});
   const owner=()=>{check(permanent,'Conta de organizador necessária.',403);return service({rpc,verifiedActorId:actor});};
   if(body.action==='display-manage'){
    owner();check(['status','create','revoke'].includes(body.mode),'Ação inválida.');
    const a={...args(),p_action:body.mode};
    if(body.mode==='create'){
     const raw=randomBytes(24).toString('hex'),link=D.link(body.base,url,publicKey,raw),matrix=D.matrix(link);
     const state=await rpc('ck_live_v5_display_manage',{...a,p_digest:hash(raw)});
     return json({...state,link,matrix});
    }
    return json(await rpc('ck_live_v5_display_manage',a));
   }
   if(body.action==='list')return json(await rpc('ck_live_v6_list',{p_actor:actor}));
   if(body.action==='meetings'){
    owner();const a={p_actor:actor,p_action:body.mode};
    if(body.mode==='list')return json({items:await rpc('ck_live_v10_meetings',a)});
    check(['save','delete'].includes(body.mode),'Ação de evento inválida.');
    const v=M.version(body.version);if(body.mode==='delete'){check(v!==null,'Versão obrigatória.');return json(await rpc('ck_live_v10_meetings',{...a,p_id:id(body.id),p_version:v}));}
    const record=M.record(body.record);
    return json(await rpc('ck_live_v10_meetings',{...a,p_id:record.id,p_version:v,p_record:record}));
   }
   if(body.action==='registry'){
    owner();
    if(body.mode==='list')return json({items:await rpc('ck_live_v8_registry',{p_actor:actor,p_action:'list'})});
    check(body.mode==='save','Ação de cadastro inválida.');
    const p=body.record;check(p&&typeof p.name==='string'&&typeof p.club==='string'&&typeof p.archived==='boolean'&&(p.baseElo===null||Number.isInteger(p.baseElo)),'Cadastro inválido.');
    const record=O.R.validate({id:id(p.id),name:p.name.trim(),club:p.club.trim(),baseElo:p.baseElo,archived:p.archived});
    check(body.version===null||Number.isSafeInteger(body.version)&&body.version>=0,'Versão inválida.');
    return json(await rpc('ck_live_v8_registry',{p_actor:actor,p_action:'save',p_id:record.id,p_record:record,p_version:body.version}));
   }
   if(body.action==='create')return json(await owner().create(body.input));
   if(body.action==='import-copy')return json(await owner().importCopy(body.input));
   if(body.action==='archive'){owner();check(typeof body.archived==='boolean','Estado inválido.');return json(await rpc('ck_live_v6_archive',{...args(),p_archived:body.archived}));}
   if(body.action==='delete'){owner();check(Number.isSafeInteger(body.revision)&&body.revision>=0,'Revisão inválida.');return json(await rpc('ck_live_v9_delete',{...args(),p_revision:body.revision}));}
   if(body.action==='join'){
    const short=A.normalizeCode(body.token),long=typeof body.token==='string'&&TOKEN.test(body.token);
    check(short||long,'Convite inválido.');
    const x=await rpc('ck_live_v7_join',{p_actor:actor,p_digest:hash(short||body.token),p_short:!!short});
    if(x.error==='rate')throw new ApiError(429,'Muitas tentativas de código. Aguarde um minuto.');
    if(x.error)throw new ApiError(403,'Convite indisponível: utilizado, revogado ou expirado. Solicite um novo convite.');
    return json(x);
   }
   if(body.action==='audit'){owner();return json({items:await rpc('ck_live_v7_audit',args())});}
   if(body.action==='invites'){
    owner();const a={...args(),p_action:body.mode};
    if(['create','edit'].includes(body.mode)){
     const permissions=body.permissions??['result'],first=body.firstTable??null,last=body.lastTable??null;
     // SQL validates the actual stored kind and the same scope under lock.
     A.scope(first,last,permissions,'individual');
     Object.assign(a,{p_permissions:permissions,p_first:first,p_last:last});
     if(body.mode==='edit'){
      check(Number.isSafeInteger(body.version)&&body.version>=0,'Versão do convite inválida.');
      return json({items:await rpc('ck_live_v7_invites',{...a,p_id:id(body.inviteId),p_version:body.version})});
     }
     check(typeof body.name==='string'&&body.name.trim().length>=1&&body.name.trim().length<=80,'Informe o nome do árbitro.');
     const raw=randomBytes(24).toString('hex'),code=A.shortCode();
     let link,matrix;
     if(body.base!==undefined){
      const u=new URL(body.base);
      check(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname.endsWith('/live.html')&&u.href.length<=512,'Endereço de convite inválido.');
      check(/^sb_publishable_[a-zA-Z0-9_-]+$/.test(publicKey)||(()=>{try{return JSON.parse(Buffer.from(publicKey.split('.')[1],'base64url')).role==='anon';}catch{return false;}})(),'Chave pública inválida.');
      u.hash=new URLSearchParams({url,key:publicKey,invite:raw});link=u.href;matrix=D.matrix(link);
     }
     const items=await rpc('ck_live_v7_invites',{...a,p_id:randomUUID(),p_digest:hash(raw),p_code_digest:hash(A.normalizeCode(code)),p_name:body.name.trim()});return json({items,token:raw,code,...(link?{link,matrix}:{})});
    }
    check(['list','revoke'].includes(body.mode),'Ação inválida.');
    return json({items:await rpc('ck_live_v7_invites',{...a,...(body.mode==='revoke'?{p_id:id(body.inviteId)}:{})})});
   }
   if(body.action==='result3'&&!(body.role==='arbiter'&&body.input?.command?.confirm===true)){
    const role=body.role;check(['admin','arbiter'].includes(role),'Perfil inválido.');
    if(role==='admin')owner();
    const request=P.commandEnvelope(body.input,role),cmd=request.command;
    check(cmd.type==='result'&&Number.isSafeInteger(cmd.round)&&Number.isSafeInteger(cmd.game)&&cmd.game>=0&&(cmd.board===undefined||Number.isSafeInteger(cmd.board)&&cmd.board>=0)&&Object.keys(cmd).every(k=>['type','round','game','board','result',...(role==='admin'?['confirm']:[])].includes(k)),'Resultado inválido.',403);
    const a={...args(),...(role==='admin'?{p_role:role}:{}),p_base:request.revision,p_operation:request.operationId,p_command:cmd};
    const resultRpc=role==='admin'?'ck_live_v3_result':'ck_live_v7_result';
    const response=x=>{check(x.id===body.id&&x.operation?.id===request.operationId,'Recibo inválido.',503);return role==='arbiter'?A.projection(x):{...x,projection:O.projection(x.payload,x.kind)};};
    for(let attempt=0;attempt<4;attempt++){
     const state=await rpc(resultRpc,a);
     if(state.operation)return json(response(state));
     if(role==='arbiter')A.rule(state,cmd);
     const p=O.projection(state.payload,state.kind),g=p.games.find(x=>x.game===cmd.game&&x.board===cmd.board);
     check(cmd.round===p.round&&g?.black&&!p.reviewed&&(role==='admin'||g.result==null),'Partida indisponível ou resultado já registrado.',409);
     const next=O.apply(state.payload,state.kind,cmd,role==='admin'?'Organizador (Live)':'Árbitro: '+state.memberName,'Live');
     check(Buffer.byteLength(JSON.stringify(next),'utf8')<=2*1024*1024,'Limite de armazenamento desta sessão.');
     try{return json(response(await rpc(resultRpc,{...a,p_revision:state.revision,p_payload:next})));}catch(e){if(e.status!==409||attempt===3)throw e;}
    }
   }
   check(['read','command','result3'].includes(body.action),'Ação inválida.');
   if(body.role==='admin')return json(body.action==='read'?await owner().read(id(body.id)):await owner().execute(id(body.id),body.input));
   check(body.role==='arbiter','Perfil inválido.');
   const a=args();
   if(body.action==='read')return json(A.projection(await rpc('ck_live_v7_member_read',a)));
   // Validate envelope as an administrative envelope, then independently
   // authorize exactly the delegated operations, never any owner commands.
   const request=P.commandEnvelope(body.input,'admin'),cmd=request.command;
   check(['result','advance','review','reopen','generate','incident','resolveIncident'].includes(cmd.type),'Operação não autorizada.',403);
   const params={...a,p_revision:request.revision,p_operation:request.operationId,p_command:cmd};
   const state=await rpc('ck_live_v7_member_commit',params);
   if(state.operation){check(state.id===body.id&&state.operation.id===request.operationId,'Recibo inválido.',503);return json(A.projection(state));}
   check(state.revision===request.revision,'Revisão desatualizada.',409);
   A.rule(state,cmd);
   const next=O.apply(state.payload,state.kind,cmd,'Árbitro: '+state.memberName,'Live');
   check(Buffer.byteLength(JSON.stringify(next),'utf8')<=2*1024*1024,'Limite de armazenamento desta sessão.');
   const saved=await rpc('ck_live_v7_member_commit',{...params,p_payload:next});check(saved.id===body.id&&saved.operation?.id===request.operationId,'Recibo inválido.',503);return json(A.projection(saved));
  }catch(e){return json({error:e instanceof ApiError||[403,409].includes(e.status)?e.message:'Operação inválida ou não permitida.'},e instanceof ApiError||[403,409].includes(e.status)?e.status:400);}
 };
}
module.exports={createHandler};
