'use strict';
const {service}=require('./foundation.cjs');
const O=require('../../modules/connectivity/operations.js');
const D=require('./display.cjs');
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
function publicProjection(response){
 const p=O.projection(response.payload,response.kind);
 return {id:response.id,kind:response.kind,revision:response.revision,role:'arbiter',name:response.memberName,projection:p,...(response.operation?{operation:response.operation}:{})};
}
function createHandler({url,publicKey,serviceKey,fetcher=fetch}){
 check(typeof url==='string'&&typeof publicKey==='string'&&publicKey&&typeof serviceKey==='string'&&serviceKey,'Configuração de servidor indisponível.',503);
 url=url.replace(/\/$/,'');
 const call=async(path,key,token,body)=>{
  let r;try{r=await fetcher(url+path,{method:body===undefined?'GET':'POST',headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(15000)});}catch{throw new ApiError(503,'Serviço Live indisponível.');}
  let data;try{data=await r.json();}catch{throw new ApiError(503,'Resposta Live indisponível.');}
  if(!r.ok){const code=data?.code;throw new ApiError(code==='42501'||r.status===403?403:code==='23505'||code==='40001'?409:r.status===401?401:r.status===429?429:r.status>=500?503:400,code==='40001'?'Revisão desatualizada. Atualize e confira antes de salvar.':code==='23505'?'Operação ou vínculo já utilizado.':r.status===429?'Muitas tentativas. Aguarde.':r.status===401?'Sessão expirada. Entre novamente.':code==='42501'||r.status===403?'Acesso indisponível.':'Operação recusada pelo serviço Live.');}
  return data;
 };
 const rpc=(name,args)=>call('/rest/v1/rpc/'+name,serviceKey,serviceKey,args);
 return async req=>{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Max-Age':'600'}});
  if(req.method!=='POST')return json({error:'Método inválido.'},405);
  try{
   const body=await readBody(req);
   if(body.action==='health'){const status=await rpc('ck_live_v6_status',{});check(status?.schema===6&&status.collaboration===true,'Migração 006 não confirmada.',503);return json({protocol:1,schema:6,phase:'data'});}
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
   if(body.action==='create')return json(await owner().create(body.input));
   if(body.action==='import-copy')return json(await owner().importCopy(body.input));
   if(body.action==='archive'){owner();check(typeof body.archived==='boolean','Estado inválido.');return json(await rpc('ck_live_v6_archive',{...args(),p_archived:body.archived}));}
   if(body.action==='join'){
    check(typeof body.token==='string'&&TOKEN.test(body.token),'Convite inválido.');
    try{return json(await rpc('ck_live_v2_join',{p_actor:actor,p_digest:hash(body.token)}));}catch(e){if(e.status===403)throw new ApiError(403,'Convite indisponível: já utilizado por outra identidade, revogado ou expirado. Se ainda estiver conectado, abra o torneio em Meus torneios; caso contrário, solicite um novo convite.');throw e;}
   }
   if(body.action==='invites'){
    owner();const a={...args(),p_action:body.mode};
    if(body.mode==='create'){
     check(typeof body.name==='string'&&body.name.trim().length>=1&&body.name.trim().length<=80,'Informe o nome do árbitro.');
     const raw=randomBytes(24).toString('hex');const items=await rpc('ck_live_v2_invites',{...a,p_id:randomUUID(),p_digest:hash(raw),p_name:body.name.trim()});return json({items,token:raw});
    }
    check(['list','revoke'].includes(body.mode),'Ação inválida.');
    return json({items:await rpc('ck_live_v2_invites',{...a,...(body.mode==='revoke'?{p_id:id(body.inviteId)}:{})})});
   }
   if(body.action==='result3'){
    const role=body.role;check(['admin','arbiter'].includes(role),'Perfil inválido.');
    if(role==='admin')owner();
    const request=P.commandEnvelope(body.input,role),cmd=request.command;
    check(cmd.type==='result'&&Number.isSafeInteger(cmd.round)&&Number.isSafeInteger(cmd.game)&&cmd.game>=0&&(cmd.board===undefined||Number.isSafeInteger(cmd.board)&&cmd.board>=0)&&Object.keys(cmd).every(k=>['type','round','game','board','result',...(role==='admin'?['confirm']:[])].includes(k)),'Resultado inválido.',403);
    const a={...args(),p_role:role,p_base:request.revision,p_operation:request.operationId,p_command:cmd};
    const response=x=>{check(x.id===body.id&&x.operation?.id===request.operationId,'Recibo inválido.',503);return role==='arbiter'?publicProjection(x):{...x,projection:O.projection(x.payload,x.kind)};};
    for(let attempt=0;attempt<4;attempt++){
     const state=await rpc('ck_live_v3_result',a);
     if(state.operation)return json(response(state));
     const p=O.projection(state.payload,state.kind),g=p.games.find(x=>x.game===cmd.game&&x.board===cmd.board);
     check(cmd.round===p.round&&g?.black&&!p.reviewed&&(role==='admin'||g.result==null),'Partida indisponível ou resultado já registrado.',409);
     const next=O.apply(state.payload,state.kind,cmd,role==='admin'?'Organizador (Live)':'Árbitro: '+state.memberName,'Live');
     check(Buffer.byteLength(JSON.stringify(next),'utf8')<=2*1024*1024,'Limite de armazenamento desta sessão.');
     try{return json(response(await rpc('ck_live_v3_result',{...a,p_revision:state.revision,p_payload:next})));}catch(e){if(e.status!==409||attempt===3)throw e;}
    }
   }
   check(['read','command'].includes(body.action),'Ação inválida.');
   if(body.role==='admin')return json(body.action==='read'?await owner().read(id(body.id)):await owner().execute(id(body.id),body.input));
   check(body.role==='arbiter','Perfil inválido.');
   const a=args();
   if(body.action==='read')return json(publicProjection(await rpc('ck_live_v2_member_read',a)));
   const request=P.commandEnvelope(body.input,'arbiter'),cmd=request.command;
   check(cmd.type==='result'&&Object.keys(cmd).every(k=>['type','round','game','board','result'].includes(k)),'Árbitro só pode lançar resultado pendente.',403);
   const params={...a,p_revision:request.revision,p_operation:request.operationId,p_command:cmd};
   const old=await rpc('ck_live_v2_member_commit',params);if(old!==null)return json(publicProjection(old));
   const current=await rpc('ck_live_v2_member_read',a);
   if(current.revision!==request.revision){
    const replay=await rpc('ck_live_v2_member_commit',params);if(replay!==null)return json(publicProjection(replay));
    throw new ApiError(409,'Revisão desatualizada. Atualize e confira antes de salvar.');
   }
   const p=O.projection(current.payload,current.kind),g=p.games.find(x=>x.game===cmd.game&&x.board===cmd.board);
   check(cmd.round===p.round&&g?.black&&g.result==null&&!p.reviewed,'Partida não está pendente. Solicite correção ao organizador.',409);
   const next=O.apply(current.payload,current.kind,cmd,'Árbitro: '+current.memberName,'Live');
   check(Buffer.byteLength(JSON.stringify(next),'utf8')<=2*1024*1024,'Limite de armazenamento desta sessão.');
   return json(publicProjection(await rpc('ck_live_v2_member_commit',{...params,p_payload:next})));
  }catch(e){return json({error:e instanceof ApiError?e.message:'Operação inválida ou não permitida.'},e instanceof ApiError?e.status:400);}
 };
}
module.exports={createHandler};
