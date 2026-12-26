'use strict';
let config,selected=null,busy=false,rendered=null,permissionDialog=null,listStamp=null,activity=0;
const inviteSecrets=new Map(),viewerSecrets=new Map();let activeShare=null;
const status=(s,e=false)=>msg($('message'),s,e);
const workspace=setupWorkspace({initial:'sessions',detail:$('detail'),detailTabs:['players','rounds','standings','settings','exports','collab','members','incidents','journal']});
const VIEW_KEY='chessking-manager-view-v1',PREF_KEY='chessking-interface-v1';
let restoredView=null;try{restoredView=JSON.parse(sessionStorage.getItem(VIEW_KEY)||localStorage.getItem(VIEW_KEY)||'null');}catch{}
function rememberView(){try{const value=JSON.stringify({id:selected,tab:workspace.active()});sessionStorage.setItem(VIEW_KEY,value);localStorage.setItem(VIEW_KEY,value);}catch{}}
let preferences=ChessInterface.normalize(null);try{preferences=ChessInterface.normalize(JSON.parse(localStorage.getItem(PREF_KEY)));}catch{}
const optionalTabs={registry:'registry',meetings:'events',incidents:'arbitration',journal:'arbitration'};
const supportedExtras=['cross','registry','events','arbitration','awards','exchange','documents','display','statistics','connectivity'];
function applyMode(){
 document.documentElement.dataset.interface=preferences.mode;
 workspace.visibility([]);
 $('interface-mode').textContent=(preferences.mode==='advanced'?'Modo Avançado':'Modo Simples')+' ▾';
}
$('interface-mode').onclick=()=>{
 if(document.querySelector('dialog[open]'))return;
 let resetAll=false;const ed=editor('Preferências de interface','Aplicar',(f,d)=>{
  // Keep unrelated saved PWA module preferences, until their equivalent UI is implemented.
  preferences=ChessInterface.normalize({mode:f.get('uiMode'),extras:[...(resetAll?[]:preferences.extras.filter(k=>!supportedExtras.includes(k))),...f.getAll('extra')]});
  try{localStorage.setItem(PREF_KEY,JSON.stringify(preferences));}catch{status('Preferência aplicada nesta sessão, mas não foi possível gravá-la.',true);}
  applyMode();d.close();rememberView();void refreshAdvanced();updateModuleShortcuts();if(currentView){renderAwardsIfVisible(currentView);if(workspace.active()==='settings')void run(()=>detail());}
 });
 const choices=el('div',undefined,'interface-choice');
 for(const [value,label,help] of [['simple','Modo Simples (padrão)','Jogadores, Rodadas e Classificação.'],['advanced','Modo Avançado','Todos os módulos disponíveis.']]){
  const l=el('label',undefined,'permission-option'),c=inputControl('uiMode','radio',value);c.checked=preferences.mode===value;const text=el('span');text.append(el('strong',label),el('small',help));l.append(c,text);choices.append(l);
 }
 const extras=el('div',undefined,'bulk-options');
 for(const k of supportedExtras){const l=el('label',undefined,'permission-option'),c=inputControl('extra','checkbox',k);c.checked=preferences.extras.includes(k);l.append(c,document.createTextNode(ChessInterface.OPTIONAL[k]));extras.append(l);}
 ed.content.append(choices,el('h3','Personalizar o Modo Simples'),el('p','Ajustes, dados, colaboração e fila permanecem acessíveis. Os demais atalhos podem ser acrescentados.'),extras,btn('Restaurar padrão',()=>{resetAll=true;choices.querySelector('[value=simple]').checked=true;extras.querySelectorAll('input').forEach(c=>c.checked=false);},true));ed.show();
};
let currentView=null,currentSend=null;
function renderAwardsIfVisible(s){const existing=$('manager-awards');if(existing)existing.remove();if(s.kind==='individual'&&ChessInterface.visible(preferences,'awards')&&currentSend){const box=el('div',undefined,'subpanel');box.id='manager-awards';$('standings').append(box);renderAwards(box,s,currentSend);}}
function updateModuleShortcuts(){
 const node=$('manager-shortcuts');node.replaceChildren();const empty=$('empty-tools');empty.replaceChildren();if(!currentView){for(const [tab,label] of [['registry','Cadastro permanente'],['meetings','Eventos']])empty.append(btn(label,()=>workspace.select(tab),true));}
 if(ChessInterface.visible(preferences,'statistics')){const a=el('a','Estatísticas','button secondary');a.href='/reports/statistics.html';a.target='_blank';a.rel='noopener';node.append(a);}
 if(currentView){const s=currentView;
  for(const [tab,label] of [['registry','Cadastro permanente'],['meetings','Eventos'],['incidents','Arbitragem']])if(ChessInterface.visible(preferences,optionalTabs[tab]))node.append(btn(label,()=>workspace.select(tab),true));
  if(s.kind==='individual'&&ChessInterface.visible(preferences,'cross'))node.append(btn('Tabela cruzada',()=>openCross(s),true));
  if(ChessInterface.visible(preferences,'documents')){const a=el('a','Documentos','button secondary');a.href='/reports/documents.html?event='+encodeURIComponent(s.id)+'&kind='+s.kind;a.target='_blank';a.rel='noopener';node.append(a);}
  if(ChessInterface.visible(preferences,'display'))node.append(reportLink(s,'Modo Telão'));
  if(ChessInterface.visible(preferences,'exchange'))node.append(btn('Intercâmbio',()=>$('tab-exports').click(),true));
  if(ChessInterface.visible(preferences,'connectivity'))node.append(btn('Conectividade',()=>$('tab-collab').click(),true));
 }
 node.hidden=!node.childElementCount||!['players','rounds','standings'].includes(workspace.active());
}
applyMode();updateModuleShortcuts();$('workspace-tabs').addEventListener('click',()=>rememberView());$('workspace-tabs').addEventListener('keydown',()=>setTimeout(rememberView,0));$('migration-shortcut').onclick=()=>{workspace.select('data');refreshAdvanced();rememberView();};
$('quick-settings').onclick=()=>{if(selected)$('tab-settings').click();else if(workspace.active()!=='sessions')workspace.select('sessions');else $('tab-data').click();};
$('workspace-tabs').addEventListener('workspacechange',()=>{const tab=workspace.active();if(currentView){$('selected-summary').hidden=$('manager-metrics').hidden=tab==='sessions';}updateModuleShortcuts();$('quick-settings').setAttribute('aria-pressed',String(tab==='settings'));$('quick-settings').textContent=selected?'⚙ Ajustes':tab==='sessions'?'Dados e backups':'Torneios';rememberView();void refreshAdvanced();});
$('quick-new').onclick=()=>openCreation();
$('manager-select').onchange=()=>{const id=$('manager-select').value;$('manager-select').value=selected||'';if(id==='manage'){workspace.select('sessions');rememberView();}else if(id&&id!==selected)void selectSession(id);};
async function post(path,data,raw=false){return api(path,{method:'POST',headers:{'Content-Type':'application/json','X-ChessKing-CSRF':config.csrf},body:raw?data:JSON.stringify(data)});}
async function run(fn){if(busy){status('Uma operação está em andamento. Você pode navegar ou registrar outra mesa durante o envio de um resultado.',true);return;}busy=true;activity++;try{await fn();}catch(e){status(e.message,true);}finally{busy=false;}}
let queueReady=false, activeProvider=null;
function adminProvider(id) {
 if (activeProvider?.sessionId === id) return activeProvider;
 const provider = sessionProvider('admin', writing => {
  if (!writing) return {};
  return api('/config').then(next => {
   config=next;
   return {'X-ChessKing-CSRF':config.csrf};
  });
 }, id);
 // Um reenvio da fila pode pertencer a outra sessão. Preserve a seleção atual.
 if (id === selected) activeProvider=provider;
 return provider;
}
const commands=createCommandSender({storage:queueStorage(),scope:'admin',send:(path,body)=>sendConfirmed(adminProvider(path.split('/')[2]),body),onPending:(jobs,sending,error)=>{markQueuedResults($('content'),jobs,'/sessions/'+selected+'/command');renderPending($('pending-operation'),jobs,sending,error,id=>run(()=>recover(id)),id=>{if(confirm('Descartar a tentativa local? Isso não desfaz uma gravação no Host. Confira o histórico.')){try{commands.discard(id);}catch(e){status(e.message,true);}}},queueReady);}});
async function recover(id,automatic=false){if(!queueReady)return;try{const next=await commands.retry(id,automatic);if(!next||next.queued)return;status(next.operation.replayed?'Operação já estava gravada; confirmação recuperada.':'Operação gravada no SQLite.');await refresh();}catch(e){if(e.status===409)await refresh();throw e;}}
function autoRecover(){const id=commands.autoNext();if(id&&queueReady&&!busy&&!document.querySelector('dialog[open]'))setTimeout(()=>{if(!busy&&queueReady&&commands.autoNext()===id&&!document.querySelector('dialog[open]'))run(()=>recover(id,true));},0);}
commands.refresh();window.addEventListener('storage',()=>commands.refresh());
const draft=()=>hasResultDraft($('content'));
// A report uses the same WebView on Android. Never discard an unsaved selection.
document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(!a||!config?.mobile||!a.getAttribute('href')?.startsWith('/reports/'))return;if(draft()){e.preventDefault();status('Salve ou descarte a seleção de resultado antes de abrir o relatório.',true);workspace.select('rounds');if(currentView){roundBrowseNo=0;renderRoundBrowser(currentView);}return;}a.removeAttribute('target');},true);

