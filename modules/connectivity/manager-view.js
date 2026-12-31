/* Read-only presentation model shared by the local and online managers. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../../core/tournament.js'),require('../teams/teams.js'));else root.ChessManagerView=factory(root.ChessTournament,root.ChessTeams);})(globalThis,function(N,T){
'use strict';
function metrics(t,kind){
 if(kind==='individual')return N.metrics(t);
 const r=t.rounds.at(-1),games=rr=>rr.matches.flatMap(m=>m.boards);
 return {participants:t.teams.length,completedRounds:t.rounds.filter(T.done).length,roundLimit:T.exhausted(t)?t.rounds.length:T.limit(t),completedGames:t.rounds.flatMap(games).filter(g=>g.result).length,pending:r?games(r).filter(g=>!g.result).length:0};
}
function cards(m,kind){return [[kind==='team'?'Equipes':'Jogadores ativos',m.participants],['Rodadas concluídas',m.roundLimit===null?String(m.completedRounds):m.completedRounds+'/'+m.roundLimit],['Partidas concluídas',m.completedGames],['Pendentes',m.pending]];}
function ranking(t,kind){return kind==='team'?T.rankingRows(t):N.rankingRows(t);}
function publicRanking(projection,kind){return kind==='team'?[['Pos.','Equipe','PC','PT'],...projection.standings.map(p=>[p.position,p.name,p.points,p.boards])]:[['Pos.','Jogador','Pontos'],...projection.standings.map(p=>[p.position,p.name,p.points])];}
return {metrics,cards,ranking,publicRanking};
});
