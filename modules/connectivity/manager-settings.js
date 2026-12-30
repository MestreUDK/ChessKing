/* Shared creation, rules and collective editors. All writes remain provider-owned. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../../core/engine'),require('../../core/tournament'),require('../teams/teams'));else root.ChessManagerSettings=factory(root.ChessEngine,root.ChessTournament,root.ChessTeams);})(globalThis,function(E,N,T){
'use strict';
const HELP={
 swiss:'Jogadores ou equipes com pontuação semelhante se enfrentam sem repetir adversários. A quantidade de rodadas é configurável.',
 rr:'Cada participante enfrenta todos os outros uma vez. O calendário e as folgas são definidos automaticamente.',
 rr2:'Cada par joga duas vezes, com cores invertidas. O calendário tem o dobro de rodadas do turno único.',
 ko:'Uma derrota elimina. Empates exigem registrar o classificado após o desempate previsto.',
 deko:'Duas derrotas eliminam. Há grupos de invictos e jogadores com uma derrota; pode haver final de reinício.'
};
const must=(ok,msg)=>{if(!ok)throw Error(msg);};
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
function make(doc,tag,text,cls){const e=doc.createElement(tag);if(text!==undefined)e.textContent=String(text);if(cls)e.className=cls;return e;}
function input(doc,name,type,value,opts={}){const e=make(doc,'input');e.type=type;e.name=name;e.value=String(value??'');Object.assign(e,opts);return e;}
function setOptions(s,pairs,value){s.replaceChildren(...pairs.map(([v,label])=>{const o=make(s.ownerDocument,'option',label);o.value=String(v);return o;}));s.value=String(value??'');}
function select(doc,name,pairs,value){const s=make(doc,'select');s.name=name;setOptions(s,pairs,value);return s;}
function field(doc,label,e){const l=make(doc,'label',undefined,'manager-field');l.append(make(doc,'span',label),e);return l;}
function button(doc,text,fn,cls){const b=make(doc,'button',text,cls);b.type='button';b.onclick=fn;return b;}
function creation(kind,raw){
 must(['individual','team'].includes(kind),'Modalidade inválida.');
 if(kind==='individual')return {kind,settings:N.settings({...raw,limit:Number(raw.limit)})};
 const name=String(raw.name??'').trim(),boards=Number(raw.boards),limit=raw.format==='swiss'?Number(raw.limit):5;
 must(name&&name.length<=100&&Object.hasOwn(T.FORMATS,raw.format),'Nome ou sistema coletivo inválido.');
 must(Number.isInteger(boards)&&boards>=1&&boards<=12&&Number.isInteger(limit)&&limit>=1&&limit<=50,'Informe de 1 a 12 tabuleiros e de 1 a 50 rodadas.');
 return {kind,settings:{name,format:raw.format,boards,limit}};
}
function mountCreation(parent,{kind='individual',initial={},locked=false}={}){
 const doc=parent.ownerDocument,grid=make(doc,'div',undefined,'manager-form-grid'),fields={},rows={};
 function add(key,label,e){fields[key]=e;rows[key]=field(doc,label,e);grid.append(rows[key]);return e;}
 add('name','Nome do torneio',input(doc,'name','text',initial.name,{required:true,maxLength:100,placeholder:'Ex.: Torneio Escolar'}));
 add('kind','Modalidade',select(doc,'kind',[['individual','Individual'],['team','Por equipes']],kind));
 add('format','Sistema de competição',select(doc,'format',Object.entries(kind==='team'?T.FORMATS:E.FORMATS),initial.format??'swiss'));
 add('mode','Número de rodadas (suíço)',select(doc,'mode',[['auto','Automático conforme participantes'],['manual','Definir manualmente']],initial.mode??'auto'));
 add('limit','Rodadas previstas',input(doc,'limit','number',initial.limit??5,{required:true,min:1,max:50,step:1}));
 add('color','Cor inicial do primeiro jogador',select(doc,'color',[['random','Sortear'],['white','Brancas'],['black','Pretas']],initial.color??'random'));
 add('boards','Tabuleiros por confronto',input(doc,'boards','number',initial.boards??4,{required:true,min:1,max:12,step:1}));
 const help=make(doc,'p',undefined,'manager-help');help.setAttribute('aria-live','polite');parent.append(grid,help);
 let currentKind=kind;
 function sync(){const k=fields.kind.value,team=k==='team';if(currentKind!==k){const prev=fields.format.value,formats=team?T.FORMATS:E.FORMATS;setOptions(fields.format,Object.entries(formats),Object.hasOwn(formats,prev)?prev:'swiss');currentKind=k;}
  const swiss=fields.format.value==='swiss';
  rows.mode.hidden=team||!swiss;rows.limit.hidden=!swiss||!team&&fields.mode.value!=='manual';rows.color.hidden=team;rows.boards.hidden=!team;
  for(const [key,c] of Object.entries(fields))c.disabled=locked||rows[key].hidden;
  help.textContent=(HELP[fields.format.value]??'')+(team?' Os primeiros integrantes são titulares; os demais são reservas.':'');
 }
 fields.kind.onchange=fields.format.onchange=fields.mode.onchange=sync;sync();
 return {fields,read:()=>creation(fields.kind.value,Object.fromEntries(Object.entries(fields).map(([k,c])=>[k,c.value]))),lock:value=>{locked=!!value;sync();},sync};
}
function rulesModel(t){return {name:t.name,format:E.format(t),firstWhite:t.firstWhite,limit:t.limit,byePoints:t.byePoints,k:t.k,tieModel:t.tieModel||'legacy',tieOrder:E.tieOrder(t),roundCount:t.rounds.length,activeCount:t.players.filter(p=>p.active!==false).length,required:!!t.arbitration?.required};}
function planned(format,count){return E.planned({format,players:Array.from({length:count},(_,i)=>({id:String(i),seed:i+1,active:true})),limit:E.suggest(count)});}
function rulesChanged(base,s){return s.limit!==base.limit||s.byePoints!==base.byePoints||s.k!==base.k||s.tieModel!==base.tieModel||JSON.stringify(s.tieOrder)!==JSON.stringify(base.tieOrder);}
function validateRules(base,s){
 must(typeof s.name==='string'&&s.name.trim()&&s.name.trim().length<=100&&Object.hasOwn(E.FORMATS,s.format),'Nome ou sistema inválido.');
 must(!base.roundCount||s.format===base.format&&s.firstWhite===base.firstWhite,'Sistema e cor inicial não podem mudar após o início.');
 must(s.format!=='swiss'||Number.isInteger(s.limit)&&s.limit>=Math.max(1,base.roundCount)&&s.limit<=50,'Número de rodadas inválido.');
 must(typeof s.firstWhite==='boolean'&&E.validBye(s.byePoints)&&[10,20,40].includes(s.k)&&E.validOrder(s.tieOrder)&&['legacy','fide2026'].includes(s.tieModel),'Regras ou desempates inválidos.');
 return {...s,name:s.name.trim(),tieOrder:[...s.tieOrder],confirm:false};
}
function mountRules(parent,base){
 const doc=parent.ownerDocument,grid=make(doc,'div',undefined,'manager-form-grid'),fields={};let order=[...base.tieOrder],lastFormat=base.format,swissLimit=base.format==='swiss'?base.limit:E.suggest(base.activeCount);
 function add(key,label,e){fields[key]=e;grid.append(field(doc,label,e));return e;}
 add('name','Nome do torneio',input(doc,'name','text',base.name,{required:true,maxLength:100}));
 add('format','Sistema de competição',select(doc,'format',Object.entries(E.FORMATS),base.format));
 add('firstWhite','Cor inicial',select(doc,'firstWhite',[['true','Brancas'],['false','Pretas']],base.firstWhite));
 add('limit','Rodadas previstas',input(doc,'limit','number',base.limit,{required:true,min:Math.max(1,base.roundCount),max:50,step:1}));
 add('byePoints','Pontos da folga automática',select(doc,'byePoints',[[1,'1 ponto'],[.5,'0,5 ponto'],[0,'0 ponto']],base.byePoints));
 add('k','Fator K (estimativa Elo)',select(doc,'k',[10,20,40].map(v=>[v,v]),base.k));
 add('tieModel','Modelo de cálculo dos desempates',select(doc,'tieModel',[['legacy','Legado — preservar classificação anterior'],['fide2026','Avançado — referência FIDE 2026']],base.tieModel));
 fields.format.disabled=fields.firstWhite.disabled=!!base.roundCount;
 const limitHelp=make(doc,'p',undefined,'manager-help');
 function sync(){const f=fields.format.value,fixed=f!=='swiss';if(lastFormat==='swiss'&&fixed)swissLimit=Number(fields.limit.value)||E.suggest(base.activeCount);if(fixed)fields.limit.value=String(planned(f,base.activeCount));else if(lastFormat!=='swiss')fields.limit.value=String(swissLimit);fields.limit.readOnly=fixed;fields.limit.max=fixed?399:50;fields.byePoints.disabled=fixed;lastFormat=f;limitHelp.textContent=fixed?'Calendário ou chave automática; o limite depende do sistema e dos participantes.':'A folga e as rodadas são aplicadas conforme as regras do torneio.';}
 fields.format.onchange=sync;sync();
 const preset=select(doc,'preset',[['','Escolher modelo…'],['bh','Buchholz (recomendado)'],['sb','Sonneborn-Berger'],['wins','Número de vitórias'],['direct','Confronto direto primeiro']],'');
 const list=make(doc,'div',undefined,'manager-tie-list'),criterion=select(doc,'criterion',[],''),bar=make(doc,'div',undefined,'manager-actions');
 function draw(){list.replaceChildren();for(const [i,key] of order.entries()){const row=make(doc,'div',undefined,'manager-tie-row'),info=make(doc,'div');info.append(make(doc,'strong',(i+1)+'. '+E.CRITERIA[key].label+' — '+E.CRITERIA[key].name),make(doc,'small',E.CRITERIA[key].help,'manager-help'));row.append(info);const actions=make(doc,'div',undefined,'manager-actions');for(const [label,delta] of [['↑',-1],['↓',1]]){const b=button(doc,label,()=>{[order[i],order[i+delta]]=[order[i+delta],order[i]];draw();});b.disabled=i+delta<0||i+delta>=order.length;b.setAttribute('aria-label',delta<0?'Subir critério':'Descer critério');actions.append(b);}actions.append(button(doc,'Remover',()=>{order.splice(i,1);draw();}));row.append(actions);list.append(row);}setOptions(criterion,[['','Selecionar critério…'],...Object.entries(E.CRITERIA).filter(([k])=>!order.includes(k)).map(([k,x])=>[k,x.label+' — '+x.name])],'');criterion.disabled=order.length===Object.keys(E.CRITERIA).length;}
 const addBtn=button(doc,'Adicionar critério',()=>{if(criterion.value&&!order.includes(criterion.value)){order.push(criterion.value);draw();}});bar.append(criterion,addBtn);preset.onchange=()=>{if(E.PRESETS[preset.value]){order=[...E.PRESETS[preset.value]];draw();preset.value='';}};draw();
 parent.append(make(doc,'p','Sistema e cor inicial ficam protegidos após a primeira rodada. Mudanças de regras podem alterar classificação e premiação.','manager-help'),grid,limitHelp,make(doc,'h3','Critérios de desempate'),make(doc,'p','A pontuação é o primeiro critério. Nas eliminatórias, a chave prevalece sobre critérios estatísticos.','manager-help'),field(doc,'Modelos prontos',preset),list,bar);
 return {fields,preset,read:()=>validateRules(base,{name:fields.name.value,format:fields.format.value,firstWhite:fields.firstWhite.value==='true',limit:Number(fields.limit.value),byePoints:Number(fields.byePoints.value),k:Number(fields.k.value),tieModel:fields.tieModel.value,tieOrder:order}),order:()=>[...order]};
}
function overview(parent,s,kind='individual'){
 const doc=parent.ownerDocument,grid=make(doc,'div',undefined,'manager-form-grid'),pairs=kind==='team'?[['Nome',s.name],['Sistema de competição',T.FORMATS[s.format]??s.format],['Tabuleiros por confronto',s.boards],['Rodadas previstas',s.limit]]:[['Nome',s.name],['Sistema de competição',E.FORMATS[s.format]??s.format],['Rodadas previstas',s.limit],['Cor inicial',s.firstWhite?'Brancas':'Pretas'],['Pontos da folga automática',s.byePoints],['Fator K',s.k],['Modelo de desempates',s.tieModel==='fide2026'?'Avançado — referência FIDE 2026':'Legado'],['Conferência obrigatória',s.required?'Sim':'Não']];
 for(const [label,value] of pairs){const item=make(doc,'div',undefined,'manager-setting-summary');item.append(make(doc,'small',label),make(doc,'strong',value));grid.append(item);}parent.append(grid);
 if(kind==='individual')parent.append(make(doc,'h3','Critérios de desempate'),make(doc,'p',s.tieOrder.map(k=>E.CRITERIA[k].label).join(' → ')||'Sem critérios adicionais'));
 else parent.append(make(doc,'p','As regras coletivas são definidas na criação. O cadastro fica protegido após o início.','manager-help'));
}
function teamInput(raw,boards){const name=String(raw.name??'').trim(),captain=String(raw.captain??'').trim(),members=String(raw.members??'').split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
 must(name&&name.length<=100&&captain.length<=100,'Nome ou capitão inválido.');
 must(Number.isInteger(boards)&&boards>=1&&boards<=12&&members.length>=boards&&members.length<=32&&members.every(x=>x.length<=100),'Informe de '+boards+' a 32 integrantes, com até 100 caracteres por nome.');
 return {name,captain,members};
}
function mountTeam(parent,team,boards){
 const doc=parent.ownerDocument,grid=make(doc,'div',undefined,'manager-form-grid'),name=input(doc,'name','text',team?.name,{required:true,maxLength:100}),captain=input(doc,'captain','text',team?.captain,{maxLength:100}),members=make(doc,'textarea'),count=make(doc,'p',undefined,'manager-help');
 members.name='members';members.rows=8;members.required=true;members.maxLength=3300;members.value=team?.members.map(p=>p.name).join('\n')??'';count.setAttribute('aria-live','polite');
 function sync(){const n=members.value.split(/\r?\n/).filter(x=>x.trim()).length;count.textContent=n+' integrante(s) · '+Math.min(n,boards)+' titular(es) · '+Math.max(0,n-boards)+' reserva(s)'+(n<boards?' · faltam '+(boards-n)+' titular(es)':n>32?' · limite excedido':'');}
 members.oninput=sync;sync();grid.append(field(doc,'Nome da equipe',name),field(doc,'Capitão (opcional)',captain));parent.append(grid,make(doc,'p','Um nome por linha. Os primeiros '+boards+' são titulares na ordem dos tabuleiros; os demais, reservas. Homônimos são cadastros separados.','manager-help'),field(doc,'Integrantes',members),count);
 return {name,captain,members,read:()=>teamInput({name:name.value,captain:captain.value,members:members.value},boards)};
}
function mountTeams(parent,teams,boards,{query='',onQuery=()=>{},edit,remove}={}){
 const doc=parent.ownerDocument,search=input(doc,'search','search',query,{placeholder:'Buscar equipe, capitão ou integrante'}),count=make(doc,'small',undefined,'manager-help'),line=make(doc,'div',undefined,'manager-search');search.setAttribute('aria-label','Buscar equipes');count.setAttribute('aria-live','polite');line.append(search,count);parent.append(line);
 const entries=teams.map((team,i)=>{const card=make(doc,'article',undefined,'game manager-team'),head=make(doc,'div',undefined,'section-head'),title=make(doc,'div'),actions=make(doc,'div',undefined,'manager-actions');title.append(make(doc,'h3',(i+1)+'. '+team.name),make(doc,'p',team.captain?'Capitão: '+team.captain:'Sem capitão informado','manager-help'));if(edit)actions.append(button(doc,'Editar equipe',()=>edit(team)));if(remove)actions.append(button(doc,'Excluir equipe',()=>remove(team),'danger'));head.append(title,actions);card.append(head);const list=make(doc,'ol');for(const [j,p] of team.members.entries()){const li=make(doc,'li');li.append(make(doc,'span',p.name),make(doc,'small',j<boards?'Tabuleiro '+(j+1):'Reserva','manager-help'));list.append(li);}card.append(list);parent.append(card);return {team,card};});
 function sync(){onQuery(search.value);let n=0;for(const {team,card} of entries){card.hidden=!norm([team.name,team.captain,...team.members.map(p=>p.name)].join(' ')).includes(norm(search.value));if(!card.hidden)n++;}count.textContent=n+' de '+teams.length+' equipe(s)';}
 search.oninput=sync;sync();
}
function mountLineup(parent,a,b,boards){
 const doc=parent.ownerDocument,rows=[];must(a&&b&&boards.length>0,'Confronto inválido.');
 for(const [i,g] of boards.entries()){const row=make(doc,'div',undefined,'manager-form-grid manager-lineup'),x=select(doc,'a'+i,a.members.map((p,j)=>[p.id,p.name+' (#'+(j+1)+')']),g.a),y=select(doc,'b'+i,b.members.map((p,j)=>[p.id,p.name+' (#'+(j+1)+')']),g.b);parent.append(make(doc,'h3','Tabuleiro '+(i+1)),row);row.append(field(doc,a.name,x),field(doc,b.name,y));rows.push([x,y]);}
 return {rows,read:()=>{const x=rows.map(r=>r[0].value),y=rows.map(r=>r[1].value);must(new Set(x).size===x.length&&new Set(y).size===y.length&&x.every(id=>a.members.some(p=>p.id===id))&&y.every(id=>b.members.some(p=>p.id===id)),'Selecione jogadores diferentes da própria equipe em cada tabuleiro.');return {a:x,b:y};}};
}
return {creation,mountCreation,rulesModel,rulesChanged,validateRules,mountRules,overview,teamInput,mountTeam,mountTeams,mountLineup};
});
