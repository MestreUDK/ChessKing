/* Realtime is an invalidation hint, never an authoritative data channel. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ChessLiveSync=factory();})(globalThis,function(){
'use strict';
function watch({url,key,id,token,onChange,onState,WebSocketImpl=globalThis.WebSocket}){
 let socket=null,closed=false,joined=false,retry=null,heartbeat=null,deadline=null,seq=0,joinRef=null,beat=null,attempt=0;
 const topic='realtime:ck-live-'+id;
 const state=s=>{if(!closed)onState(s);};
 function send(event,payload,channel=topic){const ref=String(++seq);socket.send(JSON.stringify({topic:channel,event,payload,ref,join_ref:channel===topic?joinRef:null}));return ref;}
 function clear(){clearInterval(heartbeat);clearTimeout(deadline);heartbeat=deadline=null;}
 function fail(ws){if(closed||socket!==ws)return;socket=null;joined=false;clear();try{ws.close();}catch{}state('fallback');clearTimeout(retry);retry=setTimeout(connect,Math.min(30000,1000*2**Math.min(attempt++,5)));}
 async function connect(){
  if(closed)return;state('connecting');
  let jwt;try{jwt=await token();}catch{if(!closed){state('fallback');retry=setTimeout(connect,10000);}return;}
  if(closed)return;
  let ws;try{ws=new WebSocketImpl(url.replace(/^https:/,'wss:')+'/realtime/v1/websocket?apikey='+encodeURIComponent(key)+'&vsn=1.0.0');}catch{state('fallback');retry=setTimeout(connect,15000);return;}
  socket=ws;joined=false;beat=null;deadline=setTimeout(()=>fail(ws),12000);
  ws.onopen=()=>{if(socket!==ws||closed)return;joinRef=String(seq+1);send('phx_join',{config:{broadcast:{ack:false,self:false},presence:{enabled:false},postgres_changes:[{event:'UPDATE',schema:'public',table:'ck_live_signal',filter:'session_id=eq.'+id}]},access_token:jwt});};
  ws.onmessage=e=>{if(socket!==ws||closed)return;let m;try{m=JSON.parse(e.data);}catch{return;}
   if(m.event==='phx_reply'&&m.ref===joinRef){
    if(m.payload?.status!=='ok'||!m.payload?.response?.postgres_changes?.length){fail(ws);return;}
    clearTimeout(deadline);joined=true;attempt=0;state('live');onChange();
    heartbeat=setInterval(async()=>{if(socket!==ws)return;if(beat!==null){fail(ws);return;}try{const fresh=await token();if(socket!==ws)return;if(fresh!==jwt){jwt=fresh;send('access_token',{access_token:jwt});}beat=send('heartbeat',{},'phoenix');}catch{fail(ws);}},25000);
   }else if(m.event==='phx_reply'&&m.ref===beat){beat=null;}
   else if(m.topic===topic&&m.event==='postgres_changes'&&joined){const r=m.payload?.data?.record;onChange(r?.session_id===id&&Number.isSafeInteger(r.revision)?r.revision:undefined);}
   else if(m.topic===topic&&(['phx_error','phx_close'].includes(m.event)||m.event==='system'&&m.payload?.status==='error'))fail(ws);
  };
  ws.onerror=()=>fail(ws);ws.onclose=()=>fail(ws);
 }
 connect();
 return ()=>{closed=true;clearTimeout(retry);clear();const ws=socket;socket=null;try{ws?.close();}catch{}};
}
function refreshLoop({revision,read,signal,ready=()=>true,onSuccess=()=>{},onError=()=>{},interval=()=>4000}){
 let stopped=false,running=false,timer=null,due=Infinity,wanted=-1,force=false,verify=false;
 function schedule(ms){if(stopped)return;const at=Date.now()+ms;if(timer!==null&&due<=at)return;clearTimeout(timer);due=at;timer=setTimeout(tick,ms);}
 async function tick(){
  timer=null;due=Infinity;if(stopped||running)return;
  if(!ready()){schedule(80);return;}
  running=true;let failed=false;const target=wanted,nowForce=force,nowVerify=verify;wanted=-1;force=false;verify=false;
  try{
   if(nowForce||target>revision())await read();
   else if(nowVerify||target<0){const r=await signal();if(!stopped&&r>revision())await read();}
   if(!stopped)onSuccess();
  }catch(e){failed=true;if(!stopped)onError(e);}
  finally{running=false;if(!stopped){if(force||verify||wanted>revision())schedule(0);else schedule(failed?2500:interval());}}
 }
 function notify(r){if(stopped)return;if(Number.isSafeInteger(r)){if(r<=revision())return;wanted=Math.max(wanted,r);}else force=true;schedule(0);}
 function check(){verify=true;schedule(0);}
 schedule(0);
 return {notify,check,stop(){stopped=true;clearTimeout(timer);}};
}
function outbox(storage,scope){
 const prefix='chessking-live-outbox-v1:'+scope+':';
 const key=id=>prefix+id;
 return {
  put(item){storage.setItem(key(item.operationId),JSON.stringify(item));},
  remove(id){storage.removeItem(key(id));},
  list(){const rows=[];for(let i=0;i<storage.length;i++){const k=storage.key(i);if(!k?.startsWith(prefix))continue;try{const x=JSON.parse(storage.getItem(k));if(x&&/^[a-f0-9]{32}$/.test(x.operationId)&&k===key(x.operationId)&&Number.isSafeInteger(x.revision)&&x.command?.type)rows.push(x);}catch{}}return rows.sort((a,b)=>(a.queuedAt||0)-(b.queuedAt||0));}
 };
}
return {watch,refreshLoop,outbox};
});
