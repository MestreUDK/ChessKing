/* ChessKing Live — tournament administration over shared, revisioned commands. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('../../core/engine.js'),require('../../core/tournament.js'),require('../teams/teams.js'),require('../arbitration/arbitration.js'));
 else root.ChessLiveAdvanced=factory(root.ChessEngine,root.ChessTournament,root.ChessTeams,root.ChessArbitration);
})(globalThis,function(E,N,T,A){
'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
function manualRoster(t,team,replace){
 if(team){if(replace)throw Error('Não é possível substituir uma rodada coletiva.');return t.teams.map(x=>x.id);}
 if(!replace)return E.nextRoster(t).available;
 const r=t.rounds.at(-1);if(!r||r.games.some(g=>g.black&&g.result))throw Error('Limpe os resultados antes de editar os confrontos.');
 return r.games.filter(g=>g.black||g.byeKind!=='requested').flatMap(g=>g.black?[g.white,g.black]:[g.white]);
}
function manualCommand(t,team,replace,games,reason=''){
 const cmd={type:'manualPairing',replace,round:replace?t.rounds.at(-1).no:t.rounds.length+1,games};
 if(team){T.generate(clone(t),games.map(g=>[g.white,g.black]));return cmd;}
 const r=E.manualRound(t,games,replace?t.rounds.at(-1):null);
 if(r.warnings.length>1){if(!reason.trim())throw Error(r.warnings.slice(1).join(' ')+' Informe uma justificativa.');cmd.confirmExceptions=true;cmd.reason=reason.trim();}
 return cmd;
}
function historyRows(t,team,r){
 const name=id=>(team?t.teams.flatMap(x=>x.members):t.players).find(p=>p.id===id)?.name??'—';
 if(team)return r.matches.flatMap((m,game)=>m.b?m.boards.map((g,board)=>({game,board,label:(game+1)+' / '+(board+1),white:name(g.aWhite?g.a:g.b),black:name(g.aWhite?g.b:g.a),result:g.result})): [{game,label:'Folga',white:T.team(t,m.a).name,black:null,result:m.byeMP+' PC'}]);
 let mesa=0;return r.games.map((g,game)=>({game,label:g.black?String(++mesa):'Folga',white:name(g.white),black:g.black?name(g.black):null,result:g.black?g.result:g.byePoints+' pt',advance:g.advance?name(g.advance):null}));
}
function close(){document.getElementById('live-advanced-dialog')?.remove();}
function mount(v,s,tab,ui){
 const {node,button,table,send}=ui,team=s.kind==='team',t=team?s.payload.teamEvents[0]:s.payload.events[0],r=t.rounds.at(-1);
 const label=(tag,txt)=>node(tag,txt),actions=()=>node('div',undefined,'live-actions');
 const opt=(value,text)=>{const o=node('option',text);o.value=String(value);return o;};
 function select(items,value){const e=node('select');for(const [k,n] of items)e.append(opt(k,n));e.value=String(value);return e;}
 function field(parent,title,e){const l=node('label',title,'field');l.append(e);parent.append(l);return e;}
 function inp(type,val){const e=node('input');e.type=type;e.value=String(val??'');return e;}
 const points=[['0','0'],['0.5','½'],['1','1']];
 const results=Object.keys(E.RESULTS).filter(x=>x!=='BYE').map(x=>[x,x]);
 function dialog(title,build,submit){
  close();const d=node('dialog',undefined,'live-advanced-dialog');d.id='live-advanced-dialog';const f=node('form'),msg=node('p','','notice warn');msg.hidden=true;
  const body=node('div',undefined,'advanced-fields'),bar=actions(),ok=node('button','Confirmar','primary');ok.type='submit';
  const cancel=node('button','Cancelar');cancel.type='button';cancel.onclick=()=>d.close();
  bar.append(ok,cancel);f.append(node('h2',title),body,msg,bar);d.append(f);document.body.append(d);
  d.onclose=()=>d.remove();let read;try{read=build(body);}catch(e){d.remove();throw e;}
  f.onsubmit=async e=>{e.preventDefault();try{const cmd=read();if(!cmd)return;ok.disabled=true;await submit(cmd);if(d.open)d.close();}catch(err){msg.textContent=err.message;msg.hidden=false;ok.disabled=false;}};
  d.showModal();
 }
 const direct=(cmd,message)=>{if(!message||confirm(message))return send(cmd);};
 const check=(txt,fn,enabled=true)=>{const b=button(txt,fn);b.disabled=!enabled;return b;};
 function manual(replace){
  if(!team&&!replace)A.guard(t);
  const ids=manualRoster(t,team,replace),people=team?t.teams:t.players, choices=ids.map(id=>[id,people.find(x=>x.id===id)?.name||id]);
  const old=replace?r.games.filter(g=>g.black||g.byeKind!=='requested'):null;
  dialog(replace?'Editar confrontos':'Emparceiramento manual',body=>{
   body.append(node('p','Distribua cada participante disponível uma única vez. A folga solicitada não entra nos confrontos.','muted'));
   const rows=[];for(let i=0;i<Math.ceil(ids.length/2);i++){
    const odd=ids.length%2&&i===Math.floor(ids.length/2),g=old?.[i],row=node('div',undefined,'form-grid settings-group');
    const w=field(row,odd?'Folga de emparceiramento':'Mesa '+(i+1)+' · '+(team?'Equipe A':'Brancas'),select(choices,g?.white??ids[2*i]));
    const b=odd?null:field(row,team?'Equipe B':'Pretas',select(choices,g?.black??ids[2*i+1]));
    const p=odd&&!team?field(row,'Pontos',select(points,g?.byePoints??t.byePoints)):null;body.append(row);rows.push({w,b,p});
   }
   const why=field(body,'Justificativa (obrigatória se houver exceções)',inp('text',''));why.maxLength=300;
   return ()=>manualCommand(t,team,replace,rows.map(x=>({white:x.w.value,black:x.b?.value??null,...(x.p?{byePoints:Number(x.p.value)}:{})})),why.value);
  },send);
 }
 function availability(){
  dialog('Disponibilidade da próxima rodada',body=>{
   const rows=t.players.map(p=>{const e=field(body,p.name,select([['active','Ativo · jogar'],['inactive','Inativo'],...points.map(([k,n])=>['bye'+k,'Folga solicitada · '+n+' pt'])],p.active===false?'inactive':E.validBye(p.nextBye)?'bye'+p.nextBye:'active'));return {p,e};});
   return ()=>({type:'availability',players:rows.map(({p,e})=>({id:p.id,active:e.value!=='inactive',points:e.value.startsWith('bye')?Number(e.value.slice(3)):null}))});
  },send);
 }
 function config(){
  dialog('Ajustes do torneio',body=>{
   const name=field(body,'Nome',inp('text',t.name));name.required=true;name.maxLength=100;
   const format=field(body,'Sistema',select(Object.entries(E.FORMATS),E.format(t)));format.disabled=!!r;
   const limit=field(body,'Rodadas (suíço)',inp('number',t.limit));limit.min=Math.max(1,t.rounds.length);limit.max=50;
   const color=field(body,'Cor inicial',select([['true','Brancas'],['false','Pretas']],t.firstWhite));color.disabled=!!r;
   const bye=field(body,'Pontos de folga',select(points,t.byePoints)),k=field(body,'Fator K',select([10,20,40].map(n=>[n,n]),t.k));
   const model=field(body,'Modelo de desempate',select([['fide2026','Referência FIDE 2026'],['legacy','Legado']],t.tieModel||'legacy'));
   const order=E.tieOrder(t),box=node('div',undefined,'tie-list');body.append(node('h3','Ordem dos desempates'),box);
   const draw=()=>{box.replaceChildren();order.forEach((key,i)=>{const row=actions();row.append(node('span',(i+1)+'. '+E.CRITERIA[key].label+' — '+E.CRITERIA[key].name));for(const [txt,delta] of [['↑',-1],['↓',1]]){const b=node('button',txt);b.type='button';b.disabled=i+delta<0||i+delta>=order.length;b.onclick=()=>{[order[i],order[i+delta]]=[order[i+delta],order[i]];draw();};row.append(b);}const rm=node('button','Remover');rm.type='button';rm.onclick=()=>{order.splice(i,1);draw();};row.append(rm);box.append(row);});const add=select([['','Adicionar critério…'],...Object.entries(E.CRITERIA).filter(([key])=>!order.includes(key)).map(([key,x])=>[key,x.label+' — '+x.name])],'');add.onchange=()=>{if(add.value){order.push(add.value);draw();}};box.append(add);};draw();
   const toggle=()=>{limit.disabled=format.value!=='swiss';};format.onchange=toggle;toggle();
   return ()=>{const settings={name:name.value,format:format.value,limit:Number(limit.value),firstWhite:color.value==='true',byePoints:Number(bye.value),k:Number(k.value),tieModel:model.value,tieOrder:order,confirm:!!r};N.updateSettings(clone(t),settings);if(r&&!confirm('Salvar ajustes de uma competição iniciada? A classificação poderá mudar.'))return null;return {type:'tournamentSettings',settings};};
  },send);
 }
 function review(rd){if(A.reviewed(t,rd)){dialog('Reabrir rodada '+rd.no,body=>{const reason=field(body,'Motivo',inp('text',''));reason.required=true;reason.maxLength=500;return ()=>({type:'reopen',round:rd.no,reason:reason.value});},send);}else return direct({type:'review',round:rd.no},'Confirmar a conferência da rodada '+rd.no+'?');}
 function correction(rd,g){
  dialog('Corrigir resultado · '+g.white+' × '+g.black,body=>{
   const opts=team&&rd===r?[['','Limpar resultado'],...results]:results;
   const val=field(body,'Resultado',select(opts,g.result??(team&&rd===r?'':'1-0')));
   return ()=>({type:team?'teamCorrection':'historicalResult',round:rd.no,game:g.game,...(team?{board:g.board}:{}),result:val.value||null,confirm:true});
  },send);
 }
 function lineup(m,game){dialog('Escalação · '+T.team(t,m.a).name+' × '+T.team(t,m.b).name,body=>{
  const rows=m.boards.map((g,i)=>{const row=node('div',undefined,'form-grid settings-group');const a=field(row,'Tabuleiro '+(i+1)+' · '+T.team(t,m.a).name,select(T.team(t,m.a).members.map(p=>[p.id,p.name]),g.a)),b=field(row,T.team(t,m.b).name,select(T.team(t,m.b).members.map(p=>[p.id,p.name]),g.b));body.append(row);return {a,b};});
  return ()=>{const a=rows.map(x=>x.a.value),b=rows.map(x=>x.b.value);T.lineup(t,{...m,boards:clone(m.boards)},a,b);return {type:'lineup',round:r.no,game,a,b};};
 },send);}
 if(tab==='settings'){
  v.append(node('h2','Ajustes do torneio'));
  if(team){v.append(node('p',T.FORMATS[t.format]+' · '+t.boards+' tabuleiros · '+T.limit(t)+' rodadas'),node('p','O motor coletivo não permite alterar estas regras por comando após a criação.','muted'));}
  else{v.append(node('p',E.FORMATS[E.format(t)]+' · '+t.limit+' rodadas · Folga: '+t.byePoints+' · K: '+t.k),node('p','Desempates: '+E.tieOrder(t).map(x=>E.CRITERIA[x].label).join(' → ')),button('Editar ajustes',config,'primary'),node('h3','Conferência de rodadas'),button(t.arbitration?.required?'Desativar conferência obrigatória':'Exigir conferência antes de avançar',()=>direct({type:'arbitrationSettings',required:!t.arbitration?.required},'Alterar a exigência de conferência?')));}
 }else if(tab==='rounds'){
  const bar=actions(),reviewed=!team&&r&&A.reviewed(t,r);
  if(t.format==='swiss'){
   if(!team)bar.append(check('Folgas da próxima rodada',availability,N.canEnroll(t)));
   bar.append(check('Emparceiramento manual',()=>manual(false),team?!T.finished(t)&&(!r||T.done(r)):!E.finished(t)&&(!r||E.roundDone(r))));
   if(!team&&r)bar.append(check('Editar confrontos',()=>manual(true),!reviewed&&!r.games.some(g=>g.black&&g.result)));
  }
  if(r)bar.append(check('Desfazer última rodada',()=>direct({type:team?'teamUndo':'undoRound',round:r.no,confirm:true},'Remover a última rodada e todos os seus resultados?'),!reviewed));
  v.append(bar);
  if(r&&!reviewed){
   const rows=historyRows(t,team,r);
   if(!team)for(const g of rows){const raw=r.games[g.game],a=actions();if(raw.black&&raw.result)a.append(button('Limpar resultado',()=>direct({type:'clearResult',round:r.no,game:g.game,confirm:true},'Retirar o resultado desta mesa?')));if(raw.black&&!raw.result&&t.format==='swiss')a.append(button('Inverter cores',()=>direct({type:'swapColors',round:r.no,game:g.game},'Inverter as cores desta mesa?')));if(!raw.black&&t.format==='swiss')a.append(button('Editar folga',()=>dialog('Pontos da folga · '+g.white,body=>{const p=field(body,'Pontos',select(points,raw.byePoints));return ()=>({type:'editBye',round:r.no,game:g.game,points:Number(p.value)});},send)));if(a.childNodes.length){const row=node('div',undefined,'live-row');row.append(node('span',g.label+' · '+g.white+(g.black?' × '+g.black:'')),a);v.append(row);}}
   else{r.matches.forEach((m,i)=>{if(m.b){v.append(check('Escalação · '+T.team(t,m.a).name+' × '+T.team(t,m.b).name,()=>lineup(m,i),m.boards.every(g=>g.result===null)));}});for(const g of rows.filter(g=>g.black&&g.result))v.append(button('Limpar resultado · '+g.label+' · '+g.white+' × '+g.black,()=>direct({type:'teamCorrection',round:r.no,game:g.game,board:g.board,result:null,confirm:true},'Retirar o resultado deste tabuleiro?')));}
  }
 }else if(tab==='history'){
  v.append(node('h2','Histórico de rodadas'));
  if(!r)v.append(node('p','Nenhuma rodada gerada.','muted'));
  for(const rd of [...t.rounds].reverse()){
   const section=node('details',undefined,'settings-group'),reviewed=!team&&A.reviewed(t,rd);section.append(node('summary','Rodada '+rd.no+(!team?(reviewed?' · Conferida':' · Não conferida'):'')+(rd===r?' · Atual':'')));
   const rows=historyRows(t,team,rd);section.append(table(['Mesa / tab.','Brancas','Pretas','Resultado','Avança'],rows.map(g=>[g.label,g.white,g.black,g.result??'Pendente',g.advance])));
   if(rd.warnings?.length)section.append(node('p',rd.warnings.join(' · '),'muted'));
   if(!team)section.append(check(reviewed?'Reabrir rodada':'Conferir rodada',()=>review(rd),reviewed||E.roundDone(rd)));
   if(rd!==r&&['rr','rr2'].includes(t.format)&&!reviewed)for(const g of rows.filter(g=>g.black))section.append(button('Corrigir · '+g.label+' · '+g.white+' × '+g.black,()=>correction(rd,g)));
   v.append(section);
  }
  if(team){v.append(node('h3','Histórico individual por equipe'),table(['Jogador','Equipe','Pontos','Vitórias','Resultados'],T.individuals(t).map(p=>[p.name,p.team,p.points,p.wins,p.appearances])));}
  else if(t.players.length){const chooser=select([['','Selecione um jogador'],...t.players.map(p=>[p.id,p.name])],'');const profile=node('div');v.append(node('h3','Histórico individual'),chooser,profile);chooser.onchange=()=>{profile.replaceChildren();if(!chooser.value)return;const p=N.playerProfile(t,chooser.value);profile.append(node('p','Pontos: '+p.points+' · Vitórias: '+p.wins+' · Empates: '+p.draws+' · Derrotas: '+p.losses),table(['Rodada','Adversário','Cor','Resultado','Pontos'],p.rounds.map(x=>[x.no,x.opponent,x.color,x.result,x.points])));};}
 }
}
return {manualRoster,manualCommand,historyRows,mount,close};
});