const stamp=s=>JSON.stringify([s.id,s.revision,s.members,s.audit]);
function showSessionList(){const needle=$('search-sessions').value.trim().toLocaleLowerCase('pt-BR'),filter=$('session-filter').value;for(const button of $('sessions').querySelectorAll('[data-session-state]'))button.hidden=(filter!=='everything'&&(filter==='all'?button.dataset.sessionState==='archived':filter!==button.dataset.sessionState))||!button.textContent.toLocaleLowerCase('pt-BR').includes(needle);const empty=$('sessions-empty');if(empty)empty.hidden=[...$('sessions').querySelectorAll('[data-session-state]')].some(b=>!b.hidden);}
$('search-sessions').oninput=$('session-filter').onchange=showSessionList;
async function selectSession(id){return run(async()=>{if(draft()&&!confirm('Descartar seleção ainda não salva?'))return;discardResultDrafts($('content'));selected=id;rendered=null;clearShare();await refresh();workspace.select(activeProvider?.state().confirmed?.data.round?'rounds':'players');rememberView();});}
async function refresh(auto=false){const started=activity,list=await api('/sessions');if(auto&&(busy||started!==activity))return false;lastContact();if(selected&&!list.some(s=>s.id===selected)){discardResultDrafts($('content'));resetSelection();status('O torneio não está mais disponível. Se havia uma seleção pendente, ela não pode mais ser salva. Escolha outra competição.',true);}const box=$('sessions'),sig=JSON.stringify(list.map(s=>[s.id,s.name,s.state,s.archivedAt]));if(!auto||sig!==listStamp){listStamp=sig;box.replaceChildren();const picker=$('manager-select');picker.replaceChildren();for(const s of list){if(s.archivedAt&&s.id!==selected&&s.id!==restoredView?.id)continue;const o=el('option',s.name+(s.archivedAt?' · Arquivado':s.state==='closed'?' · Encerrado':''));o.value=s.id;picker.append(o);}const manage=el('option','Gerenciar torneios…');manage.value='manage';picker.append(manage);picker.value=selected||'';const empty=el('p',list.length?'Nenhum torneio neste filtro.':'Nenhum torneio. Crie um novo ou importe uma competição existente.');empty.id='sessions-empty';box.append(empty);for(const s of list){const b=btn(`${s.name} · ${s.archivedAt?'Arquivada':s.state==='active'?'Ativa':'Encerrada'}`,()=>selectSession(s.id),true);b.dataset.sessionState=s.archivedAt?'archived':s.state;box.append(b);}showSessionList();}if(!selected&&restoredView){const v=restoredView;restoredView=null;if(!v.id&&['data','registry','meetings'].includes(v.tab)){workspace.select(v.tab);void refreshAdvanced();}if(list.some(s=>s.id===v.id)){selected=v.id;await detail(auto,started);workspace.select(v.tab)||workspace.select('players');rememberView();void refreshAdvanced();return;}}if(selected)return await detail(auto,started);}
function resetSelection(){selected=null;currentView=null;currentSend=null;activeProvider=null;rendered=null;clearShare();$('selected-summary').hidden=$('manager-metrics').hidden=true;updateModuleShortcuts();workspace.ready(false);workspace.select('sessions');$('quick-settings').textContent='Dados e backups';rememberView();}
async function detail(auto=false,started=activity){if(!selected)return;const id=selected,s=(await adminProvider(id).read()).data;if(id!==selected||auto&&(busy||started!==activity))return false;const sig=stamp(s);syncShare(s);if(auto&&sig===rendered)return;if(auto&&(permissionDialog?.open||document.querySelector('dialog[open]')||['players','incidents','journal','rank-tools','round-browser','standings'].some(id=>$(id).contains(document.activeElement)&&document.activeElement.matches('input,textarea,select')))){$('sync').dataset.deferred='true';$('sync').textContent='Mudanças recebidas; serão exibidas ao concluir a interação.';return false;}rendered=sig;workspace.ready(true);rememberView();lastContact();$('sync').dataset.deferred='false';$('sync').textContent='Sincronizado · revisão '+s.revision;
 currentView=s;$('quick-settings').textContent='⚙ Ajustes';$('quick-settings').setAttribute('aria-pressed',String(workspace.active()==='settings'));renderTournamentHeading(s);updateModuleShortcuts();
 const ex=$('exports');ex.replaceChildren(el('h3','Exportações — '+s.name),el('p',s.archivedAt?'Torneio arquivado. A sessão permanece encerrada e os arquivos continuam disponíveis.':s.state==='closed'?'Sessão encerrada. Seus arquivos continuam disponíveis.':s.finished?(s.native?'Torneio concluído. Baixe o backup quando desejar.':'Torneio concluído. Encerre a sessão para retornar os resultados ao original.'):'Sessão ativa. Baixe uma cópia dos dados sem interromper a colaboração.'));
 const links=el('div',undefined,'row');for(const [path,label] of [['backup','Backup do torneio (JSON)'],['standings','Classificação (CSV)'],['rounds','Todas as rodadas (CSV)'],...(s.kind==='individual'?[['cross','Tabela cruzada (CSV)']]:[]),...(s.state==='closed'&&!s.native?[['return','Baixar retorno para o Core']]:[])]){const link=el('a',label,'button');link.href='/api/v1/sessions/'+s.id+'/'+path;link.download='';links.append(link);}ex.append(links,el('p',s.native?'Torneio criado no Host. O backup pode ser importado no modo Local a qualquer momento. Os arquivos refletem os dados gravados no servidor.':'O backup é uma cópia independente; para atualizar o torneio original no Core, utilize o retorno após encerrar a sessão. Os arquivos refletem os dados já salvos no servidor.'));
 const change=(action,data)=>{const path='/sessions/'+s.id+'/command';if(busy&&commands.inFlight()&&action==='command'&&data.command.type==='result'){try{commands.submit(path,s.revision,data.command,s.name).then(()=>status('Resultado adicionado à fila local.')).catch(e=>status(e.message,true));}catch(e){status(e.message,true);}return;}return run(async()=>{try{if(['close','archive'].includes(action)&&draft())throw Error('Salve ou descarte a seleção de resultado antes de continuar.');if(['close','archive'].includes(action)&&commands.hasPending(path))throw Error('Há tentativas desta sessão na Fila local. Confira antes de encerrar.');const next=action==='command'?await commands.submit('/sessions/'+s.id+'/command',s.revision,data.command,s.name):await post('/sessions/'+s.id+'/'+action,{revision:s.revision,...data});if(next?.queued){status('Operação guardada na fila local. Aguardando confirmação do Host.');return;}status(next?.operation?.replayed?'Operação já estava gravada; confirmação recuperada.':'Operação gravada no SQLite.');if(action==='archive')$('session-filter').value=data.archived?'archived':'all';await refresh();}catch(e){if(e.status===409){await detail();}throw e;}});};
 const management=el('div',undefined,'settings-group');management.append(el('h3','Gerenciar torneio'));
 if(s.state==='active'){management.append(btn(s.native?'Encerrar sessão':s.finished?'Encerrar sessão e liberar retorno':'Encerrar sessão para retornar ao Core',()=>{if(commands.hasPending('/sessions/'+s.id+'/command')){status('Há tentativas desta sessão na Fila local. Confira antes de encerrar.',true);workspace.select('queue');return;}if(confirm('Encerrar esta sessão e revogar todos os acessos? A sessão não poderá ser reaberta nesta versão.')){clearShare();change('close',{});}},true));}
 if(s.state==='closed')management.append(btn(s.archivedAt?'Retirar do arquivo':'Arquivar torneio',()=>{if(confirm(s.archivedAt?'Retornar à lista de encerrados? Os acessos continuam revogados.':'Arquivar este torneio encerrado? Resultados e histórico serão preservados.'))change('archive',{archived:!s.archivedAt});},true));
 renderPlayers(s,cmd=>change('command',{command:cmd}));renderSettings(s,cmd=>change('command',{command:cmd}));renderSettingsTools(s,management);ex.append(reportLink(s,'Telão e rodadas anteriores'));if(s.kind==='individual')ex.append(btn('Exportar TRF',()=>trfEditor(s),true));
 {const link=el('a',s.kind==='team'?'Documentos e certificados coletivos':'Documentos e certificados');link.href='/reports/documents.html?event='+encodeURIComponent(s.id)+'&kind='+s.kind;link.target='_blank';link.rel='noopener';ex.append(link);}
 renderProjection($('content'),s,s.state==='active'?cmd=>change('command',{command:cmd}):null,undefined,undefined,$('standings'));currentSend=cmd=>change('command',{command:cmd});if(s.kind==='individual'&&s.rankDetails){const rows=$('standings').querySelectorAll('tbody tr');s.rankDetails.forEach((p,i)=>{if(rows[i]?.children[1])rows[i].children[1].replaceChildren(btn(p.name,()=>showPlayerProfile(s,p.id),true));});}renderAwardsIfVisible(s);renderRankTools(s);try{markQueuedResults($('content'),commands.items(),'/sessions/'+s.id+'/command');}catch{}const a=$('actions'),ra=$('round-actions');a.replaceChildren();ra.replaceChildren();if(s.state==='active'){
 if(!s.finished){const generate=btn('Gerar próxima rodada',()=>change('command',{command:{type:'generate'}}));generate.disabled=!s.round&&!s.canGenerate;ra.append(generate);}
 renderManualActions(ra,s,cmd=>change('command',{command:cmd}));ra.append(reportLink(s,'Telão e rodadas'));if(s.kind==='individual'&&s.round)ra.append(btn('Histórico de rodadas e conferências',()=>historyEditor(s,cmd=>change('command',{command:cmd})),true));if(s.kind==='individual'&&s.round&&!s.reviewed){ra.append(btn('Desfazer última rodada',()=>{if(confirm('Desfazer a última rodada e apagar seus resultados?'))change('command',{command:{type:'undoRound',round:s.round,confirm:true}});},true));if(s.settings.format==='swiss'&&s.games.some(g=>g.black&&!g.result))ra.append(btn('Inverter cores',()=>swapColorsEditor(s,cmd=>change('command',{command:cmd})),true));if(s.games.some(g=>g.black&&g.result))ra.append(btn('Retirar resultado',()=>clearResultEditor(s,cmd=>change('command',{command:cmd})),true));}
 if(s.kind==='team'&&s.round)renderLineupActions(ra,s,cmd=>change('command',{command:cmd}));
 if(s.kind==='individual'&&s.round){ra.append(btn(s.reviewed?'Reabrir conferência':'Conferir rodada',()=>{const reason=s.reviewed?prompt('Motivo da reabertura:'):'';if(s.reviewed&&!reason?.trim())return;change('command',{command:{type:s.reviewed?'reopen':'review',round:s.round,reason}});},true));}
 if(!config.lan.length)a.append(el('p',networkHint()));
 if(config.lan.length){a.append(el('h3','Sessão colaborativa'),el('p','Escolha as permissões de cada árbitro. Por padrão, apenas lançamento de resultados pendentes.'));
 a.append(btn('Criar convite — todas as mesas',()=>configureMember(s,null,false)),btn('Criar convite — intervalo de mesas',()=>configureMember(s,null,true),true));
 a.append(btn(s.viewer?'Gerar nova chave de visualização':'Autorizar visualização na rede',()=>run(async()=>{const r=await post('/sessions/'+s.id+'/viewer',{revision:s.revision,enabled:true});r.sessionId=s.id;viewerSecrets.set(s.id,r);showViewerSecret(r);await detail();status('Acesso de espectadores criado.');}),true));if(s.viewer&&viewerSecrets.get(s.id)?.generation===s.viewerGeneration)a.append(btn('Compartilhar visualização',()=>{showViewerSecret(viewerSecrets.get(s.id));$('key').scrollIntoView({block:'start'});},true));if(s.viewer)a.append(btn('Revogar visualização',()=>{clearShare();change('viewer',{enabled:false});},true));}
 }else a.append(el('p','Sessão encerrada. Os acessos foram revogados.'));
 const members=$('members');members.replaceChildren(el('h3','Convites e árbitros'));if(!s.members.length)members.append(el('p','Nenhum convite criado.'));
 for(const m of s.members){const box=el('div',undefined,'game');box.append(el('strong',m.name||'Convite '+m.id.slice(0,8)),el('p',`${({pending:'Aguardando ingresso',joined:'Autorizado (não indica presença online)',expired:'Expirado',revoked:'Revogado'})[m.status]} · ${m.firstTable===null?'Todas as mesas':`Mesas ${m.firstTable}–${m.lastTable}`} · ID ${m.id.slice(0,8)}`),el('p','Validade: '+new Date(m.joined?m.accessExpires:m.inviteExpires).toLocaleString('pt-BR')),el('p','Permissões: '+permissionText(m.permissions)));if(s.state==='active'&&['pending','joined'].includes(m.status))box.append(btn('Editar permissões e mesas',()=>configureMember(s,m,m.firstTable!==null),true),btn('Revogar acesso',()=>{if(confirm('Revogar este convite ou árbitro?')){clearShare();change('revoke',{memberId:m.id});}},true));if(m.status==='pending'&&s.state==='active'&&inviteSecrets.has(m.id))box.append(btn('Compartilhar convite',()=>{const r=inviteSecrets.get(m.id);if(r){showInvite(r);$('key').scrollIntoView({block:'start'});}},true));members.append(box);}
 renderRoundBrowser(s);renderIncidents($('incidents'),s,cmd=>change('command',{command:cmd}),s.state==='active',s.state==='active',rows=>eventCSV(rows,'ChessKing-Ocorrencias.csv'));if(s.kind==='individual')$('incidents').prepend(btn('Diagnóstico da arbitragem',()=>openDiagnostic(s),true));if(s.kind==='team')$('incidents').append(el('p','Ocorrências ainda não estão disponíveis para competições coletivas.'));renderAudit($('journal'),s);}
