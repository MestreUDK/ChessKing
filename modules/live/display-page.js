'use strict';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);if(cls)e.className=cls;return e;};
$('display-back').hidden=!ChessLivePlatform.native(location);
let client,watch,revision=-1,projection=null,timer=null,busy=false,closed=false,view='rounds',auto=null;
function status(s){$('status').textContent=s;}
function clear(s){projection=null;revision=-1;$('content').hidden=true;$('title').textContent='ChessKing Display';$('subtitle').textContent='';$('view').replaceChildren();$('metrics').replaceChildren();status(s);}
function metric(label,value){const box=el('div',undefined,'metric');box.append(el('small',label),el('strong',value));return box;}
function table(headers,rows){const wrap=el('div',undefined,'table-wrap'),t=el('table'),h=el('thead'),r=el('tr'),b=el('tbody');for(const x of headers)r.append(el('th',x));h.append(r);for(const row of rows){const tr=el('tr');for(const x of row)tr.append(el('td',x??'—'));b.append(tr);}t.append(h,b);wrap.append(t);return wrap;}
function render(){
 if(!projection)return;const p=projection;$('content').hidden=false;$('title').textContent=p.name;$('subtitle').textContent=p.format+' · '+(p.finished?'Concluído':'Em andamento');
 $('metrics').replaceChildren(metric('Rodada',p.round),metric('Resultados',p.games.filter(g=>g.result).length+' / '+p.games.length),metric('Classificados',p.standings.length));
 $('rounds').classList.toggle('active',view==='rounds');$('rank').classList.toggle('active',view==='rank');
 const box=$('view');box.replaceChildren(el('h2',view==='rounds'?'Rodada '+p.round:'Classificação'));
 if(view==='rounds'){if(!p.games.length)box.append(el('p','Aguardando o emparceiramento.','muted'));else box.append(table(['Mesa','Brancas','Pretas','Resultado'],p.games.map(g=>[g.table,g.white,g.black||'Folga',g.result?(g.advance?g.result+' · Avança: '+g.advance:g.result):'Pendente'])));}
 else box.append(table(['Pos.','Nome','Pontos',...(p.kind==='team'?['Tabuleiros']:[])],p.standings.map(x=>[x.position,x.name,x.points,...(p.kind==='team'?[x.boards]:[])])));
}
function setView(v){view=v;render();}
function stop(){clearTimeout(timer);timer=null;}
function schedule(ms){stop();if(!closed&&!document.hidden)timer=setTimeout(refresh,ms);}
async function refresh(){
 if(busy||closed||!client)return;busy=true;stop();
 try{
  const result=await client.api('display-read',{watch,...(revision>=0?{since:revision}:{})});
  if(!Number.isSafeInteger(result.revision)||result.revision<0)throw Error('Resposta inválida.');
  if(!result.unchanged){if(!result.projection||!Array.isArray(result.projection.games)||!Array.isArray(result.projection.standings))throw Error('Resposta inválida.');revision=result.revision;projection=result.projection;render();}
  status('Online · última consulta '+new Date().toLocaleTimeString('pt-BR'));schedule(5000);
 }catch(e){if(e.status===403||e.status===401){closed=true;clear('Link indisponível, revogado ou expirado. Solicite um novo link ao organizador.');}else{status('Sem atualização · '+(projection?'últimos dados recebidos':'aguardando conexão')+'. Tentando novamente…');schedule(10000);}}
 finally{busy=false;}
}
$('rounds').onclick=()=>setView('rounds');$('rank').onclick=()=>setView('rank');
$('auto').onclick=()=>{if(auto){clearInterval(auto);auto=null;}else auto=setInterval(()=>setView(view==='rounds'?'rank':'rounds'),15000);$('auto').setAttribute('aria-pressed',String(!!auto));$('auto').textContent=auto?'Parar alternância':'Alternar automaticamente';};
$('refresh').onclick=()=>{if(closed)location.reload();else refresh();};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{status('Tela cheia não disponível neste navegador.');}};
let theme;try{theme=localStorage.getItem('chessking-theme');}catch{}theme=theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=theme;$('theme').onclick=()=>{theme=theme==='dark'?'light':'dark';document.documentElement.dataset.theme=theme;};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else refresh();});window.addEventListener('online',refresh);
try{const q=new URLSearchParams(location.hash.slice(1));watch=q.get('watch');if(!/^[a-f0-9]{48}$/.test(watch||''))throw Error();client=ChessLive.client(ChessLive.config(q.get('url'),q.get('key')),null);refresh();}catch{clear('Abra um link válido do ChessKing Display.');}
