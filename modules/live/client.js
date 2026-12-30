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
// Public project binding; custom installations may leave both fields empty.
function boundProject(value){if(!value||(!value.url&&!value.key))return null;return config(value.url,value.key);}
function resolveProject(bound,value){if(!bound)return config(value.url,value.key);if(value?.url&&new URL(value.url).origin!==bound.url)throw Error('Este convite pertence a outro projeto ChessKing Live.');return bound;}
function client(cfg,storage,fetcher=fetch,{guestStorage=null,locks=null}={}){
 cfg=config(cfg.url,cfg.key);const scope='chessking-live-auth-v1:'+cfg.url;
 const guestScope=scope+':guest';let auth=null,persistent=false,renewing=null;
 const get=(store,key)=>{try{return JSON.parse(store?.getItem(key));}catch{return null;}};
 const persist=!!guestStorage&&typeof locks?.request==='function';
 auth=get(storage,scope);
 if(!auth&&persist){const g=get(guestStorage,guestScope);if(g?.user?.is_anonymous===true){auth=g;persistent=true;}}
 function set(x){
  auth=x;try{
   if(persistent){x?guestStorage.setItem(guestScope,JSON.stringify(x)):guestStorage.removeItem(guestScope);storage.removeItem(scope);}
   else x?storage.setItem(scope,JSON.stringify(x)):storage.removeItem(scope);
  }catch{}
 }
 function expired(){const e=Error('Sessão encerrada ou expirada. Entre novamente.');e.status=401;return e;}
 function shared(){
  if(!persistent)return;
  const latest=get(guestStorage,guestScope);
  if(!latest||latest.user?.id!==auth?.user?.id){auth=null;throw expired();}
  auth=latest;
 }
 function lock(fn){return persist?locks.request(guestScope,fn):fn();}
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
 async function token(){
  if(!auth)throw expired();
  if(persistent)shared();
  if(auth.expires_at<Date.now()/1000+60){
   if(!renewing){
    const renew=async()=>{if(persistent)shared();if(!auth)throw expired();if(auth.expires_at>=Date.now()/1000+60)return;
     try{await login('/auth/v1/token?grant_type=refresh_token',{refresh_token:auth.refresh_token});}catch(e){if(e.status===400||e.status===401)set(null);throw e;}
    };
    renewing=Promise.resolve(persistent?lock(renew):renew()).finally(()=>renewing=null);
   }
   await renewing;
  }if(!auth)throw expired();return auth.access_token;
 }
 async function rememberGuest(){
  if(!persist||!auth?.user?.is_anonymous||persistent)return;
  await lock(async()=>{const saved=get(guestStorage,guestScope);
   if(saved&&saved.user?.id!==auth?.user?.id)return; // never overwrite another tab's identity
   try{if(saved)auth=saved;else guestStorage.setItem(guestScope,JSON.stringify(auth));persistent=true;storage.removeItem(scope);}catch{}
  });
 }
 async function guest(){
  if(auth?.user?.is_anonymous)return auth.user;
  if(auth)throw Error('Saia da conta de organizador antes de aceitar um convite.');
  if(persist)return lock(async()=>{const saved=get(guestStorage,guestScope);if(saved?.user?.is_anonymous){auth=saved;persistent=true;return auth.user;}persistent=false;return login('/auth/v1/signup',{data:{}});});
  persistent=false;return login('/auth/v1/signup',{data:{}});
 }
 async function api(action,params={}){return call('/functions/v1/chessking-live',{...params,action},['health','display-read'].includes(action)?null:await token());}
 async function signal(id){
  if(!/^[0-9a-f-]{36}$/.test(id))throw Error('Sessão inválida.');
  const r=await fetcher(cfg.url+'/rest/v1/ck_live_signal?select=revision&session_id=eq.'+id,{headers:{apikey:cfg.key,Authorization:'Bearer '+await token()},redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok){const e=Error('Sinal Live indisponível.');e.status=r.status;throw e;}
  const rows=await r.json();if(!Array.isArray(rows)||rows.length!==1){const e=Error('Acesso ao torneio indisponível.');e.status=403;throw e;}
  if(!Number.isSafeInteger(rows[0].revision))throw Error('Revisão inválida.');return rows[0].revision;
 }
 return {api,signal,token,rememberGuest,guest,signIn:(email,password)=>{if(auth)throw Error('Encerre a sessão antes de trocar de identidade.');persistent=false;return login('/auth/v1/token?grant_type=password',{email,password});},user:()=>auth?.user??null,
 async signOut(){const logout=async()=>{if(persistent){try{shared();}catch{persistent=false;return;}}const old=auth;set(null);persistent=false;if(old?.access_token)try{await call('/auth/v1/logout',{},old.access_token);}catch{} };await (persistent?lock(logout):logout());},
 // Forget invalid credentials without revoking another browser identity.
 async forgetExpired(){const clear=async()=>{if(persistent){try{shared();}catch{persistent=false;return;}}set(null);persistent=false;};await (persistent?lock(clear):clear());}
 };

}
return {config,boundProject,resolveProject,client};
});
