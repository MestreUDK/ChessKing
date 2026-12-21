'use strict';
const {spawn}=require('node:child_process');
const path=require('node:path');
function startServer({root,node,data,lan=false,timeout=15000,onExit=()=>{}}){
 const args=[path.join(root,'server.js'),'--desktop-parent','--data',data,'--port','8080',...(lan?['--lan','--lan-port','8081']:[])];
 const child=spawn(node,args,{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});
 let output='',ready=false,ended=false,stopping=false,timer;
 let finish;
 const exited=new Promise(resolve=>{finish=resolve;});
 const record=data=>{output=(output+data.toString()).slice(-8000);};
 child.stdout.on('data',record);child.stderr.on('data',record);
 let rejectReady,resolveReady;
 const started=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});
 function end(error){
  if(ended)return;ended=true;clearTimeout(timer);finish(error);
  if(!ready)rejectReady(error||Error('Servidor encerrou antes de iniciar.'));
  else if(!stopping)onExit(error||Error('Servidor encerrou inesperadamente.'));
 }
 child.once('error',e=>end(e));
 child.once('close',(code,signal)=>end(code===0?null:Error('Servidor encerrou ('+(signal||code)+'). '+output)));
 child.on('message',m=>{
  if(!ready&&!ended&&m?.type==='chessking-ready'&&m.port===8080&&m.lan===lan){
   ready=true;clearTimeout(timer);resolveReady();
  }
 });
 timer=setTimeout(()=>{if(!ready&&!ended){rejectReady(Error('Tempo limite para iniciar o servidor. '+output));child.kill();}},timeout);
 async function stop(){
  stopping=true;
  if(ended)return exited;
  if(child.connected)child.send({type:'chessking-stop'},()=>{});
  let forced=false;
  const force=setTimeout(()=>{forced=true;child.kill();},12000);
  const error=await exited;clearTimeout(force);
  if(forced)throw Error('O servidor precisou ser encerrado à força. Confira os dados antes de continuar.');
  if(error)throw error;
 }
 return {started,stop,exited,pid:child.pid};
}
module.exports={startServer};
