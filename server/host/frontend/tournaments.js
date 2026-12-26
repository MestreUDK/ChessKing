'use strict';
// Administrative UI only. No data is made authoritative until the server confirms it.
const CREATE_KEY='chessking-host-create-v1';
const fields={elo:'Elo',club:'Turma / clube',category:'Categoria',school:'Escola',age:'Idade'};
function fieldControl(label,control){const wrap=el('label',label,'host-field');wrap.append(control);return wrap;}
function inputControl(name,type='text',value=''){const n=el('input');n.name=name;n.type=type;n.value=value??'';return n;}
function selectControl(name,entries,value){const n=el('select');n.name=name;for(const [v,l] of entries){const o=el('option',l);o.value=v;n.append(o);}n.value=value;return n;}
function editor(title,submit,handler){
 const d=el('dialog'),form=el('form'),content=el('div'),error=el('p',undefined,'error'),row=el('div',undefined,'row'),save=el('button',submit);
 save.type='submit';error.setAttribute('role','alert');row.append(save,btn('Cancelar',()=>d.close(),true));form.append(content,error,row);d.append(el('h2',title),form);
 form.addEventListener('submit',async e=>{e.preventDefault();if(save.disabled)return;save.disabled=true;error.textContent='';try{await handler(new FormData(form),d);}catch(err){error.textContent=err.message||'Não foi possível concluir.';}finally{save.disabled=false;}});
 d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);return {d,form,content,error,show:()=>d.showModal()};
}
function pendingCreation(){
 const raw=localStorage.getItem(CREATE_KEY);if(raw===null)return null;
 const p=JSON.parse(raw);if(!p||typeof p.creationId!=='string'||!p.settings)throw Error('Registro de criação inválido. Confira os dados do navegador.');
 return p;
}
function refreshCreationNotice(){
 const box=$('creation-pending'),button=$('new-tournament');
 try{const p=pendingCreation();box.hidden=!p;box.textContent=p?'Há uma criação aguardando confirmação: '+p.settings.name+'. Abra o formulário para retomar.':'';button.textContent=p?'Retomar criação':'+ Novo torneio';}
 catch(e){box.hidden=false;box.textContent=e.message;button.disabled=true;}
}
function openCreation(){
 if(busy||!queueReady){status('Aguarde a conexão com o Host.',true);return;}
 if(document.querySelector('dialog[open]'))return;
 if(draft()&&!confirm('Descartar seleção de resultado ainda não salva ao trocar de torneio?'))return;
 let pending;try{pending=pendingCreation();}catch(e){status(e.message,true);return;}
 const initial=pending?.settings??{name:'',format:'swiss',mode:'auto',limit:5,color:'random'};
 const ed=editor('Novo torneio','Criar no Host',async (form,d)=>{
  if(busy)throw Error('Aguarde a operação em andamento.');
  busy=true;activity++;
  try{
   if(!pending){
    if(pendingCreation())throw Error('Outra aba iniciou uma criação. Feche este formulário e retome a tentativa existente.');
    const team=kind.value==='team';const settings=team?{name:name.value.trim(),format:teamFormat.value,boards:Number(boards.value),limit:teamFormat.value==='swiss'?Number(teamLimit.value):5}:ChessTournament.settings({name:form.get('name'),format:form.get('format'),mode:form.get('mode')||'auto',limit:Number(form.get('limit')||5),color:form.get('color')});
    if(team&&(!settings.name||!Object.hasOwn(ChessTeams.FORMATS,settings.format)||!Number.isInteger(settings.boards)||settings.boards<1||settings.boards>12||!Number.isInteger(settings.limit)||settings.limit<1||settings.limit>50))throw Error('Configuração coletiva inválida.');
    const attempt={creationId:crypto.randomUUID(),kind:kind.value,settings};localStorage.setItem(CREATE_KEY,JSON.stringify(attempt));pending=attempt;
   }
   // Retain exactly the same request through ambiguous failures and reloads.
   lock();
   config=await api('/config');
   let result;
   try{result=await commandRequest('/sessions/create',JSON.stringify(pending),{'X-ChessKing-CSRF':config.csrf});}
   catch(e){refreshCreationNotice();throw Error(e.message+' · A criação foi guardada para reenvio. Confira a lista de torneios antes de descartar.');}
   if(result.id!==pending.creationId||!result.native)throw Error('Confirmação de criação inválida. Retome a mesma tentativa.');
   if(pendingCreation()?.creationId===pending.creationId)localStorage.removeItem(CREATE_KEY);refreshCreationNotice();d.close();
   if(draft())discardResultDrafts($('content'));
   selected=result.id;rendered=null;activeProvider=null;clearShare();
   status('Torneio criado e gravado no Host.');try{await refresh();workspace.select(result.round?'rounds':'players');rememberView();}catch(e){status('Torneio gravado. Atualize a lista para abri-lo. '+e.message,true);}
  }finally{busy=false;}
 });
 const kind=selectControl('kind',[['individual','Individual'],['team','Por equipes']],pending?.kind??'individual');
 const teamFormat=selectControl('teamFormat',Object.entries(ChessTeams.FORMATS),Object.hasOwn(ChessTeams.FORMATS,initial.format)?initial.format:'swiss'),boards=inputControl('boards','number',initial.boards??4),teamLimit=inputControl('teamLimit','number',initial.limit??5);boards.min=1;boards.max=12;teamLimit.min=1;teamLimit.max=50;
 const teamRows=[fieldControl('Sistema coletivo',teamFormat),fieldControl('Tabuleiros por confronto',boards),fieldControl('Rodadas (suíço)',teamLimit)];
 const name=inputControl('name','text',initial.name);name.required=true;name.maxLength=100;name.placeholder='Ex.: Torneio Escolar';
 const format=selectControl('format',Object.entries(ChessEngine.FORMATS),Object.hasOwn(ChessEngine.FORMATS,initial.format)?initial.format:'swiss');
 const mode=selectControl('mode',[['auto','Automático conforme participantes'],['manual','Definir manualmente']],initial.mode??'auto');
 const limit=inputControl('limit','number',initial.limit);limit.min=1;limit.max=50;limit.required=true;
 const color=selectControl('color',[['random','Sortear'],['white','Brancas'],['black','Pretas']],initial.color??'random');
 const modeRow=fieldControl('Número de rodadas (suíço)',mode),limitRow=fieldControl('Rodadas',limit);
 const help=el('p','O torneio será armazenado no SQLite deste Host, com acesso por convite quando a rede estiver habilitada.');
 const discard=btn('Descartar tentativa local',()=>{if(busy)return;if(confirm('Descartar a tentativa de criação? Isso não exclui um torneio que já tenha sido gravado. Confira a lista de torneios antes de criar outro.')){if(pendingCreation()?.creationId===pending?.creationId)localStorage.removeItem(CREATE_KEY);refreshCreationNotice();ed.d.close();}},true);
 const formatRow=fieldControl('Sistema de competição',format),colorRow=fieldControl('Cor inicial do primeiro jogador',color);
 function refreshFields(){const collective=kind.value==='team';formatRow.hidden=colorRow.hidden=collective;modeRow.hidden=collective||format.value!=='swiss';limitRow.hidden=modeRow.hidden||mode.value!=='manual';limit.disabled=limitRow.hidden||!!pending;for(const row of teamRows)row.hidden=!collective;teamRows[2].hidden=!collective||teamFormat.value!=='swiss';teamFormat.disabled=boards.disabled=!collective||!!pending;teamLimit.disabled=teamRows[2].hidden||!!pending;format.disabled=color.disabled=collective||!!pending;mode.disabled=modeRow.hidden||!!pending;}
 function lock(){for(const c of [kind,name,format,mode,limit,color,teamFormat,boards,teamLimit])c.disabled=!!pending;discard.hidden=!pending;refreshFields();}
 kind.addEventListener('change',refreshFields);teamFormat.addEventListener('change',refreshFields);format.addEventListener('change',refreshFields);mode.addEventListener('change',refreshFields);
 ed.content.append(help,fieldControl('Nome do torneio',name),fieldControl('Modalidade',kind),formatRow,modeRow,limitRow,colorRow,...teamRows,discard);
 lock();ed.show();
}
function metricCards(entries){const box=el('div',undefined,'profile-metrics');for(const [label,value] of entries){const card=el('div',undefined,'metric');card.append(el('small',label),el('strong',String(value??'—')));box.append(card);}return box;}
function renderTournamentHeading(s){
 $('tab-players').textContent=s.kind==='team'?'Equipes':'Jogadores';
 const node=$('tournament-heading'),title=el('h1',s.name),details=el('p',s.format+' · '+(s.archivedAt?'Arquivado · sessão encerrada':s.state==='closed'?'Sessão encerrada':s.finished?'Torneio concluído':s.round?'Rodada '+s.round+(s.knockout?'':' de '+s.settings.limit)+' • '+(s.history?.at(-1)?.complete?'Concluída':'Em andamento'):'Inscrições abertas'));
 node.replaceChildren(title,details);$('selected-summary').hidden=workspace.active()==='sessions';$('manager-select').value=s.id;
 const metrics=$('manager-metrics'),m=s.metrics;
 metrics.replaceChildren(metricCards([[s.kind==='team'?'Equipes':'Jogadores ativos',m.participants],['Rodadas concluídas',m.roundLimit===null?String(m.completedRounds):m.completedRounds+'/'+m.roundLimit],['Partidas concluídas',m.completedGames],['Pendentes',m.pending]]));metrics.hidden=workspace.active()==='sessions';
}
const profileNumber=v=>v==null?'—':typeof v==='number'?v.toLocaleString('pt-BR',{maximumFractionDigits:3}):String(v);
async function showPlayerProfile(s,id){
 if(document.querySelector('dialog[open]'))return;
 const ed=editor('Perfil do jogador','Fechar',(f,d)=>d.close());ed.content.append(el('p','Consultando dados confirmados…'));ed.show();
 try{
  const data=await api('/sessions/'+s.id+'/backup'),t=data.events?.[0];if(!t)throw Error('Competição indisponível.');
  const model=ChessTournament.playerProfile(t,id),p=model.player;if(!ed.d.open)return;
  ed.d.querySelector('h2').textContent=p.name;ed.content.replaceChildren(el('p',(p.club||'Sem turma / clube')+' · Elo: '+profileNumber(p.elo)+' · '+(p.active===false?'Inativo':'Ativo')),metricCards([['Posição',model.position+'º'],['Pontos',profileNumber(model.points)],['V / E / D',model.wins+' / '+model.draws+' / '+model.losses]]),el('p','Categoria: '+(p.category||'—')+' · Escola: '+(p.school||'—')+' · Idade: '+(p.age??'—')),el('h3','Histórico de partidas'));
  if(model.rounds.length)ed.content.append(table(['Rod.','Adversário','Cor','Pts'],model.rounds.map(r=>[r.no,r.opponent,r.color,profileNumber(r.points)+(r.result?.includes('F')?' (W.O.)':'')])));else ed.content.append(el('p','Nenhuma rodada gerada.'));
  const ties=el('div',undefined,'profile-ties');for(const k of model.ties){const item=el('span',k.label+' ');item.append(el('b',profileNumber(k.value)));ties.append(item);}ed.content.append(el('h3','Desempates'),ties);
 }catch(e){if(ed.d.open)ed.content.replaceChildren(el('p',e.message,'error'));}
}
function requestPlayerBye(s,p,send){
 const ed=editor('Folga solicitada — '+p.name,'Salvar',(f,d)=>{const v=f.get('points');send({type:'availability',players:[{id:p.id,active:true,points:v==='none'?null:Number(v)}]});d.close();});
 ed.content.append(el('p','Rodada '+(s.round+1)+'. A folga vale somente para a próxima rodada.'),fieldControl('Pontos',selectControl('points',[['none','Sem solicitação'],['0','0 ponto'],['0.5','½ ponto'],['1','1 ponto']],p.nextBye===undefined?'none':String(p.nextBye))));ed.show();
}
const playerQueries=new Map();
function renderPlayers(s,send){
 const box=$('players');box.replaceChildren();
 if(s.kind!=='individual'){renderTeams(box,s,send);return;}
 if(!Array.isArray(s.players)){box.append(el('p','Atualize o torneio para consultar as inscrições.'));return;}
 const head=el('div',undefined,'section-head'),title=el('div'),toolbar=el('div',undefined,'row');title.append(el('h2','Participantes'),el('p',s.round?(s.canEnroll?'Inscrições tardias abertas para a próxima rodada. Elo inicial bloqueado.':'Inscrições fechadas. Elo inicial bloqueado.'):'Cadastre os participantes antes de gerar a primeira rodada.'));head.append(title,toolbar);box.append(head);
 const single=btn(s.round?'+ Inscrição tardia':'+ Jogador',()=>enrollOne(s,send)),batch=btn('Inscrição em lote',()=>enrollBatch(s,send),true),availability=btn('Folgas da próxima rodada',()=>availabilityEditor(s,send),true);single.disabled=batch.disabled=!s.canEnroll;availability.disabled=!s.canAvailability;toolbar.append(single,batch,availability);
 if(s.canEnroll&&s.native)toolbar.append(btn('Inscrever do cadastro',()=>enrollFromRegistry(s,send),true));
 if(!s.canEditPlayers&&s.round)box.append(el('p','Após a primeira rodada, o Elo inicial e a exclusão ficam protegidos. Nome e demais dados podem ser corrigidos.'));
 if(s.canEditPlayers&&s.canGenerate)toolbar.append(btn('Gerar 1ª rodada',()=>{send({type:'generate'});workspace.select('rounds');}));
 if(!s.players.length){box.append(el('p','Nenhum participante inscrito. Adicione jogadores para gerar os confrontos.'));return;}
 const sorted=[...s.players].sort((a,b)=>(b.elo??-1)-(a.elo??-1)||a.seed-b.seed);
 const search=inputControl('playerSearch','search',playerQueries.get(s.id)||'');search.placeholder='Buscar por nome, clube ou categoria';search.setAttribute('aria-label','Buscar participantes');box.append(search);
 const tableNode=table(['#','Nome','Elo','Turma / clube','Categoria / escola','Idade','Situação','Ações'],sorted.map((p,i)=>[i+1,p.name,p.elo,p.club||'—',[p.category,p.school].filter(Boolean).join(' · ')||'—',p.age,p.active===false?'Inativo':p.nextBye!==undefined?'Folga solicitada ('+p.nextBye+')':'Ativo','']));
 for(const [i,row] of [...tableNode.querySelectorAll('tbody tr')].entries()){
  const p=sorted[i];row.children[1].replaceChildren(btn(p.name,()=>showPlayerProfile(s,p.id),true));row.children[1].firstElementChild.classList.add('profile-link');
  const state=row.children[6];state.replaceChildren(el('span',p.active===false?'Inativo':p.nextBye!==undefined?'Folga · '+profileNumber(p.nextBye)+' pt':'Ativo',p.active===false?'player-state inactive':p.nextBye!==undefined?'player-state bye':'player-state active'));
  if(s.state==='active'){
   const actions=row.lastElementChild;actions.append(btn('Editar',()=>editPlayer(p,send,!s.canEditPlayers),true));
   const toggle=btn(p.active===false?'Ativar':'Pausar',()=>send({type:'playerActive',id:p.id,active:p.active===false}),true);toggle.disabled=!s.canSetActive;toggle.title=toggle.disabled?'A situação só pode mudar antes do início ou entre rodadas do suíço.':p.active===false?'Reativar para jogar':'Pausar sem remover o histórico';actions.append(toggle);
   if(s.canAvailability&&p.active!==false)actions.append(btn(p.nextBye===undefined?'Folga próxima':'Editar folga',()=>requestPlayerBye(s,p,send),true));
   if(s.native)actions.append(btn(p.registryId?'Alterar vínculo':'Vincular cadastro',()=>linkRegistryEditor(s,p,send),true));
   if(s.canEditPlayers)actions.append(btn('Excluir',()=>{if(confirm('Remover '+p.name+' deste torneio?'))send({type:'removePlayer',id:p.id});},true));
  }
 }
 box.append(tableNode);const apply=()=>{playerQueries.set(s.id,search.value);const q=search.value.trim().toLocaleLowerCase('pt-BR');for(const [i,row] of [...tableNode.querySelectorAll('tbody tr')].entries())row.hidden=![sorted[i].name,sorted[i].club,sorted[i].category,sorted[i].school].join(' ').toLocaleLowerCase('pt-BR').includes(q);};search.oninput=apply;apply();
}
function playerEditor(title,submit,p,handler,lockElo=false){
 const ed=editor(title,submit,(f,d)=>{
  const player={name:f.get('name'),elo:f.get('elo')===''?null:Number(f.get('elo')),club:f.get('club'),category:f.get('category'),school:f.get('school'),age:f.get('age')===''?null:Number(f.get('age'))};
  // Reuse the validated command path; close the modal before queue status updates.
  if(!player.name.trim())throw Error('Informe o nome do jogador.');handler(player);d.close();
 });
 for(const [k,label,type,max] of [['name','Nome completo','text',100],['elo','Elo inicial','number',4000],['club','Turma / clube','text',80],['category','Categoria','text',80],['school','Escola','text',80],['age','Idade','number',120]]){
  const n=inputControl(k,type,p?.[k]);if(type==='number'){n.min=0;n.max=max;n.step=1;}else n.maxLength=max;if(k==='name')n.required=true;if(k==='elo'&&lockElo)n.readOnly=true;ed.content.append(fieldControl(label,n));
 }
 if(lockElo)ed.content.append(el('p','O Elo inicial permanece protegido após a primeira rodada.'));ed.show();
}
function enrollOne(s,send){if(s.players.length>=200){status('Limite de 200 jogadores.',true);return;}playerEditor('Adicionar jogador','Adicionar',null,p=>{
 // Individual names with semicolons are valid text; use the typed single-player command.
 send({type:'addPlayer',player:p});
});}
function editPlayer(p,send,lockElo){playerEditor('Editar jogador','Salvar',p,player=>send({type:'editPlayer',id:p.id,player}),lockElo);}
function enrollBatch(s,send){
 const ed=editor('Inscrição em lote','Adicionar todos',(f,d)=>{const list=f.get('list'),columns=f.getAll('columns');const count=ChessArbitration.parseBulk(list,columns).length;if(s.players.length+count>200)throw Error('Limite de 200 jogadores.');send({type:'enroll',list,columns});d.close();});
 const checks=el('div',undefined,'bulk-options'),format=el('p'),area=el('textarea');area.name='list';area.required=true;area.rows=8;area.maxLength=60000;
 for(const [k,label] of Object.entries(fields)){const l=el('label',undefined,'permission-option'),c=inputControl('columns','checkbox',k);l.append(c,document.createTextNode(label));checks.append(l);}
 function update(){const keys=[...checks.querySelectorAll('input:checked')].map(c=>c.value);format.textContent='Formato: '+['Nome',...keys.map(k=>fields[k])].join('; ');const sample={elo:'1500',club:'8º A',category:'Sub-14',school:'Escola A',age:'13'};area.placeholder=['Ana',...keys.map(k=>sample[k])].join(';')+'\nBruno'+(';'.repeat(keys.length));}
 checks.addEventListener('change',update);update();
 ed.content.append(el('p','Uma pessoa por linha. Marque os campos opcionais e separe as colunas com ponto e vírgula.'),checks,format,fieldControl('Lista de jogadores',area));ed.show();
}
function renderSettings(s,send){
 const box=$('settings-content');box.replaceChildren(el('h2','Ajustes do torneio'));
 if(s.kind!=='individual'){box.append(el('p','Sistema coletivo · '+s.settings.boards+' tabuleiros · '+s.settings.limit+' rodadas.'));return;}
 const q=s.settings;
 box.append(el('p','Formato e cor inicial só podem mudar antes da primeira rodada. Alterações após o início devem seguir o regulamento.'));
 const overview=el('div',undefined,'settings-overview');
 for(const [label,value] of [['Sistema de competição',s.format],['Cor inicial',q.firstWhite?'Brancas':'Pretas'],['Nome',s.name],['Rodadas previstas',q.limit],['Pontos da folga automática',q.byePoints],['Fator K',q.k]]){const item=el('div');item.append(el('small',label),el('strong',String(value)));overview.append(item);}
 box.append(overview,el('h3','Critérios de desempate'),el('p',q.tieOrder.map(k=>ChessEngine.CRITERIA[k].label).join(' → ')||'Sem critérios adicionais'),el('p','Modelo: '+(q.tieModel==='fide2026'?'Avançado — referência FIDE 2026':'Legado')+' · Conferência obrigatória: '+(q.required?'sim':'não')),el('p','Colunas dos relatórios: '+(q.reportColumns.map(k=>ChessCategories.COLUMNS[k]).join(', ')||'somente essenciais')));
 if(s.state!=='active')return;
 box.append(btn('Regras e desempates',()=>{
  const ed=editor('Regras e desempates','Salvar',(f,d)=>{
   const settings={name:name.value,format:format.value,limit:Number(limit.value),firstWhite:color.value==='white',byePoints:Number(bye.value),k:Number(k.value),tieModel:model.value,tieOrder:[...order],confirm:false};
   if(s.round&&!confirm('Alterar regras pode mudar a classificação e a premiação. Confirme somente se o regulamento permitir.'))return;
   settings.confirm=!!s.round;send({type:'tournamentSettings',settings});d.close();
  });
  const name=inputControl('name','text',s.name),format=selectControl('format',Object.entries(ChessEngine.FORMATS),q.format),limit=inputControl('limit','number',q.limit),color=selectControl('color',[['white','Brancas'],['black','Pretas']],q.firstWhite?'white':'black'),bye=selectControl('bye',[[0,'0'],[.5,'0,5'],[1,'1']],String(q.byePoints)),k=selectControl('k',[[10,'10'],[20,'20'],[40,'40']],String(q.k)),model=selectControl('model',[['legacy','Legado'],['fide2026','Avançado — referência FIDE 2026']],q.tieModel);
  name.required=true;name.maxLength=100;limit.min=Math.max(1,s.round);limit.max=50;format.disabled=color.disabled=!!s.round;
  const sync=()=>{limit.disabled=bye.disabled=format.value!=='swiss';if(!limit.disabled&&Number(limit.value)>50)limit.value=5;};format.addEventListener('change',sync);sync();
  let order=[...q.tieOrder];const list=el('div'),add=selectControl('criterion',[],'');
  const draw=()=>{list.replaceChildren();for(const [i,key] of order.entries()){const row=el('div',undefined,'row');row.append(el('span',(i+1)+'. '+ChessEngine.CRITERIA[key].name));if(i>0)row.append(btn('↑',()=>{[order[i-1],order[i]]=[order[i],order[i-1]];draw();},true));if(i<order.length-1)row.append(btn('↓',()=>{[order[i+1],order[i]]=[order[i],order[i+1]];draw();},true));row.append(btn('Remover',()=>{order.splice(i,1);draw();},true));list.append(row);}add.replaceChildren(...Object.entries(ChessEngine.CRITERIA).filter(([key])=>!order.includes(key)).map(([key,v])=>new Option(v.name,key)));};
  const preset=selectControl('preset',[['','Escolher predefinição'],...Object.keys(ChessEngine.PRESETS).map(key=>[key,ChessEngine.PRESETS[key].map(x=>ChessEngine.CRITERIA[x].label).join(' → ')])],'');
  preset.onchange=()=>{if(preset.value){order=[...ChessEngine.PRESETS[preset.value]];draw();preset.value='';}};draw();
  ed.content.append(fieldControl('Nome',name),fieldControl('Sistema',format),fieldControl('Rodadas',limit),fieldControl('Cor inicial',color),fieldControl('Pontos da folga',bye),fieldControl('Fator K',k),fieldControl('Modelo de desempates',model),el('h3','Ordem dos critérios'),preset,list,add,btn('Adicionar critério',()=>{if(add.value){order.push(add.value);draw();}},true));ed.show();
 }),btn(q.required?'Desativar conferência obrigatória':'Exigir conferência de todas as rodadas',()=>{if(confirm('Alterar a exigência de conferência para avançar?'))send({type:'arbitrationSettings',required:!q.required});},true),btn('Metadados TRF',()=>{
  const ed=editor('Metadados de intercâmbio','Salvar',(f,d)=>{const metadata=ChessExchange.metadata(Object.fromEntries(f));send({type:'exchangeSettings',metadata});d.close();});
  for(const [key,label] of [['city','Cidade'],['federation','Federação (BRA)'],['start','Início'],['end','Fim'],['arbiter','Árbitro'],['time','Ritmo']])ed.content.append(fieldControl(label,inputControl(key,['start','end'].includes(key)?'date':'text',q.exchange[key])));ed.show();
 },true),btn('Colunas dos relatórios',()=>{
  const ed=editor('Colunas dos relatórios','Salvar',(f,d)=>{send({type:'reportSettings',columns:f.getAll('columns')});d.close();});for(const [key,label] of Object.entries(ChessCategories.COLUMNS)){const control=inputControl('columns','checkbox',key);control.checked=q.reportColumns.includes(key);ed.content.append(fieldControl(label,control));}ed.show();
 },true));
}
function reportLink(s,label){const a=el('a',label,'button');a.href='/reports/display.html?'+(s.kind==='team'?'team':'event')+'='+encodeURIComponent(s.id);a.target='_blank';a.rel='noopener';return a;}
function trfEditor(s){
 const ed=editor('Exportação TRF','Exportar',async(f,d)=>{
  const r=await fetch('/api/v1/sessions/'+s.id+'/backup',{cache:'no-store'});if(!r.ok)throw Error('Não foi possível consultar os dados confirmados.');const t=(await r.json()).events[0],result=ChessExchange.exportTRF(t,{version:f.get('version'),localRating:f.has('rating')});
  if(result.warnings.length&&!confirm(result.warnings.join('\n')+'\n\nExportar mesmo assim?'))return;
  await ChessDownload.save(result.data,'chessking-'+s.id+'.trf','text/plain',true);d.close();
 });const rating=inputControl('rating','checkbox','yes');ed.content.append(el('p','Intercâmbio individual; não é relatório oficial de rating. Para restaurar dados, use JSON.'),fieldControl('Formato',selectControl('version',[['16','TRF16'],['26','TRF26 (subconjunto)']],'16')),fieldControl('Incluir Elo local (não verificado)',rating));ed.show();
}
function metadataEditor(p,send){
 const ed=editor('Dados de categoria — '+p.name,'Salvar',(f,d)=>{send({type:'playerMetadata',id:p.id,player:{club:f.get('club'),category:f.get('category'),school:f.get('school'),age:f.get('age')===''?null:Number(f.get('age'))}});d.close();});
 for(const [name,label] of [['club','Turma / clube'],['category','Categoria'],['school','Escola'],['age','Idade']]){const n=inputControl(name,name==='age'?'number':'text',p[name]);if(name==='age'){n.min=0;n.max=120;}else n.maxLength=80;ed.content.append(fieldControl(label,n));}ed.show();
}
function historyEditor(s,send){
 const ed=editor('Rodadas anteriores','Fechar',(f,d)=>d.close());
 for(const r of s.history??[]){const area=el('div',undefined,'game');area.append(el('h3','Rodada '+r.no+(r.reviewed?' · conferida':'')),table(['Brancas','Pretas','Resultado'],r.games.map(g=>[g.white,g.black,g.result])));
  if(s.state==='active'&&r.complete){area.append(btn(r.reviewed?'Reabrir conferência':'Conferir',()=>{const reason=r.reviewed?prompt('Motivo da reabertura:'):'';if(r.reviewed&&!reason?.trim())return;ed.d.close();send({type:r.reviewed?'reopen':'review',round:r.no,reason});},true));}
  if(s.state==='active'&&!r.reviewed&&r.no!==s.round&&['rr','rr2'].includes(s.settings.format)){for(const g of r.games.filter(g=>g.black)){const row=el('div',undefined,'row'),sel=selectControl('result',Object.keys(ChessEngine.RESULTS).filter(x=>x!=='BYE').map(x=>[x,x]),g.result);row.append(el('span',g.white+' × '+g.black),sel,btn('Corrigir',()=>{if(sel.value===g.result||!confirm('Corrigir o resultado histórico?'))return;ed.d.close();send({type:'historicalResult',round:r.no,game:g.game,result:sel.value,confirm:true});},true));area.append(row);}}
  ed.content.append(area);
 }ed.show();
}
function swapColorsEditor(s,send){
 const games=s.games.filter(g=>g.black&&!g.result);const ed=editor('Inverter cores','Inverter',(f,d)=>{if(!confirm('Inverter cores desta mesa? Confira o equilíbrio.'))return;send({type:'swapColors',round:s.round,game:Number(f.get('game'))});d.close();});ed.content.append(fieldControl('Mesa',selectControl('game',games.map(g=>[g.game,g.table+' · '+g.white+' × '+g.black]),String(games[0]?.game))));ed.show();
}
function clearResultEditor(s,send){
 const games=s.games.filter(g=>g.black&&g.result);const ed=editor('Retirar resultado','Retirar',(f,d)=>{if(!confirm('Apagar o resultado desta mesa e deixá-la pendente?'))return;send({type:'clearResult',round:s.round,game:Number(f.get('game')),confirm:true});d.close();});
 ed.content.append(fieldControl('Mesa',selectControl('game',games.map(g=>[g.game,g.table+' · '+g.white+' × '+g.black+' · '+g.result]),String(games[0]?.game))));ed.show();
}
