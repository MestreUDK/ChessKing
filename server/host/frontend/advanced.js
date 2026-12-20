'use strict';
// Administrative views. No mutation is sent through the LAN listener.
function renderTeams(box,s,send){
 box.append(el('h2','Equipes · '+s.settings.boards+' tabuleiro(s)'),el('p',s.teams.length+' equipe(s) · '+s.settings.limit+' rodada(s) prevista(s)'));
 if(s.canEditTeams){box.append(btn('+ Equipe',()=>teamEditor(s,null,send)));if(s.canGenerate)box.append(btn('Gerar 1ª rodada',()=>{send({type:'generate'});workspace.select('rounds');}));}
 else if(s.round)box.append(el('p','Composição protegida após a primeira rodada. Altere a escalação em Rodadas antes de registrar resultados.'));
 for(const team of s.teams){const row=el('div',undefined,'game');row.append(el('h3',team.name),el('p',team.captain?'Capitão: '+team.captain:'Sem capitão informado'),el('p','Titulares e reservas (na ordem): '+team.members.map((p,i)=>(i+1)+'. '+p.name).join(' · ')));if(s.canEditTeams)row.append(btn('Editar equipe',()=>teamEditor(s,team,send),true),btn('Remover equipe',()=>{if(confirm('Remover '+team.name+'?'))send({type:'removeTeam',id:team.id});},true));box.append(row);}
}
function teamEditor(s,team,send){
 const ed=editor(team?'Editar equipe':'Nova equipe','Salvar equipe',(f,d)=>{const members=f.get('members').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(members.length<s.settings.boards||members.length>32||members.some(x=>x.length>100))throw Error('Informe de '+s.settings.boards+' a 32 integrantes (até 100 caracteres por nome).');send({type:team?'editTeam':'addTeam',id:team?.id,team:{name:f.get('name'),captain:f.get('captain'),members}});d.close();});
 const name=inputControl('name','text',team?.name),captain=inputControl('captain','text',team?.captain),members=el('textarea');name.required=true;name.maxLength=captain.maxLength=100;members.name='members';members.rows=8;members.required=true;members.value=team?.members.map(p=>p.name).join('\n')??'';ed.content.append(fieldControl('Nome da equipe',name),fieldControl('Capitão (opcional)',captain),fieldControl('Integrantes — um por linha, titulares primeiro',members));ed.show();
}
function renderLineupActions(box,s,send){
 for(const [i,m] of s.lineups.entries()){if(!m.b||m.boards.some(g=>g.result!==null))continue;const a=s.teams.find(t=>t.id===m.a),b=s.teams.find(t=>t.id===m.b);box.append(btn('Escalação: '+a.name+' × '+b.name,()=>{const ed=editor('Escalação do confronto','Salvar escalação',(f,d)=>{const a=[],b=[];for(let j=0;j<s.settings.boards;j++){a.push(f.get('a'+j));b.push(f.get('b'+j));}if(new Set(a).size!==a.length||new Set(b).size!==b.length)throw Error('Um jogador só pode ocupar um tabuleiro.');send({type:'lineup',round:s.round,game:i,a,b});d.close();});for(const [j,g] of m.boards.entries()){ed.content.append(el('h3','Tabuleiro '+(j+1)),fieldControl(a.name,selectControl('a'+j,a.members.map(p=>[p.id,p.name]),g.a)),fieldControl(b.name,selectControl('b'+j,b.members.map(p=>[p.id,p.name]),g.b)));}ed.show();},true));}
}
let catalogState=null,catalogBusy=false;
async function loadCatalog(){const c=await api('/catalog');catalogState=c;return c;}
function reportLink(label,href){const a=el('a',label);a.href=href;return a;}
async function enrollFromRegistry(s,send){try{const c=await loadCatalog(),available=c.registry.filter(p=>!p.archived&&!s.players.some(x=>x.registryId===p.id));if(!available.length)throw Error('Nenhum cadastro disponível. Abra a aba Cadastro.');const ed=editor('Inscrever jogador cadastrado','Inscrever',(f,d)=>{send({type:'enrollRegistry',registryId:f.get('registryId')});d.close();});ed.content.append(fieldControl('Jogador',selectControl('registryId',available.map(p=>[p.id,p.name+' · '+(p.rating??'sem Elo')]),available[0].id)),el('p','A inscrição guarda o nome, clube e Elo atual como dados históricos.'));ed.show();}catch(e){status(e.message,true);}}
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
  if(pendingCatalog()?.operationId===request.operationId)localStorage.removeItem(CATALOG_PENDING);catalogState=result;status('Catálogo gravado no SQLite.');return result;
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
function renderRegistry(c){const box=$('registry-content');box.replaceChildren(el('h2','Cadastro permanente'),el('p','Elo local calculado pelas competições individuais concluídas, uma por origem. Não é rating oficial.'),btn('+ Novo cadastro',()=>registryEditor(c,null)),btn('Atualizar',refreshAdvanced,true));pendingControls(box);const search=inputControl('search');search.placeholder='Buscar por nome ou clube';search.setAttribute('aria-label','Buscar cadastro');const list=el('div');box.append(search,list);function filter(){const needle=search.value.toLocaleLowerCase('pt-BR'),rows=c.registry.filter(p=>(p.name+' '+p.club).toLocaleLowerCase('pt-BR').includes(needle));const t=table(['Nome','Turma / clube','Elo base','Elo local','Torneios','Situação','Ações'],rows.map(p=>[p.name,p.club,p.baseElo,p.rating,p.events,p.archived?'Arquivado':'Ativo','']));[...t.querySelectorAll('tbody tr')].forEach((tr,i)=>tr.lastElementChild.append(btn('Editar',()=>registryEditor(c,rows[i]),true)));list.replaceChildren(t);if(!rows.length)list.append(el('p','Nenhum cadastro encontrado.'));}search.oninput=filter;filter();}
function meetingEditor(c,g){
 const ed=editor(g?'Editar evento':'Novo evento multicategorias','Salvar evento',async(f,d)=>{const refs=entries.filter(e=>e.check.checked).map(e=>({kind:e.s.kind,id:e.s.id,start:Number(e.start.value)}));await submitCatalog({type:'saveMeeting',meeting:{id:g?.id??id,name:f.get('name'),refs}},c.revision);d.close();await refreshAdvanced();}),id=crypto.randomUUID(),name=inputControl('name','text',g?.name),entries=[];name.required=true;name.maxLength=100;ed.content.append(fieldControl('Nome do evento',name),el('p','Selecione as competições e a mesa inicial de cada uma. O agrupamento não altera os resultados nem os números nos painéis dos árbitros.'));
 for(const [i,s] of c.sessions.entries()){const ref=g?.refs.find(r=>r.id===s.id),check=inputControl('s'+i,'checkbox'),start=inputControl('start'+i,'number',ref?.start??1);check.checked=!!ref;start.min=1;start.max=1000000;start.required=true;const row=el('div',undefined,'game'),label=el('label',undefined,'permission-option');label.append(check,document.createTextNode(s.name+' · '+(s.kind==='team'?'Equipes':'Individual')));row.append(label,fieldControl('Mesa inicial',start));ed.content.append(row);entries.push({s,check,start});}
 ed.show();
}
function eventCSV(rows){const cell=x=>{if(typeof x==='number')return String(x);let s=String(x??'');if(/^[\s\u0000-\u001f\ufeff]*[=+\-@]/u.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};const blob=new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),a=el('a');a.href=URL.createObjectURL(blob);a.download='ChessKing-Evento.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);}
function renderMeetings(c){const box=$('meetings-content');box.replaceChildren(el('h2','Eventos multicategorias'),btn('+ Novo evento',()=>meetingEditor(c,null)),btn('Atualizar',refreshAdvanced,true));pendingControls(box);for(const g of c.meetings){const card=el('div',undefined,'game');card.append(el('h3',g.name),btn('Editar evento',()=>meetingEditor(c,g),true),btn('Remover agrupamento',async()=>{if(!confirm('Remover apenas o agrupamento? As competições serão preservadas.'))return;try{await submitCatalog({type:'removeMeeting',id:g.id},c.revision);await refreshAdvanced();}catch(e){status(e.message,true);}},true),table(['Competição','Sistema','Mesas previstas','Rodadas concluídas','Situação'],g.rows.map(r=>[r.name,r.format,r.count?r.start+'–'+r.end:'—',r.done+'/'+r.total,r.closed?'Concluída':'Em andamento'])));for(const [a,b] of g.overlaps)card.append(el('p','Sobreposição de mesas: '+a+' / '+b,'error'));for(const x of g.conflicts.confirmed)card.append(el('p','Cadastro inscrito em mais de uma competição: '+x.name+' · '+x.competitions.join(' / '),'error'));for(const x of g.conflicts.possible)card.append(el('p','Possível coincidência de nome: '+x.name+' · '+x.competitions.join(' / ')));if(g.tables.length){const head=['Competição','Rodada','Mesa geral','Mesa interna','Brancas','Pretas','Resultado'];card.append(el('h4','Mapa das mesas · última rodada de cada competição'),table(head,g.tables),btn('Exportar mapa CSV',()=>eventCSV([head,...g.tables]),true));}if(g.awards.length)card.append(el('h4','Premiação calculada'),table(['Competição','Grupo','Participante','Prêmio','Situação'],g.awards.map(r=>[r.competition,r.group,r.name,r.place,r.closed?'Concluído':'Provisório'])));box.append(card);}if(!c.meetings.length)box.append(el('p','Nenhum evento criado.'));}
function renderData(){const box=$('data-content');box.replaceChildren(el('h2','Dados e relatórios'),el('p','Os relatórios consultam as competições confirmadas no SQLite. Atualize a página de relatório para buscar novos resultados.'),reportLink('Abrir estatísticas avançadas','/reports/statistics.html'),el('p','Backup de competições, cadastro e eventos, compatível com o modo Local. Não inclui credenciais, histórico de operações nem fila de colaboração.'),reportLink('Baixar backup geral JSON','/api/v1/catalog/backup'),el('p','Para recuperação completa do Host, encerre o servidor e copie a pasta data inteira.'));}
async function refreshAdvanced(){const tab=workspace.active();try{if(tab==='data'){renderData();return;}if(!['registry','meetings'].includes(tab))return;const c=await loadCatalog();if(workspace.active()!==tab)return;if(tab==='registry')renderRegistry(c);else renderMeetings(c);}catch(e){status(e.message,true);}}
function setupAdvanced(){for(const id of ['registry','meetings','data'])$('tab-'+id).addEventListener('click',refreshAdvanced);$('workspace-tabs').addEventListener('keydown',()=>setTimeout(refreshAdvanced,0));}
function renderAwards(parent,s,send){
 parent.querySelector('#award-summary')?.remove();const box=el('div');box.id='award-summary';parent.append(box);
 box.append(el('h3','Premiação por grupos'));
 if(s.state==='active')box.append(btn('Configurar premiação',()=>awardEditor(s,send),true));
 for(const g of s.awardReport??[]){box.append(el('h4',g.name),table(['Posição no grupo','Jogador','Pontos','Prêmio'],g.rows.map(p=>[p.position,p.name,p.points,p.award===null?'—':p.award+'º'])));}
}
function awardEditor(s,send){
 const rows=[];
 const ed=editor('Grupos de premiação','Salvar configuração',(f,d)=>{
  const groups=rows.filter(r=>r.node.isConnected).map(r=>{const type=r.type.value,g={id:r.id,name:r.name.value.trim(),type,top:Number(r.top.value)};if(['category','school','club'].includes(type))g.value=r.value.value.trim();if(type==='age'){g.min=Number(r.min.value);g.max=Number(r.max.value);}ChessCategories.validateGroup(g);return g;});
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
  type.onchange=toggle;toggle();node.append(fieldControl('Nome do grupo',name),fieldControl('Critério',type),fieldControl('Número de premiados',top),vr,ar,br,btn('Remover grupo',()=>node.remove(),true));area.append(node);rows.push({node,id:g.id,name,type,top,value,min,max});
 }
 ed.content.append(area,btn('+ Grupo',()=>add(),true));for(const g of s.awards??[])add(g);ed.show();
}