function renderSettingsTools(s,management){
 const box=$('settings-content'),tools=el('div',undefined,'settings-group'),row=el('div',undefined,'settings-tools');
 tools.append(el('h3','Dados e ferramentas'));const link=(tab,label)=>btn(label,()=>{workspace.select(tab);rememberView();},true);
 row.append(link('data','Dados e backups'),link('exports','Exportações'),link('collab','Conectividade'),link('members','Árbitros'),link('queue','Fila local'));
 for(const [tab,label] of [['registry','Cadastro permanente'],['meetings','Eventos'],['incidents','Ocorrências'],['journal','Histórico do Host']])row.append(link(tab,label));
 tools.append(row);box.append(tools);const danger=btn('Excluir torneio',()=>deleteTournament(s),true);danger.classList.add('danger');management.append(el('p','A exclusão é definitiva. Exporte um backup antes de excluir. Torneios vinculados a eventos precisam ser desvinculados; sessões colaborativas devem ser encerradas.'),danger);box.append(management);
}
function deleteTournament(s){
 if(busy||document.querySelector('dialog[open]'))return;
 const path='/sessions/'+s.id+'/command';if(draft()||commands.hasPending(path)){status('Salve ou descarte a seleção e resolva a fila deste torneio antes de excluir.',true);return;}
 const ed=editor('Excluir torneio','Excluir definitivamente',async(f,d)=>{
  if(f.get('confirmation')!=='EXCLUIR')throw Error('Digite EXCLUIR para confirmar.');
  if(busy||draft()||commands.hasPending(path))throw Error('Há operações ou seleções pendentes. Confira antes de excluir.');
  busy=true;activity++;try{await post('/sessions/'+s.id+'/delete',{revision:s.revision,confirmation:f.get('confirmation')});inviteSecrets.clear();viewerSecrets.clear();d.close();resetSelection();status('Torneio excluído.');await refresh();}catch(e){if(e.status===409)await detail();throw e;}finally{busy=false;}
 });
 const backup=el('a','Baixar backup do torneio (JSON)','button');backup.href='/api/v1/sessions/'+s.id+'/backup';backup.download='';
 const input=inputControl('confirmation','text');input.required=true;input.autocomplete='off';ed.content.append(el('p','Você está excluindo '+s.name+'. Resultados, histórico e convites desta competição serão removidos; o cadastro permanente será preservado e o rating recalculado.'),backup,fieldControl('Digite EXCLUIR para confirmar',input));ed.form.querySelector('[type=submit]').classList.add('danger');ed.show();
}
// Historical browsing is intentionally separate from the active result editor.
let roundBrowseSession=null,roundBrowseNo=0,rankSearchSession=null,rankSearch='';
function renderRoundBrowser(s){
 const bar=$('round-browser'),history=$('round-history'),content=$('content'),actions=$('round-actions');
 if(roundBrowseSession!==s.id){roundBrowseSession=s.id;roundBrowseNo=0;}
 if(!s.history?.length||!s.history.some(r=>r.no===roundBrowseNo)||roundBrowseNo===s.round)roundBrowseNo=0;
 bar.replaceChildren();history.replaceChildren();history.hidden=true;content.hidden=actions.hidden=false;
 if(!s.history)return;
 const choices=[['0',s.round?'Rodada '+s.round+' (atual)':'Nenhuma rodada gerada'],...s.history.filter(r=>r.no!==s.round).map(r=>[String(r.no),'Rodada '+r.no+(r.reviewed?' · conferida':'')])];
 const pick=selectControl('roundBrowse',choices,String(roundBrowseNo));const row=el('div',undefined,'row');row.append(fieldControl('Consultar rodada',pick));if(s.kind==='individual')row.append(btn('Diagnóstico',()=>openDiagnostic(s),true));bar.append(row);
 pick.onchange=()=>{roundBrowseNo=Number(pick.value);renderRoundBrowser(s);$('round-browser').querySelector('select')?.focus();};
 const r=s.history.find(r=>r.no===roundBrowseNo);if(!r||r.no===s.round)return;
 content.hidden=actions.hidden=true;history.hidden=false;
 history.append(el('h2','Rodada '+r.no+(r.stage?' · '+r.stage:'')),el('p',r.reviewed?'Conferida':r.complete?(s.kind==='team'?'Completa':'Completa · aguardando conferência'):'Resultados pendentes'),el('p',draft()?'Há uma seleção não salva na rodada atual. Volte para confirmar.':'Consulta histórica; a rodada atual permanece disponível.'));
 for(const w of r.warnings)history.append(el('p',w,'muted'));
 if(s.kind==='team'){for(const m of r.matches){history.append(el('h3',m.a+(m.b?' × '+m.b:' · Folga')),el('p',m.b?m.a+' '+m.aScore+' × '+m.bScore+' '+m.b+' · PC '+m.mpA+'–'+m.mpB+(m.complete?'':' (provisório)'):'PC: '+m.mpA));if(m.games.length)history.append(table(['Mesa','Brancas','Pretas','Resultado'],m.games.map(g=>[g.table,g.white,g.black,g.result??'Pendente'])));}}else history.append(table(['Mesa','Brancas','Pretas','Resultado'],r.games.map(g=>[g.table,g.white,g.black,g.black?(g.result??'Pendente')+(g.advance?' · Avança: '+g.advance:''):'BYE · '+(g.byePoints??0)+' pt'+(g.byeKind==='requested'?' · solicitada':'')])));
 if(s.kind==='individual'&&s.state==='active')history.append(btn('Conferências e correções permitidas',()=>historyEditor(s,currentSend),true));
 history.append(btn('Voltar à rodada atual',()=>{roundBrowseNo=0;renderRoundBrowser(s);},true));
}
function renderRankTools(s){
 const box=$('rank-tools');box.replaceChildren();if(rankSearchSession!==s.id){rankSearchSession=s.id;rankSearch='';}
 const row=el('div',undefined,'row'),search=el('input');search.type='search';search.placeholder='Buscar na classificação';search.setAttribute('aria-label','Buscar na classificação');search.value=rankSearch;
 function filter(){rankSearch=search.value;const q=rankSearch.trim().toLocaleLowerCase('pt-BR');const main=$('standings').querySelector('table');for(const tr of main?.querySelectorAll('tbody tr')??[])tr.hidden=!tr.textContent.toLocaleLowerCase('pt-BR').includes(q);}
 search.oninput=filter;row.append(search);if(s.kind==='individual')row.append(btn('Tabela cruzada',()=>openCross(s),true),btn('Quadro visual',()=>openBoard(s),true));box.append(row);filter();
}
async function readConfirmed(s){const data=await api('/sessions/'+s.id+'/backup');const t=data.events?.[0];if(!t)throw Error('Competição indisponível.');return t;}
async function openCross(s){return run(async()=>{const t=await readConfirmed(s);const m=ChessInterface.cross(t,ChessEngine),ed=editor('Tabela cruzada','Fechar',(f,d)=>d.close());ed.d.classList.add('wide-report');
 const link=el('a','Baixar CSV','button secondary');link.href='/api/v1/sessions/'+s.id+'/cross';link.download='';const results=el('div'),search=el('input');search.type='search';search.placeholder='Buscar jogador';search.setAttribute('aria-label','Buscar jogador na tabela cruzada');
 function draw(){const q=search.value.trim().toLocaleLowerCase('pt-BR');results.replaceChildren(table(m.headers,m.rows.filter(p=>p.name.toLocaleLowerCase('pt-BR').includes(q)).map(p=>[p.position,p.name,...p.cells,p.points])));}
 search.oninput=draw;ed.content.append(el('p','Nº do adversário, cor e pontos por rodada. B = brancas · P = pretas · F = W.O. · FS = folga solicitada · ? = pendente.'),search,link,results);draw();ed.show();
 });}
