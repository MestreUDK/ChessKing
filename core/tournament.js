/* ChessKing — construção individual compartilhada entre Local e Host. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));
 else root.ChessTournament=factory(root.ChessEngine);
})(globalThis,function(E){
 'use strict';
 const check=(ok,msg)=>{if(!ok)throw Error(msg);};
 function settings(input){
  check(input&&typeof input==='object'&&!Array.isArray(input),'Configuração inválida.');
  const {format,mode,color}=input,name=typeof input.name==='string'?input.name.trim():'';
  check(name.length>0&&name.length<=100,'Informe o nome do torneio (até 100 caracteres).');
  check(typeof format==='string'&&Object.hasOwn(E.FORMATS,format),'Sistema de competição inválido.');
  check(['auto','manual'].includes(mode)&&['random','white','black'].includes(color),'Configuração de rodadas ou cores inválida.');
  const rounds=format==='swiss'&&mode==='manual'?input.limit:5;
  check(Number.isSafeInteger(rounds)&&rounds>=1&&rounds<=50,'Informe de 1 a 50 rodadas.');
  return {name,format,mode:format==='swiss'?mode:'auto',color,limit:rounds};
 }
 function adjust(t){if(E.fixed(t)){t.limit=E.planned(t);return;}if(t.auto&&!t.rounds.length)t.limit=E.suggest(t.players.filter(p=>p.active!==false).length);}
 function create(input,id,random=Math.random){
  const s=settings(input);
  const t={id,name:s.name,format:s.format,players:[],rounds:[],limit:s.limit,auto:s.mode==='auto',firstWhite:s.color==='random'?random()<.5:s.color==='white',byePoints:1,tie:'bh',tieModel:'fide2026',tieOrder:[...E.PRESETS.bh],k:20};
  adjust(t);return t;
 }
 const canEnroll=t=>E.fixed(t)?!t.rounds.length:(!t.rounds.length||E.roundDone(t.rounds.at(-1)))&&t.rounds.length<t.limit;
 const canSetActive=t=>!t.rounds.length||(!E.fixed(t)&&E.roundDone(t.rounds.at(-1)));
 function setActive(t,id,active){
  check(typeof active==='boolean','Situação de jogador inválida.');
  check(canSetActive(t),E.fixed(t)?'A lista é fixa após o início neste sistema. Registre ausências por W.O.':'Conclua a rodada primeiro.');
  const p=t.players.find(p=>p.id===id);check(p,'Jogador não encontrado.');
  p.active=active;if(!active)delete p.nextBye;adjust(t);return t;
 }
 function playerProfile(t,id){
  const player=t.players.find(p=>p.id===id);check(player,'Jogador não encontrado.');
  const rows=E.standings(t),row=rows.find(p=>p.id===id);
  check(row,'Classificação indisponível.');
  return {player,position:rows.indexOf(row)+1,points:row.points,wins:row.wins,draws:row.draws,losses:row.losses,
   rounds:t.rounds.map(r=>{const c=row.cells.find(c=>c.round===r.no);return {no:r.no,opponent:!c?'Ausente / não inscrito':c.opp?t.players.find(p=>p.id===c.opp)?.name??'—':c.byeKind==='requested'?'Folga solicitada':'BYE',color:c?.color??'—',points:c?.points??null,result:c?.result??null};}),
   ties:Object.keys(E.CRITERIA).map(k=>({key:k,label:E.CRITERIA[k].label,value:row[k]??null}))};
 }
 function updateSettings(t,s){
  const started=t.rounds.length>0,fixed=s.format!=='swiss',name=typeof s.name==='string'?s.name.trim():'';
  check(name&&name.length<=100&&Object.hasOwn(E.FORMATS,s.format),'Nome ou sistema inválido.');
  check(!started||s.format===E.format(t)&&s.firstWhite===t.firstWhite,'Sistema e cor inicial não podem mudar após o início.');
  check(fixed||Number.isInteger(s.limit)&&s.limit>=Math.max(1,t.rounds.length)&&s.limit<=50,'Número de rodadas inválido.');
  check(typeof s.firstWhite==='boolean'&&E.validBye(s.byePoints)&&[10,20,40].includes(s.k)&&E.validOrder(s.tieOrder)&&['legacy','fide2026'].includes(s.tieModel),'Regras ou desempates inválidos.');
  if(started&&(s.limit!==t.limit||s.byePoints!==t.byePoints||s.k!==t.k||s.tieModel!==(t.tieModel||'legacy')||JSON.stringify(s.tieOrder)!==JSON.stringify(E.tieOrder(t))))check(s.confirm===true,'Confirme a alteração de regras após o início.');
  Object.assign(t,{name,format:s.format,limit:fixed?E.planned({...t,format:s.format}):s.limit,auto:!fixed&&t.auto&&s.limit===t.limit,tieOrder:[...s.tieOrder],tieModel:s.tieModel,byePoints:s.byePoints,k:s.k,firstWhite:s.firstWhite});
  if(!started){if(fixed)t.players.forEach(p=>delete p.nextBye);adjust(t);}return t;
 }
 function metrics(t){const r=t.rounds.at(-1);return {participants:t.players.filter(p=>p.active!==false).length,completedRounds:t.rounds.filter(E.roundDone).length,roundLimit:E.knockout(t)?null:E.exhausted(t)?t.rounds.length:t.limit,completedGames:t.rounds.flatMap(r=>r.games).filter(g=>g.black&&g.result).length,pending:r?.games.filter(g=>!E.gameDone(r,g)).length??0};}
 function rosterRows(t){return [['Nome','Elo','Turma / Clube','Categoria','Escola','Idade'],...t.players.map(p=>[p.name,p.elo,p.club,p.category,p.school,p.age])];}
 function roundRows(t,no){const r=t.rounds.find(x=>x.no===no);check(r,'Rodada indisponível.');const before=E.stats(t,t.rounds.filter(x=>x.no<r.no)),person=id=>t.players.find(p=>p.id===id),fmt=n=>Number(n).toLocaleString('pt-BR',{maximumFractionDigits:2});return [['Mesa','Brancas / BYE','Elo brancas','Pts antes','Pretas','Elo pretas','Pts antes','Resultado','Pontos BYE','Tipo de folga','Etapa','Classificado'],...r.games.map((g,i)=>[g.black?i+1:'BYE',person(g.white).name,before.get(g.white).elo,fmt(before.get(g.white).points),person(g.black)?.name??'',before.get(g.black)?.elo??'',g.black?fmt(before.get(g.black).points):'',g.result??'',g.black?'':fmt(g.byePoints),g.black?'':g.byeKind||'automatic',g.stage||r.stage||'',r.knockout&&E.winner(g)?person(E.winner(g)).name:''])];}
 function rankingRows(t){const keys=E.tieOrder(t),ko=E.knockout(t);return [['Posição','Jogador','Turma / Clube','Elo inicial','Pontos',...(ko?['Situação']:[]),...keys.map(k=>E.CRITERIA[k].label),...(!keys.includes('wins')?['Vitórias']:[]),'Empates','Derrotas','BYE','Delta Elo estimado'],...E.standings(t).map((p,i)=>[i+1,p.name,p.club,p.elo,p.points,...(ko?[E.status(t,p)]:[]),...keys.map(k=>p[k]??null),...(!keys.includes('wins')?[p.wins]:[]),p.draws,p.losses,p.byes,p.elo==null?null:p.delta])];}
 return {metrics,rosterRows,roundRows,rankingRows,settings,create,adjust,canEnroll,canSetActive,setActive,playerProfile,updateSettings};
});
