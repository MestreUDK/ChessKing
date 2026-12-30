/* ChessKing — motor de comandos compartilhável. Sem HTTP, SQLite, DOM ou credenciais. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('../../core/engine.js'),require('../../core/tournament.js'),require('../players/registry.js'),require('../players/categories.js'),require('../teams/teams.js'),require('../arbitration/arbitration.js'),require('./transfer.js'),require('../backup/backup.js'),require('../exchange/exchange.js'),require('node:crypto').randomUUID);
 else root.ChessOperations=factory(root.ChessEngine,root.ChessTournament,root.ChessRegistry,root.ChessCategories,root.ChessTeams,root.ChessArbitration,root.ChessTransfer,root.ChessBackup,root.ChessExchange,()=>root.crypto.randomUUID());
})(globalThis,function(E,N,R,C,T,A,F,B,X,uuid){
'use strict';
const competition=(d,kind)=>kind==='individual'?d.events[0]:d.teamEvents[0];
const clone=x=>JSON.parse(JSON.stringify(x));
const requireThat=(v,m)=>{if(!v)throw Error(m)};
const participantCommands=['enroll','addPlayer','editPlayer','removePlayer','enrollRegistry'];
const teamCommands=['addTeam','editTeam','removeTeam','lineup'];
function teamSettings(input){const name=typeof input?.name==='string'?input.name.trim():'';requireThat(name&&name.length<=100&&Object.hasOwn(T.FORMATS,input.format),'Configuração coletiva inválida.');requireThat(Number.isInteger(input.boards)&&input.boards>=1&&input.boards<=12&&Number.isInteger(input.limit)&&input.limit>=1&&input.limit<=50,'Informe 1 a 12 tabuleiros e 1 a 50 rodadas.');return {name,format:input.format,boards:input.boards,limit:input.format==='swiss'?input.limit:5};}
function makeTeam(input,id){return {...teamSettings(input),id,teams:[],rounds:[]};}
function teamFields(input,boards,old){requireThat(input&&typeof input.name==='string'&&input.name.trim().length>0&&input.name.trim().length<=100&&typeof input.captain==='string'&&input.captain.trim().length<=100,'Nome ou capitão inválido.');requireThat(Array.isArray(input.members)&&input.members.length>=boards&&input.members.length<=32,'Informe titulares suficientes e no máximo 32 integrantes.');const members=input.members.map((name,i)=>{requireThat(typeof name==='string'&&name.trim().length>0&&name.trim().length<=100,'Nome de integrante inválido.');return {id:old?.members[i]?.id??uuid(),name:name.trim()};});return {name:input.name.trim(),captain:input.captain.trim(),members};}
function playerFields(input){
 requireThat(input&&typeof input==='object'&&!Array.isArray(input),'Participante inválido.');
 const text=(v,max)=>{requireThat(typeof v==='string'&&v.trim().length<=max,'Campo textual inválido.');return v.trim();};
 const p={name:text(input.name,100),club:text(input.club??'',80),elo:input.elo??null,category:text(input.category??'',80),school:text(input.school??'',80),age:input.age??null};
 requireThat(p.name.length&& (p.elo===null||Number.isInteger(p.elo)&&p.elo>=0&&p.elo<=4000),'Nome ou Elo inválido.');
 C.validatePlayer(p);return p;
}
function apply(payload,kind,cmd,actor="Organizador (Host)",channel="Host"){
 requireThat(['Host','Live'].includes(channel),'Canal inválido.');
 const d=clone(payload),t=competition(d,kind),individual=kind==='individual',r=t.rounds.at(-1),op=cmd.type;
 const originalOperator=individual?A.get(t).operator:null;
 if(individual)A.get(t).operator=actor;
 const before=individual?A.snapshot(t):null;
 if(teamCommands.includes(op)){
  requireThat(!individual,'Operação exclusiva de equipes.');
  if(op==='lineup'){requireThat(r&&cmd.round===r.no&&Number.isInteger(cmd.game)&&r.matches[cmd.game]&&Array.isArray(cmd.a)&&Array.isArray(cmd.b),'Escalação inválida.');T.lineup(t,r.matches[cmd.game],cmd.a,cmd.b);}
  else{requireThat(!t.rounds.length,'Edite equipes somente antes da primeira rodada.');const i=t.teams.findIndex(x=>x.id===cmd.id);if(op==='addTeam'){requireThat(t.teams.length<64,'Limite de 64 equipes.');t.teams.push({id:uuid(),...teamFields(cmd.team,t.boards)});}else{requireThat(i>=0,'Equipe não encontrada.');if(op==='editTeam')Object.assign(t.teams[i],teamFields(cmd.team,t.boards,t.teams[i]));else t.teams.splice(i,1);}}
 }else if(participantCommands.includes(op)){
  requireThat(individual,'Inscrições diretas disponíveis somente em torneios individuais.');
  if(op==='enroll'||op==='addPlayer'||op==='enrollRegistry'){
   requireThat(N.canEnroll(t),'Inscrições fechadas. Aguarde a conclusão da rodada.');
   if(op==='enroll')requireThat(typeof cmd.list==='string'&&cmd.list.length<=60000&&Array.isArray(cmd.columns),'Lista de inscrições inválida.');
   let rows;if(op==='enrollRegistry'){const reg=R.validate(cmd.record);requireThat(!reg.archived,'Cadastro arquivado.');R.assertLink(t,reg.id);if(!d.registry.some(x=>x.id===reg.id))d.registry.push(reg);rows=[{...playerFields({name:reg.name,club:reg.club,elo:cmd.rating??reg.baseElo}),registryId:reg.id}];}else rows=op==='addPlayer'?[playerFields(cmd.player)]:A.parseBulk(cmd.list,cmd.columns);
   requireThat(t.players.length+rows.length<=200,'Limite de 200 jogadores.');
   let seed=Math.max(0,...t.players.map(p=>p.seed));
   for(const p of rows)t.players.push({...p,id:uuid(),seed:++seed,active:true});
  }else{
   requireThat(op==='editPlayer'||!t.rounds.length,'Remova participantes somente antes da primeira rodada.');
   const i=t.players.findIndex(p=>p.id===cmd.id);requireThat(i>=0,'Jogador não encontrado.');
   if(op==='editPlayer'){const old=t.players[i],fields=playerFields(cmd.player);requireThat(!t.rounds.length||fields.elo===(old.elo??null),'Elo inicial protegido após a primeira rodada.');Object.assign(old,fields);}
   else t.players.splice(i,1);
  }
  N.adjust(t);
 }else if(op==='linkRegistry'){
  requireThat(individual&&cmd.confirm===true,'Confirme o vínculo de cadastro.');const p=t.players.find(p=>p.id===cmd.id);requireThat(p,'Jogador não encontrado.');
  if(cmd.registryId===null)delete p.registryId;
  else{const reg=R.validate(cmd.record);requireThat(reg.id===cmd.registryId&&!reg.archived,'Cadastro inválido ou arquivado.');R.assertLink(t,reg.id,p);if(!d.registry.some(x=>x.id===reg.id))d.registry.push(reg);p.registryId=reg.id;}
 }else if(op==='playerActive'){
  requireThat(individual,'Situação disponível somente em torneios individuais.');N.setActive(t,cmd.id,cmd.active);
 }else if(op==='availability'){
  requireThat(individual&&!E.fixed(t)&&N.canEnroll(t)&&Array.isArray(cmd.players)&&cmd.players.length<=200,'Disponibilidade somente entre rodadas do suíço.');
  const seen=new Set();for(const entry of cmd.players){const p=t.players.find(p=>p.id===entry.id);requireThat(p&&!seen.has(p.id)&&typeof entry.active==='boolean'&&(entry.points===null||E.validBye(entry.points))&&(entry.active||entry.points===null),'Disponibilidade inválida.');seen.add(p.id);p.active=entry.active;if(entry.points===null)delete p.nextBye;else p.nextBye=entry.points;}N.adjust(t);
 }else if(op==='manualPairing'){
  requireThat(Array.isArray(cmd.games)&&cmd.games.length<=200,'Emparceiramento inválido.');
  if(individual){requireThat(!E.fixed(t),'Emparceiramento manual exclusivo do suíço.');const existing=cmd.replace===true?r:null;if(cmd.replace===true)requireThat(existing,'Não há rodada para editar.');if(existing){requireThat(cmd.round===r.no,'Rodada alterada.');A.assertEditable(t,r);}else{A.guard(t);requireThat(!E.finished(t),'Torneio concluído.');}
   const games=cmd.games.map(g=>({white:g.white,black:g.black,byePoints:g.byePoints}));const rd=E.manualRound(t,games,existing);
   if(rd.warnings.length>1)requireThat(cmd.confirmExceptions===true&&typeof cmd.reason==='string'&&cmd.reason.trim().length>0&&cmd.reason.length<=300,'Confirme as exceções e informe uma justificativa.');
   if(rd.warnings.length>1)A.log(t,'Arbitragem','Exceções de emparceiramento: '+cmd.reason.trim(),rd.no);
   if(existing)t.rounds[t.rounds.length-1]=rd;else{t.rounds.push(rd);E.consumeRequests(t,rd);}
  }else{requireThat(cmd.replace!==true&&t.format==='swiss','Emparceiramento coletivo manual somente para a próxima rodada suíça.');T.generate(t,cmd.games.map(g=>[g.white,g.black]));}
 }else if(op==='editBye'){
  requireThat(individual&&!E.fixed(t)&&r&&r.no===cmd.round&&Number.isInteger(cmd.game)&&E.validBye(cmd.points),'Folga inválida.');A.assertEditable(t,r);const g=r.games[cmd.game];requireThat(g&&!g.black,'Mesa não é folga.');g.byePoints=cmd.points;
 }else if(op==='tournamentSettings'){
  requireThat(individual,'Ajustes individuais.');N.updateSettings(t,cmd.settings??{});
 }else if(op==='arbitrationSettings'){
  requireThat(individual&&typeof cmd.required==='boolean','Configuração de arbitragem inválida.');
  A.get(t).required=cmd.required;
 }else if(op==='exchangeSettings'){
  requireThat(individual&&cmd.metadata&&typeof cmd.metadata==='object'&&!Array.isArray(cmd.metadata),'Metadados inválidos.');
  t.exchange=X.metadata(cmd.metadata);
 }else if(op==='reportSettings'){
  requireThat(individual&&Array.isArray(cmd.columns),'Colunas inválidas.');t.reportColumns=[...cmd.columns];C.validateEvent(t);
 }else if(op==='teamCorrection'){
  requireThat(!individual&&cmd.confirm===true,'Confirme a correção coletiva.');T.correction(t,cmd.round,cmd.game,cmd.board,cmd.result);
 }else if(op==='teamUndo'){
  requireThat(!individual&&r&&cmd.round===r.no&&cmd.confirm===true,'Confirme a remoção da última rodada coletiva.');t.rounds.pop();
 }else if(op==='historicalResult'){
  requireThat(individual&&['rr','rr2'].includes(E.format(t))&&cmd.confirm===true&&Number.isInteger(cmd.game),'Correção histórica exclusiva do todos contra todos.');const rd=t.rounds.find(x=>x.no===cmd.round);requireThat(rd&&rd!==r,'Selecione uma rodada anterior.');A.assertEditable(t,rd);const g=rd.games[cmd.game];requireThat(g?.black&&Object.hasOwn(E.RESULTS,cmd.result)&&cmd.result!=='BYE','Resultado inválido.');g.result=cmd.result;
 }else if(op==='playerMetadata'){
  requireThat(individual&&cmd.player&&typeof cmd.player==='object','Dados de participante inválidos.');const p=t.players.find(p=>p.id===cmd.id);requireThat(p,'Jogador não encontrado.');const fields=playerFields({...p,...cmd.player,name:p.name,elo:p.elo});Object.assign(p,{club:fields.club,category:fields.category,school:fields.school,age:fields.age});
 }else if(op==='undoRound'){
  requireThat(individual&&r&&cmd.round===r.no&&cmd.confirm===true,'Confirme a remoção da última rodada.');A.assertEditable(t,r);E.restoreRequests(t,t.rounds.pop());
 }else if(op==='swapColors'){
  requireThat(individual&&!E.fixed(t)&&r&&cmd.round===r.no&&Number.isInteger(cmd.game),'Inversão exclusiva da rodada suíça atual.');A.assertEditable(t,r);const g=r.games[cmd.game];requireThat(g?.black&&!g.result,'Inverta cores somente antes do resultado.');[g.white,g.black]=[g.black,g.white];r.warnings??=[];if(!r.warnings.includes('Cores alteradas manualmente: confira o equilíbrio.'))r.warnings.push('Cores alteradas manualmente: confira o equilíbrio.');
 }else if(op==='clearResult'){
  requireThat(individual&&r&&cmd.round===r.no&&cmd.confirm===true&&Number.isInteger(cmd.game),'Confirme a retirada do resultado.');A.assertEditable(t,r);const g=r.games[cmd.game];requireThat(g?.black&&g.result,'Resultado não encontrado.');g.result=null;delete g.advance;
 }else if(op==='awardSettings'){
  requireThat(individual&&Array.isArray(cmd.groups)&&typeof cmd.exclusive==='boolean'&&cmd.groups.length<=100,'Configuração de premiação inválida.');
  t.awards=cmd.groups.map(g=>({id:g.id,name:g.name,type:g.type,top:g.top,...(['category','school','club'].includes(g.type)?{value:g.value}:g.type==='age'?{min:g.min,max:g.max}:{})}));t.exclusiveAwards=cmd.exclusive;C.validateEvent(t);
 }else if(op==='generate'){
  if(individual){if(!t.rounds.length)requireThat(t.players.filter(p=>p.active!==false).length>=2,'Inscreva pelo menos dois jogadores.');A.guard(t);requireThat(!E.finished(t),'Torneio concluído.');requireThat(t.rounds.every(E.roundDone),'Conclua a rodada anterior.');const rd=E.nextRound(t);t.rounds.push(rd);E.consumeRequests(t,rd);}
  else T.generate(t);
 }else if(op==='result'||op==='advance'){
  requireThat(r&&cmd.round===r.no,'Somente a última rodada pode ser editada nesta versão.');
  requireThat(Number.isInteger(cmd.game)&&cmd.game>=0,'Mesa inválida.');
  if(individual){A.assertEditable(t,r);const g=r.games[cmd.game];requireThat(g?.black,'Partida inválida ou folga.');
   if(op==='advance'){requireThat(r.knockout&&g.result==='½-½'&&[g.white,g.black].includes(cmd.advance),'Decisão de avanço inválida.');if(g.advance&&g.advance!==cmd.advance)requireThat(cmd.confirm===true,'Confirme a correção do avanço.');g.advance=cmd.advance;}
   else{requireThat(typeof cmd.result==='string'&&Object.hasOwn(E.RESULTS,cmd.result)&&cmd.result!=='BYE'&&(!r.knockout||cmd.result!=='0F-0F'),'Resultado inválido.');if(g.result&&g.result!==cmd.result)requireThat(cmd.confirm===true,'Confirme a correção do resultado.');if(g.result!==cmd.result){delete g.advance;g.result=cmd.result;}}
  }else{requireThat(op==='result'&&Number.isInteger(cmd.board)&&cmd.board>=0,'Tabuleiro inválido.');const g=r.matches[cmd.game]?.boards[cmd.board];requireThat(g&&T.RESULTS.includes(cmd.result),'Resultado ou tabuleiro inválido.');if(g.result&&g.result!==cmd.result)requireThat(cmd.confirm===true,'Confirme a correção do resultado.');g.result=cmd.result;}
 }else if(op==='review'||op==='reopen'){
  const rd=individual&&t.rounds.find(x=>x.no===cmd.round);requireThat(rd,'Conferência indisponível.');
  if(op==='review'){requireThat(!A.reviewed(t,rd),'Rodada já conferida.');A.review(t,rd,actor,'Conferência no ChessKing '+channel+'.');}
  else A.reopen(t,rd,cmd.reason);
 }else if(op==='incident'){
  requireThat(individual,'Ocorrências compatíveis com o Core são exclusivas de torneios individuais.');
  requireThat(typeof cmd.description==='string'&&cmd.description.trim()&&cmd.description.length<=1000,'Informe a descrição (até 1.000 caracteres).');
  requireThat(typeof cmd.category==='string'&&Object.hasOwn(A.TYPES,cmd.category),'Tipo de ocorrência inválido.');
  requireThat(cmd.round===null||Number.isSafeInteger(cmd.round)&&t.rounds.some(r=>r.no===cmd.round),'Rodada inválida.');
  A.incident(t,{id:uuid(),type:cmd.category,round:cmd.round,description:cmd.description});
 }else if(op==='resolveIncident'){
  requireThat(individual&&typeof cmd.id==='string'&&typeof cmd.reopen==='boolean','Ocorrência inválida.');
  A.closeIncident(t,cmd.id,cmd.resolution,cmd.reopen);
 }else throw Error('Operação não implementada.');
 if(individual){A.diff(t,before);A.log(t,'Conectividade','Operação no '+channel+': '+op,t.rounds.at(-1)?.no??null);A.get(t).operator=originalOperator;}
 return F.payload(d,kind,t.id);
}
function projection(payload,kind){
 const t=competition(payload,kind),ind=kind==='individual',r=t.rounds.at(-1),names=new Map((ind?t.players:t.teams.flatMap(x=>x.members)).map(p=>[p.id,p.name]));
 const games=[];if(r){if(ind){let table=0;for(const [i,g] of r.games.entries()){games.push({game:i,table:g.black?String(++table):'Folga',white:names.get(g.white),black:names.get(g.black)??null,result:g.result,advance:g.advance?names.get(g.advance):null,advanceChoices:r.knockout&&g.result==='½-½'?[{id:g.white,name:names.get(g.white)},{id:g.black,name:names.get(g.black)}]:[]});}}
 else{let table=0;for(const [i,m] of r.matches.entries()){if(!m.b){games.push({game:i,table:'Folga',white:T.team(t,m.a).name,black:null,result:'BYE'});continue;}for(const [j,g] of m.boards.entries()){games.push({game:i,board:j,table:String(++table),white:names.get(g.aWhite?g.a:g.b),black:names.get(g.aWhite?g.b:g.a),result:g.result});}}}}
 const standings=ind?E.standings(t).map((p,i)=>({position:p.position??i+1,name:p.name,points:p.points})):T.standings(t).map(p=>({position:p.position,name:p.name,points:p.mp,boards:p.bp}));
 return {name:t.name,kind,format:ind?E.FORMATS[E.format(t)]:T.FORMATS[t.format],round:r?.no??0,rounds:t.rounds.length,finished:ind?E.finished(t):T.finished(t),exhausted:ind?E.exhausted(t):T.exhausted(t)&&T.finished(t),reviewed:!!(ind&&r&&A.reviewed(t,r)),knockout:!!r?.knockout,games,standings};
}
return {E,N,T,A,F,B,R,competition,apply,projection,participantCommands,teamCommands,teamSettings,makeTeam};
});