async function openBoard(s){return run(async()=>{const t=await readConfirmed(s),n=t.rounds.length,ed=editor(ChessEngine.knockout(t)?'Chave visual do torneio':'Quadro visual do torneio','Fechar',(f,d)=>d.close());ed.d.classList.add('wide-report');
 if(!n){ed.content.append(el('p','Gere a primeira rodada para visualizar os confrontos.'));ed.show();return;}
 const choices=t.rounds.map(r=>[String(r.no),'Rodada '+r.no]),a=selectControl('from',choices,'1'),b=selectControl('to',choices,String(Math.min(n,4))),row=el('div',undefined,'row'),tools=el('div',undefined,'row'),info=el('p'),preview=el('div',undefined,'board-preview');preview.tabIndex=0;preview.setAttribute('aria-label','Quadro visual rolável');info.setAttribute('aria-live','polite');
 let snapshot=null;
 const svgBtn=btn('Baixar SVG',()=>saveBoard('svg'),true),pngBtn=btn('Baixar PNG',()=>saveBoard('png'),true);
 async function saveBoard(ext){const snap=snapshot;if(!snap)return;svgBtn.disabled=pngBtn.disabled=true;try{const content=ext==='png'?await ChessDownload.png(snap):snap.svg;await ChessDownload.save(content,'ChessKing-quadro-R'+snap.from+'-R'+snap.to+'.'+ext,ext==='png'?'image/png':'image/svg+xml',true);}catch(e){ed.error.textContent=e.message;}finally{updateButtons();}}
 function updateButtons(){svgBtn.disabled=!snapshot;pngBtn.disabled=!snapshot||snapshot.width>12000||snapshot.height>12000||snapshot.width*snapshot.height>24000000;}
 row.append(fieldControl('De',a),fieldControl('Até',b));const prev=btn('‹ Anterior',()=>{b.value=String(+a.value-1);a.value=String(Math.max(1,+b.value-3));draw();},true),next=btn('Próximo ›',()=>{a.value=String(+b.value+1);b.value=String(Math.min(n,+a.value+3));draw();},true);tools.append(prev,next,btn('Todas',()=>{a.value='1';b.value=String(n);draw();},true));
 function draw(){const from=+a.value,to=+b.value,range=t.rounds.filter(r=>r.no>=from&&r.no<=to),count=range.reduce((sum,r)=>sum+r.games.length,0);prev.disabled=from<=1;next.disabled=to>=n;preview.replaceChildren();
 snapshot=null;updateButtons();if(!range.length||range.length>50||count>1800){info.textContent='Escolha um intervalo de até 50 rodadas e 1.800 confrontos/folgas.';return;}
 snapshot=ChessInterface.board(t,ChessEngine,from,to);updateButtons();const svg=new DOMParser().parseFromString(snapshot.svg,'image/svg+xml').documentElement;preview.append(document.importNode(svg,true));preview.scrollLeft=preview.scrollTop=0;info.textContent='Rodadas '+from+'–'+to+' de '+n+' · '+count+' confrontos/folgas.';}
 a.onchange=()=>{if(+a.value>+b.value)b.value=a.value;draw();};b.onchange=()=>{if(+b.value<+a.value)a.value=b.value;draw();};ed.content.append(el('p',ChessEngine.knockout(t)?'Chave dinâmica de etapas já geradas; não prevê confrontos futuros.':'Panorama de confrontos e folgas já gerados.'),row,tools,info,preview,svgBtn,pngBtn);draw();ed.show();
 });}
