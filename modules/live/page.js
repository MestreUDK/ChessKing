'use strict';
const $=id=>document.getElementById(id), node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}, button=(text,fn,cls)=>{const b=node('button',text,cls);b.type='button';b.onclick=()=>run(fn);return b;};
let cfg,api,current=null,selection=null,tab='rounds',busy=false,pending=null,creation=null;
let stopWatch=null,loop=null,syncMode='fallback',renderedRevision=0,needsRender=false,queue=null,nextRetry=0,selectHold=0,heldKey=null;
const drafts=new Map();
function editing(){return Date.now()<selectHold||!!$('view').contains(document.activeElement)&&['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName)||[...$('view').querySelectorAll('form input[type=text]')].some(e=>e.value.trim());}
function syncLabel(text){$('sync-state').hidden=!selection;$('sync-state').textContent=text+(pending?' · Fila local: '+(queue?.list().length||1):'');}
function stopSync(){stopWatch?.();stopWatch=null;loop?.stop();loop=null;syncMode='fallback';$('sync-state').hidden=true;}
function startSync(){
 stopSync();const scope=selection;
 const same=()=>selection===scope;
 loop=ChessLiveSync.refreshLoop({revision:()=>current?.revision??-1,ready:()=>same()&&!busy,
  read:()=>read(true),signal:async()=>{const r=await api.signal(scope.id);return same()?r:-1;},
  interval:()=>syncMode==='live'?12000:2500,
  onSuccess:()=>{if(!same())return;if(needsRender&&!editing()&&!['invites','display'].includes(tab)){render();needsRender=false;}
   syncLabel(syncMode==='live'?'Realtime conectado · sincronizado':'Consultas automáticas · Realtime indisponível');
   if(pending&&!pending.blocked&&Date.now()>=nextRetry&&!busy)run(sendPending);
  },
  onError:e=>{if(!same())return;if(e.status===403||e.status===401){loseAccess();notice('Acesso ao torneio indisponível. Entre novamente ou solicite um convite.',true);}else{syncLabel('Reconectando · dados da última confirmação');if(pending&&!pending.blocked&&Date.now()>=nextRetry&&!busy)run(sendPending);}}
 });
 stopWatch=ChessLiveSync.watch({url:cfg.url,key:cfg.key,id:scope.id,token:api.token,onChange:r=>{if(same())loop?.notify(r);},onState:mode=>{if(!same())return;syncMode=mode;syncLabel(mode==='live'?'Realtime conectado':'Conectando · consultas automáticas');loop?.check();}});
}
function loseAccess(){stopSync();current=null;selection=null;pending=null;queue=null;drafts.clear();update();}
function restorePending(){pending=queue?.list()[0]||null;nextRetry=0;}
const configKey='chessking-live-config-v1';
function notice(msg='',warn=false){$('status').textContent=msg;$('status').hidden=!msg;$('status').classList.toggle('warn',warn);}
function update(){
 const user=api?.user();$('change-project').hidden=!api||!!user;$('setup').hidden=!!api;$('auth').hidden=!api||!!user;$('catalog').hidden=!user;$('refresh').hidden=!user;$('logout').hidden=!user;$('new').hidden=!user||user.is_anonymous;
 $('tournament').hidden=!current;$('back-catalog').hidden=!current;$('logout').textContent=user?.is_anonymous?'Desconectar árbitro':'Sair';$('connection').textContent=user?(user.is_anonymous?'Árbitro conectado · internet':'Organizador conectado · internet'):api?'Projeto: '+cfg.url+' · entre para continuar':'Conecte seu projeto Supabase.';
}
async function run(fn){if(busy)return;busy=true;try{await fn();}catch(e){notice(e.message||'Falha no Live.',true);}finally{busy=false;update();}}
function openConfig(c){cfg=ChessLive.config(c.url,c.key);api=ChessLive.client(cfg,sessionStorage,fetch,{guestStorage:localStorage,locks:navigator.locks});try{localStorage.setItem(configKey,JSON.stringify(cfg));}catch{}}
let invitation=null;
const invitationKey='chessking-live-invitation-v1';
function keepInvite(c,token){try{sessionStorage.setItem(invitationKey,JSON.stringify({url:c.url,key:c.key,token}));}catch{}}
function clearInvite(){invitation=null;$('invite').value='';try{sessionStorage.removeItem(invitationKey);}catch{}}
try{
 const q=new URLSearchParams(location.hash.slice(1)),saved=JSON.parse(sessionStorage.getItem(invitationKey)||'null');
 const incoming=q.has('invite')?{url:q.get('url'),key:q.get('key'),token:q.get('invite')}:saved;
 if(incoming){invitation=incoming.token;const c=ChessLive.config(incoming.url,incoming.key);if(!/^[a-f0-9]{48}$/.test(invitation))throw Error('Convite inválido.');$('url').value=c.url;$('key').value=c.key;$('invite').value=invitation;keepInvite(c,invitation);history.replaceState(null,'',location.pathname+location.search);openConfig(c);}
 else{const c=JSON.parse(localStorage.getItem(configKey));if(c){$('url').value=c.url;$('key').value=c.key;openConfig(c);}}
}catch{clearInvite();history.replaceState(null,'',location.pathname+location.search);}
let theme;try{theme=localStorage.getItem('chessking-theme');}catch{}theme=theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=theme;$('theme').onclick=()=>{theme=theme==='dark'?'light':'dark';document.documentElement.dataset.theme=theme;try{localStorage.setItem('chessking-theme',theme);}catch{}};
$('config-form').onsubmit=e=>{e.preventDefault();run(async()=>{openConfig({url:$('url').value,key:$('key').value.trim()});try{await api.api('health');notice('Projeto Live conectado.');}catch(e){api=null;throw e;}update();if(api.user())await list();});};
$('login').onsubmit=e=>{e.preventDefault();run(async()=>{await api.signIn($('email').value.trim(),$('password').value);$('password').value='';await list();notice('Conectado.');});};
async function join(token){
 if(pending)throw Error('Resolva a fila antes de aceitar outro convite.');if(!/^[a-f0-9]{48}$/.test(token))throw Error('Convite inválido.');
 if(api.user()&&!api.user().is_anonymous)throw Error('Você está conectado como organizador. Use outro navegador ou saia da conta antes de aceitar o convite.');
 invitation=token;keepInvite(cfg,token);
 if(!api.user())await api.guest();
 let result;
 try{result=await api.api('join',{token});}catch(e){
  if(e.status!==401&&api.user()){await list().catch(()=>{});throw e;}
  await api.forgetExpired();await api.guest();try{result=await api.api('join',{token});}catch(err){await list().catch(()=>{});throw err;}
 }
 await api.rememberGuest();clearInvite();
 // Opening the tournament is independent of a catalogue failure.
 await open(result);await list();notice('Convite aceito. Você pode voltar aos torneios sem desconectar este árbitro.');
}
$('join').onsubmit=e=>{e.preventDefault();run(()=>join($('invite').value.trim()));};
$('logout').onclick=()=>run(async()=>{if(pending&&!confirm('Há operação sem confirmação. Sair mesmo assim?'))return;if(api.user()?.is_anonymous&&!confirm('Desconectar este árbitro deste navegador? O convite já utilizado não poderá ser recuperado em outra identidade. Para voltar depois, use Voltar aos torneios.'))return;stopSync();await api.signOut();clearInvite();current=null;selection=null;pending=null;queue=null;drafts.clear();creation=null;$('sessions').replaceChildren();notice('Sessão encerrada.');});
$('change-project').onclick=()=>run(async()=>{if(api?.user()||pending)throw Error('Saia da sessão antes de trocar o projeto.');stopSync();api=null;current=null;selection=null;invitation=null;clearInvite();try{localStorage.removeItem(configKey);}catch{}notice('Informe o novo projeto.');});
$('back-catalog').onclick=()=>run(async()=>{if(pending)throw Error('Resolva a fila pendente antes de voltar.');stopSync();current=null;selection=null;queue=null;drafts.clear();await list();});
$('refresh').onclick=()=>run(async()=>{await list();if(selection)await read();notice('Dados atualizados.');});
$('new').onclick=()=>$('create').hidden=!$('create').hidden;
$('kind').onchange=()=>{const team=$('kind').value==='team';$('boards-field').hidden=!team;for(const o of $('format').options)o.hidden=team&&['ko','deko'].includes(o.value);if(team&&['ko','deko'].includes($('format').value))$('format').value='swiss';};
$('create').onsubmit=e=>{e.preventDefault();run(async()=>{const kind=$('kind').value,settings={name:$('name').value,format:$('format').value,mode:'manual',color:'white',limit:Number($('rounds').value),boards:Number($('boards').value)};const signature=JSON.stringify({kind,settings});if(!creation||creation.signature!==signature)creation={signature,input:{creationId:crypto.randomUUID(),kind,settings}};const res=await api.api('create',{input:creation.input});creation=null;$('create').hidden=true;await list();await open({id:res.id,role:'admin'});notice('Torneio criado.');});};
async function list(){const rows=await api.api('list');$('sessions').replaceChildren();if(invitation)$('sessions').append(button('Aceitar convite recebido',()=>join(invitation),'primary'),button('Descartar convite recebido',async()=>{clearInvite();await list();}));for(const s of rows)$('sessions').append(button((s.name||'Torneio')+' · '+(s.role==='admin'?'Organizador':'Árbitro'),()=>open(s)));if(!rows.length&&!invitation)$('sessions').append(node('p','Nenhum torneio online.','muted'));}
async function open(s){
 if(pending)throw Error('Confirme ou descarte a operação pendente antes de trocar de torneio.');
 stopSync();current=null;drafts.clear();selectHold=0;selection={id:s.id,role:s.role};tab=s.role==='admin'?'players':'rounds';
 queue=ChessLiveSync.outbox(localStorage,cfg.url+':'+api.user().id+':'+s.id);restorePending();await read();startSync();
}
async function read(background=false){
 const scope=selection;if(!scope)return;
 try{const x=await api.api('read',scope);if(selection!==scope)return;if(x.id!==scope.id||!x.projection)throw Error('Sessão inválida.');
 if(current&&x.revision<current.revision)return;
 const previous=current,changed=!current||current.revision!==x.revision;current=x;
 if(!background||changed){if(background&&(editing()||busy||['invites','display'].includes(tab))){needsRender=true;renderSummary();if(!busy&&tab==='rounds'&&previous)patchRounds(previous);}else{render();needsRender=false;}}
 }catch(e){if(selection===scope&&(e.status===403||e.status===401))loseAccess();throw e;}
}
async function command(cmd,base=renderedRevision){
 if(pending)throw Error('Resolva a operação pendente primeiro.');
 const item={revision:base,operationId:crypto.randomUUID().replaceAll('-',''),command:cmd,queuedAt:Date.now(),action:cmd.type==='result'?'result3':'command'};
 try{queue.put(item);}catch{throw Error('Não foi possível gravar a fila local. Nenhuma operação enviada.');}
 pending=item;notice('Enviando operação…');await sendPending();
}
async function sendPending(){
 const item=pending,scope=selection;if(!item||!scope)return;
 try{
 const x=await api.api(item.action||'command',{...scope,input:{revision:item.revision,operationId:item.operationId,command:item.command}});
 if(selection!==scope)return;
 if(x.id!==scope.id||!x.projection||x.operation?.id!==item.operationId)throw Error('Recibo não confirmado.');
 queue.remove(item.operationId);restorePending();if(!current||x.revision>=current.revision)current=x;
 if(item.command.type==='result')drafts.delete(draftKey(item.command.round,item.command));
 notice('Operação confirmada.');
 }catch(e){
 if(selection!==scope)return;
 nextRetry=Date.now()+10000;
 if(e.status&&e.status<500&&e.status!==429){item.blocked=true;item.error=e.message;try{queue.put(item);}catch{}}
 if(e.status===403||e.status===401){loseAccess();notice('Acesso indisponível. A tentativa permanece na fila local.',true);return;}
 notice(e.message+(item.blocked?' Confira o conflito antes de reenviar ou descartar.':' A fila será reenviada automaticamente quando possível.'),true);
 }finally{if(selection===scope){render();needsRender=false;}}
}
function draftKey(round,g){return round+':'+g.game+':'+(g.board??'-');}
function metric(label,value){const d=node('div',undefined,'metric');d.append(node('small',label),node('strong',String(value)));return d;}
function table(headers,rows){const w=node('div',undefined,'table-wrap'),t=node('table'),h=node('thead'),r=node('tr');headers.forEach(x=>r.append(node('th',x)));h.append(r);t.append(h);const b=node('tbody');for(const row of rows){const tr=node('tr');row.forEach(x=>tr.append(node('td',String(x??'—'))));b.append(tr);}t.append(b);w.append(t);return w;}
function input(label,type='text',value=''){const d=node('div',undefined,'field'),l=node('label',label),i=node('input');i.type=type;i.value=value;i.required=true;l.append(i);d.append(l);return [d,i];}
function renderGame(g,p,admin,viewRevision){const card=node('div',undefined,'game live-game'),top=node('div','Mesa '+g.table,'game-top'),players=node('div',undefined,'opponents');players.append(node('div',g.white),node('span','×'),node('div',g.black||'Folga'));card.dataset.game=draftKey(p.round,g);const label=node('p',g.result||'Pendente','muted');label.dataset.confirmed='1';card.append(top,players,label);if(g.black&&!p.reviewed&&(admin||g.result==null)){const actions=node('div',undefined,'live-actions'),s=node('select');for(const r of ['1-0','½-½','0-1','1F-0F','0F-1F','0F-0F']){const o=node('option',r);o.value=r;s.append(o);}const k=draftKey(p.round,g),d=drafts.get(k);
 s.setAttribute('aria-label','Resultado mesa '+g.table);s.value=d?.value??(g.result||'1-0');
 s.onpointerdown=()=>{heldKey=k;selectHold=Date.now()+60000;};s.onblur=()=>{selectHold=0;heldKey=null;};s.onchange=()=>{selectHold=0;drafts.set(k,{value:s.value,revision:d?.revision??viewRevision});};
 actions.append(s,button('Salvar',()=>{if(g.result&&g.result!==s.value&&!confirm('Corrigir o resultado confirmado?'))return;return command({type:'result',round:p.round,game:g.game,...(g.board!==undefined?{board:g.board}:{}),result:s.value,...(admin&&g.result?{confirm:true}:{})},drafts.get(k)?.revision??viewRevision);},'primary'));
 if(d&&d.revision!==viewRevision)actions.append(button('Limpar seleção',()=>{drafts.delete(k);render();}));card.append(actions);}if(admin&&g.advanceChoices?.length){for(const a of g.advanceChoices)card.append(button('Avança: '+a.name,()=>command({type:'advance',round:p.round,game:g.game,advance:a.id})));}return card;}
function renderSummary(){if(!current)return;const p=current.projection; $('revision').textContent=p.format+' · Revisão '+current.revision;$('metrics').replaceChildren(metric('Rodada',p.round),metric('Resultados',p.games.filter(g=>g.result).length+' / '+p.games.length),metric('Situação',p.finished?'Concluído':'Em andamento'));}
function patchRounds(previous){
 const p=current.projection,old=previous.projection,admin=selection.role==='admin';
 // Do not move or remove an active native selector; show other confirmed boards immediately.
 if(p.round!==old.round||p.reviewed!==old.reviewed||p.finished!==old.finished||p.games.length!==old.games.length)return;
 const cards=new Map([...$('view').querySelectorAll('[data-game]')].map(c=>[c.dataset.game,c]));
 for(const g of p.games){const k=draftKey(p.round,g),card=cards.get(k);if(!card)continue;
  const prior=old.games.find(x=>draftKey(old.round,x)===k);
  if(JSON.stringify(prior)===JSON.stringify(g))continue;
  if(card.contains(document.activeElement)||(heldKey===k&&Date.now()<selectHold)){
   const label=card.querySelector('[data-confirmed]');if(label)label.textContent=g.result||'Pendente';
   continue;
  }
  card.replaceWith(renderGame(g,p,admin,current.revision));
 }
}
function render(){
 if(!current)return;selectHold=0;heldKey=null;renderedRevision=current.revision;const viewRevision=renderedRevision,p=current.projection,admin=selection.role==='admin',v=$('view');$('role').textContent=admin?'ORGANIZADOR · LIVE':'ÁRBITRO · LIVE';$('tname').textContent=p.name;$('revision').textContent=p.format+' · Revisão '+current.revision;$('metrics').replaceChildren(metric('Rodada',p.round),metric('Resultados',p.games.filter(g=>g.result).length+' / '+p.games.length),metric('Situação',p.finished?'Concluído':'Em andamento'));
 for(const b of $('tabs').querySelectorAll('button')){b.hidden=!admin&&['players','invites','display'].includes(b.dataset.tab);b.classList.toggle('active',b.dataset.tab===tab);}
 v.replaceChildren();if(pending){const box=node('div',undefined,'notice warn');box.append(node('p',pending.blocked?'Operação exige conferência: '+(pending.error||'Conflito'):'Operação salva na fila local. Reenvio seguro com o mesmo identificador.'),button('Reenviar mesma operação',sendPending,'primary'),button('Descartar e atualizar',async()=>{if(confirm('Descartar a tentativa local? Uma operação já confirmada não será desfeita.')){queue.remove(pending.operationId);restorePending();await read();}}));v.append(box);}
 if(tab==='players'&&admin){const t=current.kind==='individual'?current.payload.events[0]:current.payload.teamEvents[0];v.append(node('h2',current.kind==='individual'?'Participantes':'Equipes'));
 if(current.kind==='individual'){v.append(table(['Nome','Elo','Clube','Ativo'],t.players.map(x=>[x.name,x.elo,x.club,x.active===false?'Não':'Sim'])));const f=node('form'),[d,n]=input('Nome'),[de,elo]=input('Elo','number','1500');elo.min=0;elo.max=4000;f.append(d,de,node('button','+ Adicionar','primary'));f.onsubmit=e=>{e.preventDefault();run(()=>command({type:'addPlayer',player:{name:n.value,elo:Number(elo.value)}}));};v.append(f);}
 else{v.append(table(['Equipe','Integrantes'],t.teams.map(x=>[x.name,x.members.map(m=>m.name).join(', ')])));const f=node('form'),[d,n]=input('Nome da equipe'),[dm,m]=input('Integrantes separados por vírgula');f.append(d,dm,node('button','+ Adicionar equipe','primary'));f.onsubmit=e=>{e.preventDefault();run(()=>command({type:'addTeam',team:{name:n.value,captain:'',members:m.value.split(',').map(x=>x.trim()).filter(Boolean)}}));};v.append(f);}
 }else if(tab==='rounds'){v.append(node('h2','Rodada '+p.round));if(admin){const actions=node('div',undefined,'live-actions');if(!p.finished)actions.append(button('Gerar próxima rodada',()=>command({type:'generate'}),'primary'));if(current.kind==='individual'&&p.round)actions.append(button(p.reviewed?'Reabrir rodada':'Conferir rodada',()=>{const reason=p.reviewed?prompt('Motivo da reabertura:'):null;if(p.reviewed&&!reason)return;return command({type:p.reviewed?'reopen':'review',round:p.round,...(reason?{reason}:{})});}));v.append(actions);}
 for(const g of p.games)v.append(renderGame(g,p,admin,viewRevision));
 }else if(tab==='rank'){v.append(node('h2','Classificação'),table(['Pos.','Nome','Pontos'],p.standings.map(x=>[x.position,x.name,x.points])));}else if(tab==='invites'&&admin){v.append(node('h2','Árbitros'),node('p','Convites individuais de uso único, válidos por 24 horas.','muted'));const f=node('form'),[d,n]=input('Nome do árbitro');f.append(d,node('button','Criar convite','primary'));const out=node('div'),listBox=node('div');v.append(f,out,listBox);
 async function refreshInvites(){const x=await api.api('invites',{...selection,mode:'list'});listBox.replaceChildren();for(const i of x.items){const row=node('div',undefined,'live-row');row.append(node('span',i.name+' · '+(i.revoked?'Revogado':i.redeemed?'Aceito':new Date(i.expiresAt)<new Date()?'Expirado':'Pendente')));if(!i.revoked)row.append(button('Revogar',async()=>{if(confirm('Revogar este acesso?')){await api.api('invites',{...selection,mode:'revoke',inviteId:i.id});await refreshInvites();}}));listBox.append(row);}}
 f.onsubmit=e=>{e.preventDefault();run(async()=>{const x=await api.api('invites',{...selection,mode:'create',name:n.value});const link=new URL(location.pathname,location.origin);link.hash=new URLSearchParams({url:cfg.url,key:cfg.key,invite:x.token});const field=node('input',undefined,'live-invite');field.type='password';field.readOnly=true;field.value=link.href;out.replaceChildren(node('p','Copie agora: o link não será exibido novamente.'),field,button('Mostrar / ocultar',()=>{field.type=field.type==='password'?'text':'password';}),button('Copiar convite',async()=>{await navigator.clipboard.writeText(link.href);notice('Convite copiado.');}));n.value='';await refreshInvites();});};v.append(button('Atualizar convites',refreshInvites));refreshInvites().catch(e=>notice(e.message,true));
 }else if(tab==='display'&&admin){
 const scope=selection;
 v.append(node('h2','ChessKing Display'),node('p','Compartilhe nomes, mesas, resultados e classificação com espectadores, sem conta e sem permissão de edição. O link vale por 7 dias e pode ser revogado a qualquer momento.','muted'));
 const state=node('p','Consultando…','muted'),out=node('div'),actions=node('div',undefined,'live-actions');v.append(state,actions,out);
 async function status(){const x=await api.api('display-manage',{...scope,mode:'status'});if(selection!==scope||tab!=='display')return;state.textContent=x.enabled?'Compartilhamento ativo até '+new Date(x.expiresAt).toLocaleString('pt-BR'):'Compartilhamento desativado';}
 const create=button('Gerar link e QR Code',async()=>{
  if(!confirm('Publicar nomes e resultados por link? Um novo link invalida o anterior.'))return;
  const base=new URL('live-display.html',location.href).href;
  const x=await api.api('display-manage',{...scope,mode:'create',base});if(selection!==scope||tab!=='display')return;
  const field=node('input',undefined,'live-invite');field.type='password';field.readOnly=true;field.value=x.link;field.setAttribute('aria-label','Link do Display');
  const qr=node('canvas',undefined,'display-qr');const n=x.matrix.length,scale=Math.max(3,Math.floor(320/(n+8)));qr.width=qr.height=(n+8)*scale;qr.hidden=true;qr.setAttribute('aria-label','QR Code do Display');
  const ctx=qr.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,qr.width,qr.height);ctx.fillStyle='#000';x.matrix.forEach((row,y)=>[...row].forEach((bit,col)=>{if(bit==='1')ctx.fillRect((col+4)*scale,(y+4)*scale,scale,scale);}));
  const anchor=node('a','Abrir Display','button');anchor.href=x.link;anchor.target='_blank';anchor.rel='noopener noreferrer';
  const buttons=node('div',undefined,'live-actions');buttons.append(button('Mostrar / ocultar link e QR',()=>{const show=field.type==='password';field.type=show?'text':'password';qr.hidden=!show;}),button('Copiar link',async()=>{await navigator.clipboard.writeText(x.link);notice('Link do Display copiado.');}),anchor);
  out.replaceChildren(node('p','Guarde o link agora. Ele não será recuperável depois de sair desta aba.','muted'),field,buttons,qr);await status();
 },'primary');
 actions.append(create,button('Revogar link',async()=>{if(confirm('Revogar o Display para todos os espectadores?')){await api.api('display-manage',{...scope,mode:'revoke'});out.replaceChildren();await status();notice('Compartilhamento revogado.');}}));
 status().catch(e=>{state.textContent=e.message;});
 }
 update();
}
document.addEventListener('focusout',()=>setTimeout(()=>{if(needsRender&&!editing()&&!busy&&!['invites','display'].includes(tab)){render();needsRender=false;}},250));
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&selection)loop?.check();});
window.addEventListener('online',()=>{if(selection)startSync();});
window.addEventListener('offline',()=>{if(selection)syncLabel('Sem internet · dados da última confirmação');});
$('tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b){tab=b.dataset.tab;render();}};
update();if(api?.user())run(list);
