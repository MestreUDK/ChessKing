'use strict';
// Administrative UI only. No data is made authoritative until the server confirms it.
const CREATE_KEY='chessking-host-create-v1';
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
    const {kind,settings}=creationEditor.read();const attempt={creationId:crypto.randomUUID(),kind,settings};localStorage.setItem(CREATE_KEY,JSON.stringify(attempt));pending=attempt;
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
 const creationEditor=ChessManagerSettings.mountCreation(ed.content,{kind:pending?.kind??'individual',initial,locked:!!pending});
 const help=el('p','O torneio será armazenado no SQLite deste Host, com acesso por convite quando a rede estiver habilitada.');
 const discard=btn('Descartar tentativa local',()=>{if(busy)return;if(confirm('Descartar a tentativa de criação? Isso não exclui um torneio que já tenha sido gravado. Confira a lista de torneios antes de criar outro.')){if(pendingCreation()?.creationId===pending?.creationId)localStorage.removeItem(CREATE_KEY);refreshCreationNotice();ed.d.close();}},true);
 ed.content.append(help,discard);
 function lock(){creationEditor.lock(!!pending);discard.hidden=!pending;}
 lock();ed.show();
}
function metricCards(entries){const box=el('div',undefined,'profile-metrics');for(const [label,value] of entries){const card=el('div',undefined,'metric');card.append(el('small',label),el('strong',String(value??'—')));box.append(card);}return box;}
function renderTournamentHeading(s){
 $('tab-players').textContent=s.kind==='team'?'Equipes':'Jogadores';
 const node=$('tournament-heading'),title=el('h1',s.name),details=el('p',s.format+' · '+(s.archivedAt?'Arquivado · sessão encerrada':s.state==='closed'?'Sessão encerrada':s.finished?'Torneio concluído':s.round?'Rodada '+s.round+(s.knockout?'':' de '+s.settings.limit)+' • '+(s.history?.at(-1)?.complete?'Concluída':'Em andamento'):'Inscrições abertas'));
 node.replaceChildren(title,details);$('selected-summary').hidden=workspace.active()==='sessions';$('manager-select').value=s.id;
 const metrics=$('manager-metrics'),m=s.metrics;
 metrics.replaceChildren(metricCards(ChessManagerView.cards(m,s.kind)));metrics.hidden=workspace.active()==='sessions';
}
async function showPlayerProfile(s,id){
 if(document.querySelector('dialog[open]'))return;
 const ed=editor('Perfil do jogador','Fechar',(f,d)=>d.close());ed.content.append(el('p','Consultando dados confirmados…'));ed.show();
 try{
  const data=await api('/sessions/'+s.id+'/backup'),t=data.events?.[0];if(!t)throw Error('Competição indisponível.');
  const model=ChessTournament.playerProfile(t,id),p=model.player;if(!ed.d.open)return;
  ed.d.querySelector('h2').textContent=p.name;ed.content.replaceChildren();ChessManagerEditor.mountProfile(ed.content,t,id);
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
 ChessManagerEditor.mountRoster(box,s.players,{query:playerQueries.get(s.id)||'',onQuery:q=>playerQueries.set(s.id,q),profile:p=>showPlayerProfile(s,p.id),actions:p=>s.state!=='active'?[]:[
  {label:'Editar',run:()=>editPlayer(p,send,!s.canEditPlayers)},
  {label:p.active===false?'Ativar':'Pausar',disabled:!s.canSetActive,run:()=>send({type:'playerActive',id:p.id,active:p.active===false})},
  ...(s.canAvailability&&p.active!==false?[{label:p.nextBye===undefined?'Folga próxima':'Editar folga',run:()=>requestPlayerBye(s,p,send)}]:[]),
  ...(s.native?[{label:p.registryId?'Alterar vínculo':'Vincular cadastro',run:()=>linkRegistryEditor(s,p,send)}]:[]),
  ...(s.canEditPlayers?[{label:'Excluir',danger:true,run:()=>{if(confirm('Remover '+p.name+' deste torneio?'))send({type:'removePlayer',id:p.id});}}]:[])
 ]});
}

function playerEditor(title,submit,p,handler,lockElo=false,late=false){
 const ed=editor(title,submit,(f,d)=>{handler(ChessManagerEditor.readPlayer(f));d.close();});
 ChessManagerEditor.mountPlayer(ed.content,p,{lockElo,late});ed.show();
}
function enrollOne(s,send){if(s.players.length>=200){status('Limite de 200 jogadores.',true);return;}playerEditor('Adicionar jogador','Adicionar',null,p=>{
 // Individual names with semicolons are valid text; use the typed single-player command.
 send({type:'addPlayer',player:p});
},false,!!s.round);}
function editPlayer(p,send,lockElo){playerEditor('Editar jogador','Salvar',p,player=>send({type:'editPlayer',id:p.id,player}),lockElo);}
function enrollBatch(s,send){
 const ed=editor('Inscrição em lote','Adicionar todos',(f,d)=>{const {list,columns}=ChessManagerEditor.readBulk(f,s.players.length);send({type:'enroll',list,columns});d.close();});
 ChessManagerEditor.mountBulk(ed.content,{existing:s.players.length,late:!!s.round});ed.show();
}
function renderSettings(s,send){
 const box=$('settings-content');box.replaceChildren(el('h2','Ajustes do torneio'));
 const q=s.settings;
 if(s.kind!=='individual'){ChessManagerSettings.overview(box,{...q,name:s.name},'team');return;}
 const model={...q,name:s.name,roundCount:s.round,activeCount:s.players.filter(p=>p.active!==false).length};
 ChessManagerSettings.overview(box,model);
 box.append(el('p','Colunas dos relatórios: '+(q.reportColumns.map(k=>ChessCategories.COLUMNS[k]).join(', ')||'somente essenciais')));
 if(s.state!=='active')return;
 box.append(btn('Regras e desempates',()=>{
  let ctrl;const ed=editor('Regras e desempates','Salvar ajustes',(f,d)=>{
   const settings=ctrl.read();
   if(model.roundCount&&ChessManagerSettings.rulesChanged(model,settings)){if(!confirm('Alterar regras pode mudar a classificação e a premiação. Confirme somente se o regulamento permitir.'))return;settings.confirm=true;}
   send({type:'tournamentSettings',settings});d.close();
  });
  ctrl=ChessManagerSettings.mountRules(ed.content,model);ed.show();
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
 for(const r of s.history??[]){const area=el('div',undefined,'game');area.append(el('h3','Rodada '+r.no+(r.reviewed?' · conferida':'')));ChessManagerRound.reviewTable(area,r.games,['ko','deko'].includes(s.settings.format));
  if(s.state==='active'&&r.complete){area.append(btn(r.reviewed?'Reabrir conferência':'Conferir',()=>{ed.d.close();openRoundReview(s,{...r,knockout:['ko','deko'].includes(s.settings.format)},send,{guard:()=>{if(draft()||commands.hasPending('/sessions/'+s.id+'/command')){status('Salve ou descarte as seleções e resolva a fila antes de conferir.',true);return false;}return true;}});},true));}
  if(s.state==='active'&&!r.reviewed&&r.no!==s.round&&['rr','rr2'].includes(s.settings.format)){for(const g of r.games.filter(g=>g.black)){const row=el('div',undefined,'row'),sel=selectControl('result',Object.keys(ChessEngine.RESULTS).filter(x=>x!=='BYE').map(x=>[x,x]),g.result);row.append(el('span',g.white+' × '+g.black),sel,btn('Corrigir',()=>{if(sel.value===g.result||!confirm('Corrigir o resultado histórico?'))return;ed.d.close();send({type:'historicalResult',round:r.no,game:g.game,result:sel.value,confirm:true});},true));area.append(row);}}
  ed.content.append(area);
 }ed.show();
}
