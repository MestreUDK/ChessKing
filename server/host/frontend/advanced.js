'use strict';
// Administrative views. No mutation is sent through the LAN listener.
const teamRosterQueries=new Map();
function renderTeams(box,s,send){
 box.append(el('h2','Equipes · '+s.settings.boards+' tabuleiro(s)'),el('p',s.teams.length+' equipe(s) · '+s.settings.limit+' rodada(s) prevista(s)'));
 if(s.canEditTeams){const add=btn('+ Equipe',()=>teamEditor(s,null,send));add.disabled=s.teams.length>=64;box.append(add);if(s.canGenerate)box.append(btn('Gerar 1ª rodada',()=>{send({type:'generate'});workspace.select('rounds');}));}
 else if(s.round)box.append(el('p','Composição protegida após a primeira rodada. Altere a escalação em Rodadas antes de registrar resultados.'));
 ChessManagerSettings.mountTeams(box,s.teams,s.settings.boards,{query:teamRosterQueries.get(s.id)||'',onQuery:q=>teamRosterQueries.set(s.id,q),edit:s.canEditTeams?team=>teamEditor(s,team,send):undefined,remove:s.canEditTeams?team=>{if(confirm('Excluir '+team.name+'?'))send({type:'removeTeam',id:team.id});}:undefined});
}
function teamEditor(s,team,send){
 let ctrl;const ed=editor(team?'Editar equipe':'Nova equipe','Salvar equipe',(f,d)=>{send({type:team?'editTeam':'addTeam',id:team?.id,team:ctrl.read()});d.close();});
 ctrl=ChessManagerSettings.mountTeam(ed.content,team,s.settings.boards);ed.show();
}
function renderLineupActions(box,s,send){
 for(const [i,m] of s.lineups.entries()){if(!m.b||m.boards.some(g=>g.result!==null))continue;const a=s.teams.find(t=>t.id===m.a),b=s.teams.find(t=>t.id===m.b);box.append(btn('Escalação: '+a.name+' × '+b.name,()=>{let ctrl;const ed=editor('Escalação do confronto','Salvar escalação',(f,d)=>{const {a,b}=ctrl.read();send({type:'lineup',round:s.round,game:i,a,b});d.close();});ctrl=ChessManagerSettings.mountLineup(ed.content,a,b,m.boards);ed.show();},true));}
}
let catalogState=null,catalogBusy=false;
async function loadCatalog(){const c=await api('/catalog');catalogState=c;return c;}
function catalogLink(label,href){const a=el('a',label);a.href=href;if(href.startsWith('/api/v1/catalog/backup')||href.startsWith('/api/v1/catalog/meeting-backup?'))a.download='';return a;}
async function enrollFromRegistry(s,send){try{const c=await loadCatalog(),available=c.registry.filter(p=>!p.archived&&!s.players.some(x=>x.registryId===p.id));if(!available.length)throw Error('Nenhum cadastro disponível. Ative o Modo Avançado e abra a aba Cadastro.');const ed=editor('Inscrever jogador cadastrado','Inscrever',(f,d)=>{send({type:'enrollRegistry',registryId:f.get('registryId')});d.close();});ed.content.append(fieldControl('Jogador',selectControl('registryId',available.map(p=>[p.id,p.name+' · '+(p.rating??'sem Elo')]),available[0].id)),el('p','A inscrição guarda o nome, clube e Elo atual como dados históricos.'));ed.show();}catch(e){status(e.message,true);}}
async function linkRegistryEditor(s,p,send){try{const c=await loadCatalog(),available=c.registry.filter(x=>!x.archived&&!s.players.some(other=>other.id!==p.id&&other.registryId===x.id));const opts=[['','Sem vínculo'],...available.map(x=>[x.id,x.name+' · '+(x.club||'sem clube')])];if(p.registryId&&!opts.some(x=>x[0]===p.registryId))opts.push([p.registryId,'Vínculo atual (arquivado ou histórico)']);const ed=editor('Vincular cadastro — '+p.name,'Salvar',(f,d)=>{const id=f.get('registryId')||null;if(id===(p.registryId??null)){d.close();return;}if(!confirm('Alterar vínculo permanente? Pode recalcular o Elo local e o histórico do cadastro. Nome, Elo inicial, confrontos e resultados do torneio permanecem os mesmos.'))return;send({type:'linkRegistry',id:p.id,registryId:id,confirm:true});d.close();});ed.content.append(fieldControl('Cadastro',selectControl('registryId',opts,p.registryId??'')),el('p','O vínculo associa a inscrição ao cadastro; não altera os dados usados no emparceiramento.'));ed.show();}catch(e){status(e.message,true);}}
const CATALOG_PENDING='chessking-host-catalog-pending';
function pendingCatalog(){const raw=localStorage.getItem(CATALOG_PENDING);return raw?JSON.parse(raw):null;}
async function submitCatalog(command,revision){
 if(catalogBusy)throw Error('Aguarde a operação de catálogo.');
 catalogBusy=true;try{
  let request=pendingCatalog();
  if(command){if(request)throw Error('Há uma operação pendente. Retome ou descarte na aba Cadastro ou Eventos.');request={revision,operationId:crypto.randomUUID(),command};localStorage.setItem(CATALOG_PENDING,JSON.stringify(request));}
  if(!request)return;
  const next=await api('/config'),result=await commandRequest('/catalog/command',JSON.stringify(request),{'X-ChessKing-CSRF':next.csrf});
  if(result.operation?.id!==request.operationId)throw Error('Confirmação inválida. Retome a operação.');
  if(pendingCatalog()?.operationId===request.operationId)localStorage.removeItem(CATALOG_PENDING);catalogState=result;void checkHostBackup(true);status('Catálogo gravado no SQLite.');return result;
 }catch(e){setTimeout(refreshAdvanced,0);throw e;}finally{catalogBusy=false;}
}
function pendingControls(box){
 const pending=pendingCatalog();if(!pending)return;
 box.append(el('p','Existe uma operação de catálogo aguardando confirmação.'),btn('Retomar operação',async()=>{try{await submitCatalog();await refreshAdvanced();}catch(e){status(e.message,true);}},true),btn('Descartar tentativa local',()=>{if(!catalogBusy&&confirm('Descartar somente a tentativa? Confira se ela já foi gravada antes de criar outra.')){localStorage.removeItem(CATALOG_PENDING);refreshAdvanced();}},true));
}
function registryEditor(c,p){
 const id=p?.id??crypto.randomUUID();
 const ed=editor(p?'Editar cadastro':'Novo cadastro','Salvar',async(f,d)=>{const baseElo=f.get('elo')===''?null:Number(f.get('elo'));await submitCatalog({type:'saveRegistry',record:{id,name:f.get('name'),club:f.get('club'),baseElo,archived:f.get('archived')==='yes'}},c.revision);d.close();await refreshAdvanced();});
 const name=inputControl('name','text',p?.name),club=inputControl('club','text',p?.club),elo=inputControl('elo','number',p?.baseElo);name.required=true;name.maxLength=100;club.maxLength=80;elo.min=1;elo.max=4000;ed.content.append(fieldControl('Nome',name),fieldControl('Turma / clube',club),fieldControl('Elo base',elo),fieldControl('Situação',selectControl('archived',[['no','Ativo'],['yes','Arquivado']],p?.archived?'yes':'no')),el('p','Alterações atuam no cadastro permanente, sem modificar inscrições ou resultados anteriores.'));ed.show();
}
function showRegistryProfile(p){
 const ed=editor(p.name,'Fechar',(f,d)=>d.close());ed.content.append(el('p',(p.club||'Sem turma / clube')+' · '+(p.archived?'Arquivado':'Ativo')),metricCards([['Elo base',p.baseElo],['Elo local',p.rating],['Δ acumulado',profileNumber(p.delta)],['Torneios concluídos',p.events],['Partidas jogadas',p.played],['V / E / D',p.wins+' / '+p.draws+' / '+p.losses]]),el('h3','Histórico de torneios'));
 if(!p.history?.length)ed.content.append(el('p','Ainda sem torneios vinculados.'));
 else for(const h of p.history){const card=el('div',undefined,'game');card.append(el('strong',h.name),el('p',h.format+' · '+(h.finished?(h.counted?'Concluído':'Cópia não contabilizada'):'Em andamento')),el('p',h.position+'º · '+profileNumber(h.points)+' pts · Elo inicial '+profileNumber(h.initial)+' · Δ '+profileNumber(h.delta)+(h.finished?'':' (provisório)')));ed.content.append(card);}
 ed.show();
}
function renderRegistry(c){const box=$('registry-content');box.replaceChildren(el('h2','Cadastro permanente'),el('p','Elo local calculado pelas competições individuais concluídas, uma por origem. Não é rating oficial.'),btn('+ Novo cadastro',()=>registryEditor(c,null)),btn('Atualizar',refreshAdvanced,true));pendingControls(box);const search=inputControl('search');search.placeholder='Buscar por nome ou clube';search.setAttribute('aria-label','Buscar cadastro');const list=el('div');const state=selectControl('registryState',[['all','Todos'],['active','Ativos'],['archived','Arquivados']],'all');box.append(search,fieldControl('Situação',state),btn('Exportar cadastro CSV',()=>eventCSV([['Nome','Clube','Elo base','Elo local','Torneios','Situação'],...filtered().map(p=>[p.name,p.club,p.baseElo,p.rating,p.events,p.archived?'Arquivado':'Ativo'])],'ChessKing-Cadastro.csv'),true),list);function filtered(){const needle=search.value.toLocaleLowerCase('pt-BR');return c.registry.filter(p=>(p.name+' '+p.club).toLocaleLowerCase('pt-BR') .includes(needle)&&(state.value==='all'||(state.value==='archived')===!!p.archived));}function filter(){const rows=filtered();const t=table(['Nome','Turma / clube','Elo base','Elo local','Torneios','Situação','Ações'],rows.map(p=>[p.name,p.club,p.baseElo,p.rating,p.events,p.archived?'Arquivado':'Ativo','']));[...t.querySelectorAll('tbody tr')].forEach((tr,i)=>{tr.firstElementChild.replaceChildren(btn(rows[i].name,()=>showRegistryProfile(rows[i]),true));tr.firstElementChild.firstElementChild.classList.add('profile-link');tr.lastElementChild.append(btn('Editar',()=>registryEditor(c,rows[i]),true));});list.replaceChildren(t);if(!rows.length)list.append(el('p','Nenhum cadastro encontrado.'));}search.oninput=state.onchange=filter;filter();}
function meetingEditor(c,g){
 const ed=editor(g?'Editar evento':'Novo evento multicategorias','Salvar evento',async(f,d)=>{const refs=entries.filter(e=>e.check.checked).map(e=>({kind:e.s.kind,id:e.s.id,start:Number(e.start.value)}));await submitCatalog({type:'saveMeeting',meeting:{id:g?.id??id,name:f.get('name'),refs}},c.revision);d.close();await refreshAdvanced();}),id=crypto.randomUUID(),name=inputControl('name','text',g?.name),entries=[];name.required=true;name.maxLength=100;ed.content.append(fieldControl('Nome do evento',name),el('p','Selecione as competições e a mesa inicial de cada uma. O agrupamento não altera os resultados nem os números nos painéis dos árbitros.'));
 for(const [i,s] of c.sessions.entries()){const ref=g?.refs.find(r=>r.id===s.id),check=inputControl('s'+i,'checkbox'),start=inputControl('start'+i,'number',ref?.start??1);check.checked=!!ref;start.min=1;start.max=1000000;start.required=true;const row=el('div',undefined,'game'),label=el('label',undefined,'permission-option');label.append(check,document.createTextNode(s.name+' · '+(s.kind==='team'?'Equipes':'Individual')));row.append(label,fieldControl('Mesa inicial',start));ed.content.append(row);entries.push({s,check,start});}
 ed.show();
}
async function eventCSV(rows,name='ChessKing-Evento.csv'){try{await ChessDownload.save(ChessInterface.csv(rows),name,'text/csv',true);}catch(e){status(e.message,true);}}
function clearPrintSelection(){document.querySelectorAll('.print-target').forEach(x=>x.classList.remove('print-target'));document.body.classList.remove('print-selection');}
window.addEventListener('afterprint',clearPrintSelection);
function printSection(node=null){clearPrintSelection();if(node){node.classList.add('print-target');document.body.classList.add('print-selection');}void ChessDownload.print(true);}
function renderMeetings(c){const box=$('meetings-content');box.replaceChildren(el('h2','Eventos multicategorias'),btn('+ Novo evento',()=>meetingEditor(c,null)),btn('Atualizar',refreshAdvanced,true));pendingControls(box);for(const g of c.meetings){const card=el('div',undefined,'game');card.append(el('h3',g.name),catalogLink('Backup do evento (JSON)','/api/v1/catalog/meeting-backup?event='+encodeURIComponent(g.id)),btn('Editar evento',()=>meetingEditor(c,g),true),btn('Distribuir mesas',async()=>{if(!confirm('Redistribuir intervalos de mesas deste evento?'))return;try{await submitCatalog({type:'allocateMeeting',id:g.id},c.revision);await refreshAdvanced();}catch(e){status(e.message,true);}},true),btn('Imprimir / PDF',()=>printSection(card),true),btn('Remover agrupamento',async()=>{if(!confirm('Remover apenas o agrupamento? As competições serão preservadas.'))return;try{await submitCatalog({type:'removeMeeting',id:g.id},c.revision);await refreshAdvanced();}catch(e){status(e.message,true);}},true),table(['Competição','Sistema','Mesas previstas','Rodadas concluídas','Situação'],g.rows.map(r=>[r.name,r.format,r.count?r.start+'–'+r.end:'—',r.done+'/'+r.total,r.closed?'Concluída':'Em andamento'])));const rowsTable=card.querySelector('tbody');[...rowsTable.rows].forEach((tr,i)=>{const r=g.rows[i];tr.firstElementChild.replaceChildren(btn(r.name,()=>selectSession(r.id),true));});for(const [a,b] of g.overlaps)card.append(el('p','Sobreposição de mesas: '+a+' / '+b,'error'));for(const x of g.conflicts.confirmed)card.append(el('p','Cadastro inscrito em mais de uma competição: '+x.name+' · '+x.competitions.join(' / '),'error'));for(const x of g.conflicts.possible)card.append(el('p','Possível coincidência de nome: '+x.name+' · '+x.competitions.join(' / ')));if(g.tables.length){const head=['Competição','Rodada','Mesa geral','Mesa interna','Brancas','Pretas','Resultado'];card.append(el('h4','Mapa das mesas · última rodada de cada competição'),table(head,g.tables),btn('Exportar mapa CSV',()=>eventCSV([head,...g.tables]),true));}if(g.awards.length)card.append(el('h4','Premiação calculada'),btn('Exportar premiação CSV',()=>eventCSV([['Competição','Grupo','Participante','Prêmio','Situação'],...g.awards.map(r=>[r.competition,r.group,r.name,r.place,r.closed?'Concluído':'Provisório'])],'ChessKing-Evento-premiacao.csv'),true),table(['Competição','Grupo','Participante','Prêmio','Situação'],g.awards.map(r=>[r.competition,r.group,r.name,r.place,r.closed?'Concluído':'Provisório'])));box.append(card);}if(!c.meetings.length)box.append(el('p','Nenhum evento criado.'));}
const HOST_BACKUP_KEY='chessking-host-backup-meta-v1';
let hostBackupMeta={lastFull:0,changes:0,remind:true,fingerprint:null,requested:null},hostBackupStatus=null,backupCheckAt=0,backupCheckBusy=false;
try{const m=JSON.parse(localStorage.getItem(HOST_BACKUP_KEY));if(m&&typeof m==='object'){if(Number.isFinite(m.lastFull)&&m.lastFull>=0)hostBackupMeta.lastFull=m.lastFull;if(Number.isFinite(m.changes)&&m.changes>=0)hostBackupMeta.changes=m.changes;hostBackupMeta.remind=m.remind!==false;for(const k of ['fingerprint','requested'])if(typeof m[k]==='string'&&/^[a-f0-9]{64}$/.test(m[k]))hostBackupMeta[k]=m[k];}}catch{}
function persistHostBackup(){try{localStorage.setItem(HOST_BACKUP_KEY,JSON.stringify(hostBackupMeta));}catch{}}
function drawBackupReminder(){const node=$('backup-reminder');if(!node)return;node.hidden=!hostBackupStatus||!hostBackupMeta.remind||(!ChessInterface.backupReminder(hostBackupMeta,hostBackupStatus.hasData)&&hostBackupMeta.requested===null);node.textContent='Lembrete: exporte um backup geral em Ajustes → Dados e backups.';}
async function checkHostBackup(force=false){if(backupCheckBusy||!force&&Date.now()-backupCheckAt<30000)return;backupCheckBusy=true;try{const next=await api('/catalog/backup-status');if(hostBackupMeta.fingerprint&&hostBackupMeta.fingerprint!==next.fingerprint)hostBackupMeta.changes++;hostBackupMeta.fingerprint=next.fingerprint;hostBackupStatus=next;backupCheckAt=Date.now();persistHostBackup();drawBackupReminder();}catch{/* Reminder must not block competition operations. */}finally{backupCheckBusy=false;}}
function hostBackupControls(box){
 const download=catalogLink('Baixar backup geral JSON','/api/v1/catalog/backup');
 download.addEventListener('click',async e=>{e.preventDefault();try{const snapshot=await api('/catalog/backup-status');hostBackupMeta.requested=snapshot.fingerprint;persistHostBackup();const a=catalogLink('Backup','/api/v1/catalog/backup');document.body.append(a);a.click();a.remove();status('Download solicitado. Depois de conferir o arquivo, confirme abaixo que o salvou.');}catch(e){status(e.message,true);}});
 const label=el('label',' Lembrar de realizar backup'),check=inputControl('backup-reminder-pref','checkbox');check.checked=hostBackupMeta.remind;label.prepend(check);check.onchange=()=>{hostBackupMeta.remind=check.checked;persistHostBackup();drawBackupReminder();};
 const saved=el('p',hostBackupMeta.lastFull?'Último backup confirmado neste dispositivo: '+new Date(hostBackupMeta.lastFull).toLocaleString('pt-BR'):'Nenhum backup confirmado neste dispositivo.');
 const confirmSaved=btn('Confirmar que salvei o backup',async()=>{if(!hostBackupMeta.requested){status('Solicite o backup geral antes de confirmar.',true);return;}if(!confirm('Você verificou que o arquivo JSON foi salvo fora do aplicativo?'))return;try{const next=await api('/catalog/backup-status');hostBackupMeta.lastFull=Date.now();hostBackupMeta.changes=next.fingerprint===hostBackupMeta.requested?0:10;hostBackupMeta.fingerprint=next.fingerprint;hostBackupMeta.requested=null;hostBackupStatus=next;persistHostBackup();drawBackupReminder();saved.textContent='Último backup confirmado neste dispositivo: '+new Date(hostBackupMeta.lastFull).toLocaleString('pt-BR');if(hostBackupMeta.changes)status('O acervo mudou após solicitar o backup. Exporte novamente para obter os dados atuais.');else status('Backup registrado como salvo por você.');}catch(e){status(e.message,true);}},true);
 box.append(download,label,saved,confirmSaved);void checkHostBackup(true);
}
function renderData(){const box=$('data-content');box.replaceChildren(el('h2','Dados e relatórios'),el('p','Os relatórios consultam as competições confirmadas no SQLite. Atualize a página de relatório para buscar novos resultados.'),catalogLink('Abrir estatísticas avançadas','/reports/statistics.html'),el('p','Backup de competições, cadastro e eventos, compatível com o modo Local. Não inclui credenciais, histórico de operações nem fila de colaboração.'),el('p',config?.mobile?'Guarde backups JSON fora do aparelho. A exportação não inclui credenciais e auditoria do Host.':'Para recuperação completa do Host, encerre o servidor e copie a pasta data inteira.'));hostBackupControls(box);renderBackupImport(box);if(config?.mobile){box.append(el('p','No Android, use Dados antigos na barra superior para migrar o armazenamento anterior.'));return;}const legacy=el('a','Abrir Local clássico — consultar dados anteriores');legacy.href='/local/';box.append(el('p','O Local clássico mantém seus dados separados. Use a importação acima para migrar para o Gerenciador sem substituir os dados existentes.'),legacy);}
async function refreshAdvanced(){const tab=workspace.active();try{if(tab==='data'){renderData();return;}if(!['registry','meetings'].includes(tab))return;const c=await loadCatalog();if(workspace.active()!==tab)return;if(tab==='registry')renderRegistry(c);else renderMeetings(c);}catch(e){status(e.message,true);}}
function setupAdvanced(){for(const id of ['registry','meetings','data'])$('tab-'+id).addEventListener('click',refreshAdvanced);$('workspace-tabs').addEventListener('keydown',()=>setTimeout(refreshAdvanced,0));}
let awardSession=null,awardFilter='all',awardWinners=false;
function renderAwards(parent,s,send){
 parent.querySelector('#award-summary')?.remove();const box=el('div');box.id='award-summary';parent.append(box);
 if(awardSession!==s.id){awardSession=s.id;awardFilter='all';awardWinners=false;}
 const groups=s.awardReport??[];if(awardFilter!=='all'&&!groups.some(g=>g.id===awardFilter))awardFilter='all';
 box.append(el('h3','Premiação por grupos'),el('p',(s.finished?'Resultado final':'Prévia — torneio em andamento')+' · '+(s.exclusiveAwards?'Prêmios exclusivos por ordem dos grupos':'Prêmios acumuláveis')),el('p','Jogadores inativos não recebem prêmio. Resolva empates absolutos segundo o regulamento antes da homologação.'));
 if(s.state==='active')box.append(btn('Configurar premiação',()=>awardEditor(s,send),true),btn('Colunas dos relatórios',()=>$('tab-settings').click(),true));
 if(!groups.length){box.append(el('p','Nenhum grupo de premiação configurado.'));return;}
 const filters=el('div',undefined,'row'),pick=selectControl('awardGroup',[['all','Todos os grupos'],...groups.map(g=>[g.id,g.name])],awardFilter),only=inputControl('awardWinners','checkbox'),label=el('label',' Somente premiados'),area=el('div');only.checked=awardWinners;label.prepend(only);filters.append(fieldControl('Grupo',pick),label);box.append(filters,area);
 const cols=s.settings?.reportColumns??[],headers=cols.flatMap(k=>k==='ties'?s.settings.tieOrder.map(x=>ChessEngine.CRITERIA[x].label):[ChessCategories.COLUMNS[k]]),values=p=>cols.flatMap(k=>k==='ties'?p.ties:[p[k]??'—']);
 box.append(btn('Exportar premiação CSV',()=>eventCSV([['Grupo','Posição','Jogador','Pontos','Prêmio',...headers],...groups.filter(g=>pick.value==='all'||g.id===pick.value).flatMap(g=>g.rows.filter(p=>!only.checked||p.award!=null).map(p=>[g.name,p.position,p.name,p.points,p.award??'',...values(p)]))],'ChessKing-Premiacao.csv'),true));
 function draw(){awardFilter=pick.value;awardWinners=only.checked;area.replaceChildren();for(const g of groups.filter(g=>awardFilter==='all'||g.id===awardFilter)){const rows=g.rows.filter(p=>!awardWinners||p.award!=null);area.append(el('h4',g.name),el('p',g.rows.length+' participantes · '+g.rows.filter(p=>p.award!=null).length+' premiados'));if(!rows.length){area.append(el('p','Nenhum participante neste filtro.'));continue;}const grid=table(['Posição no grupo','Jogador','Pontos','Prêmio',...headers],rows.map(p=>[p.position,p.name,p.points,p.award==null?'—':p.award+'º',...values(p)]));grid.querySelectorAll('tbody tr').forEach((tr,i)=>{if(rows[i].award!=null)tr.classList.add('award-winner');});area.append(grid);}}
 pick.onchange=only.onchange=draw;draw();
}
function awardEditor(s,send){
 const rows=[];
 const ed=editor('Grupos de premiação','Salvar configuração',(f,d)=>{
  const groups=Array.from(area.children).map(node=>rows.find(r=>r.node===node)).map(r=>{const type=r.type.value,g={id:r.id,name:r.name.value.trim(),type,top:Number(r.top.value)};if(['category','school','club'].includes(type))g.value=r.value.value.trim();if(type==='age'){g.min=Number(r.min.value);g.max=Number(r.max.value);}ChessCategories.validateGroup(g);return g;});
  send({type:'awardSettings',groups,exclusive:exclusive.checked});d.close();
 });
 const exclusive=inputControl('exclusive','checkbox');exclusive.checked=s.exclusiveAwards;
 ed.content.append(fieldControl('Uma premiação por jogador (ordem dos grupos)',exclusive));
 const area=el('div');
 function add(g={id:crypto.randomUUID(),name:'',type:'all',top:3}){
  if(rows.filter(r=>r.node.isConnected).length>=100)return;
  const node=el('div',undefined,'game'),name=inputControl('name','text',g.name),type=selectControl('type',Object.entries(ChessCategories.TYPES),g.type),top=inputControl('top','number',g.top),value=inputControl('value','text',g.value),min=inputControl('min','number',g.min??0),max=inputControl('max','number',g.max??120);
  name.required=true;name.maxLength=80;top.min=0;top.max=200;min.min=max.min=0;min.max=max.max=120;value.maxLength=80;
  const vr=fieldControl('Valor exato do grupo',value),ar=fieldControl('Idade mínima',min),br=fieldControl('Idade máxima',max);
  function toggle(){vr.hidden=!['category','school','club'].includes(type.value);ar.hidden=br.hidden=type.value!=='age';value.disabled=vr.hidden;min.disabled=max.disabled=ar.hidden;}
  type.onchange=toggle;toggle();node.append(fieldControl('Nome do grupo',name),fieldControl('Critério',type),fieldControl('Número de premiados',top),vr,ar,br,btn('↑ Subir',()=>{if(node.previousElementSibling)area.insertBefore(node,node.previousElementSibling);},true),btn('↓ Descer',()=>{if(node.nextElementSibling)area.insertBefore(node.nextElementSibling,node);},true),btn('Remover grupo',()=>node.remove(),true));area.append(node);rows.push({node,id:g.id,name,type,top,value,min,max});
 }
 ed.content.append(area,btn('+ Grupo',()=>add(),true));for(const g of s.awards??[])add(g);ed.show();
}
const BACKUP_PENDING='chessking-host-backup-pending-v1';
let backupBusy=false;
function backupPending(){const raw=localStorage.getItem(BACKUP_PENDING);return raw?JSON.parse(raw):null;}
function clearBackupPending(id){if(backupPending()?.operationId===id)localStorage.removeItem(BACKUP_PENDING);}
function backupSummary(s){return [
 ['Torneios individuais adicionados',s.individualAdded],['Torneios coletivos adicionados',s.teamAdded],['Competições preservadas',s.competitionsSkipped],['Cadastros adicionados',s.registryAdded],['Cadastros reutilizados',s.registryReused],['Cadastros conflitantes isolados',s.registryIsolated],['Eventos adicionados',s.meetingsAdded],['Eventos ignorados',s.meetingsSkipped]
];}
async function backupPost(path,raw){const c=await api('/config');return api(path,{method:'POST',headers:{'Content-Type':'application/json','X-ChessKing-CSRF':c.csrf},body:raw,signal:AbortSignal.timeout(60000)});}
async function backupDigest(raw){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),x=>x.toString(16).padStart(2,'0')).join('');}
function renderBackupImport(parent){
 const section=el('section',undefined,'game'),file=inputControl('backupFile','file'),mode=selectControl('backupMode',[['merge','Mesclar sem duplicar (recomendado)'],['copy','Criar cópias das competições e eventos']], 'merge'),area=el('div'),message=el('p');message.setAttribute('role','status');file.accept='.json,application/json';file.id='backup-import-file';
 let preview=null,raw=null,version=0,warnings=[];
 const source=selectControl('importSource',[['json','Backup JSON'],...(config?.mobile?[]:[['local','Local clássico deste navegador']]),['trf','Arquivo TRF16/TRF26']],'json'),trfMode=selectControl('trfMode',[['roster','Apenas participantes'],['swiss','Participantes e histórico suíço compatível']],'roster'),trfLimit=inputControl('trfLimit','number',5);trfLimit.min=1;trfLimit.max=50;const trfOptions=el('div');trfOptions.append(fieldControl('Conteúdo TRF',trfMode),fieldControl('Rodadas planejadas (1–50)',trfLimit));const fileField=fieldControl('Arquivo de importação (JSON até 32 MiB / TRF até 2 MB)',file);
 const recipe=()=>({source:source.value,...(source.value==='trf'?{mode:trfMode.value,limit:Number(trfLimit.value)}:{})});
 function syncFields(){fileField.hidden=source.value==='local';file.accept=source.value==='trf'?'.trf,.txt,text/plain':'.json,application/json';trfOptions.hidden=source.value!=='trf';}
 function useRecipe(p){source.value=p?.source??'json';if(source.value==='trf'){trfMode.value=p.mode;trfLimit.value=p.limit;}syncFields();}
 try{const pending=backupPending();if(pending?.recipe)useRecipe(pending.recipe);else syncFields();}catch{syncFields();}
 section.append(el('h2','Importar competições'),el('p','Importe dados para o Gerenciador SQLite. Nenhuma sessão existente é apagada ou substituída. Sessões novas entram sem convites.'),fieldControl('Origem',source),fileField,trfOptions,fieldControl('Modo de importação',mode));
 const previewBtn=btn('Analisar backup',async()=>{if(backupBusy)return;await perform(async()=>{
  if(backupPending())throw Error('Há uma importação aguardando confirmação. Consulte o recibo ou retome antes de iniciar outra.');
  if(source.value==='local'&&mode.value!=='merge')throw Error('Use Mesclar sem duplicar para migrar o Local clássico.');const v=version,r=await readFile(recipe());raw=r.raw;warnings=r.warnings;const p=await backupPost('/catalog/backup-preview?mode='+mode.value,raw);if(v!==version)return;preview=p;showPreview(p);
 });});
 const pendingBox=el('div');section.append(previewBtn,pendingBox,message,area);parent.append(section);
 function invalidate(){version++;preview=null;raw=null;area.replaceChildren();}
 file.onchange=mode.onchange=trfMode.onchange=trfLimit.onchange=invalidate;source.onchange=()=>{invalidate();syncFields();if(source.value==='local')mode.value='merge';};
 async function readFile(r={source:'json'}){if(r.source==='local')return ChessImportSources.local(localStorage.getItem('chessking-v1'));const f=file.files[0];if(!f)throw Error('Escolha o arquivo original.');if(r.source==='trf'){if(f.size>2000000)throw Error('TRF acima do limite de 2 MB.');return ChessImportSources.trf(await f.text(),r);}if(f.size>32*1024*1024)throw Error('O arquivo excede 32 MiB.');return {raw:await f.text(),warnings:[]};}
 async function perform(fn){if(backupBusy)return;backupBusy=true;file.disabled=mode.disabled=source.disabled=trfMode.disabled=trfLimit.disabled=previewBtn.disabled=true;message.textContent='Processando…';try{await fn();if(message.textContent==='Processando…')message.textContent='';}catch(e){message.textContent=e.message;message.className='error';}finally{backupBusy=false;file.disabled=mode.disabled=source.disabled=trfMode.disabled=trfLimit.disabled=previewBtn.disabled=false;showPending();}}
 function showPreview(p){area.replaceChildren(el('h3','Prévia — nenhuma alteração realizada'),table(['Operação','Quantidade'],backupSummary(p.stats)),table(['Competição','Modalidade','Ação'],p.items.map(x=>[x.name,x.kind==='team'?'Equipes':'Individual',x.action==='add'?'Adicionar':x.reason])));
  for(const w of [...warnings,...p.warnings])area.append(el('p',w,'error'));
  if(p.mode==='copy')area.append(el('p','As cópias compartilham a origem histórica para evitar dupla contagem de Elo. Elas serão sessões independentes.'));
  area.append(btn('Confirmar importação',async()=>perform(async()=>{
   if(backupPending())throw Error('Já existe uma importação pendente.');
   if(preview!==p||raw===null)throw Error('Faça uma nova prévia.');if(source.value==='local'&&(await readFile(recipe())).raw!==raw){invalidate();throw Error('O Local clássico mudou depois da prévia. Analise novamente.');}
   if(!confirm('Importar as competições e cadastros indicados? Nenhum dado existente será substituído.'))return;
   const request={operationId:crypto.randomUUID(),mode:p.mode,token:p.token,hash:await backupDigest(raw),name:source.value==='local'?'Local clássico':file.files[0]?.name??'backup.json',recipe:recipe()};
   if(backupPending())throw Error('Outra aba iniciou uma importação.');
   localStorage.setItem(BACKUP_PENDING,JSON.stringify(request));await commit(request,raw);
  })));
 }
 async function commit(p,text){if(await backupDigest(text)!==p.hash)throw Error('O arquivo selecionado não é o mesmo da tentativa original.');const q=new URLSearchParams({mode:p.mode,preview:p.token,operation:p.operationId});const r=await backupPost('/catalog/backup-import?'+q,text);if(r.operationId!==p.operationId)throw Error('Recibo inválido. Consulte novamente.');complete(p,r);}
 function complete(p,r){clearBackupPending(p.operationId);invalidate();message.className='';message.textContent='Importação confirmada no SQLite.';area.replaceChildren(el('h3','Resultado da importação'),table(['Operação','Quantidade'],backupSummary(r.stats)),btn('Abrir torneios',()=>{workspace.select('sessions');run(()=>refresh());},true));for(const w of r.warnings??[])area.append(el('p',w,'error'));status('Backup importado. Consulte a lista de torneios.');}
 function showPending(){pendingBox.replaceChildren();let p;try{p=backupPending();}catch(e){pendingBox.append(el('p','Registro local de importação inválido. Preserve os dados e confira a importação.','error'));return;}if(!p)return;
  pendingBox.append(el('p','Importação aguardando confirmação: '+p.name),btn('Consultar recibo',()=>perform(async()=>{const r=await api('/catalog/backup-receipt?operation='+encodeURIComponent(p.operationId));if(r.committed)complete(p,r);else message.textContent='Ainda não há recibo. Selecione o mesmo arquivo e retome a tentativa.';}),true),btn('Retomar importação',()=>perform(async()=>{const r=await api('/catalog/backup-receipt?operation='+encodeURIComponent(p.operationId));if(r.committed){complete(p,r);return;}useRecipe(p.recipe);await commit(p,(await readFile(p.recipe)).raw);}),true),btn('Descartar tentativa local',()=>perform(async()=>{const r=await api('/catalog/backup-receipt?operation='+encodeURIComponent(p.operationId));if(r.committed){complete(p,r);return;}if(confirm('Não foi localizado um recibo. Descartar a tentativa local? Uma operação em andamento ainda pode ser gravada; confira a lista antes de importar novamente.')){clearBackupPending(p.operationId);invalidate();message.textContent='Tentativa descartada. Faça nova prévia.';}}),true));
 }
 showPending();
}
function availabilityEditor(s,send){
 const ed=editor('Disponibilidade da próxima rodada','Salvar disponibilidade',(f,d)=>{const players=s.players.map((p,i)=>{const v=f.get('p'+i);return {id:p.id,active:v!=='inactive',points:['0','0.5','1'].includes(v)?Number(v):null};});send({type:'availability',players});d.close();});
 ed.content.append(el('p','Folgas solicitadas valem uma rodada e são consumidas ao gerar o emparceiramento. Inativo permanece fora até ser reativado.'));
 for(const [i,p] of s.players.entries())ed.content.append(fieldControl(p.name+' (#'+p.seed+')',selectControl('p'+i,[['normal','Jogar normalmente'],['0','Folga · 0 pt'],['0.5','Folga · ½ pt'],['1','Folga · 1 pt'],['inactive','Inativo']],p.active===false?'inactive':p.nextBye===undefined?'normal':String(p.nextBye))));
 ed.show();
}
function renderManualActions(box,s,send){
 if(s.canManual)box.append(btn('Montar próxima rodada manual',()=>manualPairEditor(s,send,false),true));
 if(s.canReplacePairing)box.append(btn('Editar confrontos pendentes',()=>manualPairEditor(s,send,true),true));

}
function manualPairEditor(s,send,replace){
 const team=s.kind==='team',roster=team?s.teams:replace?s.players.filter(p=>s.pairing.some(g=>g.byeKind!=='requested'&&(g.white===p.id||g.black===p.id))):s.players.filter(p=>p.active!==false&&p.nextBye===undefined);
 const options=roster.map((p,i)=>[p.id,p.name+' (#'+(p.seed??i+1)+')']),ids=roster.map(p=>p.id);
 const draft=replace?s.pairing.filter(g=>g.byeKind!=='requested'):Array.from({length:Math.ceil(ids.length/2)},(_,i)=>({white:ids[i*2],black:ids[i*2+1]??null,byePoints:s.byePoints??1}));
 const ed=editor(replace?'Editar confrontos pendentes':'Montar próxima rodada','Salvar emparceiramento',(f,d)=>{
  const games=draft.map((g,i)=>({white:f.get('w'+i),black:g.black?f.get('b'+i):null,...(!g.black&&!team?{byePoints:Number(f.get('p'+i))}:{})}));const seen=games.flatMap(g=>g.black?[g.white,g.black]:[g.white]);if(seen.length!==ids.length||new Set(seen).size!==ids.length||seen.some(id=>!ids.includes(id)))throw Error('Distribua cada participante disponível exatamente uma vez.');
  if(replace&&!confirm('Substituir os confrontos pendentes? Seleções de resultado ainda não salvas pelos árbitros serão invalidadas.'))return;
  send({type:'manualPairing',games,replace,round:s.round,confirmExceptions:f.get('reason')?.trim().length>0,reason:f.get('reason')??''});d.close();workspace.select('rounds');
 });
 ed.content.append(el('p',team?'Cada equipe deve aparecer exatamente uma vez. Repetições serão recusadas pelo motor.':'As folgas solicitadas ficam reservadas. Confrontos repetidos serão recusados. Se houver exceções de cor ou de folga, informe a justificativa.'));
 for(const [i,g] of draft.entries()){const row=el('div',undefined,'game');row.append(el('h3',g.black?'Confronto '+(i+1):'Folga'),fieldControl(team?'Equipe A':'Brancas / folga',selectControl('w'+i,options,g.white)));if(g.black)row.append(fieldControl(team?'Equipe B':'Pretas',selectControl('b'+i,options,g.black)));else if(!team)row.append(fieldControl('Pontos da folga',selectControl('p'+i,[[0,'0'],[.5,'½'],[1,'1']],String(g.byePoints))));ed.content.append(row);}
 if(!team){const reason=inputControl('reason');reason.maxLength=300;ed.content.append(fieldControl('Justificativa para exceções (se aplicável)',reason));}
 ed.show();
}
