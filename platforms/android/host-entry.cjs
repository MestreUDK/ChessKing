'use strict';
const path=require('node:path'),fs=require('node:fs'),net=require('node:net');
const {openStore}=require('./server/host/database');
const {createServer}=require('./server/host/http');
function privateIp(ip){if(net.isIP(ip)!==4)return false;const [a,b]=ip.split('.').map(Number);return a===10||(a===172&&b>=16&&b<=31)||(a===192&&b===168);}
async function run({data,ip,secret,port=8080,lanPort=8081,stdin=process.stdin}){
 if(!path.isAbsolute(data)||!privateIp(ip)||!/^[a-f0-9]{64}$/.test(secret||'')||port===lanPort)throw Error('Configuração Android inválida.');
 fs.mkdirSync(data,{recursive:true,mode:0o700});
 const db=openStore(path.join(data,'chessking-host.db'));
 const admin=createServer(db,{lanPort,lanAddress:ip,adminSecret:secret}),lan=createServer(db,{admin:false,lanAddress:ip});
 const servers=[admin,lan];let stopping=false;
 const stop=async()=>{if(stopping)return;stopping=true;const timer=setTimeout(()=>servers.forEach(s=>s.closeAllConnections()),4000);timer.unref();
  await Promise.all(servers.map(s=>new Promise(resolve=>s.close(resolve))));clearTimeout(timer);db.stop();stdin.pause();};
 const shutdown=()=>{void stop().catch(()=>{process.exitCode=1;});};
 process.once('SIGTERM',shutdown);process.once('SIGINT',shutdown);
 stdin.once('end',shutdown);stdin.once('error',shutdown);stdin.resume();
 try{
  for(const [s,p,host] of [[lan,lanPort,ip],[admin,port,'127.0.0.1']]){
   if(stopping)throw Error('Inicialização cancelada.');
   await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(p,host,resolve);});
  }
  if(stopping)throw Error('Inicialização cancelada.');
  return {stop};
 }catch(e){await stop();throw e;}
}
if(require.main===module){
 const [data,ip]=process.argv.slice(2);
 run({data,ip,secret:process.env.CK_MOBILE_ADMIN}).catch(e=>{console.error('Host Android:',e.code||e.message);process.exitCode=1;});
}
module.exports={privateIp,run};
