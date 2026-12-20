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
   status('Torneio criado e gravado no Host.');try{await refresh();workspace.select(result.round?'rounds':'players');}catch(e){status('Torneio gravado. Atualize a lista para abri-lo. '+e.message,true);}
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
function renderTournamentHeading(s){
 const node=$('tournament-heading'),title=el('h1',s.name),details=el('p',s.format+' · '+(s.state==='active'?'Sessão ativa':'Sessão encerrada')+' · '+(s.native?'Criado no Host':'Transferido do Local'));
 node.replaceChildren(title,details);
}
function renderPlayers(s,send){
 const box=$('players');box.replaceChildren();
 if(s.kind!=='individual'){renderTeams(box,s,send);return;}
 if(!Array.isArray(s.players)){box.append(el('p','Atualize o torneio para consultar as inscrições.'));return;}
 const head=el('div',undefined,'section-head'),title=el('div'),toolbar=el('div',undefined,'row');title.append(el('h2','Participantes'),el('p',s.players.length+' inscrito(s) · '+s.settings.limit+' rodada(s) prevista(s)'));head.append(title,toolbar);box.append(head);
 if(s.canEnroll){toolbar.append(btn(s.round?'+ Inscrição tardia':'+ Jogador',()=>enrollOne(s,send)),btn('Inscrição em lote',()=>enrollBatch(s,send),true));}
 if(s.canEnroll&&s.native)toolbar.append(btn('Inscrever do cadastro',()=>enrollFromRegistry(s,send),true));
 if(s.canAvailability)toolbar.append(btn('Disponibilidade e folgas',()=>availabilityEditor(s,send),true));
 if(!s.canEditPlayers&&s.round)box.append(el('p','Após a primeira rodada, a edição e remoção de inscrições anteriores ficam protegidas. Inscrições tardias no sistema suíço são permitidas entre rodadas.'));
 if(s.canEditPlayers&&s.canGenerate)toolbar.append(btn('Gerar 1ª rodada',()=>{send({type:'generate'});workspace.select('rounds');}));
 if(!s.players.length){box.append(el('p','Nenhum participante inscrito. Adicione jogadores para gerar os confrontos.'));return;}
 const sorted=[...s.players].sort((a,b)=>(b.elo??-1)-(a.elo??-1)||a.seed-b.seed);
 const tableNode=table(['#','Nome','Elo','Turma / clube','Categoria / escola','Idade','Situação','Ações'],sorted.map((p,i)=>[i+1,p.name,p.elo,p.club||'—',[p.category,p.school].filter(Boolean).join(' · ')||'—',p.age,p.active===false?'Inativo':p.nextBye!==undefined?'Folga solicitada ('+p.nextBye+')':'Ativo','']));
 for(const [i,row] of [...tableNode.querySelectorAll('tbody tr')].entries()){
  const p=sorted[i];if(!s.canEditPlayers)continue;
  row.lastElementChild.append(btn('Editar',()=>editPlayer(p,send),true),btn('Remover',()=>{if(confirm('Remover '+p.name+' deste torneio?'))send({type:'removePlayer',id:p.id});},true));
 }
 box.append(tableNode);
}
function playerEditor(title,submit,p,handler){
 const ed=editor(title,submit,(f,d)=>{
  const player={name:f.get('name'),elo:f.get('elo')===''?null:Number(f.get('elo')),club:f.get('club'),category:f.get('category'),school:f.get('school'),age:f.get('age')===''?null:Number(f.get('age'))};
  // Reuse the validated command path; close the modal before queue status updates.
  if(!player.name.trim())throw Error('Informe o nome do jogador.');handler(player);d.close();
 });
 for(const [k,label,type,max] of [['name','Nome completo','text',100],['elo','Elo inicial','number',4000],['club','Turma / clube','text',80],['category','Categoria','text',80],['school','Escola','text',80],['age','Idade','number',120]]){
  const n=inputControl(k,type,p?.[k]);if(type==='number'){n.min=0;n.max=max;n.step=1;}else n.maxLength=max;if(k==='name')n.required=true;ed.content.append(fieldControl(label,n));
 }
 ed.show();
}
function enrollOne(s,send){if(s.players.length>=200){status('Limite de 200 jogadores.',true);return;}playerEditor('Adicionar jogador','Adicionar',null,p=>{
 // Individual names with semicolons are valid text; use the typed single-player command.
 send({type:'addPlayer',player:p});
});}
function editPlayer(p,send){playerEditor('Editar jogador','Salvar',p,player=>send({type:'editPlayer',id:p.id,player}));}
function enrollBatch(s,send){
 const ed=editor('Inscrição em lote','Adicionar todos',(f,d)=>{const list=f.get('list'),columns=f.getAll('columns');const count=ChessArbitration.parseBulk(list,columns).length;if(s.players.length+count>200)throw Error('Limite de 200 jogadores.');send({type:'enroll',list,columns});d.close();});
 const checks=el('div',undefined,'bulk-options'),format=el('p'),area=el('textarea');area.name='list';area.required=true;area.rows=8;area.maxLength=60000;
 for(const [k,label] of Object.entries(fields)){const l=el('label',undefined,'permission-option'),c=inputControl('columns','checkbox',k);l.append(c,document.createTextNode(label));checks.append(l);}
 function update(){const keys=[...checks.querySelectorAll('input:checked')].map(c=>c.value);format.textContent='Formato: '+['Nome',...keys.map(k=>fields[k])].join('; ');const sample={elo:'1500',club:'8º A',category:'Sub-14',school:'Escola A',age:'13'};area.placeholder=['Ana',...keys.map(k=>sample[k])].join(';')+'\nBruno'+(';'.repeat(keys.length));}
 checks.addEventListener('change',update);update();
 ed.content.append(el('p','Uma pessoa por linha. Marque os campos opcionais e separe as colunas com ponto e vírgula.'),checks,format,fieldControl('Lista de jogadores',area));ed.show();
}
