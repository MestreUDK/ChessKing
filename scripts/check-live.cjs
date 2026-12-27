'use strict';
// Manual, read-only connectivity probe. No login, database mutation or secrets.
function config(url,key){
 let parsed;try{parsed=new URL(url);}catch{throw Error('Informe a URL HTTPS do projeto Supabase.');}
 if(parsed.protocol!=='https:'||!/^([a-z0-9-]+)\.supabase\.co$/.test(parsed.hostname)||parsed.port||parsed.username||parsed.password||parsed.pathname!=='/'||parsed.search||parsed.hash)throw Error('Use a URL raiz HTTPS *.supabase.co do projeto.');
 let valid=typeof key==='string'&&/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key);
 if(!valid&&typeof key==='string'&&/^[\w-]+\.[\w-]+\.[\w-]+$/.test(key)){
  try{valid=JSON.parse(Buffer.from(key.split('.')[1],'base64url')).role==='anon';}catch{}
 }
 if(!valid)throw Error('Use somente a chave publishable (ou anon legada), nunca service_role ou secret.');
 return {url:parsed.origin,key};
}
async function checkLive(url,key,fetcher=fetch){
 const c=config(url,key);
 const res=await fetcher(c.url+'/rest/v1/rpc/ck_live_status',{method:'POST',headers:{apikey:c.key,'Content-Type':'application/json'},body:'{}',redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw Error('Supabase respondeu HTTP '+res.status+'. Verifique a URL, chave pública e migração.');
 const x=await res.json();
 if(x?.protocol!==1||x.schema!==1||x.phase!=='foundation'||x.collaboration!==false)throw Error('Versão de infraestrutura Live incompatível.');
 return x;
}
if(require.main===module)checkLive(process.env.CK_LIVE_URL,process.env.CK_LIVE_PUBLISHABLE_KEY).then(()=>console.log('OK — ChessKing Live: fundação v1 acessível (colaboração ainda desativada).')).catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={config,checkLive};
