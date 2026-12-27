/* ChessKing Live — isolated HTTPS transport. No privileged keys or Local/Host data. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ChessLive=factory();})(globalThis,function(){
'use strict';
function config(url,key){
 let u;try{u=new URL(url);}catch{throw Error('Informe a URL do projeto Supabase.');}
 if(u.protocol!=='https:'||!/^([a-z0-9-]+)\.supabase\.co$/.test(u.hostname)||u.port||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Use a URL raiz HTTPS do projeto Supabase.');
 let ok=typeof key==='string'&&/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key);
 if(!ok&&typeof key==='string'&&/^[\w-]+\.[\w-]+\.[\w-]+$/.test(key)){try{ok=JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon';}catch{}}
 if(!ok)throw Error('Use apenas a chave publishable ou anon legada.');
 return {url:u.origin,key};
}
function client(cfg,storage,fetcher=fetch){
 cfg=config(cfg.url,cfg.key);const scope='chessking-live-auth-v1:'+cfg.url;
 let auth=null;try{auth=JSON.parse(storage.getItem(scope));}catch{}
 function set(x){auth=x;try{x?storage.setItem(scope,JSON.stringify(x)):storage.removeItem(scope);}catch{}}
 async function call(path,body,bearer){
  const r=await fetcher(cfg.url+path,{method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json',...(bearer?{Authorization:'Bearer '+bearer}:{})},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)});
  let x;try{x=await r.json();}catch{throw Error('Resposta indisponível (HTTP '+r.status+').');}
  if(!r.ok){const e=Error(x.error_description||x.msg||x.error||'Falha no Live (HTTP '+r.status+').');e.status=r.status;throw e;}return x;
 }
 async function login(path,body){
  const x=await call(path,body);
  if(!x.access_token||!x.refresh_token||!x.user?.id)throw Error('Autenticação incompleta.');
  set({access_token:x.access_token,refresh_token:x.refresh_token,expires_at:x.expires_at||Math.floor(Date.now()/1000)+(x.expires_in||3600),user:{id:x.user.id,is_anonymous:x.user.is_anonymous===true}});
  return auth.user;
 }
 let renewing=null;
 async function token(){
  if(!auth)throw Error('Entre ou aceite um convite.');
  if(auth.expires_at<Date.now()/1000+60){
   if(!renewing)renewing=login('/auth/v1/token?grant_type=refresh_token',{refresh_token:auth.refresh_token}).catch(e=>{if(e.status===400||e.status===401)set(null);throw e;}).finally(()=>renewing=null);
   await renewing;
  }return auth.access_token;
 }
 async function api(action,params={}){return call('/functions/v1/chessking-live',{...params,action},action==='health'?null:await token());}
 async function signal(id){
  if(!/^[0-9a-f-]{36}$/.test(id))throw Error('Sessão inválida.');
  const r=await fetcher(cfg.url+'/rest/v1/ck_live_signal?select=revision&session_id=eq.'+id,{headers:{apikey:cfg.key,Authorization:'Bearer '+await token()},redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok){const e=Error('Sinal Live indisponível.');e.status=r.status;throw e;}
  const rows=await r.json();if(!Array.isArray(rows)||rows.length!==1){const e=Error('Acesso ao torneio indisponível.');e.status=403;throw e;}
  if(!Number.isSafeInteger(rows[0].revision))throw Error('Revisão inválida.');return rows[0].revision;
 }
 return {api,signal,token,signIn:(email,password)=>login('/auth/v1/token?grant_type=password',{email,password}),guest:()=>login('/auth/v1/signup',{data:{}}),user:()=>auth?.user??null,
 async signOut(){const old=auth;set(null);if(old?.access_token)try{await call('/auth/v1/logout',{},old.access_token);}catch{} }};
}
return {config,client};
});