function openDiagnostic(s){
 const d=s.diagnostic;if(!d)return;const ed=editor('Diagnóstico da arbitragem','Fechar',(f,dialog)=>dialog.close());ed.d.classList.add('wide-report');
 const level=selectControl('level',[['all','Todos'],['error','Erros'],['warning','Avisos'],['pending','Pendências']],'all'),round=selectControl('round',[['all','Todas'],['none','Sem rodada'],...s.history.map(r=>[String(r.no),'Rodada '+r.no])],'all'),search=el('input'),area=el('div'),summary=el('p');search.type='search';search.placeholder='Buscar ocorrência ou aviso';search.setAttribute('aria-label','Buscar no diagnóstico');const filters=el('div',undefined,'row');filters.append(fieldControl('Tipo',level),fieldControl('Rodada',round),search);
 ed.content.append(el('p',d.pending+' resultados/decisões pendentes · '+d.complete+' rodadas completas · '+d.confirmed+' conferidas · '+d.errors+' erros · '+d.warnings+' avisos'),filters,summary,area);
 function filtered(){const q=search.value.trim().toLocaleLowerCase('pt-BR');return d.issues.filter(i=>(level.value==='all'||i.level===level.value)&&(round.value==='all'||(round.value==='none'?i.round==null:String(i.round)===round.value))&&i.detail.toLocaleLowerCase('pt-BR').includes(q));}const columns=['Tipo','Rodada','Confronto','Descrição'];const rows=issues=>issues.map(i=>[({error:'Erro',warning:'Aviso',pending:'Pendência'})[i.level],i.round,i.table,i.detail]);filters.append(btn('Exportar diagnóstico (CSV)',()=>eventCSV([columns,...rows(filtered())],'ChessKing-Diagnostico.csv'),true));function draw(){const issues=filtered();summary.textContent=issues.length?issues.length+' registro(s)'+(issues.length>200?' · primeiros 200; refine os filtros':''):'Nenhum registro neste filtro.';area.replaceChildren(table(columns,rows(issues.slice(0,200))));}
 search.oninput=level.onchange=round.onchange=draw;draw();ed.show();
}
function configureMember(s,m,restricted){
 if(permissionDialog?.open)return;
 const d=el('dialog');permissionDialog=d;d.append(el('h2',m?'Editar acesso — '+(m.name||'Convite pendente'):'Novo convite individual'),el('p','Escolha o intervalo e as operações autorizadas. Sem permissões de edição, o convidado poderá apenas consultar.'));
 const scope=el('select');scope.setAttribute('aria-label','Escopo de mesas');for(const [v,label] of [['all','Todas as mesas'],['range','Intervalo de mesas']]){const o=el('option',label);o.value=v;scope.append(o);}scope.value=restricted?'range':'all';d.append(el('label','Escopo'),scope);
 const range=el('div',undefined,'row'),first=el('input'),last=el('input');for(const [f,label,value] of [[first,'Primeira mesa',m?.firstTable??1],[last,'Última mesa',m?.lastTable??10]]){f.type='number';f.min='1';f.max='384';f.step='1';f.value=value;const l=el('label',label);l.append(f);range.append(l);}d.append(range);
 const masterLabel=el('label',undefined,'permission-option permission-all'),master=el('input');master.type='checkbox';master.id='select-all-permissions';masterLabel.append(master,el('strong','Selecionar todas as permissões disponíveis'));d.append(masterLabel);
 const checks={};for(const [k,label] of Object.entries(permissionLabels)){const l=el('label',undefined,'permission-option'),c=el('input');c.type='checkbox';c.name=k;c.checked=(m?.permissions??['result']).includes(k);checks[k]=c;l.append(c,document.createTextNode(' '+label));d.append(l);}
 const syncMaster=bindPermissionSelectAll(master,checks);
 function constrain(){range.hidden=scope.value==='all';for(const [k,c] of Object.entries(checks)){c.disabled=(scope.value==='range'&&['review','reopen','generate','incident','resolveIncident'].includes(k))||(s.kind==='team'&&['advance','review','reopen','incident','resolveIncident'].includes(k));if(c.disabled)c.checked=false;}syncMaster();}
 scope.addEventListener('change',constrain);constrain();d.append(el('p','Conferência, reabertura, geração e ocorrências exigem todas as mesas. Conferência, reabertura, avanço e ocorrências são exclusivos do individual. Para corrigir rodada conferida, é preciso reabri-la antes.'));
 const err=el('p');err.className='error';d.append(err);d.append(btn(m?'Salvar alterações':'Criar convite',()=>{const f=scope.value==='all'?null:Number(first.value),l=scope.value==='all'?null:Number(last.value);if(f!==null&&(!Number.isSafeInteger(f)||!Number.isSafeInteger(l)||f<1||l<f||l>384)){err.textContent='Intervalo inválido (1–384).';return;}const permissions=Object.keys(checks).filter(k=>checks[k].checked&&!checks[k].disabled);d.close();if(!m){createInvite(s,f,l,permissions);return;}run(async()=>{try{await post('/sessions/'+s.id+'/member',{revision:s.revision,memberId:m.id,firstTable:f,lastTable:l,permissions});status('Permissões atualizadas. O árbitro continua usando a mesma credencial.');await detail();}catch(e){if(e.status===409)await detail();throw e;}});}),btn('Cancelar',()=>d.close(),true));d.addEventListener('close',()=>{d.remove();permissionDialog=null;},{once:true});document.body.append(d);d.showModal();
}
function clearShare(){activeShare=null;$('key').replaceChildren();}
function syncShare(s){
 const v=viewerSecrets.get(s.id);if(v&&(!s.viewer||s.state!=='active'||v.generation!==s.viewerGeneration))viewerSecrets.delete(s.id);
 for(const [id,r] of inviteSecrets){if(Date.parse(r.expires)<=Date.now()||(r.sessionId===s.id&&!s.members.some(m=>m.id===id&&m.status==='pending')))inviteSecrets.delete(id);}
 if(activeShare?.sessionId===s.id&&(s.state!=='active'||(activeShare.kind==='invite'&&!inviteSecrets.has(activeShare.id))||(activeShare.kind==='viewer'&&(!s.viewer||activeShare.generation!==s.viewerGeneration))))clearShare();
 const short=$('key').querySelector('[data-short-expiry]');if(short&&Date.parse(short.dataset.shortExpiry)<=Date.now()){short.replaceChildren(el('p','Código curto expirado. Use o link completo ou gere novo acesso.'));delete short.dataset.shortExpiry;}
}
function secretField(label,value){
 const box=el('div',undefined,'secret-field'),l=el('label',label),row=el('div',undefined,'row'),field=el('input');field.type='password';field.readOnly=true;field.autocomplete='off';field.value='';field.placeholder='••••••••';field.setAttribute('aria-label',label);
 const eye=btn('👁 Mostrar',()=>{const show=field.type==='password';field.type=show?'text':'password';field.value=show?value:'';eye.textContent=show?'Ocultar':'👁 Mostrar';eye.setAttribute('aria-pressed',String(show));},true);eye.setAttribute('aria-pressed','false');
 const copy=btn('Copiar',async()=>{try{await navigator.clipboard.writeText(value);status('Copiado. Compartilhe somente com o destinatário.');}catch{status('Não foi possível copiar automaticamente. Use Mostrar e copie manualmente.',true);}},true);
 field.addEventListener('focus',()=>{if(field.type==='text')field.select();});row.append(field,eye,copy);box.append(l,row);return box;
}
function qrPanel(link,shared=false){const box=el('div',undefined,'qr-panel'),area=el('div');let open=false;const toggle=btn('Exibir QR Code',()=>{open=!open;toggle.textContent=open?'Ocultar QR Code':'Exibir QR Code';toggle.setAttribute('aria-expanded',String(open));area.replaceChildren();if(!open)return;const n=link.matrix.length,scale=8,canvas=el('canvas');canvas.width=canvas.height=(n+8)*scale;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',shared?'QR Code de visualização':'QR Code do convite individual');const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#000';link.matrix.forEach((r,y)=>Array.from(r).forEach((v,x)=>{if(v==='1')ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale);}));const dl=btn('Baixar QR Code (PNG)',()=>{canvas.toBlob(async blob=>{if(!blob)return;try{await ChessDownload.save(blob,shared?'chessking-visualizacao.png':'chessking-convite.png','image/png',true);}catch(e){status(e.message,true);}},'image/png');},true);area.append(canvas,el('p',shared?'Acesso compartilhado somente leitura, na rede local.':'Quem escanear este QR Code terá o convite de uso único. Compartilhe em privado.'),dl);},true);toggle.setAttribute('aria-expanded','false');box.append(toggle,area);return box;}
function showInvite(r){workspace.select('collab');const key=$('key');activeShare={kind:'invite',sessionId:r.sessionId,id:r.id};key.replaceChildren(el('h3','Compartilhar convite · '+r.id.slice(0,8)),el('p','Uso único. Link completo válido até '+new Date(r.expires).toLocaleString('pt-BR')+'. As credenciais ficam ocultas por padrão; não divulgue publicamente.'),btn('Ocultar painel de compartilhamento',clearShare,true));
 if(Date.parse(r.codeExpires)>Date.now()){const short=el('div',undefined,'secret-short');short.dataset.shortExpiry=r.codeExpires;short.append(secretField('Código curto',r.code),el('p','Válido até '+new Date(r.codeExpires).toLocaleString('pt-BR')+'. Abra o endereço de ingresso abaixo e digite o código e o nome.'));key.append(short);}else key.append(el('p','Código curto expirado. Use o link completo ou gere novo acesso.'));
 for(const link of r.links){const section=el('div',undefined,'share-address');section.append(el('p','Endereço de ingresso: '+link.base+'/arbiter'),secretField('Link individual do árbitro',link.url),qrPanel(link));key.append(section);}
 key.append(el('p','O convite pode ser revelado novamente nesta aba enquanto estiver pendente. Ao fechar ou recarregar a página, as chaves em memória são perdidas; crie um novo convite se necessário.'));}
