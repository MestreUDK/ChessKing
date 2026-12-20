'use strict';
const {randomUUID}=require('node:crypto');
const E=require('../../core/engine.js');
const N=require('../../core/tournament.js');
const C=require('../../modules/players/categories.js');
const T=require('../../modules/teams/teams.js');
const A=require('../../modules/arbitration/arbitration.js');
const F=require('../../modules/connectivity/transfer.js');
const B=require('../../modules/backup/backup.js');
const competition=(d,kind)=>kind==='individual'?d.events[0]:d.teamEvents[0];
const clone=x=>JSON.parse(JSON.stringify(x));
const requireThat=(v,m)=>{if(!v)throw Error(m)};
const participantCommands=['enroll','addPlayer','editPlayer','removePlayer'];
function playerFields(input){
 requireThat(input&&typeof input==='object'&&!Array.isArray(input),'Participante inválido.');
 const text=(v,max)=>{requireThat(typeof v==='string'&&v.trim().length<=max,'Campo textual inválido.');return v.trim();};
 const p={name:text(input.name,100),club:text(input.club??'',80),elo:input.elo??null,category:text(input.category??'',80),school:text(input.school??'',80),age:input.age??null};
 requireThat(p.name.length&& (p.elo===null||Number.isInteger(p.elo)&&p.elo>=0&&p.elo<=4000),'Nome ou Elo inválido.');
 C.validatePlayer(p);return p;
}
function apply(payload,kind,cmd,actor="Organizador (Host)"){
 const d=clone(payload),t=competition(d,kind),individual=kind==='individual',r=t.rounds.at(-1),op=cmd.type;
 const originalOperator=individual?A.get(t).operator:null;
 if(individual)A.get(t).operator=actor;
 const before=individual?A.snapshot(t):null;
 if(participantCommands.includes(op)){
  requireThat(individual,'Inscrições diretas disponíveis somente em torneios individuais.');
  if(op==='enroll'||op==='addPlayer'){
   requireThat(N.canEnroll(t),'Inscrições fechadas. Aguarde a conclusão da rodada.');
   if(op==='enroll')requireThat(typeof cmd.list==='string'&&cmd.list.length<=60000&&Array.isArray(cmd.columns),'Lista de inscrições inválida.');
   const rows=op==='addPlayer'?[playerFields(cmd.player)]:A.parseBulk(cmd.list,cmd.columns);
   requireThat(t.players.length+rows.length<=200,'Limite de 200 jogadores.');
   let seed=Math.max(0,...t.players.map(p=>p.seed));
   for(const p of rows)t.players.push({...p,id:randomUUID(),seed:++seed,active:true});
  }else{
   requireThat(!t.rounds.length,'Edite ou remova participantes somente antes da primeira rodada.');
   const i=t.players.findIndex(p=>p.id===cmd.id);requireThat(i>=0,'Jogador não encontrado.');
   if(op==='editPlayer')Object.assign(t.players[i],playerFields(cmd.player));
   else t.players.splice(i,1);
  }
  N.adjust(t);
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
  requireThat(individual&&r&&cmd.round===r.no,'Conferência indisponível.');
  if(op==='review'){requireThat(!A.reviewed(t,r),'Rodada já conferida.');A.review(t,r,actor,'Conferência no ChessKing Host.');}
  else A.reopen(t,r,cmd.reason);
 }else if(op==='incident'){
  requireThat(individual,'Ocorrências compatíveis com o Core são exclusivas de torneios individuais.');
  requireThat(typeof cmd.description==='string'&&cmd.description.trim()&&cmd.description.length<=1000,'Informe a descrição (até 1.000 caracteres).');
  requireThat(typeof cmd.category==='string'&&Object.hasOwn(A.TYPES,cmd.category),'Tipo de ocorrência inválido.');
  requireThat(cmd.round===null||Number.isSafeInteger(cmd.round)&&t.rounds.some(r=>r.no===cmd.round),'Rodada inválida.');
  A.incident(t,{id:randomUUID(),type:cmd.category,round:cmd.round,description:cmd.description});
 }else if(op==='resolveIncident'){
  requireThat(individual&&typeof cmd.id==='string'&&typeof cmd.reopen==='boolean','Ocorrência inválida.');
  A.closeIncident(t,cmd.id,cmd.resolution,cmd.reopen);
 }else throw Error('Operação não implementada.');
 if(individual){A.diff(t,before);A.log(t,'Conectividade','Operação no Host: '+op,t.rounds.at(-1)?.no??null);A.get(t).operator=originalOperator;}
 return F.payload(d,kind,t.id);
}
function projection(payload,kind){
 const t=competition(payload,kind),ind=kind==='individual',r=t.rounds.at(-1),names=new Map((ind?t.players:t.teams.flatMap(x=>x.members)).map(p=>[p.id,p.name]));
 const games=[];if(r){if(ind){let table=0;for(const [i,g] of r.games.entries()){games.push({game:i,table:g.black?String(++table):'Folga',white:names.get(g.white),black:names.get(g.black)??null,result:g.result,advance:g.advance?names.get(g.advance):null,advanceChoices:r.knockout&&g.result==='½-½'?[{id:g.white,name:names.get(g.white)},{id:g.black,name:names.get(g.black)}]:[]});}}
 else{let table=0;for(const [i,m] of r.matches.entries()){if(!m.b){games.push({game:i,table:'Folga',white:T.team(t,m.a).name,black:null,result:'BYE'});continue;}for(const [j,g] of m.boards.entries()){games.push({game:i,board:j,table:String(++table),white:names.get(g.aWhite?g.a:g.b),black:names.get(g.aWhite?g.b:g.a),result:g.result});}}}}
 const standings=ind?E.standings(t).map((p,i)=>({position:p.position??i+1,name:p.name,points:p.points})):T.standings(t).map(p=>({position:p.position,name:p.name,points:p.mp,boards:p.bp}));
 return {name:t.name,kind,format:ind?E.FORMATS[E.format(t)]:T.FORMATS[t.format],round:r?.no??0,rounds:t.rounds.length,finished:ind?E.finished(t):T.finished(t),reviewed:!!(ind&&r&&A.reviewed(t,r)),knockout:!!r?.knockout,games,standings};
}
module.exports={E,N,T,A,F,B,competition,apply,projection,participantCommands};
