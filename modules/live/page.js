'use strict';
const $=id=>document.getElementById(id), node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}, button=(text,fn,cls)=>{const b=node('button',text,cls);b.type='button';b.onclick=()=>run(fn);return b;};
let cfg,api,current=null,selection=null,tab='rounds',busy=false,pending=null,creation=null;
let stopWatch=null,loop=null,syncMode='fallback',renderedRevision=0,needsRender=false,queue=null,nextRetry=0,selectHold=0,heldKey=null;
const drafts=new Map();
const PREF_KEY='chessking-interface-v1';
let interfacePrefs=ChessInterface.normalize(null);try{interfacePrefs=ChessInterface.normalize(JSON.parse(localStorage.getItem(PREF_KEY)));}catch{}
const LIVE_EXTRAS={awards:'Premiações',arbitration:'Arbitragem',display:'Modo Telão / Display'};
let showArchived=false,importAttempt=null,localRows=[],onlineRows=[],localError="",localLoading=false,onlineError="",onlineLoading=false,onlinePrincipal=null;
function editing(){return !!$('meetings-panel').querySelector('[data-meeting-editor]')|| !!$('live-manager-dialog')?.open||!!$('live-advanced-dialog')?.open||Date.now()<selectHold||!!$('view').contains(document.activeElement)&&['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName)||[...$('view').querySelectorAll('form input[type=text],form textarea')].some(e=>e.value.trim());}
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
function loseAccess(){closeManagerDialog();ChessLiveAdvanced.close();stopSync();current=null;selection=null;pending=null;queue=null;drafts.clear();update();}
function restorePending(){pending=queue?.list()[0]||null;nextRetry=0;}
const configKey='chessking-live-config-v1';
let fixedProject=null;try{fixedProject=ChessLive.boundProject(globalThis.ChessLiveProject);}catch(e){notice('Configuração pública inválida. Contate o mantenedor.',true);}
function resolveProject(c){return ChessLive.resolveProject(fixedProject,c);}
function notice(msg='',warn=false){$('status').textContent=msg;$('status').hidden=!msg;$('status').classList.toggle('warn',warn);}
let meetingsPrincipal=null;
function closeMeetings(){ $('meetings-panel').hidden=true;$('meetings-panel').replaceChildren();meetingsPrincipal=null; }
function update(){
 const user=api?.user();if(!user||user.is_anonymous||meetingsPrincipal!==user.id)closeMeetings();if(!user||user.is_anonymous){$('registry-panel').hidden=true;$('registry-panel').replaceChildren();} $('paste-invite').hidden=!!user&&!user.is_anonymous;$('change-project').hidden=!!fixedProject||!api||!!user;$('setup').hidden=!!api;$('auth').hidden=!api||!!user;$('catalog').hidden=!!current;$('catalog-heading').hidden=!!current;$('refresh').hidden=false;$('logout').hidden=!user;$('new').hidden=!!user?.is_anonymous||!!invitation;$('catalog-tools').hidden=!user||user.is_anonymous;
 $('tournament').hidden=!current;$('back-catalog').hidden=!current;$('logout').textContent=user?.is_anonymous?'Desconectar árbitro':'Sair';$('connection').textContent=user?(user.is_anonymous?'Árbitro conectado · internet':'Organizador conectado · internet'):api?(fixedProject?'ChessKing Live · entre para continuar':'Projeto: '+cfg.url+' · entre para continuar'):'Local disponível · Live requer configuração.';
 const guest=!!user?.is_anonymous||!!invitation;
 $('return-local').hidden=guest;$('local-status').hidden=guest;$('live-access').hidden=!!user;
 if(guest){$('creation-choice').hidden=true;$('create').hidden=true;}else if(!user)$('create').hidden=true;
 if(!user||user.id!==onlinePrincipal){onlineRows=[];onlinePrincipal=null;$('guest-actions').replaceChildren();}
 filterCatalog();
}
async function run(fn){if(busy)return;busy=true;try{await fn();}catch(e){notice(e.message||'Falha no Live.',true);}finally{busy=false;update();}}
function openConfig(c){cfg=resolveProject(c);api=ChessLive.client(cfg,sessionStorage,fetch,{guestStorage:localStorage,locks:navigator.locks});try{localStorage.setItem(configKey,JSON.stringify(cfg));}catch{}}
const native=ChessLivePlatform.native(location);
const exitReady=()=>!busy&&!pending&&!drafts.size&&Date.now()>=selectHold&&!editing();
globalThis.chesskingLiveReady=exitReady;
if(native){$('return-local').href='/';$('local-create').href='/?ckNew=1';}else {$('local-team-create').hidden=false;$('local-create').textContent='Local · individual';$('return-local').href='index.html?ckLocal=1';$('local-create').href='index.html?ckNew=1';$('creation-hint').textContent='O torneio Local fica neste navegador e funciona offline.';}
document.addEventListener('click',e=>{const a=e.target.closest?.('#return-local,#local-create,#local-team-create,[data-local-entry]');if(a&&!exitReady()){e.preventDefault();notice('Salve ou descarte as seleções e resolva a fila antes de voltar ao Gerenciador.',true);}});

async function copyText(value,message){try{await navigator.clipboard.writeText(value);notice(message);}catch{prompt('Copie o texto abaixo manualmente:',value);}}
$('paste-invite').onclick=()=>run(async()=>{const raw=prompt('Cole o link completo de convite ChessKing Live:');if(!raw)return;if(pending||drafts.size||selection)throw Error('Volte ao catálogo e resolva as operações antes de trocar de convite.');const q=ChessLivePlatform.invite(raw),c=resolveProject(q);if(api?.user()&&(cfg.url!==c.url||cfg.key!==c.key))throw Error('Desconecte a identidade atual antes de trocar de projeto.');if(!api?.user())openConfig(c);await join(q.token);});
let invitation=null;
const invitationKey='chessking-live-invitation-v1';
function keepInvite(c,token){try{sessionStorage.setItem(invitationKey,JSON.stringify({url:c.url,key:c.key,token}));}catch{}}
function clearInvite(){invitation=null;$('invite').value='';try{sessionStorage.removeItem(invitationKey);}catch{}}
try{
 const q=new URLSearchParams(location.hash.slice(1)),saved=JSON.parse(sessionStorage.getItem(invitationKey)||'null');
 const incoming=q.has('invite')?{url:q.get('url'),key:q.get('key'),token:q.get('invite')}:saved;
 if(incoming){invitation=incoming.token;const c=resolveProject(incoming);if(!ChessLiveArbitration.validInvite(invitation))throw Error('Convite inválido.');$('url').value=c.url;$('key').value=c.key;$('invite').value=invitation;keepInvite(c,invitation);history.replaceState(null,'',location.pathname+location.search);openConfig(c);}
 else{const c=fixedProject||JSON.parse(localStorage.getItem(configKey));if(c){$('url').value=c.url;$('key').value=c.key;openConfig(c);}}
}catch(e){clearInvite();history.replaceState(null,'',location.pathname+location.search);if(fixedProject)openConfig(fixedProject);notice(e.message||'Convite indisponível.',true);}
let theme;try{theme=localStorage.getItem('chessking-theme');}catch{}theme=theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=theme;$('theme').onclick=()=>{theme=theme==='dark'?'light':'dark';document.documentElement.dataset.theme=theme;try{localStorage.setItem('chessking-theme',theme);}catch{}};
$('config-form').onsubmit=e=>{e.preventDefault();run(async()=>{openConfig({url:$('url').value,key:$('key').value.trim()});try{await api.api('health');notice('Projeto Live conectado.');}catch(e){api=null;throw e;}update();if(api.user())await list();});};
$('login').onsubmit=e=>{e.preventDefault();run(async()=>{await api.signIn($('email').value.trim(),$('password').value);$('password').value='';await list();notice('Conectado.');});};
async function join(token){
 if(pending)throw Error('Resolva a fila antes de aceitar outro convite.');if(!ChessLiveArbitration.validInvite(token))throw Error('Convite inválido.');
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
$('logout').onclick=()=>run(async()=>{if($('meetings-panel').querySelector('[data-meeting-editor]')||$('live-manager-dialog')?.open||$('live-advanced-dialog')?.open)throw Error('Feche o formulário antes de sair.');if(pending&&!confirm('Há operação sem confirmação. Sair mesmo assim?'))return;if(api.user()?.is_anonymous&&!confirm('Desconectar este árbitro deste navegador? O convite já utilizado não poderá ser recuperado em outra identidade. Para voltar depois, use Voltar aos torneios.'))return;closeManagerDialog();ChessLiveAdvanced.close();stopSync();await api.signOut();clearInvite();current=null;selection=null;pending=null;queue=null;drafts.clear();creation=null;importAttempt=null;showArchived=false;$('sessions').replaceChildren();onlineRows=[];onlineError='';onlinePrincipal=null;$('catalog-mode').value='all';await refreshLocal();notice('Sessão encerrada.');});
$('change-project').onclick=()=>run(async()=>{if(api?.user()||pending)throw Error('Saia da sessão antes de trocar o projeto.');stopSync();api=null;current=null;selection=null;invitation=null;clearInvite();try{localStorage.removeItem(configKey);}catch{}notice('Informe o novo projeto.');});
$('back-catalog').onclick=()=>run(async()=>{if(pending||drafts.size||Date.now()<selectHold||editing())throw Error('Salve ou descarte as seleções e resolva a fila antes de voltar.');closeManagerDialog();ChessLiveAdvanced.close();stopSync();current=null;selection=null;queue=null;drafts.clear();await list();});
$('refresh').onclick=()=>run(async()=>{await refreshLocal();if(api?.user())await list();if(selection)await read();notice('Dados atualizados.');});
$('new').onclick=()=>{const c=$('creation-choice');c.hidden=!c.hidden;$('create').hidden=true;};
let creationEditor=null;
$('live-create').onclick=()=>{if(!api?.user()||api.user().is_anonymous){$('live-access').open=true;notice('Entre como organizador para criar um torneio Live.');return;}$('create').hidden=false;$('creation-choice').hidden=true;if(!creationEditor)creationEditor=ChessManagerSettings.mountCreation($('live-create-editor'));};
$('cancel-create').onclick=()=>{$('create').hidden=true;$('creation-choice').hidden=false;};
$('create').onsubmit=e=>{e.preventDefault();run(async()=>{const {kind,settings}=creationEditor.read();const signature=JSON.stringify({kind,settings});if(!creation||creation.signature!==signature)creation={signature,input:{creationId:crypto.randomUUID(),kind,settings}};const res=await api.api('create',{input:creation.input});creation=null;creationEditor=null;$('live-create-editor').replaceChildren();$('create').hidden=true;await list();await open({id:res.id,role:'admin'});notice('Torneio criado.');});};
function catalogCard(r){
 const row=node('div',undefined,'live-row catalog-row'),title=node(r.source==='live'?'button':'a',undefined,'catalog-entry');
 if(r.source==='live'){title.type='button';title.onclick=()=>run(()=>open({id:r.id,role:r.role}));}
 else{title.href=ChessCatalog.localHref(r,native);title.dataset.localEntry='';}
 const caption=node('span',undefined,'catalog-title');caption.append(node('strong',r.name),node('span',({local:'Local',host:'Host',live:'Live'})[r.connection],'catalog-tag tag-'+r.connection));
 title.append(caption,node('small',(r.kind==='team'?'Equipes':'Individual')+(r.state?' · '+r.state:'')+(r.source==='live'?' · '+(r.role==='arbiter'?'Árbitro':'Organizador') : ''),'muted'));
 row.dataset.catalogIndex=r.source+':'+r.id+':'+r.role;row.append(title);
 if(r.source==='live'&&r.role==='admin')row.append(button(r.archived?'Desarquivar':'Arquivar',async()=>{
  if(pending)throw Error('Resolva a fila antes de arquivar.');
  if(!confirm(r.archived?'Retornar aos torneios ativos?':'Arquivar sem excluir? Convites e Display continuam ativos até serem revogados.'))return;
  await api.api('archive',{id:r.id,archived:!r.archived});await list();notice(r.archived?'Torneio desarquivado.':'Torneio arquivado.');
 }));
 if(r.source==='live'&&r.role==='admin'&&r.archived)row.append(button('Excluir definitivamente',async()=>{
  if(current||pending||drafts.size)throw Error('Volte ao catálogo e resolva as operações pendentes antes de excluir.');
  const x=await api.api('read',{id:r.id,role:'admin'});
  if(!confirm('Excluir definitivamente '+r.name+'? Todos os resultados, convites e acessos deste torneio serão removidos. Exporte um backup antes de continuar.'))return;
  if(prompt('Digite o nome exato do torneio para confirmar a exclusão:')!==r.name)return;
  const deleted=await api.api('delete',{id:r.id,revision:x.revision});if(deleted.id!==r.id||deleted.deleted!==true)throw Error('Exclusão não confirmada. Atualize o catálogo.');await list();notice('Torneio excluído definitivamente.');
 }));
 return row;
}
function filterCatalog(){
 const guest=!!api?.user()?.is_anonymous||!!invitation,mode=guest?'live':$('catalog-mode').value,q=$('catalog-search').value,archived=guest?false:showArchived,user=api?.user();
 $('catalog-mode').disabled=guest;$('archive-filter').hidden=guest;
 $('local-status').hidden=guest;$('online-status').textContent=onlineLoading?'Consultando torneios Live…':onlineError?'Live indisponível: '+onlineError:!user?'Entre no Live para incluir seus torneios online.':'';
 const rows=ChessCatalog.merge(guest?[]:localRows,user&&onlinePrincipal===user.id?onlineRows:[]).filter(r=>ChessCatalog.matches(r,q,mode,archived));
 const box=$('sessions');box.replaceChildren(...rows.map(catalogCard));
 if(!rows.length)box.append(node('p',localLoading||onlineLoading?'Carregando torneios…':localError||onlineError?'Nenhum torneio disponível neste momento. Confira a conexão ou os dados locais.':'Nenhum torneio neste filtro.','muted'));
 $('archive-filter').textContent=showArchived?'Mostrar ativos':'Mostrar arquivados';$('archive-filter').setAttribute('aria-pressed',String(showArchived));
}
async function refreshLocal(){
 if(localLoading||api?.user()?.is_anonymous||invitation)return;
 localLoading=true;localError='';$('local-status').textContent='Carregando torneios locais…';
 try{
  if(native){const r=await fetch('/api/v1/catalog/entries',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Catálogo local indisponível.');localRows=ChessCatalog.remote(await r.json(),'host');}
  else localRows=ChessCatalog.local(localStorage.getItem('chessking-v1'),ChessEngine,ChessTeams);
  $('local-status').textContent=native?'Dados no aparelho · SQLite':'Dados neste navegador · offline';
 }catch(e){localRows=[];localError=e.message||'Catálogo local indisponível.';$('local-status').textContent=localError;}
 finally{localLoading=false;filterCatalog();}
}
$('catalog-search').oninput=filterCatalog;$('catalog-mode').onchange=filterCatalog;
async function list(){
 const principal=api.user()?.id,box=$('guest-actions');onlineLoading=true;onlineError='';filterCatalog();
 try{
  const rows=await api.api('list');if(api.user()?.id!==principal)return;
  onlineRows=ChessCatalog.remote(rows,'live');onlinePrincipal=principal;box.replaceChildren();
  if(api.user()?.is_anonymous){const f=node('form',undefined,'settings-group'),[d,i]=input('Código ou token de convite','password');f.append(d,node('button','Aceitar novo convite'));f.onsubmit=e=>{e.preventDefault();run(()=>join(i.value.trim()));};box.append(f);}
  if(invitation)box.append(button('Aceitar convite recebido',()=>join(invitation),'primary'),button('Descartar convite recebido',async()=>{clearInvite();await refreshLocal();await list();}));
 }catch(e){onlineRows=[];onlinePrincipal=null;onlineError=e.message||'Falha de conexão';throw e;}
 finally{onlineLoading=false;filterCatalog();}
}
function reportPage(page,id=null){if(pending||drafts.size||Date.now()<selectHold)throw Error('Salve ou descarte as seleções e operações pendentes antes de abrir relatórios.');const q=new URLSearchParams({live:'1'});if(id){q.set('event',id);if(current?.kind)q.set('kind',current.kind);}location.href=page+'?'+q;}
$('stats-open').onclick=()=>run(()=>reportPage('statistics.html'));
$('meetings-open').onclick=()=>run(async()=>{const v=$('meetings-panel');if(!v.hidden){if(v.querySelector('[data-meeting-editor]')&&!confirm('Descartar edição do evento?'))return;closeMeetings();return;}const principal=api.user()?.id,connected=api;if(!principal||api.user().is_anonymous)throw Error('Entre como organizador.');$('registry-panel').hidden=true;$('registry-panel').replaceChildren();meetingsPrincipal=principal;v.hidden=false;await ChessLiveMeetingsUI.mount(v,{node,button,run,api:connected,active:()=>api===connected&&api.user()?.id===principal&&!v.hidden,open:id=>open({id,role:'admin'})});});
$('registry-open').onclick=()=>run(async()=>{if($('meetings-panel').querySelector('[data-meeting-editor]'))throw Error('Salve ou cancele o evento primeiro.');closeMeetings();const v=$('registry-panel');if(!v.hidden){v.hidden=true;v.replaceChildren();return;}v.hidden=false;const principal=api.user().id,connected=api;await ChessLiveComplement.registryPanel(v,{node,button,run,api:connected,active:()=>api===connected&&api.user()?.id===principal&&!v.hidden});});
$('archive-filter').onclick=()=>{showArchived=!showArchived;filterCatalog();};
$('import-copy').onclick=()=>{if(!busy&&!pending)$('backup-file').click();else notice('Resolva a operação pendente primeiro.',true);};
$('backup-file').onchange=e=>{const file=e.target.files[0];e.target.value='';if(!file)return;run(async()=>{
 if(pending)throw Error('Resolva a fila antes de importar.');
 if(file.size>2*1024*1024)throw Error('Backup acima do limite de 2 MiB do Live.');
 const raw=await file.text();let backup;try{backup=JSON.parse(raw.replace(/^\uFEFF/,''));}catch{throw Error('Backup JSON inválido.');}
 const events=backup?.events,teams=backup?.teamEvents??[];
 if(backup?.format!=='ChessKing'||backup.version!==10||!Array.isArray(events)||!Array.isArray(teams)||events.length+teams.length!==1||backup.meetings?.length)throw Error('Selecione um backup ChessKing v10 de uma única competição.');
 const original=(events.length?events:teams)[0];
 if(!confirm('Importar '+String(original?.name||'torneio')+' como NOVA cópia online? O original não será alterado. Não edite os dois simultaneamente.'))return;
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('');
 const signature=cfg.url+':'+api.user().id+':'+hash;
 if(importAttempt?.signature!==signature)importAttempt={signature,id:crypto.randomUUID()};
 const x=await api.api('import-copy',{input:{creationId:importAttempt.id,backup}});
 showArchived=false;await list();await open({id:x.id,role:'admin'});importAttempt=null;notice('Cópia importada. Convites e Display precisam ser criados novamente.');
 });};
async function open(s){
 if($('meetings-panel').querySelector('[data-meeting-editor]'))throw Error('Salve ou cancele a edição do evento primeiro.');closeMeetings();
 $('registry-panel').hidden=true;$('registry-panel').replaceChildren();
 if(pending)throw Error('Confirme ou descarte a operação pendente antes de trocar de torneio.');
 closeManagerDialog();ChessLiveAdvanced.close();stopSync();current=null;drafts.clear();selectHold=0;selection={id:s.id,role:s.role};tab=s.role==='admin'?'players':'rounds';
 queue=ChessLiveSync.outbox(localStorage,cfg.url+':'+api.user().id+':'+s.id);restorePending();await read();startSync();
}
async function read(background=false){
 const scope=selection;if(!scope)return;
 try{const x=await api.api('read',scope);if(selection!==scope)return;if(x.id!==scope.id||!x.projection)throw Error('Sessão inválida.');
 if(current&&x.revision<current.revision)return;
 const previous=current,changed=!current||current.revision!==x.revision;current=x;
 if(previous&&JSON.stringify(previous.member)!==JSON.stringify(x.member)){drafts.clear();if(tab==='arbitration'&&!['incident','resolveIncident'].some(k=>ChessLiveArbitration.has(x,k)))tab='rounds';render();needsRender=false;return;}
 if(!background||changed){if(background&&(editing()||busy||['invites','display'].includes(tab))){needsRender=true;renderSummary();if(!busy&&tab==='rounds'&&previous)patchRounds(previous);}else{render();needsRender=false;}}
 }catch(e){if(selection===scope&&(e.status===403||e.status===401))loseAccess();throw e;}
}
async function command(cmd,base=renderedRevision){
 if(pending)throw Error('Resolva a operação pendente primeiro.');
 const item={revision:base,operationId:crypto.randomUUID().replaceAll('-',''),command:cmd,queuedAt:Date.now(),action:cmd.type==='result'&&(selection.role==='admin'||cmd.confirm!==true)?'result3':'command'};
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
 if(e.status===401){loseAccess();notice('Acesso indisponível. A tentativa permanece na fila local.',true);return;}
 if(e.status===403){try{await read();}catch{}if(selection!==scope){notice('Acesso indisponível. A tentativa permanece na fila local.',true);return;}}
 notice(e.message+(item.blocked?' Confira o conflito antes de reenviar ou descartar.':' A fila será reenviada automaticamente quando possível.'),true);
 }finally{if(selection===scope){render();needsRender=false;}}
}
function draftKey(round,g){return round+':'+g.game+':'+(g.board??'-');}
function metric(label,value){const d=node('div',undefined,'metric');d.append(node('small',label),node('strong',String(value)));return d;}
function table(headers,rows){const w=node('div',undefined,'table-wrap'),t=node('table'),h=node('thead'),r=node('tr');headers.forEach(x=>r.append(node('th',x)));h.append(r);t.append(h);const b=node('tbody');for(const row of rows){const tr=node('tr');row.forEach(x=>tr.append(node('td',String(x??'—'))));b.append(tr);}t.append(b);w.append(t);return w;}
function input(label,type='text',value=''){const d=node('div',undefined,'field'),l=node('label',label),i=node('input');i.type=type;i.value=value;i.required=true;l.append(i);d.append(l);return [d,i];}
const roundFilters=new Map();
function roundFilterKey(){return cfg.url+':'+selection.id+':'+selection.role;}
function filterRounds(){
 if(!selection||!current||tab!=='rounds')return;const state=roundFilters.get(roundFilterKey())??{query:'',pending:false};
 let visible=0,total=0;for(const card of $('view').querySelectorAll('[data-game]')){const g=current.projection.games.find(g=>draftKey(current.projection.round,g)===card.dataset.game);if(!g)continue;
  
  // Never hide an unconfirmed draft, including one with a conflicting server result.
  card.hidden=!ChessManagerRound.visible(g,{query:state.query,pendingOnly:state.pending,knockout:current.projection.knockout,draft:drafts.has(card.dataset.game)});total++;if(!card.hidden)visible++;
 }const count=$('live-round-count');if(count)count.textContent=visible+' de '+total;
}
function mountRoundFilter(v){
 const key=roundFilterKey(),state=roundFilters.get(key)??{query:'',pending:false};roundFilters.set(key,state);
 const row=node('div',undefined,'manager-search'),search=node('input'),check=node('input'),label=node('label',' Somente pendentes'),count=node('small',undefined,'manager-help');
 search.type='search';search.placeholder='Buscar mesa ou jogador';search.setAttribute('aria-label','Buscar partidas');search.value=state.query;check.type='checkbox';check.checked=state.pending;label.prepend(check);count.id='live-round-count';count.setAttribute('aria-live','polite');
 row.append(search,label,count);v.append(row);
 search.oninput=()=>{state.query=search.value;filterRounds();};check.onchange=()=>{state.pending=check.checked;filterRounds();};
}
function renderGame(g,p,admin,viewRevision){
 const raw=admin&&current.kind==='individual'?current.payload?.events?.[0]?.rounds?.at(-1)?.games?.[g.game]:null;
 const display={...g,...(raw&&!g.black?{byePoints:raw.byePoints,byeKind:raw.byeKind}:{}),stage:raw?.stage};
 const {box:card}=ChessManagerRound.card(document,display,{knockout:p.knockout});card.dataset.game=draftKey(p.round,g);
 if(g.black&&!p.reviewed&&(admin||ChessLiveArbitration.has(current,g.result==null?'result':'correct'))){
  const k=draftKey(p.round,g),d=drafts.get(k);
  const control=ChessManagerRound.resultControl(document,g,{knockout:p.knockout,value:d?.value??(g.result||''),onHold:()=>{heldKey=k;selectHold=Date.now()+60000;},onRelease:()=>{selectHold=0;heldKey=null;},onChange:value=>{if(value&&value!==g.result)drafts.set(k,{value,revision:drafts.get(k)?.revision??viewRevision});else drafts.delete(k);filterRounds();},onSave:value=>{if(g.result&&!confirm('Corrigir o resultado confirmado?'))return;return run(()=>command({type:'result',round:p.round,game:g.game,...(g.board!==undefined?{board:g.board}:{}),result:value,...(g.result?{confirm:true}:{})},drafts.get(k)?.revision??viewRevision));}});
  card.append(control.row);if(d&&d.revision!==viewRevision)card.append(button('Limpar seleção',()=>{drafts.delete(k);render();}));
 }
 if(admin&&raw&&!p.reviewed){
  const t=current.payload.events[0],scope=selection;
  const ready=()=>{if(drafts.size||pending)throw Error('Salve ou descarte as seleções e resolva a fila antes de modificar a mesa.');if(selection!==scope||current.revision!==viewRevision)throw Error('A rodada mudou. Atualize antes de continuar.');};
  ChessManagerRound.boardActions(card,g,{canClear:true,canSwap:t.format==='swiss',canBye:t.format==='swiss',clear:()=>run(()=>{ready();if(confirm('Apagar o resultado desta mesa?'))return command({type:'clearResult',round:p.round,game:g.game,confirm:true},viewRevision);}),swap:()=>run(()=>{ready();if(confirm('Inverter cores desta mesa? Confira o equilíbrio.'))return command({type:'swapColors',round:p.round,game:g.game},viewRevision);}),bye:()=>run(()=>{ready();managerDialog('Pontos da folga — '+g.white,'Salvar',body=>ChessManagerRound.mountBye(body,raw.byePoints),f=>({type:'editBye',round:p.round,game:g.game,points:Number(f.get('points'))}),scope,viewRevision);})});
 }
 if((admin||ChessLiveArbitration.has(current,'advance')&&(!g.advance||ChessLiveArbitration.has(current,'correct')))&&!p.reviewed&&g.advanceChoices?.length){for(const a of g.advanceChoices)card.append(button('Avança: '+a.name,()=>{if(g.advance&&!confirm('Alterar a decisão de avanço?'))return;return command({type:'advance',round:p.round,game:g.game,advance:a.id,confirm:!!g.advance},viewRevision);}));}
 return card;
}
function fullTournament(){return selection?.role==='admin'?(current.kind==='team'?current.payload?.teamEvents?.[0]:current.payload?.events?.[0]):null;}
function renderSummary(){if(!current)return;const p=current.projection,t=fullTournament();$('revision').textContent=p.format+' · '+(p.finished?'Torneio concluído':p.round?'Em andamento':'Inscrições abertas')+' · Revisão '+current.revision;
 const cards=t?ChessManagerView.cards(ChessManagerView.metrics(t,current.kind),current.kind):[['Rodada',p.round],['Resultados',p.games.filter(g=>g.result).length+' / '+p.games.length],['Situação',p.finished?'Concluído':p.round?'Em andamento':'Inscrições abertas']];$('metrics').replaceChildren(...cards.map(([l,v])=>metric(l,v)));}
function patchRounds(previous){
 const p=current.projection,old=previous.projection,admin=selection.role==='admin';
 // Do not move or remove an active native selector; show other confirmed boards immediately.
 if(p.round!==old.round||p.reviewed!==old.reviewed||p.finished!==old.finished||p.games.length!==old.games.length)return;
 const cards=new Map([...$('view').querySelectorAll('[data-game]')].map(c=>[c.dataset.game,c]));
 for(const g of p.games){const k=draftKey(p.round,g),card=cards.get(k);if(!card)continue;
  const prior=old.games.find(x=>draftKey(old.round,x)===k);
  if(JSON.stringify(prior)===JSON.stringify(g))continue;
  if(card.contains(document.activeElement)||(heldKey===k&&Date.now()<selectHold)){
   const label=card.querySelector('[data-confirmed]');if(label)label.textContent=ChessManagerRound.resultLabel(g,p.knockout);
   continue;
  }
  card.replaceWith(renderGame(g,p,admin,current.revision));
 }
 filterRounds();
}
const liveRosterQueries=new Map();
function closeManagerDialog(){$('live-manager-dialog')?.remove();}
function managerDialog(title,submit,build,save,scope=selection,base=current?.revision,localOnly=false){
 closeManagerDialog();const d=node('dialog',undefined,'live-advanced-dialog');d.id='live-manager-dialog';
 const f=node('form'),content=node('div'),error=node('p','','notice warn'),bar=node('div',undefined,'live-actions');error.hidden=true;error.setAttribute('role','alert');
 const close=node('button',save?'Cancelar':'Fechar');close.type='button';close.onclick=()=>d.close();
 if(save){const ok=node('button',submit,'primary');ok.type='submit';bar.append(ok);
  f.onsubmit=async e=>{e.preventDefault();if(busy)return;error.hidden=true;
   try{if(selection!==scope||current?.revision!==base)throw Error('O torneio mudou enquanto você editava. Feche e abra o formulário novamente.');
    if(pending||drafts.size)throw Error('Resolva a fila ou as seleções pendentes primeiro.');
    if(localOnly){save(new FormData(f));if(d.open)d.close();render();return;}
    const cmd=save(new FormData(f));if(!cmd)return;
    busy=true;ok.disabled=true;await command(cmd,base);if(d.open)d.close();
   }catch(e){error.textContent=e.message;error.hidden=false;}finally{busy=false;ok.disabled=false;update();}
  };
 }else f.onsubmit=e=>e.preventDefault();
 bar.append(close);f.append(node('h2',title),content,error,bar);d.append(f);document.body.append(d);
 d.onclose=()=>{d.remove();if(needsRender&&!editing()&&!busy&&current){render();needsRender=false;}};
 try{build(content);d.showModal();}catch(e){d.remove();throw e;}
}
function interfaceOptions(){
 if(selection?.role!=='admin')return;
 managerDialog('Preferências de interface','Aplicar',el=>{
  el.append(node('p','A aparência não altera os dados do torneio. As abas essenciais, ajustes e colaboração continuam disponíveis.','muted'));
  const choices=node('div',undefined,'manager-checks'),extras=node('div',undefined,'manager-checks'),all=[];
  for(const [value,label] of [['simple','Modo Simples (padrão)'],['advanced','Modo Avançado']]){const l=node('label'),c=node('input');c.type='radio';c.name='uiMode';c.value=value;c.checked=interfacePrefs.mode===value;l.append(c,document.createTextNode(label));choices.append(l);all.push(c);}
  for(const [value,label] of Object.entries(LIVE_EXTRAS)){const l=node('label'),c=node('input');c.type='checkbox';c.name='extra';c.value=value;c.checked=interfacePrefs.extras.includes(value);l.append(c,document.createTextNode(label));extras.append(l);all.push(c);}
  const reset=node('button','Restaurar padrão');reset.type='button';reset.onclick=()=>all.forEach(c=>c.checked=c.value==='simple');
  el.append(choices,node('h3','Personalizar o Modo Simples'),extras,reset);
 },f=>{
  interfacePrefs=ChessInterface.normalize({mode:f.get('uiMode'),extras:[...interfacePrefs.extras.filter(k=>!Object.hasOwn(LIVE_EXTRAS,k)),...f.getAll('extra')]});
  try{localStorage.setItem(PREF_KEY,JSON.stringify(interfacePrefs));}catch{notice('Preferência aplicada nesta sessão, mas não foi possível gravá-la.',true);}
  if(Object.hasOwn(LIVE_EXTRAS,tab)&&!ChessInterface.visible(interfacePrefs,tab))tab='players';
 },selection,current.revision,true);
}
$('interface-mode').onclick=()=>run(interfaceOptions);
function renderParticipants(v,s,base){
 if(s.kind==='team'){renderTeamParticipants(v,s,base);return;}
 const t=s.payload.events[0],scope=selection,locked=!!t.rounds.length;
 const enrollmentAllowed=ChessTournament.canEnroll(t),canActive=ChessTournament.canSetActive(t),canBye=!ChessEngine.fixed(t)&&enrollmentAllowed;
 const guarded=cmd=>{if(selection!==scope||current?.revision!==base)throw Error('O torneio foi atualizado. Confira a revisão atual.');if(drafts.size)throw Error('Salve ou descarte as seleções pendentes.');return command(cmd,base);};
 const head=node('div',undefined,'section-head'),title=node('div'),toolbar=node('div',undefined,'live-actions');
 title.append(node('h2','Participantes'),node('p',locked?(enrollmentAllowed?'Inscrições tardias abertas para a próxima rodada. Elo inicial bloqueado.':'Inscrições fechadas. Elo inicial bloqueado.'):'Cadastre individualmente ou importe uma lista.','muted'));
 head.append(title,toolbar);v.append(head);
 function edit(p){managerDialog(p?'Editar jogador':'Adicionar jogador',p?'Salvar':'Adicionar',el=>ChessManagerEditor.mountPlayer(el,p,{lockElo:!!p&&locked,late:!p&&locked}),f=>({type:p?'editPlayer':'addPlayer',...(p?{id:p.id}:{}),player:ChessManagerEditor.readPlayer(f)}),scope,base);}
 function bulk(){managerDialog('Inscrição em lote','Adicionar todos',el=>ChessManagerEditor.mountBulk(el,{existing:t.players.length,late:locked}),f=>{const {list,columns}=ChessManagerEditor.readBulk(f,t.players.length);return {type:'enroll',list,columns};},scope,base);}
 const add=button(locked?'+ Inscrição tardia':'+ Jogador',()=>edit(null),'primary'),batch=button('Inscrição em lote',bulk);add.disabled=batch.disabled=!enrollmentAllowed;toolbar.append(add,batch);
 const regBox=node('div');v.append(regBox);const linked=new Set(t.players.map(x=>x.registryId).filter(Boolean));
 async function choose(player=null){
  const x=await api.api('registry',{mode:'list'});if(selection!==scope||tab!=='players')return;if(current.revision!==base)throw Error('Competição atualizada; abra novamente a seleção.');
  regBox.className='settings-group';regBox.replaceChildren(node('h3',player?'Vincular cadastro · '+player.name:'Inscrever do cadastro permanente'));
  const search=node('input');search.type='search';search.placeholder='Filtrar nomes';search.setAttribute('aria-label','Filtrar nomes do cadastro');const pick=node('select');pick.setAttribute('aria-label','Cadastro');const available=x.items.filter(p=>!p.archived&&(!linked.has(p.id)||p.id===player?.registryId));
  function fill(){pick.replaceChildren();for(const p of available.filter(p=>ChessManagerEditor.matches(p,search.value)).slice(0,150)){const o=node('option',p.name+' · '+(p.club||'Sem clube')+' · '+(p.baseElo??'Sem Elo'));o.value=p.id;pick.append(o);}}search.oninput=fill;fill();
  regBox.append(search,pick,button(player?'Confirmar vínculo':'Inscrever',()=>{const p=available.find(x=>x.id===pick.value);if(!p)throw Error('Selecione um cadastro disponível.');if(player&&!confirm('Vincular sem alterar os resultados ou o Elo inicial?'))return;return guarded({type:player?'linkRegistry':'enrollRegistry',registryId:p.id,registryVersion:p.version,...(player?{id:player.id,confirm:true}:{})});},'primary'));
  if(player?.registryId)regBox.append(button('Remover vínculo',()=>{if(confirm('Desvincular sem alterar o histórico da competição?'))return guarded({type:'linkRegistry',id:player.id,registryId:null,confirm:true});}));
  regBox.append(button('Fechar',()=>{regBox.replaceChildren();regBox.className='';}));
 }
 if(enrollmentAllowed)toolbar.append(button('Inscrever do cadastro permanente',()=>choose()));
 function availability(p=null){
  const controls=[];
  managerDialog(p?'Folga solicitada — '+p.name:'Disponibilidade da próxima rodada','Salvar',el=>{
   el.append(node('p','Rodada '+(t.rounds.length+1)+'. As folgas valem apenas para a próxima rodada.','muted'));
   for(const player of p?[p]:t.players){const l=node('label',player.name,'manager-field'),sel=node('select');
    const opts=[['active','Ativo · jogar'],...(!p?[['inactive','Inativo']]:[]),['bye0','Folga · 0 pt'],['bye0.5','Folga · ½ pt'],['bye1','Folga · 1 pt']];
    for(const [value,text] of opts){const o=node('option',text);o.value=value;sel.append(o);}sel.value=player.active===false?'inactive':ChessEngine.validBye(player.nextBye)?'bye'+player.nextBye:'active';l.append(sel);el.append(l);controls.push({player,sel});}
  },()=>({type:'availability',players:controls.map(({player,sel})=>({id:player.id,active:sel.value!=='inactive',points:sel.value.startsWith('bye')?Number(sel.value.slice(3)):null}))}),scope,base);
 }
 if(!ChessEngine.fixed(t)){const b=button('Folgas da próxima rodada',()=>availability());b.disabled=!canBye||!t.players.length;toolbar.append(b);}
 const roster=node('div');v.append(roster);const key=cfg.url+':'+scope.id;
 ChessManagerEditor.mountRoster(roster,t.players,{query:liveRosterQueries.get(key)||'',onQuery:q=>liveRosterQueries.set(key,q),profile:p=>run(()=>managerDialog(p.name,'',el=>ChessManagerEditor.mountProfile(el,t,p.id),null,scope,base)),actions:p=>[
  {label:'Editar',run:()=>run(()=>edit(p))},
  {label:p.registryId?'Alterar vínculo':'Vincular cadastro',run:()=>run(()=>choose(p))},
  {label:p.active===false?'Ativar':'Pausar',disabled:!canActive,run:()=>run(()=>guarded({type:'playerActive',id:p.id,active:p.active===false}))},
  ...(!ChessEngine.fixed(t)&&p.active!==false?[{label:ChessEngine.validBye(p.nextBye)?'Editar folga':'Folga próxima',disabled:!canBye,run:()=>run(()=>availability(p))}]:[]),
  ...(!locked?[{label:'Excluir',danger:true,run:()=>run(()=>{if(confirm('Excluir '+p.name+'?'))return guarded({type:'removePlayer',id:p.id});})}]:[])
 ]});
}
const liveTeamQueries=new Map();
function renderTeamParticipants(v,s,base){
 const t=s.payload.teamEvents[0],locked=!!t.rounds.length,scope=selection,key=cfg.url+':'+scope.id;
 v.append(node('h2','Equipes'));
 function edit(record){let ctrl;managerDialog(record?'Editar equipe':'Nova equipe','Salvar equipe',body=>{ctrl=ChessManagerSettings.mountTeam(body,record,t.boards);},()=>({type:record?'editTeam':'addTeam',...(record?{id:record.id}:{}),team:ctrl.read()}),scope,base);}
 const add=button('+ Equipe',()=>edit(null));add.disabled=locked||t.teams.length>=64;v.append(add);
 if(locked)v.append(node('p','Composição protegida após a primeira rodada. Altere a escalação antes de registrar resultados.','muted'));
 ChessManagerSettings.mountTeams(v,t.teams,t.boards,{query:liveTeamQueries.get(key)||'',onQuery:q=>liveTeamQueries.set(key,q),edit:locked?undefined:record=>run(()=>edit(record)),remove:locked?undefined:record=>run(()=>{if(selection!==scope||current?.revision!==base||pending||drafts.size)throw Error('Atualize os dados e resolva a fila antes de excluir.');if(confirm('Excluir '+record.name+'?'))return command({type:'removeTeam',id:record.id},base);})});
}

function render(){
 if(!current)return;selectHold=0;heldKey=null;renderedRevision=current.revision;const viewRevision=renderedRevision,p=current.projection,admin=selection.role==='admin',v=$('view');$('role').textContent=admin?'ORGANIZADOR · LIVE':'ÁRBITRO · LIVE';$('tname').textContent=p.name;renderSummary();$('interface-mode').hidden=!admin;$('interface-mode').textContent=(interfacePrefs.mode==='advanced'?'Modo Avançado':'Modo Simples')+' ▾';document.documentElement.dataset.interface=interfacePrefs.mode;
 for(const b of $('tabs').querySelectorAll('button')){if(b.dataset.tab==='players')b.textContent=current.kind==='team'?'Equipes':'Jogadores';b.hidden=(!admin&&['players','invites','display','data','settings','history','awards'].includes(b.dataset.tab))||(b.dataset.tab==='awards'&&current.kind!=='individual')||(b.dataset.tab==='arbitration'&&!admin&&!['incident','resolveIncident'].some(k=>ChessLiveArbitration.has(current,k)))||(b.dataset.tab==='arbitration'&&current.kind!=='individual'&&!admin)||(admin&&Object.hasOwn(LIVE_EXTRAS,b.dataset.tab)&&!ChessInterface.visible(interfacePrefs,b.dataset.tab));b.classList.toggle('active',b.dataset.tab===tab);}
 v.replaceChildren();if(pending){const box=node('div',undefined,'notice warn');box.append(node('p',pending.blocked?'Operação exige conferência: '+(pending.error||'Conflito'):'Operação salva na fila local. Reenvio seguro com o mesmo identificador.'),button('Reenviar mesma operação',sendPending,'primary'),button('Descartar e atualizar',async()=>{if(confirm('Descartar a tentativa local? Uma operação já confirmada não será desfeita.')){queue.remove(pending.operationId);restorePending();await read();}}));v.append(box);}
 const scope=selection, snapshot=current, has=key=>admin||ChessLiveArbitration.has(snapshot,key);
 const advanced=(target,which)=>ChessLiveAdvanced.mount(target,snapshot,which,{node,button,table,send:async cmd=>{
  if(selection!==scope||current?.revision!==viewRevision)throw Error('O torneio mudou enquanto você editava. Feche e abra novamente para conferir a revisão atual.');
  if(pending)throw Error('Resolva a fila antes de alterar a competição.');
  if(drafts.size||Date.now()<selectHold)throw Error('Salve ou descarte as seleções de resultados antes de alterar a competição.');
  const wasBusy=busy;busy=true;try{await command(cmd,viewRevision);}finally{busy=wasBusy;update();}
 }});
 if(admin&&tab==='awards'&&current.kind==='individual'){const t=current.payload.events[0],key='live-awards:'+t.id;ChessManagerReports.mountAwards(v,ChessManagerReports.awardModel(t),{key,onConfigure:()=>run(()=>{let read;managerDialog('Grupos de premiação','Salvar',body=>{read=ChessManagerReports.mountAwardEditor(body,{groups:ChessCategories.groups(t),exclusive:t.exclusiveAwards,players:t.players});},()=>({type:'awardSettings',...read()}),scope,viewRevision);}),onColumns:()=>run(()=>{let read;managerDialog('Colunas dos relatórios','Salvar',body=>{read=ChessManagerReports.mountColumns(body,ChessCategories.columns(t));},()=>({type:'reportSettings',columns:read()}),scope,viewRevision);}),onCsv:rows=>run(()=>ChessDownload.save(ChessInterface.csv(rows),'ChessKing-premiacao.csv','text/csv')),onPrint:()=>ChessDownload.print(),profile:p=>run(()=>managerDialog(p.values[1],'',body=>ChessManagerEditor.mountProfile(body,t,p.id),null,scope,viewRevision))});
 }else if(admin&&['settings','history'].includes(tab)){advanced(v,tab);
 }else if(tab==='players'&&admin){
  renderParticipants(v,current,viewRevision);
 }else if(tab==='rounds'){v.append(node('h2','Rodada '+p.round));if(p.finished&&p.exhausted)v.append(node('p','Torneio concluído: todos os confrontos sem repetição foram realizados.','muted'));if(!admin&&current.member){const m=current.member;v.append(node('p',m.name+' · '+(m.firstTable==null?'Todas as mesas':'Mesas '+m.firstTable+'–'+m.lastTable)+' · '+m.permissions.map(k=>ChessLiveArbitration.labels[k]).join(', '),'muted'));}if(admin||['generate','review','reopen'].some(has)){const actions=node('div',undefined,'live-actions');if(!p.finished&&has('generate')){const t=fullTournament(),individual=current.kind==='individual',partial=!admin&&current.member?.firstTable!=null,blocked=ChessManagerRound.generationBlock({finished:p.finished,enough:!t||(individual?t.players.filter(g=>g.active!==false).length>=2:t.teams.length>=2),complete:!p.round||partial||!p.games.some(g=>ChessManagerRound.pending(g,p.knockout)),reviewRequired:!!(t&&individual&&t.arbitration?.required&&t.rounds.some(r=>!ChessArbitration.reviewed(t,r)))});const gen=button('Gerar próxima rodada',()=>{if(drafts.size)throw Error('Salve ou descarte as seleções antes de gerar.');return command({type:'generate'},viewRevision);},'primary');gen.disabled=!!blocked;actions.append(gen);if(blocked)actions.append(node('p',blocked,'muted'));}if(current.kind==='individual'&&p.round&&has(p.reviewed?'reopen':'review'))actions.append(button(p.reviewed?'Reabrir rodada':'Conferir rodada',()=>{if(drafts.size)throw Error('Salve ou descarte as seleções antes de conferir.');const partial=!admin&&current.member?.firstTable!=null;const canReview=!p.reviewed&&(partial||p.games.length>0&&!p.games.some(g=>ChessManagerRound.pending(g,p.knockout)));managerDialog('Resultados — rodada '+p.round,p.reviewed?'Reabrir rodada':'Confirmar rodada',body=>ChessManagerRound.mountReview(body,p.games,{knockout:p.knockout,reviewed:p.reviewed,allowReview:canReview,allowReopen:p.reviewed,partial}),p.reviewed||canReview?f=>{if(p.reviewed){const reason=String(f.get('reason')||'').trim();if(!reason)throw Error('Informe o motivo da reabertura.');return {type:'reopen',round:p.round,reason};}if(!f.has('checked'))throw Error('Confirme a conferência.');return {type:'review',round:p.round};}:null,scope,viewRevision);}));v.append(actions);}
 if(drafts.size)v.append(button('Descartar seleções não salvas',()=>{if(confirm('Descartar todas as seleções locais de resultados?')){drafts.clear();render();}}));
 if(p.games.length){mountRoundFilter(v);for(const g of p.games)v.append(renderGame(g,p,admin,viewRevision));filterRounds();}else v.append(node('p','Nenhuma rodada gerada.','muted'));
 if(admin){const tools=node('div',undefined,'settings-group');tools.append(node('h3','Gerenciar rodadas'));advanced(tools,'rounds');v.append(tools);}
 }else if(tab==='rank'){const t=fullTournament();v.append(node('h2','Classificação'));if(t){const tools=node('div',undefined,'toolbar'),body=node('div'),kind=current.kind,key='live:'+t.id;tools.append(button('CSV',()=>ChessDownload.save(ChessInterface.csv(ChessManagerView.ranking(t,kind)),'ChessKing-classificacao.csv','text/csv')),button('Imprimir / PDF',()=>ChessDownload.print()));if(kind==='individual')tools.append(button('Quadro visual',()=>managerDialog(ChessEngine.knockout(t)?'Chave visual do torneio':'Quadro visual do torneio','',el=>ChessManagerReports.mountBoard(el,t,{save:async(snap,ext)=>ChessDownload.save(ext==='png'?await ChessDownload.png(snap):snap.svg,'ChessKing-quadro-R'+snap.from+'-R'+snap.to+'.'+ext,ext==='png'?'image/png':'image/svg+xml'),onError:msg=>notice(msg,true)}),null,scope,viewRevision)),button('Tabela cruzada',()=>managerDialog('Tabela cruzada','',el=>{el.append(button('CSV',()=>ChessDownload.save(ChessInterface.csv(ChessInterface.crossRows(t,ChessEngine)),'ChessKing-cruzada.csv','text/csv')));ChessManagerReports.mountCross(el,t,{key:key+':cross'});},null,scope,viewRevision)));else tools.append(button('Classificação individual e por tabuleiro',()=>managerDialog('Classificação individual e por tabuleiro','',el=>{el.append(button('CSV individual',()=>ChessDownload.save(ChessInterface.csv(ChessTeams.individualRows(t)),'ChessKing-individual.csv','text/csv')));ChessManagerReports.mountIndividuals(el,t,{key:key+':boards'});},null,scope,viewRevision)));v.append(tools,body);ChessManagerReports.mountRanking(body,ChessManagerReports.ranking(t,kind),{key,profile:kind==='individual'?p=>run(()=>managerDialog(p.values[1],'',el=>ChessManagerEditor.mountProfile(el,t,p.id),null,scope,viewRevision)):null});}else{const rows=ChessManagerView.publicRanking(p,current.kind);v.append(table(rows[0],rows.slice(1)));}}else if(tab==='arbitration'&&(admin||has('incident')||has('resolveIncident'))){
 v.append(node('h2','Arbitragem'));
 if(current.kind==='individual'){
  const incidentList=admin?current.payload.events[0].arbitration?.incidents??[]:current.incidents??[];
  if(has('incident')){
   const f=node('form',undefined,'settings-group'),cat=node('select'),round=node('select'),desc=node('textarea');
   for(const [key,name] of Object.entries(ChessArbitration.TYPES)){const o=node('option',name);o.value=key;cat.append(o);}
   const none=node('option','Sem rodada específica');none.value='';round.append(none);
   for(let i=1;i<=p.round;i++){const o=node('option','Rodada '+i);o.value=i;round.append(o);}
   round.value=p.round||'';desc.required=true;desc.maxLength=1000;desc.placeholder='Descrição da ocorrência';desc.setAttribute('aria-label','Descrição');
   f.append(node('h3','Registrar ocorrência'),cat,round,desc,node('button','Registrar','primary'));
   f.onsubmit=e=>{e.preventDefault();run(()=>command({type:'incident',category:cat.value,round:round.value?Number(round.value):null,description:desc.value},viewRevision));};v.append(f);
  }
  v.append(node('h3','Ocorrências'));
  if(!incidentList.length)v.append(node('p','Nenhuma ocorrência registrada.','muted'));
  for(const i of [...incidentList].reverse()){
   const box=node('div',undefined,'settings-group');box.append(node('strong',(ChessArbitration.TYPES[i.type]||i.type)+' · '+(i.status==='open'?'Aberta':'Resolvida')),node('p',i.description),node('p',(i.round?'Rodada '+i.round+' · ':'')+i.operator+' · '+new Date(i.at).toLocaleString('pt-BR'),'muted'));
   if(i.resolution)box.append(node('p','Decisão: '+i.resolution));
   if(has('resolveIncident'))box.append(button(i.status==='open'?'Resolver':'Reabrir',()=>{const resolution=prompt(i.status==='open'?'Decisão:':'Motivo da reabertura:');if(!resolution?.trim())return;if(resolution.trim().length>1000)throw Error('Informe uma decisão de até 1.000 caracteres.');return command({type:'resolveIncident',id:i.id,resolution:resolution.trim(),reopen:i.status==='closed'},viewRevision);}));
   v.append(box);
  }
 }
 if(admin){const box=node('div',undefined,'settings-group');box.append(node('h3','Auditoria do Live'),node('p','Últimas 200 operações e alterações de acesso.','muted'));const logs=node('div');box.append(button('Consultar auditoria',async()=>{const x=await api.api('audit',{id:scope.id});if(selection!==scope||tab!=='arbitration')return;logs.replaceChildren(table(['Data','Ator','Ação','Revisão','Detalhe'],x.items.map(i=>[new Date(i.at).toLocaleString('pt-BR'),i.actor,i.action,i.revision,JSON.stringify(i.detail)])));}),logs);v.append(box);}
 }else if(tab==='invites'&&admin){
 v.append(node('h2','Árbitros'),node('p','Convites de uso único: link por 24 horas, código por 15 minutos.','muted'));
 const f=node('form'),[d,n]=input('Nome do árbitro'),editor=ChessLiveArbitration.permissions(node,current.kind);n.maxLength=80;f.append(d,editor.box,node('button','Criar convite','primary'));const out=node('div'),listBox=node('div');v.append(f,out,listBox);
 async function refreshInvites(){const x=await api.api('invites',{id:scope.id,mode:'list'});if(selection!==scope||tab!=='invites')return;listBox.replaceChildren();for(const i of x.items){
  const row=node('div',undefined,'settings-group');row.append(node('strong',i.name+' · '+(i.revoked?'Revogado':i.redeemed?'Aceito':new Date(i.expiresAt)<new Date()?'Expirado':'Pendente')),node('p',(i.firstTable==null?'Todas as mesas':'Mesas '+i.firstTable+'–'+i.lastTable)+' · '+(i.permissions.map(k=>ChessLiveArbitration.labels[k]).join(', ')||'Somente leitura'),'muted'));
  if(!i.revoked){
   const bar=node('div',undefined,'live-actions'),editBox=node('div');bar.append(button('Editar privilégios',()=>{editBox.replaceChildren();const ed=ChessLiveArbitration.permissions(node,current.kind,i);editBox.append(ed.box,button('Salvar privilégios',async()=>{await api.api('invites',{id:scope.id,mode:'edit',inviteId:i.id,version:i.version,...ed.read()});await refreshInvites();notice('Privilégios atualizados.');},'primary'),button('Cancelar',()=>editBox.replaceChildren()));}),button('Revogar',async()=>{if(confirm('Revogar este acesso?')){await api.api('invites',{id:scope.id,mode:'revoke',inviteId:i.id});await refreshInvites();}}));row.append(bar,editBox);
  }listBox.append(row);
 }}
 f.onsubmit=e=>{e.preventDefault();run(async()=>{const x=await api.api('invites',{id:scope.id,mode:'create',name:n.value,...editor.read(),base:ChessLivePlatform.shareBase(location,'live.html')});if(selection!==scope||tab!=='invites')return;
  const field=node('input',undefined,'live-invite'),code=node('input',undefined,'live-invite');field.type=code.type='password';field.readOnly=code.readOnly=true;field.value=x.link;code.value=x.code;field.setAttribute('aria-label','Link de convite');code.setAttribute('aria-label','Código curto');const qr=ChessLiveArbitration.qr(node,x.matrix);
  out.replaceChildren(node('p','Guarde agora: link e código não são recuperáveis. O destinatário que usar apenas o código deve estar configurado no mesmo projeto Supabase.'),node('label','Link de convite'),field,node('label','Código CK (15 minutos)'),code,button('Mostrar / ocultar',()=>{const show=field.type==='password';field.type=code.type=show?'text':'password';qr.hidden=!show;}),button('Copiar link',async()=>{await copyText(field.value,'Convite copiado.');}),button('Copiar código',async()=>{await copyText(code.value,'Código copiado.');}),qr);n.value='';await refreshInvites();
 });};v.append(button('Atualizar convites',refreshInvites));refreshInvites().catch(e=>notice(e.message,true));
 }else if(tab==='data'&&admin){
  v.append(node('h2','Dados e backups'),node('p','Exporte a competição confirmada em JSON para recuperar no Local, Host ou Live. Convites, senhas e permissões não fazem parte do arquivo.','muted'));
  async function snapshot(){if(pending)throw Error('Resolva a fila antes de exportar.');const scope=selection,x=await api.api('read',scope);if(x.id!==scope.id||!x.payload||!x.projection)throw Error('Backup indisponível.');return x;}
  const stem=x=>'ChessKing-'+String(x.projection.name).replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,70)+'-r'+x.revision;
  const csv=ChessInterface.csv;
  v.append(button('Baixar backup JSON',async()=>{const x=await snapshot();await ChessDownload.save(JSON.stringify({...x.payload,exportedAt:new Date().toISOString()}),stem(x)+'.json','application/json');notice('Backup da revisão '+x.revision+' preparado.');},'primary'));
  v.append(button('Classificação completa CSV',async()=>{const x=await snapshot(),team=x.kind==='team',t=team?x.payload.teamEvents[0]:x.payload.events[0];await ChessDownload.save(csv(team?ChessTeams.rankingRows(t):ChessTournament.rankingRows(t)),stem(x)+'-classificacao.csv','text/csv');}));
  v.append(button('Todas as rodadas CSV',async()=>{const x=await snapshot(),team=x.kind==='team',t=team?x.payload.teamEvents[0]:x.payload.events[0],rows=[['Rodada','Mesa','Brancas','Pretas','Resultado']];if(!team){for(const r of t.rounds)for(const row of ChessTournament.roundRows(t,r.no).slice(1))rows.push([r.no,row[0],row[1],row[4],row[7]]);}else{for(const r of t.rounds){let i=0;for(const m of r.matches){if(!m.b){rows.push([r.no,'Folga',ChessTeams.team(t,m.a).name,'','BYE']);continue;}const a=ChessTeams.team(t,m.a),b=ChessTeams.team(t,m.b);for(const g of m.boards){const w=(g.aWhite?a:b).members.find(p=>p.id===(g.aWhite?g.a:g.b)),z=(g.aWhite?b:a).members.find(p=>p.id===(g.aWhite?g.b:g.a));rows.push([r.no,++i,w.name,z.name,g.result??'Pendente']);}}}}await ChessDownload.save(csv(rows),stem(x)+'-rodadas.csv','text/csv');}));
  v.append(button('Documentos e certificados',()=>reportPage('documents.html',scope.id)),button('Estatísticas desta competição',()=>reportPage('statistics.html',scope.id)));
  if(current.kind==='team')v.append(button('Classificação individual por tabuleiro CSV',async()=>{const x=await snapshot();await ChessDownload.save(csv(ChessTeams.individualRows(x.payload.teamEvents[0])),stem(x)+'-individual.csv','text/csv');}));
  if(current.kind==='individual'){
   v.append(button('Premiação completa CSV',async()=>{const x=await snapshot();await ChessDownload.save(csv(ChessManagerReports.awardRows(ChessManagerReports.awardModel(x.payload.events[0]))),stem(x)+'-premiacao.csv','text/csv');}));
   const t=current.payload.events[0];
   v.append(button('Tabela cruzada CSV',async()=>{const x=await snapshot();await ChessDownload.save(csv(ChessInterface.crossRows(x.payload.events[0],ChessEngine)),stem(x)+'-cruzada.csv','text/csv');}),button('Participantes CSV',async()=>{const x=await snapshot();await ChessDownload.save(csv(ChessTournament.rosterRows(x.payload.events[0])),stem(x)+'-participantes.csv','text/csv');}));
   const box=node('div',undefined,'settings-group'),fields={};box.append(node('h3','Intercâmbio TRF'),node('p','Intercâmbio não homologado para rating oficial. Use JSON para restauração completa.','muted'));
   for(const [k,label] of [['city','Cidade'],['federation','Federação (BRA)'],['start','Data inicial'],['end','Data final'],['arbiter','Árbitro'],['time','Ritmo de jogo']]){const [d,i]=input(label,['start','end'].includes(k)?'date':'text',t.exchange?.[k]??'');i.required=false;i.maxLength=k==='federation'?3:100;fields[k]=i;box.append(d);}
   box.append(button('Salvar metadados',()=>command({type:'exchangeSettings',metadata:ChessExchange.metadata(Object.fromEntries(Object.entries(fields).map(([k,i])=>[k,i.value])))},viewRevision),'primary'));
   const rating=node('input');rating.type='checkbox';const l=node('label',undefined,'live-permission');l.append(rating,node('span','Incluir Elo local (não verificado pela FIDE)'));box.append(l);
   for(const version of ['16','26'])box.append(button('Exportar TRF'+version,async()=>{const x=await snapshot(),out=ChessExchange.exportTRF(x.payload.events[0],{version,localRating:rating.checked});if(out.warnings.length&&!confirm(out.warnings.join('\n')+'\nContinuar?'))return;await ChessDownload.save(out.data,stem(x)+'-TRF'+version+'.txt','text/plain');}));
   v.append(box);
  }
  v.append(button('Verificar conexão Live',async()=>{const x=await api.api('health');notice('Serviço acessível · protocolo '+x.protocol+' · schema '+x.schema+'.');}));
  v.append(node('p','Para recuperar, use Importar backup como cópia no catálogo. Para organizar, arquive pela lista de torneios. A exclusão definitiva só fica disponível nos arquivados; guarde um backup antes.','muted'));
 }else if(tab==='display'&&admin){
 const scope=selection;
 v.append(node('h2','ChessKing Display'),node('p','Compartilhe nomes, mesas, resultados e classificação com espectadores, sem conta e sem permissão de edição. O link vale por 7 dias e pode ser revogado a qualquer momento.','muted'));
 const state=node('p','Consultando…','muted'),out=node('div'),actions=node('div',undefined,'live-actions');v.append(state,actions,out);
 async function status(){const x=await api.api('display-manage',{...scope,mode:'status'});if(selection!==scope||tab!=='display')return;state.textContent=x.enabled?'Compartilhamento ativo até '+new Date(x.expiresAt).toLocaleString('pt-BR'):'Compartilhamento desativado';}
 const create=button('Gerar link e QR Code',async()=>{
  if(!confirm('Publicar nomes e resultados por link? Um novo link invalida o anterior.'))return;
  const base=ChessLivePlatform.shareBase(location,'live-display.html');
  const x=await api.api('display-manage',{...scope,mode:'create',base});if(selection!==scope||tab!=='display')return;
  const field=node('input',undefined,'live-invite');field.type='password';field.readOnly=true;field.value=x.link;field.setAttribute('aria-label','Link do Display');
  const qr=node('canvas',undefined,'display-qr');const n=x.matrix.length,scale=Math.max(3,Math.floor(320/(n+8)));qr.width=qr.height=(n+8)*scale;qr.hidden=true;qr.setAttribute('aria-label','QR Code do Display');
  const ctx=qr.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,qr.width,qr.height);ctx.fillStyle='#000';x.matrix.forEach((row,y)=>[...row].forEach((bit,col)=>{if(bit==='1')ctx.fillRect((col+4)*scale,(y+4)*scale,scale,scale);}));
  const anchor=node('a','Abrir Display','button');anchor.href=native?'live-display.html'+new URL(x.link).hash:x.link;if(native){anchor.onclick=e=>{if(!exitReady()){e.preventDefault();notice('Resolva a fila antes de abrir o Display.',true);}};}else anchor.target='_blank';anchor.rel='noopener noreferrer';
  const buttons=node('div',undefined,'live-actions');buttons.append(button('Mostrar / ocultar link e QR',()=>{const show=field.type==='password';field.type=show?'text':'password';qr.hidden=!show;}),button('Copiar link',async()=>{await copyText(x.link,'Link do Display copiado.');}),anchor);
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
if(invitation)$('live-access').open=true;
if(!native&&location.protocol==='https:'&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
let installPrompt;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('install').hidden=false;});
$('install').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;$('install').hidden=true;}};
window.addEventListener('pageshow',()=>{if(!current)void refreshLocal();});
window.addEventListener('storage',e=>{if(!native&&e.key==='chessking-v1'&&!current)void refreshLocal();});
update();void refreshLocal();if(api?.user())run(list);
