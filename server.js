'use strict';
const path=require('node:path'),fs=require('node:fs');
const {openStore}=require('./server/host/database');
const {createServer,ips}=require('./server/host/http');
function parseArgs(args){const c={port:8080,lan:false,lanPort:8081,data:path.join(__dirname,'data'),desktopParent:false};for(let i=0;i<args.length;i++){const a=args[i];if(a==='--lan')c.lan=true;else if(a==='--desktop-parent')c.desktopParent=true;else if(['--port','--lan-port','--data'].includes(a)){const v=args[++i];if(!v)throw Error('Argumento sem valor: '+a);if(a==='--data')c.data=path.resolve(v);else{const n=Number(v);if(!Number.isInteger(n)||n<1024||n>65535)throw Error('Porta inválida.');c[a==='--port'?'port':'lanPort']=n;}}else throw Error('Argumento desconhecido: '+a);}if(c.lan&&c.port===c.lanPort)throw Error('Use portas distintas para administração e rede.');return c;}
async function main(){
 const c=parseArgs(process.argv.slice(2));
 if(c.desktopParent&&!process.connected)throw Error('Modo Desktop exige o canal privado do inicializador.');
 let stopping=false,shutdownRequested=false,shutdown;
 const requestStop=()=>{shutdownRequested=true;if(shutdown)shutdown();};
 if(c.desktopParent){
  process.on('message',m=>{if(m?.type==='chessking-stop')requestStop();});
  process.once('disconnect',requestStop);
 }
 process.on('SIGINT',requestStop);process.on('SIGTERM',requestStop);
 fs.mkdirSync(c.data,{recursive:true,mode:0o700});
 const store=openStore(path.join(c.data,'chessking-host.db'));
 const servers=[createServer(store,{lanPort:c.lan?c.lanPort:null})];if(c.lan)servers.push(createServer(store,{admin:false}));
 shutdown=()=>{if(stopping)return;stopping=true;
  const deadline=setTimeout(()=>{for(const s of servers)s.closeAllConnections();},8000);deadline.unref();
  Promise.all(servers.map(s=>new Promise(resolve=>s.close(resolve)))).then(()=>{
   clearTimeout(deadline);store.stop();if(c.desktopParent&&process.connected)process.disconnect();process.exitCode=0;
  }).catch(e=>{console.error(e.message);if(c.desktopParent&&process.connected)process.disconnect();process.exitCode=1;});
 };
 try{await Promise.all(servers.map((s,i)=>new Promise((resolve,reject)=>{s.once('error',reject);s.listen(i?c.lanPort:c.port,i?'0.0.0.0':'127.0.0.1',resolve);})));}catch(e){stopping=true;for(const s of servers){s.close();s.closeAllConnections();}store.stop();throw e;}
 if(shutdownRequested){shutdown();return;}
 console.log(`♞ ChessKing v${require('./package.json').version} | Host (base 0.4.3-dev)\nOrganizador: http://127.0.0.1:${c.port}\nBanco: ${c.data}`);
 if(c.lan){console.log('Colaboração e visualização (rede privada, HTTP sem criptografia):');for(const ip of ips())console.log(`  http://${ip}:${c.lanPort}`);}else console.log('Rede local desabilitada. Use --lan para testar a colaboração.');
 if(c.desktopParent&&process.connected)process.send({type:'chessking-ready',port:c.port,lan:c.lan},e=>{if(e)requestStop();});
}
if(require.main===module)main().catch(e=>{console.error(e.message);if(process.connected)process.disconnect();process.exitCode=1;});module.exports={parseArgs};
