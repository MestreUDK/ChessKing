/* ChessKing — estatísticas derivadas, somente leitura, sem dependências remotas. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../../core/engine.js'),require('../players/registry.js'),require('../players/categories.js'),require('../teams/teams.js'));else root.ChessStatistics=factory(root.ChessEngine,root.ChessRegistry,root.ChessCategories,root.ChessTeams);})(globalThis,function(E,R,C,T){
'use strict';
const key=(...parts)=>JSON.stringify(parts),empty=()=>({played:0,wins:0,draws:0,losses:0,points:0});
function initialScope(db,id,kind=null){if(!id)return 'all';if(kind!=='team'&&db.events.some(t=>t.id===id))return key('event',id);if(kind!=='individual'&&(db.teamEvents||[]).some(t=>t.id===id))return key('team',id);return 'all';}
function add(s,n){s.played++;s.points+=n;s[n===1?'wins':n===.5?'draws':'losses']++;}
const rate=s=>s.played?s.points/s.played*100:null;
const clamp=n=>Math.max(1,Math.min(4000,Math.round(n)));
function build(db,scope='all'){
 const registry=new Map((db.registry||[]).map(p=>[p.id,p])),players=new Map(),games=[],groups=new Map(),events=[];
 const global=scope==='all',selected=global?R.eligibleEvents(db):db.events.filter(t=>key('event',t.id)===scope);
 const teamEvents=global?[]:(db.teamEvents||[]).filter(t=>key('team',t.id)===scope);
 function ensure(id,name,club='',reg=null){if(!players.has(id))players.set(id,{id,name,club,registryId:reg,...empty(),white:empty(),black:empty(),history:[],awards:[],games:[],elo:[],bestWin:0,bestUnbeaten:0,winRun:0,unbeatenRun:0});return players.get(id);}
 if(global)for(const [i,p] of (db.registry||[]).entries())ensure(key('registry',p.id),p.name+' [cad. '+(i+1)+']',p.club,p.id);
 function group(type,value,n){value=String(value||'').trim();if(!value)return;const id=key(type,C.norm(value));if(!groups.has(id))groups.set(id,{type,name:value,...empty()});add(groups.get(id),n);}
 function record(event,round,w,b,result,fieldsW={},fieldsB={}){if(!E.played(result))return;const scores=E.RESULTS[result];games.push({event,round,white:w.id,black:b.id,result});for(const [p,o,n,color,fields] of [[w,b,scores[0],'white',fieldsW],[b,w,scores[1],'black',fieldsB]]){add(p,n);add(p[color],n);p.games.push({event,round,opponent:o.id,color,points:n,result});p.winRun=n===1?p.winRun+1:0;p.unbeatenRun=n>0?p.unbeatenRun+1:0;p.bestWin=Math.max(p.bestWin,p.winRun);p.bestUnbeaten=Math.max(p.bestUnbeaten,p.unbeatenRun);for(const type of ['club','school','category','team'])group(type,fields[type],n);}}
 const accumulated=new Map();
 for(const t of selected){const done=E.finished(t),label=t.name+' [individual '+(db.events.indexOf(t)+1)+']';events.push({name:label,finished:done,rounds:t.rounds.length});const ids=new Map(),original=new Map(t.players.map(p=>[p.id,p]));for(const p of t.players){const reg=registry.get(p.registryId),id=reg?key('registry',reg.id):key('event',t.id,p.id),name=reg?reg.name+' [cad. '+((db.registry||[]).findIndex(x=>x.id===reg.id)+1)+']':p.name+' ['+label+' · #'+p.seed+']';ids.set(p.id,ensure(id,name,reg?.club||p.club||'',reg?.id||null));}
 const rows=E.standings(t),deltas=R.eventDelta(t);for(const [i,p] of rows.entries()){const s=ids.get(p.id);s.history.push({event:label,position:i+1,points:p.points,finished:done});if(global&&s.registryId){const reg=registry.get(s.registryId),v=(accumulated.get(s.id)||0)+(deltas.get(p.id)||0);accumulated.set(s.id,v);if(reg.baseElo!==null){if(!s.elo.length)s.elo.push({label:'Base',rating:reg.baseElo});s.elo.push({label,rating:clamp(reg.baseElo+v),delta:deltas.get(p.id)||0});}}}
 if(done)for(const g of C.report(t))for(const p of g.rows)if(p.award!==null)ids.get(p.id).awards.push({event:label,group:g.name,award:p.award});
 for(const r of t.rounds)for(const g of r.games)if(g.black&&E.played(g.result))record(label,r.no,ids.get(g.white),ids.get(g.black),g.result,original.get(g.white),original.get(g.black));
 }
 if(global)for(const p of players.values())if(p.registryId&&!p.elo.length&&registry.get(p.registryId).baseElo!==null)p.elo.push({label:'Base',rating:registry.get(p.registryId).baseElo});
 for(const t of teamEvents){const label=t.name+' [coletivo '+((db.teamEvents||[]).indexOf(t)+1)+']';events.push({name:label,finished:T.finished(t),rounds:t.rounds.length});const ids=new Map(),teamNames=new Map();for(const team of t.teams)for(const [i,p] of team.members.entries()){ids.set(p.id,ensure(key('team',t.id,p.id),p.name+' ['+team.name+' · #'+(i+1)+']',team.name));teamNames.set(p.id,team.name);}for(const r of t.rounds)for(const m of r.matches)for(const g of m.boards){const w=g.aWhite?g.a:g.b,b=g.aWhite?g.b:g.a;record(label,r.no,ids.get(w),ids.get(b),g.result,{team:teamNames.get(w)},{team:teamNames.get(b)});}}
 return {players:[...players.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')),games,groups:[...groups.values()],events,global};
}
function headToHead(a,b){const s=empty(),games=a&&b&&a.id!==b.id?a.games.filter(g=>g.opponent===b.id):[];for(const g of games)add(s,g.points);return {...s,games};}
function opponents(p,model){const map=new Map();for(const g of p.games){if(!map.has(g.opponent))map.set(g.opponent,{id:g.opponent,...empty()});add(map.get(g.opponent),g.points);}const names=new Map(model.players.map(x=>[x.id,x.name]));return [...map.values()].map(x=>({...x,name:names.get(x.id)||'—'})).sort((a,b)=>b.played-a.played||a.name.localeCompare(b.name,'pt-BR'));}
return {build,key,initialScope,rate,headToHead,opponents};});