function showViewerSecret(r){workspace.select('collab');activeShare={kind:'viewer',sessionId:r.sessionId,generation:r.generation};const key=$('key');key.replaceChildren(el('h3','Compartilhar acompanhamento'),el('p','Acesso compartilhado, sem nome e sem edição. O link permanece válido até revogação, substituição ou encerramento da sessão.'),btn('Ocultar painel',clearShare,true));
 if(Date.parse(r.codeExpires)>Date.now()){const short=el('div',undefined,'secret-short');short.dataset.shortExpiry=r.codeExpires;short.append(secretField('Código de espectador',r.code),el('p','Ingresso por código até '+new Date(r.codeExpires).toLocaleString('pt-BR')+'. Vários espectadores podem usar o mesmo código.'));key.append(short);}else key.append(el('p','Código expirado. Use o link ou gere outro acesso.'));
 key.append(secretField('Chave de leitura',r.token));
 for(const link of r.links){const section=el('div',undefined,'share-address');section.append(el('p','Endereço para digitar o código: '+link.base+'/'),secretField('Link para acompanhar',link.url),qrPanel(link,true),secretField('Link do Modo Telão',link.display),qrPanel({matrix:link.displayMatrix},true));key.append(section);}
 key.append(el('p','Os dados do convite ficam apenas nesta aba. Se recarregar, gere novo acesso se necessário (isso revoga o anterior). Use somente rede privada confiável.'));}
