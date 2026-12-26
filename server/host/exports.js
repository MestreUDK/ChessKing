'use strict';
const {B,E,T,N,competition}=require('./core');
const {csv,crossRows}=require('../../core/interface.js');
function backup(payload){const raw=JSON.stringify({...payload,exportedAt:new Date().toISOString()},null,0);B.parse(raw);return raw;}
function standings(payload,kind){const t=competition(payload,kind);return csv(kind==='individual'?N.rankingRows(t):T.rankingRows(t));}
function rounds(payload,kind){const t=competition(payload,kind),individual=kind==='individual',names=new Map((individual?t.players:t.teams.flatMap(x=>x.members)).map(p=>[p.id,p.name]));const rows=[['Rodada','Mesa','Brancas','Pretas','Resultado','Avança','Pontos da folga','Equipe brancas','Equipe pretas']];for(const r of t.rounds){let table=0;if(individual){for(const g of r.games)rows.push([r.no,g.black?++table:'Folga',names.get(g.white),names.get(g.black),g.result??'Pendente',names.get(g.advance),g.black?null:g.byePoints]);}else{for(const m of r.matches){if(!m.b){rows.push([r.no,'Folga',null,null,'BYE',null,m.byeMP,T.team(t,m.a).name]);continue;}for(const g of m.boards)rows.push([r.no,++table,names.get(g.aWhite?g.a:g.b),names.get(g.aWhite?g.b:g.a),g.result??'Pendente',null,null,T.team(t,g.aWhite?m.a:m.b).name,T.team(t,g.aWhite?m.b:m.a).name]);}}}return csv(rows.map(r=>Array.from({length:9},(_,i)=>r[i])));}
function cross(payload,kind){if(kind!=='individual')throw Error('Tabela cruzada individual.');return csv(crossRows(competition(payload,kind),E));}
module.exports={backup,standings,rounds,cross,csv};