function createInvite(s,firstTable,lastTable,permissions){run(async()=>{try{const r=await post('/sessions/'+s.id+'/invite',{revision:s.revision,firstTable,lastTable,permissions});r.sessionId=s.id;inviteSecrets.set(r.id,r);showInvite(r);await detail();status('Convite criado.');}catch(e){if(e.status===409)await detail();throw e;}});}
$('new-tournament').addEventListener('click',()=>openCreation());
$('import').addEventListener('click',()=>run(async()=>{if(draft()&&!confirm('Descartar seleção ainda não salva?'))return;discardResultDrafts($('content'));const f=$('file').files[0];if(!f)throw Error('Selecione o arquivo de envio.');if(f.size>32*1024*1024)throw Error('Arquivo acima de 32 MiB.');const s=await post('/sessions',await f.text(),true);selected=s.id;clearShare();status('Sessão carregada.');await refresh();workspace.select('rounds');rememberView();}));$('refresh').addEventListener('click',()=>run(async()=>{await refresh();status('Lista atualizada.');}));
const sync=liveSync({headers:()=>({'X-ChessKing-CSRF':config.csrf}),refresh:async()=>{if(busy||document.querySelector('dialog[open]'))return false;try{const result=await refresh(true);if(result!==false)autoRecover();return result;}catch(e){status(e.message,true);}},onDenied:async()=>{if(!busy)config=await api('/config');},onState:connectionNotice});
function networkHint(){
 if(config?.mobile)return "Modo Local: dados no SQLite. Use Rede e ferramentas no Android para ativar a colaboração LAN.";
 return config.lanEnabled ? 'Nenhum endereço de rede local disponível. Verifique a conexão e recarregue o painel.' : 'Modo individual: o torneio está disponível sem internet. No Desktop, use ChessKing → Ativar rede local para colaborar; no servidor avulso, reinicie no modo 2.';
}
function initialize(){return run(async()=>{config=await api('/config');document.body.dataset.network=config.lanEnabled?'lan':'local';$('network-pill').textContent=config.lanEnabled?'Host · Rede local':'Dados locais · Offline';$('network').textContent=config.lan.length?'Rede local habilitada: '+config.lan.join(' · ')+' (convites individuais e visualização). HTTP sem criptografia.':networkHint();await refresh();queueReady=true;refreshCreationNotice();commands.refresh();sync.start();});}initialize();

// Audit browsing uses a server-side cursor so older records stay accessible.
let auditUI=null;
const auditColumns=['Revisão','Data/hora','Responsável','Ação','Detalhe'];
const auditRows=rows=>rows.map(x=>[x.revision,new Date(x.at).toLocaleString('pt-BR'),x.actor+(x.actorId?' · '+x.actorId.slice(0,8):''),x.action,x.detail]);
function renderAudit(node,s){
 if(auditUI?.id===s.id){if(!auditUI.custom){auditUI.results.replaceChildren(table(auditColumns,auditRows(s.audit)));auditUI.info.textContent='Até 100 operações mais recentes. Use Pesquisar histórico para consultar todo o registro.';}return;}
 node.className='subpanel';node.replaceChildren(el('h3','Histórico do Host'),el('p','Auditoria exclusiva do organizador. Pesquise por ação, responsável, ID ou detalhe.'));
 const row=el('div',undefined,'row'),query=el('input'),action=el('input');query.type='search';query.maxLength=200;query.placeholder='Responsável ou detalhe';query.setAttribute('aria-label','Pesquisar histórico');action.maxLength=80;action.placeholder='Ação exata (opcional)';action.setAttribute('aria-label','Filtrar ação');const info=el('p'),results=el('div'),actions=el('p');const ui={id:s.id,custom:false,results,info,next:null,generation:0};auditUI=ui;
 const load=async(older=false)=>{if(older&&ui.next===null)return;const generation=++ui.generation,params=older?new URLSearchParams(ui.params):new URLSearchParams({q:query.value,action:action.value.trim()});if(!older)ui.params=params.toString();if(older)params.set('before',String(ui.next));ui.custom=true;info.textContent='Consultando histórico…';try{const data=await api('/sessions/'+ui.id+'/audit?'+params);if(auditUI!==ui||generation!==ui.generation)return;ui.next=data.nextBefore;results.replaceChildren(table(auditColumns,auditRows(data.rows)));info.textContent=`${data.rows.length} registros nesta página${ui.next!==null?' · há registros anteriores':''}.`;actions.textContent='Ações disponíveis: '+data.actions.join(' · ');prev.disabled=ui.next===null;}catch(e){if(auditUI===ui&&generation===ui.generation){info.textContent=e.message;prev.disabled=true;}}};
 const download=el('a','Exportar histórico (CSV)','button');download.download='';const updateDownload=()=>{download.href='/api/v1/sessions/'+s.id+'/audit-csv?'+new URLSearchParams({q:query.value,action:action.value.trim()});};query.addEventListener('input',updateDownload);action.addEventListener('input',updateDownload);updateDownload();
 const prev=btn('Registros anteriores',()=>load(true),true);prev.disabled=true;row.append(query,action,btn('Pesquisar histórico',()=>load()),prev,btn('Voltar aos recentes',()=>{ui.generation++;ui.custom=false;ui.next=null;query.value=action.value='';updateDownload();prev.disabled=true;actions.textContent='';run(()=>detail());},true));node.append(row,download,info,actions,results);results.append(table(auditColumns,auditRows(s.audit)));info.textContent='Até 100 operações mais recentes. Use Pesquisar histórico para consultar todo o registro.';
}

window.addEventListener('online',()=>sync.refreshNow());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync.refreshNow();});

// Recover a deferred non-result interaction without polling aggressively.
for(const id of ['exports','actions','members','incidents','journal','workspace-tabs'])$(id).addEventListener('focusout',()=>sync.refreshNow());

globalThis.chesskingNetworkReady=()=>{if(!queueReady||busy||backupBusy||catalogBusy||commands.inFlight()||draft()||commands.hasPending()||document.querySelector('dialog[open]'))return false;rememberView();return true;};
setInterval(()=>{if(busy)return;if(!queueReady)initialize();else if(commands.autoNext())sync.refreshNow();},3000);
document.addEventListener('click',e=>{if(!e.target.closest('a[href="/local/"]'))return;
 if(busy){e.preventDefault();status('Aguarde a operação em andamento antes de alternar.',true);return;}
 if(draft()&&!confirm('Há uma seleção de resultado ainda não salva. Deseja sair para o modo Local?'))e.preventDefault();
});

// Navigation refreshes administrative views through workspacechange.
