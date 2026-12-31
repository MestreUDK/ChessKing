// Gerado por scripts/build-live-edge.cjs — não editar.
import * as nodeCrypto from "node:crypto";
import {Buffer} from "node:buffer";
const modules = {
"core/engine.js": [function(module,exports,require){
/* ChessKing — motor suíço avançado independente, não homologado. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ChessEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const RESULTS={'1-0':[1,0],'0-1':[0,1],'½-½':[.5,.5],'1F-0F':[1,0],'0F-1F':[0,1],'0F-0F':[0,0],BYE:[1,0]};
const CRITERIA={
 bh1:{label:'BH-1',name:'Buchholz Cut-1',help:'Buchholz com um corte; no modelo 2026, prioriza rodadas voluntariamente não disputadas.'},
 bh:{label:'BH',name:'Buchholz',help:'Soma das contribuições dos adversários; no modelo 2026 inclui ajustes e adversários virtuais.'},
 sb:{label:'SB',name:'Sonneborn-Berger',help:'Soma das contribuições dos adversários multiplicadas pelo resultado de cada rodada.'},
 win:{label:'WIN',name:'Vitórias por pontuação',help:'Rodadas com 1 ponto, inclusive folgas e W.O. (FIDE WIN).'},
 won:{label:'WON',name:'Vitórias jogadas',help:'Partidas efetivamente vencidas no tabuleiro (FIDE WON).'},
 wins:{label:'V',name:'Vitórias',help:'Número de vitórias, incluindo W.O.; não inclui BYE.'},
 de:{label:'DE',name:'Confronto direto',help:'Pontos nos jogos efetivamente disputados entre os empatados neste estágio. No modelo 2026 usa médias por adversário, reavalia subgrupos e pode separar um líder garantido; no legado exige grupo completo.'},
 bh2:{label:'BH-2',name:'Buchholz Cut-2',help:'Buchholz descartando os dois menores valores disponíveis.'},
 bhm:{label:'BH-M',name:'Buchholz mediano',help:'Buchholz descartando o menor e o maior valor (dois adversários distintos).'},
 ps:{label:'PS',name:'Pontuação progressiva',help:'Soma dos totais acumulados após cada rodada gerada; inclui pontos de BYE e W.O. Durante rodada aberta, o valor é provisório.'},
 bw:{label:'BW',name:'Vitórias com pretas',help:'Número de partidas efetivamente vencidas com as peças pretas, sem W.O.'},
 aro:{label:'ARO',name:'Média do Elo dos adversários',help:'Média dos Elos iniciais dos adversários jogados. Se algum jogador do grupo não tiver média completa (adversário sem Elo ou nenhum jogo), o critério é pulado para todo o grupo.'}
};
const PRESETS={bh:['bh1','bh','sb','wins'],sb:['sb','bh','bh1','wins'],wins:['wins','bh','bh1','sb'],direct:['de','bh1','bh','sb','wins']};
const validOrder=a=>Array.isArray(a)&&a.length<=Object.keys(CRITERIA).length&&new Set(a).size===a.length&&a.every(k=>Object.hasOwn(CRITERIA,k));
const tieOrder=t=>validOrder(t.tieOrder)?[...t.tieOrder]:[...(PRESETS[t.tie]||PRESETS.bh)];
const played=r=>['1-0','0-1','½-½'].includes(r);
const suggest=n=>Math.max(1,Math.min(n-1+(n%2),Math.ceil(Math.log2(Math.max(2,n)))));
function stats(t, rounds=t.rounds){
 const map=new Map(t.players.map(p=>[p.id,{...p,points:0,wins:0,draws:0,losses:0,byes:0,allocatedByes:0,fullFree:0,win:0,won:0,playedOpponents:[],floats:[],whites:0,blacks:0,colors:[],opponents:[],cells:[],bh:0,bh1:0,bh2:0,bhm:0,sb:0,ps:0,bw:0,aro:null,de:null,delta:0}]));
 for(const rd of rounds){const pre=new Map([...map].map(([id,p])=>[id,p.points]));for(const g of rd.games){let a=map.get(g.white),b=map.get(g.black);if(!a)continue;const res=RESULTS[g.result];if(!b){if(g.result==='BYE'){a.points+=g.byePoints??1;a.byes++;if(!['requested','schedule','advance'].includes(g.byeKind))a.allocatedByes++;if((g.byePoints??1)===1){a.fullFree++;a.win++;}}a.cells.push({round:rd.no,opp:null,color:'',result:g.result,points:g.byePoints??1,byeKind:g.byeKind||'automatic'});continue;}
 a.opponents.push(b.id);b.opponents.push(a.id);a.cells.push({round:rd.no,opp:b.id,color:'B',result:g.result,points:res?.[0]});b.cells.push({round:rd.no,opp:a.id,color:'P',result:g.result,points:res?.[1]});
 if(!res)continue;a.points+=res[0];b.points+=res[1];if(res[0]===1){a.wins++;a.win++;}if(res[1]===1){b.wins++;b.win++;}if(res[0]===.5){a.draws++;b.draws++;}if(res[0]===0)a.losses++;if(res[1]===0)b.losses++;
 if(played(g.result)){a.playedOpponents.push(b.id);b.playedOpponents.push(a.id);const d=pre.get(a.id)-pre.get(b.id);a.floats.push({round:rd.no,d:Math.sign(d)});b.floats.push({round:rd.no,d:-Math.sign(d)});if(res[0]===1)a.won++;if(res[1]===1){b.bw++;b.won++;}a.whites++;b.blacks++;a.colors.push('W');b.colors.push('B');if(a.elo>0&&b.elo>0){const e=1/(1+10**((b.elo-a.elo)/400));a.delta+=(t.k||20)*(res[0]-e);b.delta+=(t.k||20)*(res[1]-(1-e));}}else{if(res[0]===1)a.fullFree++;if(res[1]===1)b.fullFree++;}
 }for(const s of map.values())s.ps+=s.points;}
 for(const s of map.values()){const vals=[],ratings=[];for(const c of s.cells){if(c.points===undefined)continue; // local, deliberately simplified unplayed-round treatment
 if(c.opp&&played(c.result)){const v=map.get(c.opp).points;vals.push(v);ratings.push(map.get(c.opp).elo);s.sb+=v*c.points;}}
 vals.sort((a,b)=>a-b);const sum=a=>a.reduce((x,y)=>x+y,0);
 s.bh=sum(vals);s.bh1=sum(vals.slice(1));s.bh2=sum(vals.slice(2));s.bhm=sum(vals.slice(1,-1));
 s.aro=ratings.length&&ratings.every(v=>Number.isFinite(v)&&v>0)?Math.round(sum(ratings)/ratings.length):null;}
 if(t.tieModel==='fide2026'&&!knockout(t))modernTies(t,rounds,map);
 return map;
}
// C.07 arts. 15–16: calculate standings separately from adjusted opponent scores.
function modernTies(t,rounds,map){
 const swiss=format(t)==='swiss',sum=a=>a.reduce((x,y)=>x+y,0),records=new Map(),adjusted=new Map();
 for(const s of map.values()){
  const byRound=new Map(s.cells.map(c=>[c.round,c]));const cells=[];
  for(const rd of rounds){const c=byRound.get(rd.no);if(c&&c.points!==undefined)cells.push(c);else if(!c&&swiss&&roundDone(rd))cells.push({round:rd.no,opp:null,result:'BYE',points:0,byeKind:'requested'});}
  const rs=cells.filter(c=>c.result).map(c=>({...c,voluntary:!played(c.result)&&(c.opp?c.points===0:!['automatic','manual','schedule','advance'].includes(c.byeKind)&&c.points<1)}));
  let laterNonVur=false,score=s.points;
  for(let i=rs.length-1;i>=0;i--){const c=rs[i];if(swiss&&c.voluntary&&!c.opp&&!laterNonVur)score+=.5-c.points;if(!c.voluntary)laterNonVur=true;}
  records.set(s.id,rs);adjusted.set(s.id,score);
 }
 for(const s of map.values()){
  const vals=[];s.sb=0;
  for(const c of records.get(s.id)){
   if(!swiss&&!c.opp)continue; // scheduled bye is not a game
   let value;
   if(c.opp&&(!swiss||played(c.result)))value=adjusted.get(c.opp);
   else value=Math.min(s.points,c.opp?adjusted.get(c.opp):t.limit*.5);
   vals.push({value,voluntary:swiss&&c.voluntary});s.sb+=value*c.points;
  }
  const cut=(n,median=false)=>{const a=[...vals];for(let i=0;i<n&&a.length;i++){const pool=a.some(v=>v.voluntary)?a.filter(v=>v.voluntary):a;const item=pool.reduce((x,y)=>x.value<=y.value?x:y);a.splice(a.indexOf(item),1);}if(median&&a.length){const item=a.reduce((x,y)=>x.value>=y.value?x:y);a.splice(a.indexOf(item),1);}return sum(a.map(v=>v.value));};
  s.bh=sum(vals.map(v=>v.value));s.bh1=cut(1);s.bh2=cut(2);s.bhm=cut(1,true);
 }
}

// Apply each criterion only within the still-tied group; never use a pairwise DE comparator.
function rank(t,rounds=t.rounds){
 const m=stats(t,rounds),keys=tieOrder(t),groups=(rows,get)=>{const buckets=new Map();for(const p of rows){const v=get(p);if(!buckets.has(v))buckets.set(v,[]);buckets.get(v).push(p);}return [...buckets.entries()].sort((a,b)=>b[0]-a[0]).map(x=>x[1]);};
 function split(rows,i){if(rows.length<=1)return rows;if(i>=keys.length)return rows.sort(seedSort);const key=keys[i];
  if(key==='de'&&t.tieModel==='fide2026'&&!knockout(t))return direct(rows,i);
  if(key==='de'){
   const ids=new Set(rows.map(p=>p.id));const matches=rows.map(p=>p.cells.filter(c=>ids.has(c.opp)&&played(c.result)));
   if(matches.some(a=>new Set(a.map(c=>c.opp)).size!==rows.length-1))return split(rows,i+1);
   rows.forEach((p,j)=>p.de=matches[j].reduce((a,c)=>a+c.points,0));
  }
  if(key==='aro'&&rows.some(p=>p.aro===null))return split(rows,i+1);
  return groups(rows,p=>p[key]).flatMap(g=>split(g,i+1));
 }
 function direct(rows,i){
  if(rows.length<=1)return rows;
  const ids=new Set(rows.map(p=>p.id)),calc=rows.map(p=>{const games=new Map();for(const c of p.cells){if(!ids.has(c.opp)||!(played(c.result)||fixed(t)&&c.result&&c.opp))continue;const a=games.get(c.opp)||[];a.push(c.points);games.set(c.opp,a);}return {p,score:[...games.values()].reduce((x,a)=>x+a.reduce((a,b)=>a+b,0)/a.length,0),missing:rows.length-1-games.size,games};});
  if(calc.every(c=>!c.missing)){const parts=groups(calc,c=>c.score);calc.forEach(c=>c.p.de=c.score);return parts.length===1?split(rows,i+1):parts.flatMap(g=>direct(g.map(c=>c.p),i));}
  if(!fixed(t)){const top=calc.find(c=>calc.every(o=>o===c||c.score>o.score+o.missing));if(top){top.p.de=top.score;return [top.p,...direct(rows.filter(p=>p!==top.p),i)];}}
  return split(rows,i+1);
 }
 return groups([...m.values()],p=>p.points).flatMap(g=>split(g,0));
}
function seedSort(a,b){return (b.elo??-1)-(a.elo??-1)||a.seed-b.seed;}
function colorCost(p,c){const hist=p.colors;const balance=p.whites-p.blacks+(c==='W'?1:-1);const triple=hist.length>=2&&hist.at(-1)===c&&hist.at(-2)===c;return (Math.abs(balance)>2?5000:0)+(triple?5000:0)+Math.abs(balance)*12+(hist.at(-1)===c?8:0);}
function orientation(a,b,round,firstWhite){let x=colorCost(a,'W')+colorCost(b,'B'),y=colorCost(a,'B')+colorCost(b,'W');if(x===y){const preferred=(Math.min(a.seed,b.seed)+round+(firstWhite?0:1))%2===0;return preferred?{white:a.id,black:b.id,cost:x}:{white:b.id,black:a.id,cost:y};}return x<y?{white:a.id,black:b.id,cost:x}:{white:b.id,black:a.id,cost:y};}
const validBye=v=>[0,.5,1].includes(v);
function nextRoster(t){if(t.rounds.some(r=>r.games.some(g=>!g.result)))throw Error('Conclua todos os resultados antes de gerar outra rodada.');if(t.rounds.length>=t.limit)throw Error('Todas as rodadas previstas foram geradas.');if(exhausted(t))throw Error('Torneio concluído: todos os confrontos sem repetição foram realizados.');const active=t.players.filter(p=>p.active!==false);if(active.length<2)throw Error('São necessários pelo menos dois jogadores ativos.');return {available:active.filter(p=>!validBye(p.nextBye)).map(p=>p.id),requested:active.filter(p=>validBye(p.nextBye)).map(p=>({white:p.id,black:null,result:'BYE',byePoints:p.nextBye,byeKind:'requested'}))};}
// Dutch-inspired: hard compatibility constraints, scoregroup/float priorities and deterministic matching.
function preference(p){const d=p.whites-p.blacks,h=p.colors;if(!h.length)return {color:null,strength:0};if(Math.abs(d)>1)return {color:d>0?'B':'W',strength:3};if(h.length>=2&&h.at(-1)===h.at(-2))return {color:h.at(-1)==='W'?'B':'W',strength:3};if(d)return {color:d>0?'B':'W',strength:2};return {color:h.at(-1)==='W'?'B':'W',strength:1};}
const topScorer=(p,t,no)=>no===t.limit&&p.points>(no-1)/2;
function incompatible(a,b,t,no){const x=preference(a),y=preference(b);return a.playedOpponents.includes(b.id)||x.strength===3&&y.strength===3&&x.color===y.color&&!topScorer(a,t,no)&&!topScorer(b,t,no);}
function swissOrientation(a,b,order,t,no){const x=preference(a),y=preference(b),rank=order.get(a.id)<order.get(b.id)?a:b;
 const cost=(p,c)=>{const pref=preference(p);return (pref.color&&pref.color!==c?100+(pref.strength===3?1000+Math.abs(p.whites-p.blacks)*100:pref.strength===2?10:0):0)+(colorCost(p,c)>=5000?10000:0);};
 let ac=cost(a,'W')+cost(b,'B'),bc=cost(a,'B')+cost(b,'W'),white;
 if(ac!==bc)white=ac<bc?a:b;else{for(let i=1;i<=Math.min(a.colors.length,b.colors.length);i++){if(a.colors.at(-i)!==b.colors.at(-i)){white=a.colors.at(-i)==='B'?a:b;break;}}if(!white){const pref=rank===a?x:y;white=pref.color?(pref.color==='W'?rank:rank===a?b:a):((order.get(rank.id)%2===0)===t.firstWhite?rank:rank===a?b:a);}}
 return {white:white.id,black:white===a?b.id:a.id,cost:Math.min(ac,bc)};
}
// Edmonds' blossom: finds a maximum matching in a general compatibility graph.
// Ordered adjacency gives deterministic preferences; local exchanges then improve quality.
function matching(graph){const n=graph.length,match=Array(n).fill(-1);let parent,base,used,blossom;
 function lca(a,b){const seen=Array(n).fill(false);while(true){a=base[a];seen[a]=true;if(match[a]===-1)break;a=parent[match[a]];}while(true){b=base[b];if(seen[b])return b;b=parent[match[b]];}}
 function mark(v,b,child){while(base[v]!==b){blossom[base[v]]=blossom[base[match[v]]]=true;parent[v]=child;child=match[v];v=parent[match[v]];}}
 function find(root){parent=Array(n).fill(-1);base=Array.from({length:n},(_,i)=>i);used=Array(n).fill(false);used[root]=true;const q=[root];for(let i=0;i<q.length;i++){const v=q[i];for(let u of graph[v]){if(base[v]===base[u]||match[v]===u)continue;if(u===root||match[u]!==-1&&parent[match[u]]!==-1){const b=lca(v,u);blossom=Array(n).fill(false);mark(v,b,u);mark(u,b,v);for(let j=0;j<n;j++)if(blossom[base[j]]){base[j]=b;if(!used[j]){used[j]=true;q.push(j);}}}else if(parent[u]===-1){parent[u]=v;if(match[u]===-1)return u;u=match[u];used[u]=true;q.push(u);}}}return -1;}
 // Seed with a greedy matching before augmenting; no search budget can silently lose feasibility.
 for(let v=0;v<n;v++)if(match[v]===-1){const u=graph[v].find(u=>match[u]===-1);if(u!==undefined){match[v]=u;match[u]=v;}}
 for(let v=0;v<n;v++)if(match[v]===-1){let u=find(v);while(u!==-1){const p=parent[u],next=p===-1?-1:match[p];match[u]=p;if(p!==-1)match[p]=u;u=next;}}
 return match;
}
function pair(t){const {available,requested}=nextRoster(t),m=stats(t),p=available.map(id=>m.get(id)).sort((a,b)=>b.points-a.points||seedSort(a,b)),no=t.rounds.length+1;
 if(!p.length)return {no,games:requested,warnings:['Todos os jogadores ativos solicitaram folga nesta rodada.']};
 const order=new Map([...m.values()].sort(seedSort).map((x,i)=>[x.id,i]));
 const unplayed=x=>no-1-x.colors.length;
 const candidates=p.length%2?p.filter(x=>!x.allocatedByes&&!x.fullFree).sort((a,b)=>a.points-b.points||unplayed(a)-unplayed(b)||seedSort(b,a)):[null];
 if(!candidates.length)throw Error('Não há jogador elegível para a folga automática. Revise a disponibilidade com a arbitragem.');
 for(const bye of candidates){const list=p.filter(x=>x!==bye),n=list.length;let games=[];
  if(no===1){const h=n/2;games=list.slice(0,h).map((a,i)=>{const b=list[i+h],white=(order.get(a.id)%2===0)===t.firstWhite?a:b;return {white:white.id,black:(white===a?b:a).id,result:null};});}
  else{
   const edges=Array.from({length:n},()=>Array(n).fill(null)),group=new Map();for(let i=0;i<n;i++){const key=list[i].points;if(!group.has(key))group.set(key,[]);group.get(key).push(i);}const pos=new Map();for(const ids of group.values())ids.forEach((idx,j)=>pos.set(idx,{j,h:Math.floor(ids.length/2),len:ids.length}));
   for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=list[i],b=list[j];if(incompatible(a,b,t,no))continue;const o=swissOrientation(a,b,order,t,no),gap=a.points-b.points,ai=pos.get(i),bj=pos.get(j);let float=0;if(gap){for(const [x,d] of [[a,1],[b,-1]])for(const h of x.floats)if(h.d===d&&no-h.round<=2)float+=no-h.round===1?12:4;}
    const split=gap?ai.len-1-ai.j+bj.j:(ai.j<ai.h&&bj.j>=ai.h?0:100)+Math.abs(bj.j-ai.j-ai.h);
    // Prefer fewer cross-group pairs, smaller score gaps, colour preferences, recent floats, then subgroup order.
    edges[i][j]=edges[j][i]={...o,w:(gap?1e7+gap*1e6:0)+o.cost*100+float*100+split};}
   const graph=edges.map(row=>row.map((e,i)=>e?i:-1).filter(i=>i!==-1).sort((a,b)=>row[a].w-row[b].w||a-b));const match=matching(graph);if(match.some(x=>x<0))continue;
   const pairs=[];for(let i=0;i<n;i++)if(i<match[i])pairs.push([i,match[i]]);
   // Improve the matching without ever violating compatibility. Bounded passes, not exhaustive Dutch enumeration.
   for(let pass=0;pass<8;pass++){let changed=false;for(let i=0;i<pairs.length;i++)for(let j=i+1;j<pairs.length;j++){const [a,b]=pairs[i],[c,d]=pairs[j],old=edges[a][b].w+edges[c][d].w;let best=old,swap=null;for(const q of [[[a,c],[b,d]],[[a,d],[b,c]]]){const x=edges[q[0][0]][q[0][1]],y=edges[q[1][0]][q[1][1]];if(x&&y&&x.w+y.w<best){best=x.w+y.w;swap=q;}}if(swap){[pairs[i],pairs[j]]=swap;changed=true;}}if(!changed)break;}
   games=pairs.map(([a,b])=>({...edges[a][b],result:null}));games.sort((a,b)=>Math.max(m.get(b.white).points,m.get(b.black).points)-Math.max(m.get(a.white).points,m.get(a.black).points)||m.get(b.white).points+m.get(b.black).points-m.get(a.white).points-m.get(a.black).points||Math.min(order.get(a.white),order.get(a.black))-Math.min(order.get(b.white),order.get(b.black)));
  }
  const warnings=games.some(g=>g.cost>=10000)?['Preferência absoluta de cor flexibilizada na última rodada para jogador acima de 50%; confira.']:[];
  const clean=games.map(({white,black,result})=>({white,black,result}));if(bye)clean.push({white:bye.id,black:null,result:'BYE',byePoints:t.byePoints,byeKind:'automatic'});return {no,games:[...clean,...requested],warnings};
 }
 throw Error('Não existe emparceiramento automático compatível com as restrições de adversários, cores e folga. A arbitragem pode revisar a disponibilidade ou usar o modo manual com justificativa.');
}

const FORMATS={swiss:'Sistema suíço',rr:'Todos contra todos — turno único',rr2:'Todos contra todos — turno e returno',ko:'Eliminatória simples',deko:'Eliminatória dupla'};
const format=t=>t.format||'swiss';
const knockout=t=>['ko','deko'].includes(format(t));
const fixed=t=>format(t)!=='swiss';
const roster=t=>t.players.filter(p=>p.active!==false).sort(seedSort);
function planned(t){const n=roster(t).length;if(n<2)return 1;switch(format(t)){case'rr':case'rr2':return (n-1+n%2)*(format(t)==='rr2'?2:1);case'ko':return Math.ceil(Math.log2(n));case'deko':return 2*n-1;default:return t.limit;}}
const winner=g=>!g.black?null:['1-0','1F-0F'].includes(g.result)?g.white:['0-1','0F-1F'].includes(g.result)?g.black:g.result==='½-½'&&[g.white,g.black].includes(g.advance)?g.advance:null;
const gameDone=(r,g)=>!!g.result&&(!r.knockout||!g.black||!!winner(g));
const roundDone=r=>r.games.every(g=>gameDone(r,g));
function elimination(t,rounds=t.rounds){const lives=format(t)==='deko'?2:1;const m=new Map(roster(t).map(p=>[p.id,{losses:0,out:0}]));for(const r of rounds)for(const g of r.games){const w=winner(g);if(!w||!g.black)continue;const l=m.get(w===g.white?g.black:g.white);if(l&&++l.losses===lives)l.out=r.no;}const remaining=[...m].filter(([,v])=>v.losses<lives).map(([id])=>id);return {m,remaining,champion:rounds.length&&rounds.every(roundDone)&&remaining.length===1?remaining[0]:null};}
// Only conclude early when every registered pair has actually played. Requested
// byes, forfeits and late entrants must not artificially shorten the tournament.
function exhausted(t){if(format(t)!=='swiss'||t.players.length<2||!t.rounds.length||!t.rounds.every(roundDone))return false;const m=stats(t);return t.players.every(p=>{const played=new Set(m.get(p.id).playedOpponents);return t.players.every(q=>q.id===p.id||played.has(q.id));});}
function finished(t){return knockout(t)?!!elimination(t).champion:t.rounds.every(roundDone)&&(t.rounds.length>=t.limit||exhausted(t));}
function scheduled(t){const f=format(t),no=t.rounds.length+1,p=roster(t);if(p.length<2)throw Error('São necessários pelo menos dois jogadores ativos.');if(t.rounds.some(r=>!roundDone(r)))throw Error('Conclua todos os resultados e desempates antes de gerar outra rodada.');if(finished(t)||no>planned(t))throw Error('Torneio concluído.');
 if(f==='rr'||f==='rr2'){
  let ring=p.map(x=>x.id);if(ring.length%2)ring.push(null);const cycle=ring.length-1,idx=(no-1)%cycle,returnLeg=no>cycle;const positions=new Map(p.map((x,i)=>[x.id,i]));if(idx)ring=[ring[0],...ring.slice(-idx),...ring.slice(1,-idx)];const games=[];for(let i=0;i<ring.length/2;i++){let a=ring[i],b=ring[ring.length-1-i];if(!a||!b){games.push({white:a||b,black:null,result:'BYE',byePoints:0,byeKind:'schedule'});continue;}if(p.length%2){const ai=positions.get(a),bi=positions.get(b),forward=(bi-ai+p.length)%p.length<=Math.floor(p.length/2);if(forward!==t.firstWhite)[a,b]=[b,a];}else if((i===0?idx%2:i%2)!==(t.firstWhite?0:1))[a,b]=[b,a];if(returnLeg)[a,b]=[b,a];games.push({white:a,black:b,result:null});}return {no,games:games.sort((a,b)=>Number(!a.black)-Number(!b.black)),stage:returnLeg?'Returno':'Turno'};
 }
 const {m,remaining}=elimination(t),st=stats(t);const games=[];const add=(ids,stage)=>{let group=ids.map(id=>st.get(id)).sort(seedSort);if(group.length%2){const free=group.slice().sort((a,b)=>a.byes-b.byes||seedSort(a,b))[0];group=group.filter(x=>x!==free);games.push({white:free.id,black:null,result:'BYE',byePoints:0,byeKind:'advance',stage});}while(group.length){const a=group.shift();let j=group.length-1;while(j>0&&a.opponents.includes(group[j].id))j--;if(a.opponents.includes(group[j].id))j=group.length-1;const b=group.splice(j,1)[0],o=orientation(a,b,no,t.firstWhite);games.push({white:o.white,black:o.black,result:null,stage});}};
 let stage;if(f==='ko'){stage=remaining.length<=2?'Final':remaining.length<=4?'Semifinal':'Eliminatória';add(remaining,stage);}else{const upper=remaining.filter(id=>m.get(id).losses===0),lower=remaining.filter(id=>m.get(id).losses===1);if(upper.length===1&&lower.length===1){stage='Grande final';add(remaining,stage);}else if(!upper.length&&lower.length===2){stage='Final de reinício';add(lower,stage);}else{stage='Chaves de vencedores e repescagem';if(upper.length>=2)add(upper,'Vencedores');if(lower.length>=2)add(lower,'Repescagem');}}
 if(!games.some(g=>g.black))throw Error('Não há confrontos disponíveis.');return {no,games:games.sort((a,b)=>Number(!a.black)-Number(!b.black)),stage,knockout:true};
}
function nextRound(t){return fixed(t)?scheduled(t):pair(t);}
function standings(t){const rows=rank(t);if(!knockout(t))return rows;const {m,champion}=elimination(t);return rows.sort((a,b)=>Number(b.id===champion)-Number(a.id===champion)||Number(m.has(b.id))-Number(m.has(a.id))||((m.get(b.id)?.out?0:1)-(m.get(a.id)?.out?0:1))||(m.get(b.id)?.out||0)-(m.get(a.id)?.out||0));}
function status(t,p){if(!knockout(t))return '';const {m,champion}=elimination(t),x=m.get(p.id);return !x?'Fora da chave':p.id===champion?'Campeão':x.out?(champion&&x.out===t.rounds.at(-1)?.no?'Vice-campeão':'Eliminado · R'+x.out):!t.rounds.length?'Inscrito':x.losses?'Repescagem':'Na disputa';}
// Count assignments by stable player ID; requested absences are not in available.
function manualIssues(available,games){
 const expected=new Set(available),slots=new Map();
 const add=(id,location,index,field)=>{if(!slots.has(id))slots.set(id,[]);slots.get(id).push({location,index,field});};
 games.forEach((g,i)=>{if(g.black){add(g.white,'Mesa '+(i+1)+' · Brancas',i,'white');add(g.black,'Mesa '+(i+1)+' · Pretas',i,'black');}else add(g.white,'Folga de emparceiramento',i,'white');});
 const missing=[...expected].filter(id=>!slots.has(id));
 const duplicates=[...slots].filter(([id,where])=>where.length>1).map(([id,where])=>({id,where}));
 const unexpected=[...slots].filter(([id])=>!expected.has(id)).map(([id,where])=>({id,where}));
 return {missing,duplicates,unexpected,valid:!missing.length&&!duplicates.length&&!unexpected.length};
}
// Build a complete, validated manual round; requested absences remain separate.
function manualRound(t,games,existing=null){
 let available,requested,no,previous;
 if(existing){if(existing!==t.rounds.at(-1)||existing.games.some(g=>g.black&&g.result))throw Error('Limpe os resultados das mesas antes de alterar os confrontos.');no=existing.no;previous=t.rounds.slice(0,-1);requested=existing.games.filter(g=>!g.black&&g.byeKind==='requested').map(g=>({...g}));available=existing.games.filter(g=>g.black||g.byeKind!=='requested').flatMap(g=>g.black?[g.white,g.black]:[g.white]);}
 else{({available,requested}=nextRoster(t));no=t.rounds.length+1;previous=t.rounds;}
 const issues=manualIssues(available,games);if(!issues.valid){const error=Error('Cada jogador disponível deve aparecer exatamente uma vez. Confira os nomes repetidos ou ausentes.');error.pairingIssues=issues;throw error;}
 const m=stats(t,previous),warnings=['Emparceiramento manual: confira as regras e preferências de cor.'];let allocated=0;
 const clean=games.map(g=>{if(g.black){if(m.get(g.white).playedOpponents.includes(g.black))throw Error('Confronto repetido: '+m.get(g.white).name+' × '+m.get(g.black).name+'.');if(colorCost(m.get(g.white),'W')>=5000||colorCost(m.get(g.black),'B')>=5000){if(!warnings.includes('Há uma preferência forte de cor não atendida.'))warnings.push('Há uma preferência forte de cor não atendida.');}return {white:g.white,black:g.black,result:null};}if(++allocated>1||!validBye(g.byePoints))throw Error('Folga de emparceiramento inválida.');const p=m.get(g.white);if(p.allocatedByes||p.fullFree)warnings.push('Atenção: '+p.name+' já recebeu folga de emparceiramento ou vitória sem jogar. Exceção manual.');return {white:g.white,black:null,result:'BYE',byePoints:g.byePoints,byeKind:'manual'};});
 if(allocated!==available.length%2)throw Error('Inclua todos os jogadores disponíveis e exatamente uma folga se o número for ímpar.');
 return {no,games:[...clean.filter(g=>g.black),...clean.filter(g=>!g.black),...requested],warnings,manual:true};
}
function consumeRequests(t,rd){for(const g of rd.games)if(g.byeKind==='requested'){const p=t.players.find(p=>p.id===g.white);if(p)delete p.nextBye;}}
function restoreRequests(t,rd){for(const g of rd.games)if(g.byeKind==='requested'){const p=t.players.find(p=>p.id===g.white);if(p&&p.active!==false&&!validBye(p.nextBye))p.nextBye=g.byePoints;}}
return {RESULTS,CRITERIA,PRESETS,preference,incompatible,matching,validOrder,tieOrder,played,suggest,stats,rank,pair,nextRoster,manualIssues,manualRound,validBye,consumeRequests,restoreRequests,FORMATS,format,fixed,knockout,planned,winner,gameDone,roundDone,elimination,exhausted,finished,nextRound,standings,status};});

},{}],
"core/interface.js": [function(module,exports,require){
/* ChessKing — preferências locais e quadro visual somente para consulta. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ChessInterface=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const CORE=['players','rounds','rank'];
const OPTIONAL={cross:'Tabela cruzada',registry:'Cadastro permanente',awards:'Premiações',arbitration:'Arbitragem',exchange:'Intercâmbio',documents:'Documentos',teams:'Equipes',events:'Eventos multicategorias',display:'Modo Telão',statistics:'Estatísticas',connectivity:'Conectividade'};
function normalize(p){return {mode:p?.mode==='advanced'?'advanced':'simple',extras:Object.keys(OPTIONAL).filter(k=>Array.isArray(p?.extras)&&p.extras.includes(k))};}
function backupReminder(meta,hasData,now=Date.now()){return hasData&&(!meta.lastFull||meta.changes>=10||now-meta.lastFull>=7*86400000);}
function visible(p,k){p=normalize(p);return CORE.includes(k)||p.mode==='advanced'||p.extras.includes(k);}
// Preserve numeric cells; neutralize spreadsheet formula prefixes in text,
// including whitespace/control characters which some spreadsheet readers ignore.
function csv(rows){const cell=v=>{if(v==null)return '""';if(typeof v==='number'&&Number.isFinite(v))return String(v).replace('.',',');let s=String(v);if(/^[\s\u0000-\u001f\u007f\ufeff]*[=+@\-＝＋＠－]/u.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};return '\ufeff'+rows.map(r=>r.map(cell).join(';')).join('\r\n')+'\r\n';}
const xml=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function wrap(s,limit=29){const out=[];let line='';for(const word of String(s).trim().split(/\s+/)){const chars=Array.from(word);if(line&&Array.from(line+' '+word).length>limit){out.push(line);line='';}if(chars.length>limit){if(line){out.push(line);line='';}while(chars.length>limit)out.push(chars.splice(0,limit).join(''));line=chars.join('');}else line+=(line?' ':'')+word;}if(line||!out.length)out.push(line);return out;}
const pts=n=>String(n??0).replace('.',',');
const labels={'1-0':'1–0','0-1':'0–1','½-½':'½–½','1F-0F':'1–0 (W.O.)','0F-1F':'0–1 (W.O.)','0F-0F':'0–0 (W.O.)'};
const byes={requested:'Folga solicitada',schedule:'Folga de calendário',advance:'Avanço sem partida',manual:'Folga manual',automatic:'Folga automática'};
function board(t,E,from=1,to=t.rounds.length){
 const rounds=t.rounds.filter(r=>r.no>=from&&r.no<=to);if(!rounds.length)throw Error('Nenhuma rodada gerada neste intervalo.');
 const counts=new Map();for(const p of t.players)counts.set(p.name,(counts.get(p.name)||0)+1);const names=new Map(t.players.map(p=>[p.id,p.name+(counts.get(p.name)>1?' (#'+p.seed+')':'')]));const label=id=>names.get(id)||'—';const ko=E.knockout(t),pad=24,col=350,gap=52,boxW=col-gap,top=140;const cards=[],links=[],last=new Map();let maxY=top;
 const heading=wrap(t.name,Math.max(12,Math.floor((rounds.length*col-gap)/22)));const offset=(heading.length-1)*27;
 for(const [i,r] of rounds.entries()){
  let y=top+offset,x=pad+i*col;const stage=r.stage||'';
  const column={x,r,stage,items:[]};cards.push(column);
  for(const [j,g] of r.games.entries()){
   const isGame=g.black!==null&&g.black!==undefined;const win=ko&&isGame?E.winner(g):null;
   const players=[{id:g.white,prefix:isGame?'B · ':''},...(isGame?[{id:g.black,prefix:'P · '}]:[])];
   const hLabel=isGame?'Mesa '+(j+1)+(g.stage?' · '+g.stage:''):byes[g.byeKind]||'Folga automática';
   const foot=isGame?(labels[g.result]||'Pendente')+(ko&&g.result==='½-½'?(win?' · Desempate decidido':' · Desempate pendente'):''):'BYE · '+pts(g.byePoints)+' pt';
   const item={x,y,w:boxW,head:wrap(hLabel,25),foot:wrap(foot,25),players:[],g};let cursor=y+12+item.head.length*17+9;
   for(const p of players){const lines=wrap(p.prefix+label(p.id),22);const py=cursor;const ph=lines.length*17+12;const mark=ko&&(win===p.id||!isGame&&g.byeKind==='advance');item.players.push({...p,lines,y:py,h:ph,mark});const anchor=py+ph/2;
    if(ko&&last.has(p.id)){const prev=last.get(p.id);links.push({x1:prev.x,y1:prev.y,x2:x,y2:anchor,loss:prev.loss,span:i-prev.i});}
    if(ko)last.set(p.id,{x:x+boxW,y:anchor,i,loss:!!win&&win!==p.id});cursor+=ph+4;
   }
   item.footY=cursor+3;item.h=item.footY-y+item.foot.length*16+12;column.items.push(item);y+=item.h+14;
  }maxY=Math.max(maxY,y);
 }
 const width=2*pad+rounds.length*col-gap;const champion=ko?E.elimination(t).champion:null;const footer=wrap(champion?'Campeão do torneio: '+label(champion):ko?'Verde: avanço · tracejado: repescagem ou etapa saltada':'B = brancas · P = pretas · BYE = folga',Math.floor((width-2*pad)/11));const height=maxY+68+(footer.length-1)*16;
 const tx=(x,y,s,size=14,fill='#243c32',weight=400)=>`<text x="${x}" y="${y}" font-family="Arial, sans-serif" font-size="${size}" fill="${fill}" font-weight="${weight}">${xml(s)}</text>`;
 const texts=(x,y,ls,size,fill,weight,step)=>ls.map((s,i)=>tx(x,y+i*step,s,size,fill,weight)).join('');
 const rect=(x,y,w,h,fill,stroke='none',rx=8)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}"/>`;
 let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img"><title>${xml(t.name)} — rodadas ${rounds[0].no} a ${rounds.at(-1).no}</title>${rect(0,0,width,height,'#f3f6f2','none',0)}${rect(pad,18,42,5,'#17684f')}${texts(pad,49,heading,24,'#18382d',700,27)}${tx(pad,77+offset,ko?'Chave dinâmica · etapas realizadas':'Panorama de confrontos',17,'#17684f',700)}${tx(pad,98+offset,'Rodadas '+rounds[0].no+'–'+rounds.at(-1).no+' de '+t.rounds.length+' geradas',13,'#52695d')}`;
 for(const l of links){const a=l.x1+12;svg+=`<path d="M${l.x1} ${l.y1} H${a} V${l.y2} H${l.x2}" fill="none" stroke="${l.loss?'#a46b36':'#418664'}" stroke-width="1.7" ${l.loss||l.span>1?'stroke-dasharray="5 4"':''} opacity=".75"/>`;}
 // Draw cards over paths, avoiding a fictitious bracket or future pairings.
 for(const c of cards){svg+=tx(c.x,top+offset-20,'Rodada '+c.r.no+(c.stage?' · '+(c.stage.length>26?'Etapas da chave':c.stage):''),15,'#17684f',700);for(const a of c.items){svg+=rect(a.x,a.y,a.w,a.h,'#ffffff','#cbdad0');svg+=texts(a.x+12,a.y+22,a.head,13,'#52695d',700,17);for(const p of a.players){svg+=rect(a.x+9,p.y,a.w-18,p.h,p.mark?'#dceee0':'#f0f4f0');svg+=texts(a.x+16,p.y+18,p.lines,14,'#18382d',p.mark?700:400,17);}svg+=texts(a.x+12,a.footY+12,a.foot,13,a.g.result?'#17684f':'#7a562b',700,16);}}
 svg+=texts(pad,maxY+16,footer,13,'#345a46',700,16);svg+=tx(pad,maxY+39+(footer.length-1)*16,'ChessKing · somente rodadas geradas',11,'#52695d');svg+='</svg>';return {svg,width,height,from:rounds[0].no,to:rounds.at(-1).no};
}
// Same read-only cross table model for PWA and installed organizer.
function crossCell(c,pos,separator=' · '){const fmt=n=>String(n).replace('.',',');return !c?'—':!c.opp?(c.byeKind==='requested'?'FS ':'BYE ')+fmt(c.points):pos.get(c.opp)+c.color+separator+(c.points==null?'?':fmt(c.points))+(c.result?.includes('F')?'F':'');}
function crossRows(t,E){const rows=E.standings(t),pos=new Map(rows.map((p,i)=>[p.id,i+1]));return [['Posição','Jogador',...t.rounds.map(r=>'R'+r.no),'Pontos'],...rows.map((p,i)=>[i+1,p.name,...t.rounds.map(r=>crossCell(p.cells.find(c=>c.round===r.no),pos,' ')),p.points])];}
function cross(t,E){
 const rows=E.standings(t),pos=new Map(rows.map((p,i)=>[p.id,i+1]));
 const fmt=n=>Number(n).toLocaleString('pt-BR',{maximumFractionDigits:2});
 return {headers:['#','Jogador',...t.rounds.map(r=>'R'+r.no),'Pts'],rows:rows.map((p,i)=>({
  id:p.id,position:i+1,name:p.name,cells:t.rounds.map(r=>crossCell(p.cells.find(c=>c.round===r.no),pos)),points:fmt(p.points)
 }))};
}
return {CORE,OPTIONAL,normalize,visible,board,csv,cross,crossRows,backupReminder};});

},{}],
"core/tournament.js": [function(module,exports,require){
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

},{"./engine.js":"core/engine.js"}],
"modules/arbitration/arbitration.js": [function(module,exports,require){
/* ChessKing — local arbitration journal, round verification and bulk enrollment. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../../core/engine.js'),require('../players/categories.js'));else root.ChessArbitration=factory(root.ChessEngine,root.ChessCategories);})(globalThis,function(E,C){
'use strict';
const FIELDS={elo:'Elo',club:'Turma / clube',category:'Categoria',school:'Escola',age:'Idade'}, KEYS=Object.keys(FIELDS), TYPES={result:'Resultado',conduct:'Conduta',absence:'Ausência / W.O.',pairing:'Emparceiramento',appeal:'Recurso',other:'Outra'};
const text=(v,max)=>typeof v==='string'&&v.length<=max, now=()=>new Date().toISOString(), clone=x=>JSON.parse(JSON.stringify(x)), same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function parseBulk(source,columns=KEYS){if(!Array.isArray(columns)||new Set(columns).size!==columns.length||columns.some(k=>!KEYS.includes(k)))throw Error('Campos de inscrição inválidos.');const rows=[];String(source).split(/\r?\n/).forEach((line,i)=>{if(!line.trim())return;const parts=line.split(';').map(x=>x.trim());if(parts.length>columns.length+1)throw Error(`Linha ${i+1}: campos demais para o formato escolhido.`);const p={name:parts[0],elo:null,club:'',category:'',school:'',age:null};columns.forEach((k,j)=>{const v=parts[j+1]??'';p[k]=['elo','age'].includes(k)?(v===''?null:Number(v)):v;});if(!p.name||p.name.length>100||p.club.length>80||p.elo!==null&&(!Number.isInteger(p.elo)||p.elo<0||p.elo>4000))throw Error(`Linha ${i+1}: nome, Elo ou turma inválidos.`);try{C.validatePlayer(p);}catch(e){throw Error(`Linha ${i+1}: categoria, escola ou idade inválida.`);}rows.push(p);});if(!rows.length)throw Error('Adicione pelo menos um nome.');return rows;}
const empty=()=>({operator:'',required:false,log:[],incidents:[],reviews:{},discarded:0});
function get(t){return t.arbitration??(t.arbitration=empty());}
const signature=r=>JSON.stringify([r.no,r.stage??null,!!r.knockout,r.games.map(g=>[g.white,g.black,g.result??null,g.byePoints??null,g.byeKind??null,g.advance??null,g.stage??null])]);
function reviewed(t,r){const v=t.arbitration?.reviews?.[r.no];return !!v&&E.roundDone(r)&&v.signature===signature(r);}
function guard(t){if(t.arbitration?.required&&t.rounds.some(r=>!reviewed(t,r)))throw Error('Confira e confirme todas as rodadas anteriores na aba Arbitragem antes de avançar.');}
function review(t,r,operator=get(t).operator,note=''){if(!r||!E.roundDone(r))throw Error('Conclua todos os resultados e desempates antes de confirmar.');if(!text(operator,100)||!text(note,500))throw Error('Dados da conferência inválidos.');get(t).reviews[r.no]={signature:signature(r),at:now(),operator:operator.trim(),note:note.trim()};}
function invalidate(t){const a=get(t);for(const k of Object.keys(a.reviews)){const r=t.rounds.find(r=>String(r.no)===k);if(!r||!reviewed(t,r))delete a.reviews[k];}}
function log(t,kind,detail,round=null,at=now()){const a=get(t);a.log.push({at,operator:a.operator,kind,detail:String(detail).slice(0,2000),round});if(a.log.length>5000){a.discarded+=a.log.length-5000;a.log.splice(0,a.log.length-5000);}}
const settings=t=>Object.fromEntries(['name','format','limit','auto','firstWhite','byePoints','tieOrder','tie','tieModel','k','awards','exclusiveAwards','reportColumns'].map(k=>[k,t[k]??null]));
function snapshot(t){const a=get(t);return clone({settings:settings(t),players:t.players,rounds:t.rounds,operator:a.operator,required:a.required,reviews:a.reviews,incidents:a.incidents});}
const playerLabels={name:'Nome',elo:'Elo',club:'Turma',category:'Categoria',school:'Escola',age:'Idade',active:'Ativo',nextBye:'Folga solicitada',registryId:'Vínculo permanente'};
const settingLabels={name:'Nome',format:'Formato',limit:'Rodadas previstas',auto:'Rodadas automáticas',firstWhite:'Cor inicial branca',byePoints:'Pontos da folga',tieOrder:'Desempates',tie:'Modelo',tieModel:'Modelo de cálculo dos desempates',k:'Fator K',awards:'Grupos de premiação',exclusiveAwards:'Premiação exclusiva',reportColumns:'Colunas do relatório'};
const display=v=>v==null?'—':typeof v==='object'?JSON.stringify(v):typeof v==='boolean'?(v?'Sim':'Não'):String(v);
function diff(t,old){invalidate(t);const n=snapshot(t);if(!old){log(t,'Torneio','Torneio criado ou importado nesta instalação.');return n;}const at=now(),add=(k,d,r=null)=>log(t,k,d,r,at);for(const k of Object.keys(settingLabels))if(!same(old.settings[k],n.settings[k]))add('Ajustes',`${settingLabels[k]}: ${display(old.settings[k])} → ${display(n.settings[k])}`);if(old.operator!==n.operator)add('Arbitragem',`Responsável: ${display(old.operator||null)} → ${display(n.operator||null)}`);if(old.required!==n.required)add('Arbitragem',`Conferência obrigatória para avançar: ${n.required?'ativada':'desativada'}`);
 const before=new Map(old.players.map(p=>[p.id,p])),after=new Map(n.players.map(p=>[p.id,p]));const name=id=>after.get(id)?.name??before.get(id)?.name??'—';
 for(const p of n.players){const q=before.get(p.id);if(!q){add('Inscrição',`${p.name} inscrito${old.rounds.length?' (tardia)':''}.`);continue;}const changes=Object.entries(playerLabels).filter(([k])=>!same(q[k],p[k])).map(([k,l])=>`${l}: ${display(q[k])} → ${display(p[k])}`);if(changes.length)add('Participante',`${p.name}: ${changes.join('; ')}`);}
 for(const p of old.players)if(!after.has(p.id))add('Participante',`${p.name} excluído.`);
 const ro=new Map(old.rounds.map(r=>[r.no,r]));for(const r of n.rounds){const q=ro.get(r.no);if(!q){add('Rodada',`Rodada gerada (${r.games.filter(g=>g.black).length} mesas, ${r.games.filter(g=>!g.black).length} folgas).`,r.no);continue;}const gs=g=>`${name(g.white)} × ${g.black?name(g.black):'BYE'} · ${g.result??'pendente'}${g.black?'':' ('+g.byePoints+' pt)'}${g.advance?' · avança '+name(g.advance):''}`;for(let i=0;i<Math.max(q.games.length,r.games.length);i++){const a=q.games[i],b=r.games[i];if(same(a,b))continue;const pairing=!a||!b||a.white!==b.white||a.black!==b.black;add(pairing?'Emparceiramento':'Resultado',`Mesa/posição ${i+1}: ${a?gs(a):'—'} → ${b?gs(b):'—'}`,r.no);}}
 for(const r of old.rounds)if(!n.rounds.some(x=>x.no===r.no))add('Rodada',`Rodada desfeita; ${r.games.filter(g=>g.black&&g.result).length} resultados removidos.`,r.no);
 for(const k of new Set([...Object.keys(old.reviews),...Object.keys(n.reviews)])){const a=old.reviews[k],b=n.reviews[k];if(!same(a,b))add('Conferência',b?`Confirmada${b.operator?' por '+b.operator:''}${b.note?' · '+b.note:''}.`:'Conferência anulada por alteração ou reabertura.',Number(k));}
 const oi=new Map(old.incidents.map(i=>[i.id,i]));for(const i of n.incidents){const q=oi.get(i.id);if(!q)add('Ocorrência',`${TYPES[i.type]}: ${i.description}`,i.round);else if(!same(q,i))add('Ocorrência',`${TYPES[i.type]}: ${i.status==='closed'?'Encerrada':'Reaberta'} · ${i.resolution||i.description}`,i.round);}
 return n;
}
function incident(t,record){const a=get(t);if(a.incidents.length>=1000)throw Error('Limite de 1.000 ocorrências por torneio.');const i={id:record.id,at:now(),operator:a.operator,type:record.type,round:record.round,description:String(record.description).trim(),status:'open',resolution:'',resolvedAt:null,resolvedBy:''};validateIncident(i);if(i.round!==null&&!t.rounds.some(r=>r.no===i.round))throw Error('Rodada inválida.');a.incidents.push(i);return i;}
function closeIncident(t,id,resolution,reopen=false){const a=get(t),i=a.incidents.find(i=>i.id===id);if(!i||i.status===(reopen?'open':'closed'))throw Error('Ocorrência indisponível.');if(!text(resolution,1000)||!resolution.trim())throw Error('Informe a decisão ou motivo.');i.status=reopen?'open':'closed';i.resolution=resolution.trim();i.resolvedAt=now();i.resolvedBy=a.operator;}
const date=v=>text(v,40)&&Number.isFinite(Date.parse(v));const roundNo=v=>v===null||Number.isInteger(v)&&v>=1&&v<=399;
function validateIncident(i){if(!i||!text(i.id,128)||!i.id||!date(i.at)||!text(i.operator,100)||!Object.hasOwn(TYPES,i.type)||!roundNo(i.round)||!text(i.description,1000)||!i.description.trim()||!['open','closed'].includes(i.status)||!text(i.resolution,1000)||!text(i.resolvedBy,100)||!(i.resolvedAt===null||date(i.resolvedAt))||i.status==='closed'&&(!i.resolution.trim()||!i.resolvedAt))throw Error('Ocorrência inválida no backup.');}
function validate(t){if(t.arbitration===undefined)return t;const a=t.arbitration;if(!a||!text(a.operator,100)||typeof a.required!=='boolean'||!Number.isSafeInteger(a.discarded)||a.discarded<0||!Array.isArray(a.log)||a.log.length>5000||!Array.isArray(a.incidents)||a.incidents.length>1000||!a.reviews||typeof a.reviews!=='object'||Array.isArray(a.reviews)||Object.keys(a.reviews).length>399)throw Error('Arbitragem inválida no backup.');for(const l of a.log)if(!l||!date(l.at)||!text(l.operator,100)||!text(l.kind,80)||!text(l.detail,2000)||!roundNo(l.round))throw Error('Histórico inválido no backup.');const ids=new Set();for(const i of a.incidents){validateIncident(i);if(ids.has(i.id))throw Error('Ocorrência duplicada.');ids.add(i.id);}for(const [k,v] of Object.entries(a.reviews)){if(!/^[1-9]\d{0,2}$/.test(k)||+k>399||!v||!text(v.signature,250000)||!date(v.at)||!text(v.operator,100)||!text(v.note,500))throw Error('Conferência inválida no backup.');}invalidate(t);return t;}
// A confirmed round is read-only until the organizer explicitly reopens it.
function assertEditable(t,r){if(reviewed(t,r))throw Error('Rodada conferida e protegida. Reabra a conferência antes de alterar.');}
function reopen(t,r,reason){if(!r||!reviewed(t,r))throw Error('Rodada sem conferência válida.');if(!text(reason,500)||!reason.trim())throw Error('Informe o motivo da reabertura (até 500 caracteres).');delete get(t).reviews[r.no];log(t,'Reabertura',`Motivo: ${reason.trim()}`,r.no);}
// Read-only checks: historical availability cannot be inferred from current roster.
function diagnose(t){
 const issues=[],add=(level,code,detail,round=null,table=null)=>issues.push({level,code,detail,round,table});
 const ids=new Map(),seeds=new Set(),met=new Map(),rounds=new Set(t.rounds.map(r=>r.no)),label=id=>{const p=ids.get(id);return p?`${p.name} (#${p.seed})`:String(id??'—');};
 for(const p of t.players){if(ids.has(p.id))add('error','duplicate-id','Identidade de inscrição repetida: '+p.id);ids.set(p.id,p);if(seeds.has(p.seed))add('warning','duplicate-seed','Número de inscrição repetido: '+p.seed);seeds.add(p.seed);}
 let pending=0,complete=0,confirmed=0;
 for(const [i,r] of t.rounds.entries()){
  const seen=new Set(),allocated=[];let missing=0;
  if(r.no!==i+1)add('error','round-order','Numeração de rodadas fora da sequência.',r.no);
  for(const [j,g] of r.games.entries()){
   for(const id of [g.white,...(g.black!==null?[g.black]:[])]){if(!ids.has(id))add('error','unknown-player','Inscrição inexistente: '+label(id),r.no,j+1);if(seen.has(id))add('error','duplicate-player','Participante repetido: '+label(id),r.no,j+1);seen.add(id);}
   if(!g.black){if(g.result!=='BYE'||!E.validBye(g.byePoints)||E.fixed(t)&&g.byePoints!==0)add('error','invalid-bye','Pontuação ou resultado de folga inválido.',r.no,j+1);if(!E.fixed(t)&&g.byeKind!=='requested')allocated.push(j+1);}
   else {if(g.result!==null&&(!Object.hasOwn(E.RESULTS,g.result)||g.result==='BYE')||r.knockout&&g.result==='0F-0F')add('error','invalid-result','Resultado incompatível com a partida.',r.no,j+1);
    if(g.advance!==undefined&&(!r.knockout||g.result!=='½-½'||![g.white,g.black].includes(g.advance)))add('error','invalid-advance','Decisão de avanço inválida.',r.no,j+1);
    const key=JSON.stringify([g.white,g.black].sort());if(!E.fixed(t)&&met.has(key)&&(E.played(g.result)||g.result===null))add('error','repeat','Confronto já jogado na rodada '+met.get(key)+': '+label(g.white)+' × '+label(g.black),r.no,j+1);if(E.played(g.result))met.set(key,r.no);
   }
   if(!E.gameDone(r,g)){missing++;pending++;}
  }
  if(allocated.length>1)add('error','multiple-byes','Mais de uma folga de emparceiramento.',r.no);
  if(missing)add(i<t.rounds.length-1?'error':'pending','pending',`${missing} resultado(s) ou decisão(ões) pendente(s).`,r.no);
  else{complete++;if(reviewed(t,r))confirmed++;else add('pending','unreviewed','Resultados completos, aguardando conferência.',r.no);}
  for(const w of r.warnings??[])add('warning','pairing-warning',w,r.no);
 }
 for(const k of Object.keys(t.arbitration?.reviews??{})){const r=t.rounds.find(r=>r.no===+k);if(!r||!reviewed(t,r))add('warning','stale-review','Conferência não corresponde à rodada atual.',+k);}
 for(const i of t.arbitration?.incidents??[]){if(i.status==='open')add('pending','open-incident',`${TYPES[i.type]}: ${i.description}`,i.round);if(i.round!==null&&!rounds.has(i.round))add('warning','incident-round','Ocorrência vinculada a rodada removida: '+i.description,i.round);}
 return {issues,pending,complete,confirmed,errors:issues.filter(i=>i.level==='error').length,warnings:issues.filter(i=>i.level==='warning').length};
}
const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function filterRecords(rows,{round='all',kind='all',status='all',query=''}={}){const q=normalize(query);return rows.filter(r=>(round==='all'||(round==='general'?r.round===null:String(r.round)===String(round)))&&(kind==='all'||(r.kind??r.type)===kind)&&(status==='all'||r.status===status)&&(!q||normalize([r.kind,TYPES[r.type],r.operator,r.detail,r.description,r.resolution,r.resolvedBy,r.at].join(' ')).includes(q)));}
return {FIELDS,KEYS,TYPES,parseBulk,get,signature,reviewed,guard,review,invalidate,log,snapshot,diff,incident,closeIncident,validate,assertEditable,reopen,diagnose,filterRecords};});

},{"../../core/engine.js":"core/engine.js","../players/categories.js":"modules/players/categories.js"}],
"modules/backup/backup.js": [function(module,exports,require){
/* ChessKing — backups locais, validação e planejamento de importação. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../../core/engine.js'),require('../players/registry.js'),require('../players/categories.js'),require('../arbitration/arbitration.js'),require('../exchange/exchange.js'),require('../teams/teams.js'),require('../events/events.js'),require('../../core/interface.js'));else root.ChessBackup=factory(root.ChessEngine,root.ChessRegistry,root.ChessCategories,root.ChessArbitration,root.ChessExchange,root.ChessTeams,root.ChessEvents,root.ChessInterface);})(globalThis,function(E,R,C,A,X,T,M,U){
'use strict';
const clone=x=>JSON.parse(JSON.stringify(x)), bytes=s=>new TextEncoder().encode(s).length;
const dataKey=db=>JSON.stringify([db.events,db.registry,db.teamEvents??[],db.meetings??[]]);
const VERSION=10, MAX_BYTES=32*1024*1024;
function validate(t){if(!t||typeof t.id!=='string'||!t.id||t.ratingSource!==undefined&&(typeof t.ratingSource!=='string'||!t.ratingSource)||t.format!==undefined&&!Object.hasOwn(E.FORMATS,t.format)||typeof t.name!=='string'||!t.name.trim()||!Array.isArray(t.players)||t.players.length>200||!Array.isArray(t.rounds)||!Number.isInteger(t.limit)||t.limit<1||t.limit>(E.fixed(t)?399:50)||!Object.hasOwn(E.FORMATS,E.format(t))||t.rounds.length>t.limit||![0,.5,1].includes(t.byePoints)||!['bh','sb','wins'].includes(t.tie)||t.tieModel!==undefined&&!['legacy','fide2026'].includes(t.tieModel)||t.tieOrder!==undefined&&!E.validOrder(t.tieOrder)||![10,20,40].includes(t.k)||typeof t.firstWhite!=='boolean')throw Error('Torneio inválido no backup.');const ids=new Set();for(const p of t.players){if(!p||typeof p.id!=='string'||!p.id||ids.has(p.id)||typeof p.name!=='string'||!p.name.trim()||!Number.isInteger(p.seed)||p.seed<1||p.elo!==null&&(!Number.isInteger(p.elo)||p.elo<0||p.elo>4000)||typeof p.club!=='string'||p.nextBye!==undefined&&!E.validBye(p.nextBye))throw Error('Jogador inválido no backup.');C.validatePlayer(p);ids.add(p.id);}C.validateEvent(t);A.validate(t);if(t.exchange!==undefined)t.exchange=X.metadata(t.exchange);const met=new Set();for(let i=0;i<t.rounds.length;i++){const r=t.rounds[i];if(!r||r.no!==i+1||!Array.isArray(r.games)||!r.games.length||r.warnings!==undefined&&(!Array.isArray(r.warnings)||r.warnings.some(w=>typeof w!=='string')))throw Error('Rodada inválida.');const used=new Set();let byes=0;for(const g of r.games){if(!g||!ids.has(g.white)||used.has(g.white)||g.black!==null&&(!ids.has(g.black)||used.has(g.black)||g.black===g.white))throw Error('Confronto inválido.');used.add(g.white);if(g.black===null){if((!E.fixed(t)&&g.byeKind!=='requested'&&++byes>1)||g.result!=='BYE'||!E.validBye(g.byePoints)||g.byeKind!==undefined&&!['automatic','manual','requested','schedule','advance'].includes(g.byeKind))throw Error('Folga inválida.');}else{used.add(g.black);const key=JSON.stringify([g.white,g.black].sort());if(!E.fixed(t)&&met.has(key)&&(E.played(g.result)||g.result===null)||g.result!==null&&(!Object.hasOwn(E.RESULTS,g.result)||g.result==='BYE')||i<t.rounds.length-1&&!E.gameDone(r,g))throw Error('Resultado ou confronto inválido.');if(g.advance!==undefined&&(!r.knockout||g.result!=='½-½'||![g.white,g.black].includes(g.advance)))throw Error('Decisão de avanço inválida.');if(E.played(g.result))met.add(key);}}}if(E.fixed(t)){if(t.limit!==E.planned(t))throw Error('Calendário inválido.');const copy={...t,rounds:[]};for(const r of t.rounds){const expected=E.nextRound(copy);if(r.stage!==expected.stage||!!r.knockout!==!!expected.knockout||r.games.length!==expected.games.length)throw Error('Etapa inválida.');for(let j=0;j<r.games.length;j++){const g=r.games[j],x=expected.games[j];if(g.white!==x.white||g.black!==x.black||g.stage!==x.stage||(!g.black&&(g.byePoints!==0||g.byeKind!==x.byeKind))||r.knockout&&g.result==='0F-0F'||g.advance!==undefined&&(!r.knockout||g.result!=='½-½'||![g.white,g.black].includes(g.advance)))throw Error('Confronto fora do calendário ou chave.');}copy.rounds.push(r);}}return t;}
function envelope(db,events=db.events,full=true){const ids=new Set(events.flatMap(t=>t.players.map(p=>p.registryId)));return {format:'ChessKing',version:VERSION,scope:full?'full':'event',exportedAt:new Date().toISOString(),events,registry:full?db.registry:db.registry.filter(p=>ids.has(p.id)),...(full?{teamEvents:db.teamEvents??[],meetings:db.meetings??[]}: {})};}
function meetingEnvelope(db,g){const events=db.events.filter(t=>g.refs.some(r=>r.kind==='individual'&&r.id===t.id));const teamEvents=(db.teamEvents??[]).filter(t=>g.refs.some(r=>r.kind==='team'&&r.id===t.id));return {...envelope(db,events,false),scope:'meeting',teamEvents,meetings:[g]};}
function parse(raw){
 if(typeof raw!=='string'||bytes(raw)>MAX_BYTES)throw Error('Arquivo JSON acima do limite de 32 MiB.');
 let d;try{d=JSON.parse(raw.replace(/^\uFEFF/,''));}catch{throw Error('Arquivo JSON inválido ou incompleto.');}
 if(!d||d.format!=='ChessKing'||!Number.isInteger(d.version)||d.version<1||d.version>VERSION||!Array.isArray(d.events)||(!d.events.length&&d.version<5)||d.scope!==undefined&&!['full','event','meeting'].includes(d.scope)||d.scope==='event'&&d.events.length!==1)throw Error('Formato ou versão de backup incompatível.');
 const registry=d.version>=5?d.registry:[];if(!Array.isArray(registry))throw Error('Cadastro permanente inválido.');
 const ids=new Set(),events=new Set();for(const p of registry){R.validate(p);if(ids.has(p.id))throw Error('Cadastro duplicado no arquivo.');ids.add(p.id);}
 for(const t of d.events){validate(t);if(events.has(t.id))throw Error('Identidade de torneio duplicada no arquivo.');events.add(t.id);const links=new Set();for(const p of t.players){if(p.registryId!==undefined){if(d.version<5||!ids.has(p.registryId)||links.has(p.registryId))throw Error('Vínculo de cadastro inválido.');links.add(p.registryId);}}}
 const teamEvents=d.teamEvents??[];if(!Array.isArray(teamEvents)||d.version<9&&teamEvents.length||d.scope==='event'&&teamEvents.length)throw Error('Competições coletivas inválidas.');const teamIds=new Set();for(const t of teamEvents){T.validate(t);if(teamIds.has(t.id))throw Error('Torneio coletivo duplicado.');teamIds.add(t.id);}const meetings=d.meetings??[];if(d.version<10&&meetings.length||d.scope==='event'&&meetings.length||d.scope==='meeting'&&(d.version<10||meetings.length!==1))throw Error('Eventos multicategorias incompatíveis.');M.validate({events:d.events,teamEvents},meetings);return {...d,registry,teamEvents,meetings};
}
// ID de origem mantém o Elo protegido mesmo quando há cópias intencionais.
function preview(db,d){const sources=new Set(db.events.map(R.source)),ids=new Set(db.events.map(t=>t.id)),regs=new Set(db.registry.map(p=>p.id));const teams=new Set((db.teamEvents??[]).map(t=>t.source||t.id)),teamIds=new Set((db.teamEvents??[]).map(t=>t.id));return {meetings:(d.meetings??[]).map(g=>({name:g.name,count:g.refs.length,duplicate:(db.meetings??[]).some(x=>x.id===g.id||(x.source||x.id)===(g.source||g.id))})),teams:(d.teamEvents??[]).map(t=>{const duplicate=teams.has(t.source||t.id)||teamIds.has(t.id);teams.add(t.source||t.id);teamIds.add(t.id);return {name:t.name,teams:t.teams.length,rounds:t.rounds.length,duplicate};}),events:d.events.map(t=>{const duplicate=sources.has(R.source(t))||ids.has(t.id);sources.add(R.source(t));ids.add(t.id);return {id:t.id,name:t.name,players:t.players.length,rounds:t.rounds.length,format:E.FORMATS[E.format(t)],duplicate};}),newRegistry:d.registry.filter(p=>!regs.has(p.id)).length,existingRegistry:d.registry.filter(p=>regs.has(p.id)).length};}
function plan(db,d,mode,uid){
 if(!['skip','copy','restore'].includes(mode))throw Error('Escolha um modo de importação válido.');
 if(mode==='restore'){if(['event','meeting'].includes(d.scope))throw Error('Um backup parcial não pode substituir todos os dados.');const events=clone(d.events),registry=clone(d.registry);return {db:{events,registry,selected:events[0]?.id??null,teamEvents:clone(d.teamEvents??[]),meetings:clone(d.meetings??[])},teamsAdded:(d.teamEvents??[]).length,teamsSkipped:0,added:events.length,skipped:0,restored:true};}
 const maps={individual:new Map(),team:new Map()};const next=clone(db),known=new Set(next.events.map(R.source)),eventIds=new Set(next.events.map(t=>t.id)),regIds=new Set(next.registry.map(p=>p.id));let added=0,skipped=0,first=null;
 for(const p of d.registry)if(!regIds.has(p.id)){next.registry.push(clone(p));regIds.add(p.id);}
 for(const t of d.events){const source=R.source(t);if(mode==='skip'&&(known.has(source)||eventIds.has(t.id))){skipped++;maps.individual.set(t.id,(next.events.find(x=>x.id===t.id)||next.events.find(x=>R.source(x)===source)).id);continue;}const copy=clone(t);copy.ratingSource=source;copy.id=uid();if(typeof copy.id!=='string'||!copy.id||eventIds.has(copy.id))throw Error('Não foi possível gerar uma identidade única.');eventIds.add(copy.id);known.add(source);next.events.push(copy);maps.individual.set(t.id,copy.id);first??=copy.id;added++;}
 if(first)next.selected=first;let teamsAdded=0,teamsSkipped=0;next.teamEvents??=[];const teamIds=new Set(next.teamEvents.map(t=>t.id)),teamSources=new Set(next.teamEvents.map(t=>t.source||t.id));for(const t of d.teamEvents??[]){const source=t.source||t.id;if(mode==='skip'&&(teamIds.has(t.id)||teamSources.has(source))){teamsSkipped++;maps.team.set(t.id,(next.teamEvents.find(x=>x.id===t.id)||next.teamEvents.find(x=>(x.source||x.id)===source)).id);continue;}const c=clone(t);c.source=source;c.id=uid();if(!c.id||teamIds.has(c.id))throw Error('Identidade coletiva duplicada.');teamIds.add(c.id);teamSources.add(source);next.teamEvents.push(c);maps.team.set(t.id,c.id);teamsAdded++;}return {db:next,added,skipped,teamsAdded,teamsSkipped,...M.merge(next,d,mode,uid,maps),restored:false};
}
// Compare-and-check protects against an already detected change in another tab.
// localStorage is not a transactional multi-tab database; avoid simultaneous editors.
function write(storage,key,next,expectedRaw){const raw=JSON.stringify(next);if(storage.getItem(key)!==expectedRaw)throw Error('Os dados locais mudaram em outra janela. Exporte seu backup e recarregue antes de continuar.');if(raw!==expectedRaw)storage.setItem(key,raw);return raw;}
const reminder=U.backupReminder;
return {VERSION,MAX_BYTES,bytes,dataKey,validate,parse,envelope,meetingEnvelope,preview,plan,write,reminder};
});

},{"../../core/engine.js":"core/engine.js","../players/registry.js":"modules/players/registry.js","../players/categories.js":"modules/players/categories.js","../arbitration/arbitration.js":"modules/arbitration/arbitration.js","../exchange/exchange.js":"modules/exchange/exchange.js","../teams/teams.js":"modules/teams/teams.js","../events/events.js":"modules/events/events.js","../../core/interface.js":"core/interface.js"}],
"modules/connectivity/operations.js": [function(module,exports,require){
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

},{"../../core/engine.js":"core/engine.js","../../core/tournament.js":"core/tournament.js","../players/registry.js":"modules/players/registry.js","../players/categories.js":"modules/players/categories.js","../teams/teams.js":"modules/teams/teams.js","../arbitration/arbitration.js":"modules/arbitration/arbitration.js","./transfer.js":"modules/connectivity/transfer.js","../backup/backup.js":"modules/backup/backup.js","../exchange/exchange.js":"modules/exchange/exchange.js","node:crypto":"node:crypto"}],
"modules/connectivity/providers.js": [function(module,exports,require){
/* ChessKing — contrato de acesso v1. Sem DOM, credenciais ou transporte global. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ChessProviders = factory();
})(globalThis, function () {
  'use strict';
  const VERSION = 1;
  const revision = n => Number.isSafeInteger(n) && n >= 0;
  const session = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
  const commands = Object.freeze(['generate', 'review', 'reopen', 'result', 'advance', 'incident', 'resolveIncident']);
  const administrative = Object.freeze(['enroll','addPlayer','editPlayer','playerActive','removePlayer','enrollRegistry','addTeam','editTeam','removeTeam','lineup','awardSettings','availability','manualPairing','editBye','tournamentSettings','arbitrationSettings','exchangeSettings','reportSettings','undoRound','clearResult','historicalResult','teamCorrection','teamUndo','playerMetadata','swapColors','linkRegistry']);

  function commandEnvelope(input,role){
    const request=typeof input==='string'?JSON.parse(input):input;
    if(!revision(request?.revision)||typeof request.operationId!=='string'||!/^[a-f0-9]{32}$/.test(request.operationId)||!(commands.includes(request.command?.type)||(role==='admin'&&administrative.includes(request.command?.type)))||!['admin','arbiter'].includes(role))throw Error('Comando do Host inválido.');
    return request;
  }
  // Live must bind a future queue to an authenticated project and principal.
  // Never use a token as the identity or share the old LAN scope.
  function queueNamespace(kind,authority){
    if(kind==='host'&&authority===undefined)return 'chessking-host-outbox-v1:';
    if(kind!=='live'||typeof authority!=='string'||!/^[-a-zA-Z0-9_.]{1,160}$/.test(authority))throw Error('Autoridade da fila inválida.');
    return 'chessking-live-outbox-v1:'+authority+':';
  }
  function local(adapter) {
    if (adapter?.kind !== 'local') throw Error('Armazenamento local inválido.');
    let confirmed = null;
    function accept(raw) {
      confirmed = Object.freeze({revision: raw, data: raw});
      return raw;
    }
    function readRaw() { return accept(adapter.readRaw()); }
    function writeRaw(raw, expected) { return accept(adapter.writeRaw(raw, expected)); }
    // O editor ainda depende do término da escrita antes de redesenhar a tela.
    return Object.freeze({
      ...adapter, version: VERSION, readRaw, writeRaw,
      state: () => ({confirmed, pending: 0}),
      async read() { readRaw(); return confirmed; },
      async execute(input) {
        if (input?.command?.type !== 'saveLocal') throw Error('Comando local inválido.');
        writeRaw(input.command.raw, input.revision);
        return confirmed;
      }
    });
  }

  function freezeData(value) {
    if (value && typeof value === 'object') {
      for (const child of Object.values(value)) freezeData(child);
      Object.freeze(value);
    }
    return value;
  }

  // Uma instância por sessão administrativa ou credencial LAN.
  // O transporte recebe caminhos relativos a /api/v1. A fila mantém o corpo original.
  function host({role, sessionId, query, send}) {
    if (!['admin', 'arbiter', 'viewer'].includes(role) ||
        (role === 'admin' && (typeof sessionId !== 'string' || !session.test(sessionId)))) {
      throw Error('Identidade do Host inválida.');
    }
    const path = role === 'admin' ? '/sessions/' + sessionId : role === 'arbiter' ? '/arbiter' : '/view';
    let confirmed = null, pending = 0, sequence = 0, accepted = 0;
    function accept(response, order, request) {
      const r = response?.revision;
      if (!revision(r) || !['individual', 'team'].includes(response.kind) ||
          !Array.isArray(response.games) || !Array.isArray(response.standings) ||
          (role === 'admin' && response.id !== sessionId) ||
          (role === 'arbiter' && (!session.test(response.member?.id) ||
            (confirmed && response.member.id !== confirmed.data.member.id)))) {
        throw Error('Resposta da sessão inválida. Atualize os dados.');
      }
      const {operation, ...projection} = response;
      if (request && (operation?.id !== request.operationId ||
          typeof operation.replayed !== 'boolean' || !revision(operation.appliedRevision) ||
          operation.appliedRevision <= request.revision || operation.appliedRevision > r)) {
        throw Error('Resposta sem comprovante válido.');
      }
      // Um recibo anterior ainda confirma a tentativa. Nunca retroceda o placar.
      // Em empate, prefira a consulta completa (o POST administrativo omite o histórico).
      if (!confirmed || r > confirmed.revision ||
          (r === confirmed.revision && !request && order > accepted)) {
        confirmed = Object.freeze({revision: r, data: freezeData(projection)});
        accepted = order;
      }
      return request ? {...confirmed, operation} : confirmed;
    }
    async function read() {
      const order = ++sequence;
      return accept(await query(path), order);
    }
    async function execute(input) {
      if (role === 'viewer') throw Error('Acesso somente para leitura.');
      const body = typeof input === 'string' ? input : JSON.stringify(input);
      const request = commandEnvelope(body,role);
      const order = ++sequence;
      pending++;
      try {
        return accept(await send(path + '/command', body), order, request);
      } finally {
        pending--;
      }
    }
    return Object.freeze({
      kind: 'host', version: VERSION, role, sessionId: role === 'admin' ? sessionId : undefined,
      read, execute, state: () => ({confirmed, pending})
    });
  }

  return Object.freeze({VERSION, local, host, commandEnvelope, queueNamespace});
});

},{}],
"modules/connectivity/transfer.js": [function(module,exports,require){
/* ChessKing — transferência manual v1, distinta de backup e de autenticação. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../backup/backup.js'),require('../arbitration/arbitration.js'));else root.ChessTransfer=factory(root.ChessBackup,root.ChessArbitration);})(globalThis,function(B,A){
'use strict';
const VERSION=1, FORMAT='ChessKingTransfer', RECEIPT_PREFIX='chessking-transfer-v1:', clone=x=>JSON.parse(JSON.stringify(x));
const kinds=['individual','team'];
const fail=s=>{throw Error(s);};
const validId=s=>typeof s==='string'&&s.length>0&&s.length<=256;
const digestPattern=/^[a-f0-9]{64}$/;
function collection(db,kind){if(!kinds.includes(kind))fail('Tipo de competição inválido.');return kind==='individual'?db.events:db.teamEvents??[];}
function tournament(db,kind,id){const t=collection(db,kind).find(x=>x.id===id);if(!t)fail('Competição original não encontrada.');return t;}
function origin(t,kind){return (kind==='individual'?t.ratingSource:t.source)||t.id;}
// Sort object keys without modifying array order or treating keys as prototypes.
function canonical(x){if(x===null||typeof x!=='object')return JSON.stringify(x);if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';return '{'+Object.keys(x).filter(k=>x[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';}
async function digest(x){if(!globalThis.crypto?.subtle)fail('A transferência exige um contexto seguro (HTTPS ou localhost).');const b=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x)));return Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');}
function payload(db,kind,id){const t=tournament(db,kind,id),ids=new Set(kind==='individual'?t.players.map(p=>p.registryId).filter(Boolean):[]);return normalizePayload({format:'ChessKing',version:B.VERSION,scope:kind==='individual'?'event':'full',events:kind==='individual'?[clone(t)]:[],registry:clone(db.registry.filter(p=>ids.has(p.id))),teamEvents:kind==='team'?[clone(t)]:[],meetings:[]},kind,id);}
function normalizePayload(p,kind,id){if(!p||p.version!==B.VERSION||p.scope!==(kind==='individual'?'event':'full'))fail('Versão ou escopo do conteúdo incompatível.');const d=B.parse(JSON.stringify(p));if(d.events.length!==(kind==='individual'?1:0)||d.teamEvents.length!==(kind==='team'?1:0)||d.meetings.length)fail('O pacote deve conter exatamente uma competição.');const t=tournament(d,kind,id),links=new Set(kind==='individual'?t.players.map(p=>p.registryId).filter(Boolean):[]);if(d.registry.some(p=>!links.has(p.id)))fail('Cadastro sem vínculo no pacote.');return {format:'ChessKing',version:B.VERSION,scope:d.scope,events:d.events,registry:d.registry.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),teamEvents:d.teamEvents,meetings:[]};}
function receiptKey(kind,id){if(!kinds.includes(kind)||!validId(id))fail('Identidade inválida.');return RECEIPT_PREFIX+kind+':'+encodeURIComponent(id);}
function metadata(p){if(!p||p.format!==FORMAT||p.version!==VERSION||!['request','return'].includes(p.phase)||!kinds.includes(p.kind)||!validId(p.tournamentId)||!validId(p.originId)||!validId(p.transferId)||typeof p.baseline!=='string'||!digestPattern.test(p.baseline)||typeof p.createdAt!=='string'||!Number.isFinite(Date.parse(p.createdAt)))fail('Pacote de transferência incompatível.');return {format:FORMAT,version:VERSION,transferId:p.transferId,kind:p.kind,tournamentId:p.tournamentId,originId:p.originId,baseline:p.baseline,createdAt:p.createdAt};}
function parse(raw){if(typeof raw!=='string'||B.bytes(raw)>B.MAX_BYTES)fail('Arquivo de transferência acima do limite de 32 MiB.');let p;try{p=JSON.parse(raw.replace(/^\uFEFF/,''));}catch{fail('Arquivo de transferência inválido.');}const m=metadata(p),d=normalizePayload(p.payload,m.kind,m.tournamentId);if(origin(tournament(d,m.kind,m.tournamentId),m.kind)!==m.originId)fail('Origem da competição não corresponde ao pacote.');return {...m,phase:p.phase,payload:d};}
function serialize(p){const raw=JSON.stringify(p);parse(raw);return raw;}
function receipt(p){const {format,version,...r}=metadata(p);return r;}
function getReceipt(storage,kind,id){const raw=storage.getItem(receiptKey(kind,id));if(raw===null)return null;try{const r=JSON.parse(raw);metadata({...r,format:FORMAT,version:VERSION,phase:'request'});if(r.kind!==kind||r.tournamentId!==id)throw Error();return r;}catch{fail('Registro de transferência inválido. Gere um novo envio.');}}
function putReceipt(storage,p){if(p.phase!=='request')fail('Somente envios geram registro local.');const r=receipt(p);storage.setItem(receiptKey(r.kind,r.tournamentId),JSON.stringify(r));return r;}
function clearReceipt(storage,kind,id,expected){const r=getReceipt(storage,kind,id);if(r&&r.transferId===expected)storage.removeItem(receiptKey(kind,id));}
async function createRequest(db,kind,id){const d=payload(db,kind,id),t=tournament(d,kind,id);if(!globalThis.crypto?.randomUUID)fail('A transferência exige HTTPS ou localhost.');return {format:FORMAT,version:VERSION,phase:'request',kind,tournamentId:id,originId:origin(t,kind),transferId:globalThis.crypto.randomUUID(),baseline:await digest(d),createdAt:new Date().toISOString(),payload:d};}
async function verifyRequest(p){p=parse(serialize(p));if(p.phase!=='request'||await digest(p.payload)!==p.baseline)fail('Conteúdo do envio não corresponde à revisão original.');return p;}
function registryUnchanged(base,next){const old=new Map(base.registry.map(p=>[p.id,canonical(p)]));if(next.registry.some(p=>old.get(p.id)!==canonical(p)))fail('A transferência não pode criar ou alterar cadastros permanentes.');}
async function createReturn(request,updatedDb){const p=await verifyRequest(request),d=payload(updatedDb,p.kind,p.tournamentId);registryUnchanged(p.payload,d);return parse(serialize({...p,phase:'return',payload:d}));}
async function planReturn(db,p,r){p=parse(serialize(p));if(p.phase!=='return')fail('Selecione um pacote de retorno do Host, não um envio.');if(!r||canonical(r)!==canonical(receipt(p)))fail('Não há registro local correspondente a este envio.');const original=payload(db,p.kind,p.tournamentId);if(await digest(original)!==p.baseline)fail('A competição ou seus cadastros vinculados mudaram desde o envio. Nenhum dado será sobrescrito.');registryUnchanged(original,p.payload);const next=clone(db),list=collection(next,p.kind),i=list.findIndex(t=>t.id===p.tournamentId);const updated=clone(tournament(p.payload,p.kind,p.tournamentId));if(p.kind==='individual')A.log(updated,'Conectividade','Retorno de transferência manual incorporado ao torneio original.');list[i]=updated;B.parse(JSON.stringify(B.envelope(next)));return {db:next,before:tournament(original,p.kind,p.tournamentId),after:updated};}
return {VERSION,FORMAT,RECEIPT_PREFIX,canonical,digest,payload,parse,serialize,receipt,getReceipt,putReceipt,clearReceipt,createRequest,verifyRequest,createReturn,planReturn};
});

},{"../backup/backup.js":"modules/backup/backup.js","../arbitration/arbitration.js":"modules/arbitration/arbitration.js"}],
"modules/events/events.js": [function(module,exports,require){
/* ChessKing — agrupamento local de competições independentes. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../../core/engine.js'),require('../teams/teams.js'),require('../players/categories.js'),require('../players/registry.js'));else root.ChessEvents=factory(root.ChessEngine,root.ChessTeams,root.ChessCategories,root.ChessRegistry);})(globalThis,function(E,T,C,R){
'use strict';
const key=r=>JSON.stringify([r.kind,r.id]);
const list=db=>[...db.events.map(t=>({kind:'individual',id:t.id,t})),...(db.teamEvents??[]).map(t=>({kind:'team',id:t.id,t}))];
const lookup=(db,r)=>list(db).find(x=>key(x)===key(r))?.t;
function validate(db,groups=db.meetings??[]){if(!Array.isArray(groups)||groups.length>200)throw Error('Eventos multicategorias inválidos.');const ids=new Set(),available=new Set(list(db).map(key));for(const g of groups){if(!g||typeof g.id!=='string'||!g.id||ids.has(g.id)||typeof g.name!=='string'||!g.name.trim()||g.name.length>100||g.source!==undefined&&(typeof g.source!=='string'||!g.source)||!Array.isArray(g.refs)||g.refs.length>200)throw Error('Evento multicategorias inválido.');ids.add(g.id);const seen=new Set();for(const r of g.refs){if(!r||!available.has(key(r))||seen.has(key(r))||!Number.isInteger(r.start)||r.start<1||r.start>1000000)throw Error('Vínculo ou numeração de mesas inválida.');seen.add(key(r));}}return groups;}
function prune(db){const valid=new Set(list(db).map(key));for(const g of db.meetings??[])g.refs=g.refs.filter(r=>valid.has(key(r)));}
function capacity(t,kind){return kind==='team'?Math.floor(t.teams.length/2)*t.boards:Math.floor(t.players.length/2);}
function rows(db,g){return g.refs.map(r=>{const t=lookup(db,r);if(!t)return null;const team=r.kind==='team',last=t.rounds.at(-1),count=capacity(t,r.kind),closed=team?T.finished(t):E.finished(t),done=t.rounds.filter(team?T.done:E.roundDone).length;return {...r,t,count,end:r.start+count-1,done,total:team?T.limit(t):t.limit,closed,last:last?.no??0,format:team?T.FORMATS[t.format]:E.FORMATS[E.format(t)],participants:team?t.teams.length:t.players.length};}).filter(Boolean);}
function overlaps(rows){const out=[];for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){const a=rows[i],b=rows[j];if(a.count&&b.count&&a.start<=b.end&&b.start<=a.end)out.push([a,b]);}return out;}
function allocate(db,g){let start=1;return g.refs.map(r=>{const t=lookup(db,r),next={...r,start};start+=Math.max(1,capacity(t,r.kind));return next;});}
function conflicts(rows){const exact=new Map(),names=new Map();for(const r of rows){const players=r.kind==='team'?r.t.teams.flatMap(x=>x.members):r.t.players;for(const p of players){if(p.active===false)continue;const n=p.name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ');for(const [map,k] of [[names,n],[exact,p.registryId]]){if(!k)continue;const v=map.get(k)??{name:p.name,refs:new Map()};v.refs.set(key(r),r.t.name);map.set(k,v);}}}return {confirmed:[...exact.values()].filter(v=>v.refs.size>1).map(v=>({name:v.name,competitions:[...v.refs.values()]})),possible:[...names.values()].filter(v=>v.refs.size>1).map(v=>({name:v.name,competitions:[...v.refs.values()]}))};}
function awards(rows){return rows.flatMap(r=>r.kind==='team'?T.standings(r.t).filter(p=>p.position<=3).map(p=>({competition:r.t.name,group:'Classificação coletiva (top 3)',name:p.name,place:p.position,closed:r.closed})):C.report(r.t).flatMap(g=>g.rows.filter(p=>p.award!=null).map(p=>({competition:r.t.name,group:g.name,name:p.name,place:p.award,closed:r.closed}))));}
function tableRows(rows){return rows.flatMap(r=>{const rd=r.t.rounds.at(-1);if(!rd)return [];let i=0;if(r.kind==='team')return rd.matches.flatMap((m,k)=>m.b?m.boards.map((b,j)=>{const a=T.team(r.t,m.a).members.find(p=>p.id===b.a),c=T.team(r.t,m.b).members.find(p=>p.id===b.b);return [r.t.name,rd.no,r.start+i++,k*r.t.boards+j+1,b.aWhite?a.name:c.name,b.aWhite?c.name:a.name,b.result??'Pendente'];}):[]);return rd.games.flatMap((b,k)=>b.black?[[r.t.name,rd.no,r.start+i++,k+1,r.t.players.find(p=>p.id===b.white).name,r.t.players.find(p=>p.id===b.black).name,b.result??'Pendente']]:[]);});}
// Remap group references after import creates new tournament IDs, or reuses a local origin.
function merge(next,d,mode,uid,maps){next.meetings??=[];const known=new Set(next.meetings.flatMap(g=>[g.id,g.source||g.id]));let meetingsAdded=0,meetingsSkipped=0;for(const g of d.meetings??[]){if(mode==='skip'&&(known.has(g.id)||known.has(g.source||g.id))){meetingsSkipped++;continue;}const id=uid();if(typeof id!=='string'||!id||next.meetings.some(x=>x.id===id))throw Error('Identidade de evento duplicada.');const refs=[];for(const r of g.refs){const mapped=maps[r.kind].get(r.id);if(!mapped)throw Error('Não foi possível associar uma competição importada.');const ref={...r,id:mapped};if(!refs.some(x=>key(x)===key(ref)))refs.push(ref);}next.meetings.push({...g,id,source:g.source||g.id,refs});known.add(g.source||g.id);meetingsAdded++;}validate(next);return {meetingsAdded,meetingsSkipped};}
return {key,list,lookup,validate,prune,capacity,rows,overlaps,allocate,conflicts,awards,tableRows,merge};});

},{"../../core/engine.js":"core/engine.js","../teams/teams.js":"modules/teams/teams.js","../players/categories.js":"modules/players/categories.js","../players/registry.js":"modules/players/registry.js"}],
"modules/exchange/exchange.js": [function(module,exports,require){
/* Intercâmbio individual TRF16 / subconjunto TRF26. Não é relatório oficial de rating. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../../core/engine.js'));else root.ChessExchange=factory(root.ChessEngine);})(globalThis,function(E){
'use strict';
const clean=v=>String(v??'').replace(/[\x00-\x1f\x7f]/g,' ').trim();
const text=(v,n)=>Array.from(clean(v)).slice(0,n).join('');
const field=(v,n,right=false)=>{const s=text(v,n),p=' '.repeat(n-Array.from(s).length);return right?p+s:s+p;};
const num=(v,n)=>field(v,n,true);
const codes={'1-0':['1','0'],'0-1':['0','1'],'½-½':['=','='],'1F-0F':['+','-'],'0F-1F':['-','+'],'0F-0F':['-','-']};
const results=Object.fromEntries(Object.entries(codes).map(([k,v])=>[v.join(''),k]));
const metaKeys=['city','federation','start','end','arbiter','time'];
function metadata(raw={}){const m={};for(const k of metaKeys)m[k]=text(raw[k],k==='federation'?3:100);m.federation=m.federation.toUpperCase();if(m.federation&&!/^[A-Z]{3}$/.test(m.federation))throw Error('Federação: use três letras (ex.: BRA).');for(const k of ['start','end'])if(m[k]&&!/^\d{4}-\d{2}-\d{2}$/.test(m[k]))throw Error('Data inválida.');if(m.start&&m.end&&m.start>m.end)throw Error('Data final anterior à inicial.');return m;}
function exportTRF(t,{version='16',localRating=false}={}){
 if(!['16','26'].includes(version))throw Error('Versão TRF desconhecida.');if(!t.players.length)throw Error('Cadastre participantes antes de exportar.');if(t.rounds.some(r=>!E.roundDone(r)))throw Error('Conclua os resultados e desempates pendentes antes de exportar TRF.');
 const m=metadata(t.exchange),rows=E.standings(t),players=[...t.players].sort((a,b)=>(b.elo??-1)-(a.elo??-1)||a.seed-b.seed),ids=new Map(players.map((p,i)=>[p.id,i+1])),positions=new Map(rows.map((p,i)=>[p.id,i+1])),stats=E.stats(t),warnings=[];
 if(players.some(p=>Array.from(clean(p.name)).length>33))warnings.push('Nomes com mais de 33 caracteres serão cortados no TRF. O JSON conserva os nomes completos.');
 if(localRating)warnings.push('O Elo local foi incluído na coluna de rating apenas para intercâmbio; não representa rating FIDE verificado.');
 if(E.knockout(t))warnings.push('TRF não preserva chave, repescagem ou decisão de avanço após empate. Use JSON para restaurar.');
 if(t.rounds.some(r=>r.games.some(g=>!g.black&&['automatic','manual'].includes(g.byeKind||'automatic')&&g.byePoints!==1)))warnings.push('Folgas de emparceiramento com pontuação diferente de 1 foram codificadas pelo valor (F/H/Z).');
 const lines=[];const add=(k,v)=>{if(v!==''&&v!=null)lines.push(k+' '+clean(v));};
 add('012',t.name);add('022',m.city);add('032',m.federation);add('042',m.start.replace(/-/g,'/'));add('052',m.end.replace(/-/g,'/'));add('062',players.length);add('072',localRating?players.filter(p=>p.elo>0).length:0);add('092',({swiss:'Swiss',rr:'Round Robin',rr2:'Double Round Robin',ko:'Knockout',deko:'Double Elimination'})[E.format(t)]);add('102',m.arbiter);add('122',m.time);
 if(version==='26'){add('142',t.limit);const first=players.map(p=>t.rounds[0]?.games.find(g=>g.black&&(g.white===p.id||g.black===p.id))?p:null).find(Boolean);const g=first&&t.rounds[0].games.find(g=>g.black&&(g.white===first.id||g.black===first.id));add('152',g?(g.white===first.id?'W':'B'):(t.firstWhite?'W':'B'));add('182','ChessKing 2.0.0');add('192',E.format(t)==='swiss'?'CUSTOM_SWISS':E.knockout(t)?'CUSTOM_KNOCKOUT':'CUSTOM_ROUNDROBIN');}
 // TRF16 legacy round-count extension, used by pairing tools.
 if(version==='16'&&E.format(t)==='swiss')add('XXR',t.limit);
 for(const p of players){const s=stats.get(p.id);if(s.points>99.5)throw Error('Pontuação acima de 99,5 não cabe no campo TRF de quatro caracteres. Use CSV ou JSON.');let line='001 '+num(ids.get(p.id),4)+' '+ ' '.repeat(4)+' '+field(p.name,33)+' '+num(localRating&&p.elo>0?p.elo:'',4)+' '+' '.repeat(3)+' '+' '.repeat(11)+' '+' '.repeat(10)+' '+num(s.points.toFixed(1),4)+' '+num(positions.get(p.id),4);
 for(const r of t.rounds){const g=r.games.find(g=>g.white===p.id||g.black===p.id);let opp=0,col='-',res='Z';if(g?.black){const w=g.white===p.id;opp=ids.get(w?g.black:g.white);col=w?'w':'b';res=codes[g.result]?.[w?0:1];if(!res)throw Error('Resultado incompatível com TRF.');}else if(g){const v=g.byePoints??1;res=v===1?(!['requested','schedule','advance'].includes(g.byeKind)&&E.format(t)==='swiss'?'U':'F'):v===.5?'H':'Z';}line+='  '+(opp?num(opp,4):'0000')+' '+col+' '+res;}
 lines.push(line);}
 return {data:lines.join('\r\n')+'\r\n',warnings};
}
function parseTRF(raw){if(typeof raw!=='string'||raw.length>2e6)throw Error('Arquivo TRF muito grande ou inválido.');const headers={},players=[],unsupported=[],warnings=[];const lines=raw.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/);for(const [i,line] of lines.entries()){if(!line.trim()||line.startsWith('###'))continue;const tag=line.slice(0,3);if(tag==='001'){
 const a=Array.from(line),get=(s,e)=>a.slice(s-1,e).join('').trim(),id=Number(get(5,8)),name=get(15,47),rating=get(49,52),score=get(81,84),rank=get(86,89);if(a.length<47||!Number.isInteger(id)||id<1||id>9999||!name||rating&&(!/^\d{1,4}$/.test(rating)||+rating>4000)||score&&!/^\d{1,2}(?:\.\d)?$/.test(score))throw Error('Jogador inválido na linha '+(i+1)+'.');const cells=[];for(let pos=92;pos<=a.length;pos+=10){const op=get(pos,pos+3),color=get(pos+5,pos+5).toLowerCase(),result=get(pos+7,pos+7).toUpperCase();if(!op&&!color&&!result){cells.push(null);continue;}if(op&&!/^\d{1,4}$/.test(op))throw Error('Adversário inválido na linha '+(i+1)+'.');cells.push({op:+op||0,color:color||'-',result});}players.push({id,name,elo:rating&&+rating>0?+rating:null,score:score?+score:null,rank:rank?+rank:null,cells});
 }else if(/^(012|022|032|042|052|062|072|082|092|102|112|122|132|142|152|182|192|202|212|222|XXR)$/.test(tag)){if(headers[tag]===undefined)headers[tag]=clean(line.slice(4));}else{unsupported.push(tag);}}
 if(!players.length||players.length>200)throw Error('O TRF deve conter de 1 a 200 jogadores individuais.');if(new Set(players.map(p=>p.id)).size!==players.length)throw Error('Número inicial de jogador duplicado.');players.sort((a,b)=>a.id-b.id);const rounds=Math.max(...players.map(p=>p.cells.length));if(headers['062']&&+headers['062']!==players.length)warnings.push('A contagem declarada não corresponde aos jogadores encontrados.');if(unsupported.length)warnings.push('Registros não interpretados: '+[...new Set(unsupported)].join(', ')+'.');return {headers,players,rounds,unsupported,warnings};}
function importEvent(parsed,{name,mode='roster',limit,uid}={}){const {headers:h,players:ps,rounds,unsupported}=parsed;if(!['roster','swiss'].includes(mode)||typeof uid!=='function')throw Error('Modo de importação inválido.');const title=clean(name||h['012']||'Torneio importado');if(!title||title.length>100)throw Error('Informe um nome de até 100 caracteres.');const n=Number(limit);if(!Number.isInteger(n)||n<Math.max(1,mode==='swiss'?rounds:1)||n>50)throw Error('Informe um total válido de rodadas (até 50).');const t={id:uid(),name:title,format:'swiss',players:ps.map(p=>({id:uid(),name:p.name,elo:p.elo,seed:p.id,club:'',active:true})),rounds:[],limit:n,auto:false,firstWhite:h['152']!=='B',byePoints:1,tie:'bh',tieModel:'fide2026',tieOrder:[...E.PRESETS.bh],k:20};const date=v=>/^\d{4}\/\d{2}\/\d{2}$/.test(v||'')?v.replace(/\//g,'-'):'';t.exchange=metadata({city:h['022'],federation:/^[A-Z]{3}$/.test(h['032']||'')?h['032']:'',start:date(h['042']),end:date(h['052']),arbiter:h['102'],time:h['122']});if(mode==='roster')return t;
 if(rounds>50||unsupported.length||+h['082']>0||/TEAM|ROUND.?ROBIN|KNOCKOUT|ELIMINATION/i.test((h['192']||'')+' '+(h['092']||'')))throw Error('Histórico não suportado: importe apenas os participantes.');if(h['062']&&+h['062']!==ps.length)throw Error('Contagem de jogadores inconsistente.');const byId=new Map(ps.map((p,i)=>[p.id,{p,id:t.players[i].id}])),met=new Set();
 for(let i=0;i<rounds;i++){const games=[],used=new Set();let allocated=0;for(const p of ps){if(used.has(p.id))continue;const c=p.cells[i];if(!c)continue;const id=byId.get(p.id).id;if(!c.op){if(c.color!=='-'||!['','Z','F','H','U'].includes(c.result))throw Error('Folga inválida na rodada '+(i+1)+'.');if(c.result==='U'&&++allocated>1)throw Error('Mais de uma folga de emparceiramento na rodada '+(i+1)+'.');games.push({white:id,black:null,result:'BYE',byePoints:c.result==='U'||c.result==='F'?1:c.result==='H'?.5:0,byeKind:c.result==='U'?'automatic':'requested'});used.add(p.id);continue;}
 const q=byId.get(c.op),other=q?.p.cells[i];if(!q||q.p===p||used.has(c.op)||!other||other.op!==p.id||!['w','b'].includes(c.color)||other.color!==(c.color==='w'?'b':'w'))throw Error('Confronto sem correspondência na rodada '+(i+1)+'.');const w=c.color==='w',res=results[w?c.result+other.result:other.result+c.result];if(!res)throw Error('Resultado pendente, não classificado ou incompatível na rodada '+(i+1)+'.');const key=[p.id,c.op].sort((a,b)=>a-b).join(':');if(E.played(res)&&met.has(key))throw Error('Confronto repetido: não é possível importar como Suíço.');if(E.played(res))met.add(key);games.push({white:w?id:q.id,black:w?q.id:id,result:res});used.add(p.id);used.add(c.op);}
 if(!games.length)throw Error('Rodada vazia no arquivo.');t.rounds.push({no:i+1,games:games.sort((a,b)=>Number(!a.black)-Number(!b.black)),warnings:['Histórico importado de TRF. Confira disponibilidade, critérios e regras antes de avançar.']});}
 const stats=E.stats(t);for(const p of ps)if(p.score!==null&&stats.get(byId.get(p.id).id).points!==p.score)throw Error('Pontuação declarada não confere para '+p.name+'. Importe apenas os participantes.');return t;
}
return {exportTRF,parseTRF,importEvent,metadata};
});

},{"../../core/engine.js":"core/engine.js"}],
"modules/live/meetings.js": [function(module,exports,require){
/* Organizer-owned groups, separate from tournament authority. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ChessLiveMeetings=api;})(globalThis,function(){
'use strict';
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const validId=id=>typeof id==='string'&&UUID.test(id);
function record(input){
 if(!input||!validId(input.id)||typeof input.name!=='string'||!input.name.trim()||input.name.trim().length>100||!Array.isArray(input.refs)||input.refs.length>50)throw Error('Evento inválido (até 50 competições).');
 const seen=new Set(),refs=input.refs.map(r=>{
  if(!r||!validId(r.id)||seen.has(r.id)||!['individual','team'].includes(r.kind)||!Number.isSafeInteger(r.start)||r.start<1||r.start>1000000)throw Error('Vínculo ou numeração de mesas inválida.');
  seen.add(r.id);return {id:r.id,kind:r.kind,start:r.start};
 });
 return {id:input.id,name:input.name.trim(),refs};
}
function version(v){if(v!==null&&(!Number.isSafeInteger(v)||v<0))throw Error('Versão do evento inválida.');return v;}
async function load(api,g){const db={events:[],teamEvents:[],registry:[],meetings:[]};let bytes=0;
 for(const r of record(g).refs){
  const x=await api.api('read',{id:r.id,role:'admin'});
  if(x.id!==r.id||x.kind!==r.kind||!x.payload||!Array.isArray(x.payload.events)||!Array.isArray(x.payload.teamEvents))throw Error('Competição indisponível. Atualize o evento.');
  bytes+=new TextEncoder().encode(JSON.stringify(x.payload)).length;if(bytes>32*1024*1024)throw Error('Evento acima de 32 MiB. Reduza o número de competições.');
  const items=r.kind==='team'?x.payload.teamEvents:x.payload.events;
  if(items.length!==1||items[0].id!==r.id)throw Error('Identidade da competição inválida.');
  db[r.kind==='team'?'teamEvents':'events'].push(items[0]);
 }
 return db;
}
return {record,version,validId,load};
});

},{}],
"modules/players/categories.js": [function(module,exports,require){
/* ChessKing — categorias e relatórios de premiação (classificação geral preservada). */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../../core/engine.js'));else root.ChessCategories=factory(root.ChessEngine);})(globalThis,function(E){
'use strict';
const TYPES={all:'Geral',category:'Categoria informada',school:'Escola',club:'Turma / clube',age:'Faixa etária'};
const COLUMNS={global:'Pos. geral',category:'Categoria',school:'Escola',club:'Turma / clube',age:'Idade',elo:'Elo',wins:'Vitórias',draws:'Empates',losses:'Derrotas',ties:'Desempates',status:'Situação'};
const DEFAULT=['global','club','elo','ties'];
const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const validText=(x,max)=>typeof x==='string'&&x.length<=max;
function validatePlayer(p){for(const k of ['category','school'])if(p[k]!==undefined&&!validText(p[k],80))throw Error('Categoria ou escola inválida no backup.');if(p.age!==undefined&&p.age!==null&&(!Number.isInteger(p.age)||p.age<0||p.age>120))throw Error('Idade inválida no backup.');return p;}
function validateGroup(g){if(!g||!validText(g.id,128)||!g.id||!validText(g.name,80)||!g.name.trim()||!Object.hasOwn(TYPES,g.type)||!Number.isInteger(g.top)||g.top<0||g.top>200)throw Error('Grupo de premiação inválido.');if(['category','school','club'].includes(g.type)&&(!validText(g.value,80)||!g.value.trim()))throw Error('Informe o valor da categoria.');if(g.type==='age'&&(!Number.isInteger(g.min)||!Number.isInteger(g.max)||g.min<0||g.max>120||g.min>g.max))throw Error('Faixa etária inválida.');return g;}
function validateEvent(t){if(t.awards!==undefined){if(!Array.isArray(t.awards)||t.awards.length>100)throw Error('Grupos inválidos.');const ids=new Set();for(const g of t.awards){validateGroup(g);if(ids.has(g.id))throw Error('Grupo duplicado.');ids.add(g.id);}}if(t.reportColumns!==undefined&&(!Array.isArray(t.reportColumns)||new Set(t.reportColumns).size!==t.reportColumns.length||!t.reportColumns.every(k=>Object.hasOwn(COLUMNS,k))))throw Error('Colunas de relatório inválidas.');if(t.exclusiveAwards!==undefined&&typeof t.exclusiveAwards!=='boolean')throw Error('Configuração de premiação inválida.');return t;}
function matches(p,g){if(g.type==='all')return true;if(g.type==='age')return Number.isInteger(p.age)&&p.age>=g.min&&p.age<=g.max;return norm(p[g.type])===norm(g.value);}
const groups=t=>t.awards??[{id:'general',name:'Classificação geral',type:'all',top:3}];
const columns=t=>t.reportColumns??DEFAULT;
function report(t){const rows=E.standings(t).map((p,i)=>({...p,global:i+1})),used=new Set();return groups(t).map(g=>{const members=rows.filter(p=>matches(p,g));let awarded=0;return {...g,rows:members.map((p,i)=>{const eligible=p.active!==false&&(!t.exclusiveAwards||!used.has(p.id))&&awarded<g.top;if(eligible){awarded++;used.add(p.id);}return {...p,position:i+1,award:eligible?awarded:null};})};});}
return {TYPES,COLUMNS,DEFAULT,norm,validatePlayer,validateGroup,validateEvent,matches,groups,columns,report};});

},{"../../core/engine.js":"core/engine.js"}],
"modules/players/registry.js": [function(module,exports,require){
/* Cadastro permanente e Elo local — independente do motor de competição. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../../core/engine.js'));else root.ChessRegistry=factory(root.ChessEngine);})(globalThis,function(E){
'use strict';
const validRating=v=>v===null||Number.isInteger(v)&&v>=1&&v<=4000;
const clamp=v=>Math.max(1,Math.min(4000,Math.round(v)));
const source=t=>t.ratingSource||t.id;
function normalize(db){if(!Array.isArray(db.registry))db.registry=[];return db;}
function validate(p){if(!p||typeof p.id!=='string'||!p.id||typeof p.name!=='string'||!p.name.trim()||p.name.length>100||typeof p.club!=='string'||p.club.length>80||!validRating(p.baseElo)||typeof p.archived!=='boolean')throw Error('Cadastro permanente inválido no backup.');return p;}
function eligibleEvents(db){const seen=new Set();return db.events.filter(t=>{if(!E.finished(t)||seen.has(source(t)))return false;seen.add(source(t));return true;});}
function eventDelta(t){const map=new Map(t.players.map(p=>[p.id,0])),players=new Map(t.players.map(p=>[p.id,p]));for(const r of t.rounds)for(const g of r.games){if(!E.played(g.result))continue;const a=players.get(g.white),b=players.get(g.black);if(!a||!b||!(a.elo>0)||!(b.elo>0))continue;const score=E.RESULTS[g.result][0],expected=1/(1+10**((b.elo-a.elo)/400)),d=(t.k||20)*(score-expected);map.set(a.id,map.get(a.id)+d);map.set(b.id,map.get(b.id)-d);}return map;}
function summaries(db){const map=new Map(db.registry.map(p=>[p.id,{...p,delta:0,events:0,played:0,wins:0,draws:0,losses:0,history:[]} ]));const eligible=new Set(eligibleEvents(db));for(const t of db.events){const linked=t.players.filter(p=>map.has(p.registryId));if(!linked.length)continue;const rows=E.standings(t),deltas=eventDelta(t),counted=eligible.has(t);for(const p of linked){const s=map.get(p.registryId),pos=rows.findIndex(x=>x.id===p.id),r=rows[pos],played=r.cells.filter(c=>E.played(c.result)),delta=deltas.get(p.id)||0;s.history.push({eventId:t.id,name:t.name,format:E.FORMATS[E.format(t)],position:pos+1,points:r.points,initial:p.elo,delta,finished:E.finished(t),counted});if(!counted)continue;s.events++;s.delta+=delta;s.played+=played.length;s.wins+=played.filter(c=>c.points===1).length;s.draws+=played.filter(c=>c.points===.5).length;s.losses+=played.filter(c=>c.points===0).length;}}
for(const s of map.values())s.rating=s.baseElo===null?null:clamp(s.baseElo+s.delta);return map;}
function assertLink(t,id,except){if(t.players.some(p=>p.registryId===id&&p!==except))throw Error('Este cadastro já está inscrito neste torneio.');}
return {normalize,validate,validRating,source,summaries,assertLink,eventDelta,eligibleEvents};});

},{"../../core/engine.js":"core/engine.js"}],
"modules/teams/teams.js": [function(module,exports,require){
/* ChessKing — competições coletivas locais. Motor independente dos torneios individuais. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../../core/engine.js'));else root.ChessTeams=factory(root.ChessEngine);})(globalThis,function(E){
'use strict';
const FORMATS={swiss:'Suíço por equipes',rr:'Equipes — turno único',rr2:'Equipes — turno e returno'};
const RESULTS=Object.keys(E.RESULTS).filter(x=>x!=='BYE');
const fail=s=>{throw Error(s)};const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;const id=v=>text(v,200);const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const team=(t,id)=>t.teams.find(x=>x.id===id);const limit=t=>t.format==='swiss'?t.limit:Math.max(1,(t.teams.length-1+t.teams.length%2)*(t.format==='rr2'?2:1));
const done=r=>r.matches.every(m=>!m.b||m.boards.every(g=>RESULTS.includes(g.result)));const exhausted=t=>t.format==='swiss'&&t.teams.length>=2&&t.rounds.length>0&&t.rounds.every(done)&&standings(t).every(x=>new Set(x.opponents).size===t.teams.length-1);const finished=t=>t.rounds.every(done)&&(t.rounds.length>=limit(t)||exhausted(t));
function score(m){if(!m.b)return {a:0,b:0,mpA:m.byeMP,mpB:0,complete:true};let a=0,b=0;for(const g of m.boards){const p=E.RESULTS[g.result];if(p){a+=p[g.aWhite?0:1];b+=p[g.aWhite?1:0];}}const complete=m.boards.every(g=>RESULTS.includes(g.result));return {a,b,mpA:complete?(a>b?2:a===b?1:0):0,mpB:complete?(b>a?2:a===b?1:0):0,complete};}
function standings(t){const rows=t.teams.map((x,i)=>({...x,seed:i+1,mp:0,bp:0,wins:0,draws:0,losses:0,byes:0,bh:0,opponents:[],colors:[]})),map=new Map(rows.map(x=>[x.id,x]));for(const r of t.rounds)for(const m of r.matches){const a=map.get(m.a),b=map.get(m.b),s=score(m);a.bp+=s.a;if(!b){a.mp+=s.mpA;a.byes++;continue;}b.bp+=s.b;a.opponents.push(b.id);b.opponents.push(a.id);a.colors.push(1);b.colors.push(-1);if(!s.complete)continue;a.mp+=s.mpA;b.mp+=s.mpB;if(s.mpA===2){a.wins++;b.losses++;}else if(s.mpB===2){b.wins++;a.losses++;}else{a.draws++;b.draws++;}}
for(const a of rows)a.bh=a.opponents.reduce((v,x)=>v+map.get(x).mp,0);const keys=['mp','bp','wins','bh'];rows.sort((a,b)=>{for(const k of keys)if(a[k]!==b[k])return b[k]-a[k];return a.seed-b.seed;});rows.forEach((a,i)=>a.position=i&&keys.every(k=>a[k]===rows[i-1][k])?rows[i-1].position:i+1);return rows;}
function individuals(t){const rows=t.teams.flatMap(x=>x.members.map(p=>({...p,team:x.name,teamId:x.id,points:0,played:0,wins:0,appearances:0,boards:{}}))),map=new Map(rows.map(p=>[p.id,p]));for(const r of t.rounds)for(const m of r.matches)for(const [i,g] of m.boards.entries()){const res=E.RESULTS[g.result];if(!res)continue;for(const [pid,n] of [[g.a,res[g.aWhite?0:1]],[g.b,res[g.aWhite?1:0]]]){const p=map.get(pid);p.points+=n;p.appearances++;if(E.played(g.result)){p.played++;if(n===1)p.wins++;}const b=p.boards[i+1]??={points:0,appearances:0,wins:0};b.points+=n;b.appearances++;if(E.played(g.result)&&n===1)b.wins++;}}return rows.sort((a,b)=>b.points-a.points||b.wins-a.wins||a.name.localeCompare(b.name,'pt-BR'));}
function correction(t,round,game,board,result){const r=t.rounds.find(x=>x.no===round),g=r?.matches[game]?.boards[board];if(!g||!Number.isInteger(game)||!Number.isInteger(board))fail('Tabuleiro inválido.');if(result!==null&&!RESULTS.includes(result))fail('Resultado inválido.');if(r!==t.rounds.at(-1)&&(t.format==='swiss'||result===null))fail('Rodada histórica: não é possível limpar resultados anteriores nem alterar rodadas suíças.');g.result=result;return g;}
function individualRows(t){return [['Jogador','Equipe','Tabuleiro','Pontos','Vitórias jogadas','Resultados'],...individuals(t).flatMap(x=>[[x.name,x.team,'Geral',x.points,x.wins,x.appearances],...Object.entries(x.boards).map(([k,v])=>[x.name,x.team,k,v.points,v.wins,v.appearances])])];}
function rankingRows(t){return [['Posição','Equipe','PC','PT','V','E','D','BH','Folgas'],...standings(t).map(x=>[x.position,x.name,x.mp,x.bp,x.wins,x.draws,x.losses,x.bh,x.byes])];}
function ready(t){if(t.teams.length<2||t.teams.some(x=>x.members.length<t.boards))fail('Cadastre pelo menos duas equipes com titulares suficientes.');if(finished(t))fail('Torneio concluído: limite de rodadas ou de confrontos sem repetição atingido.');if(t.rounds.some(r=>!done(r)))fail('Conclua a rodada anterior.');}
function proxy(t){return {format:t.format,players:t.teams.map((x,i)=>({id:x.id,name:x.name,seed:i+1,elo:null,active:true})),rounds:t.rounds.map(r=>({no:r.no,games:r.matches.map(m=>({white:m.a,black:m.b,result:m.b?'½-½':'BYE',byePoints:0}))})),firstWhite:true,limit:limit(t)};}
function schedule(t){if(t.format!=='swiss')return E.nextRound(proxy(t)).games.map(g=>[g.white,g.black]);const rows=standings(t);const candidates=rows.length%2?[...rows].reverse().filter(x=>!x.byes):[null];for(const bye of candidates){const a=rows.filter(x=>x!==bye);const graph=a.map((x,i)=>a.map((y,j)=>j!==i&&!x.opponents.includes(y.id)?j:-1).filter(j=>j>=0).sort((j,k)=>Math.abs(x.mp-a[j].mp)-Math.abs(x.mp-a[k].mp)||Math.abs(j-i)-Math.abs(k-i)||j-k));const matching=E.matching(graph);if(matching.some(x=>x<0))continue;const pairs=[];for(let i=0;i<a.length;i++)if(i<matching[i]){const x=a[i],y=a[matching[i]],bal=p=>p.colors.reduce((n,c)=>n+c,0);pairs.push(bal(x)>bal(y)?[y.id,x.id]:[x.id,y.id]);}if(bye)pairs.push([bye.id,null]);return pairs;}fail('Sem emparceiramento sem repetição ou nova folga. Revise o número de rodadas.');}
function verifyPairs(t,pairs){const ids=pairs.flat().filter(x=>x!==null),expected=t.teams.map(x=>x.id);if(pairs.length!==Math.ceil(expected.length/2)||ids.length!==expected.length||new Set(ids).size!==ids.length||ids.some(x=>!expected.includes(x))||pairs.some(p=>!p[0]||p[0]===p[1]))fail('Distribua cada equipe exatamente uma vez.');if(t.format==='swiss'){for(const [a,b] of pairs)if(b?t.rounds.some(r=>r.matches.some(m=>m.b&&[m.a,m.b].includes(a)&&[m.a,m.b].includes(b))):t.rounds.some(r=>r.matches.some(m=>!m.b&&m.a===a)))fail('Confronto ou folga repetida.');}}
function generate(t,manual=null){ready(t);if(manual&&t.format!=='swiss')fail('Calendário fixo.');const pairs=manual||schedule(t);verifyPairs(t,pairs);const r={no:t.rounds.length+1,matches:pairs.map(([a,b])=>({a,b,byeMP:b?0:t.format==='swiss'?2:0,boards:b?Array.from({length:t.boards},(_,i)=>({a:team(t,a).members[i].id,b:team(t,b).members[i].id,aWhite:i%2===0,result:null})):[]}))};t.rounds.push(r);return r;}
function lineup(t,m,a,b){if(!m.b||m.boards.some(g=>g.result!==null))fail('Limpe os resultados do confronto antes de alterar a escalação.');for(const [list,key] of [[a,m.a],[b,m.b]])if(list.length!==t.boards||new Set(list).size!==list.length||list.some(x=>!team(t,key).members.some(p=>p.id===x)))fail('Selecione jogadores diferentes da equipe em cada tabuleiro.');m.boards.forEach((g,i)=>{g.a=a[i];g.b=b[i];});}
function validate(t){if(!t||!id(t.id)||t.source!==undefined&&!id(t.source)||!text(t.name,100)||!Object.hasOwn(FORMATS,t.format)||!int(t.boards,1,12)||!int(t.limit,1,50)||!Array.isArray(t.teams)||t.teams.length>64||!Array.isArray(t.rounds)||t.rounds.length>limit(t))fail('Torneio por equipes inválido.');const ids=new Set(),members=new Set();for(const x of t.teams){if(!x||!id(x.id)||ids.has(x.id)||!text(x.name,100)||typeof x.captain!=='string'||x.captain.length>100||!Array.isArray(x.members)||x.members.length<t.boards||x.members.length>32)fail('Equipe inválida.');ids.add(x.id);for(const p of x.members){if(!p||!id(p.id)||members.has(p.id)||!text(p.name,100))fail('Integrante inválido ou duplicado.');members.add(p.id);}}
const copy={...t,rounds:[]};for(const r of t.rounds){ready(copy);if(!r||r.no!==copy.rounds.length+1||!Array.isArray(r.matches))fail('Rodada coletiva inválida.');const pairs=r.matches.map(m=>[m.a,m.b]);verifyPairs(copy,pairs);if(t.format!=='swiss'&&JSON.stringify(pairs)!==JSON.stringify(schedule(copy)))fail('Calendário coletivo inválido.');for(const m of r.matches){if(m.byeMP!==(m.b?0:t.format==='swiss'?2:0)||!Array.isArray(m.boards)||m.boards.length!==(m.b?t.boards:0))fail('Tabuleiros ou folga inválidos.');for(const side of ['a','b']){const p=m.boards.map(g=>g[side]);if(m.b&&(new Set(p).size!==p.length||p.some(id=>!team(t,m[side]).members.some(x=>x.id===id))))fail('Escalação inválida.');}if(m.boards.some((g,i)=>g.aWhite!==(i%2===0)||g.result!==null&&!RESULTS.includes(g.result)))fail('Resultado coletivo inválido.');}copy.rounds.push(r);}return t;}
return {FORMATS,RESULTS,team,limit,done,exhausted,finished,score,standings,individuals,individualRows,rankingRows,correction,generate,lineup,validate};});

},{"../../core/engine.js":"core/engine.js"}],
"server/host/permissions.js": [function(module,exports,require){
'use strict';
const PERMISSIONS=Object.freeze(['result','correct','advance','review','reopen','generate','incident','resolveIncident']);
const GLOBAL=Object.freeze(['review','reopen','generate','incident','resolveIncident']);
const INDIVIDUAL=Object.freeze(['advance','review','reopen','incident','resolveIncident']);
const DEFAULT=Object.freeze(['result']);
function scope(first,last,permissions,kind){
 if((first!==null||last!==null)&&(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||first<1||last<first||last>384))throw Error('Intervalo de mesas inválido (1–384).');
 if(!Array.isArray(permissions)||permissions.length>PERMISSIONS.length||new Set(permissions).size!==permissions.length||permissions.some(p=>!PERMISSIONS.includes(p)))throw Error('Permissões inválidas.');
 if(first!==null&&permissions.some(p=>GLOBAL.includes(p)))throw Error('Operações de rodada inteira exigem todas as mesas.');
 if(kind==='team'&&permissions.some(p=>INDIVIDUAL.includes(p)))throw Error('Conferência, reabertura, decisão de avanço e ocorrências são exclusivas de competições individuais.');
 return PERMISSIONS.filter(p=>permissions.includes(p));
}
function read(c,kind){return scope(c.first_table,c.last_table,JSON.parse(c.permissions),kind);}
module.exports={PERMISSIONS,GLOBAL,INDIVIDUAL,DEFAULT,scope,read};

},{}],
"server/live/arbitration.cjs": [function(module,exports,require){
'use strict';
const {randomBytes}=require('node:crypto');
const P=require('../host/permissions.js'),O=require('../../modules/connectivity/operations.js');
const alphabet='0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // 32 equally likely values
function shortCode(){const raw=[...randomBytes(12)].map(x=>alphabet[x&31]).join('');return 'CK-'+raw.match(/.{4}/g).join('-');}
function normalizeCode(value){if(typeof value!=='string'||value.length>32)return null;const s=value.trim().toUpperCase().replace(/[-\s]/g,'');return /^CK[0-9A-HJKMNP-TV-Z]{12}$/.test(s)&&[...s.slice(2)].every(x=>alphabet.includes(x))?s:null;}
function member(s){const m=s.member;if(!m||!Array.isArray(m.permissions))throw Error('Permissões indisponíveis.');return m;}
function allowed(m,g){return !!g?.black&&Number.isSafeInteger(Number(g.table))&&(m.firstTable===null||Number(g.table)>=m.firstTable&&Number(g.table)<=m.lastTable);}
function rule(s,cmd){
 const m=member(s),has=k=>m.permissions.includes(k),p=O.projection(s.payload,s.kind);
 const denied=()=>{const e=Error('Operação não autorizada pelas permissões do árbitro.');e.status=403;throw e;};
 const conflict=msg=>{const e=Error(msg);e.status=409;throw e;};
 const keys={result:['type','round','game','board','result','confirm'],advance:['type','round','game','advance','confirm'],review:['type','round'],reopen:['type','round','reason'],generate:['type'],incident:['type','category','round','description'],resolveIncident:['type','id','resolution','reopen']};
 if(!cmd||!Object.hasOwn(keys,cmd.type)||Object.keys(cmd).some(k=>!keys[cmd.type].includes(k)))denied();
 if(cmd.type==='result'||cmd.type==='advance'){
  if(!Number.isSafeInteger(cmd.game)||cmd.game<0||(s.kind==='team'?(!Number.isSafeInteger(cmd.board)||cmd.board<0):cmd.board!==undefined))denied();
  const g=p.games.find(x=>x.game===cmd.game&&x.board===cmd.board);
  if(cmd.round!==p.round||!allowed(m,g))denied();
  if(p.reviewed)conflict('Rodada conferida. Reabra antes de alterar.');
  if(cmd.type==='result'){
   if(g.result!=null){if(!has('correct'))conflict('Resultado já registrado; solicite correção.');if(cmd.confirm!==true)conflict('Confirme a correção.');}
   else if(!has('result')||cmd.confirm!==undefined)denied();
  }else{
   if(!has('advance')||s.kind!=='individual'||(g.advance||cmd.confirm===true)&&!has('correct'))denied();
   if(g.advance&&cmd.confirm!==true)conflict('Confirme a correção do avanço.');
  }
 }else{
  if(!has(cmd.type)||m.firstTable!==null||(s.kind==='team'&&P.INDIVIDUAL.includes(cmd.type)))denied();
  if(['review','reopen'].includes(cmd.type)&&cmd.round!==p.round)denied();
 }
 return p;
}
function projection(s){
 const m=member(s),p=O.projection(s.payload,s.kind);
 p.games=p.games.filter(g=>allowed(m,g)).map(g=>{if(!m.permissions.includes('advance'))delete g.advanceChoices;return g;});
 const incidents=s.kind==='individual'&&m.permissions.some(k=>['incident','resolveIncident'].includes(k))?O.competition(s.payload,s.kind).arbitration?.incidents??[]:undefined;
 return {id:s.id,kind:s.kind,revision:s.revision,role:'arbiter',name:m.name,member:m,projection:p,...(incidents?{incidents}:{}),...(s.operation?{operation:s.operation}:{})};
}
module.exports={shortCode,normalizeCode,rule,projection,scope:P.scope};

},{"node:crypto":"node:crypto","../host/permissions.js":"server/host/permissions.js","../../modules/connectivity/operations.js":"modules/connectivity/operations.js"}],
"server/live/display.cjs": [function(module,exports,require){
'use strict';
const O=require('../../modules/connectivity/operations.js');
const QRCode=require('../../vendor/qr/QRCode/index.js');
const levels=require('../../vendor/qr/QRCode/QRErrorCorrectLevel.js');
const matrix=text=>{const qr=new QRCode(-1,levels.M);qr.addData(text);qr.make();return Array.from({length:qr.getModuleCount()},(_,y)=>Array.from({length:qr.getModuleCount()},(_,x)=>qr.isDark(y,x)?'1':'0').join(''));};
function link(base,url,key,token){
 const u=new URL(base);
 // Fail closed if the server credential is accidentally not a public key.
 let publicKey=/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key);
 if(!publicKey)try{publicKey=JSON.parse(Buffer.from(key.split('.')[1],'base64url')).role==='anon';}catch{}
 if(!publicKey)throw Error('Chave pública inválida.');
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!u.pathname.endsWith('/live-display.html')||u.href.length>512)throw Error('Endereço Display inválido.');
 u.hash=new URLSearchParams({url,key,watch:token});
 return u.href;
}
// Explicit allowlist: never forward the admin/arbiter projection or payload.
function projection(s){
 const p=O.projection(s.payload,s.kind);
 return {revision:s.revision,projection:{name:p.name,kind:p.kind,format:p.format,round:p.round,finished:p.finished,
 games:p.games.map(g=>({table:g.table,white:g.white,black:g.black,result:g.result,advance:g.advance??null})),
 standings:p.standings.map(x=>({position:x.position,name:x.name,points:x.points,...(x.boards===undefined?{}:{boards:x.boards})}))}};
}
module.exports={matrix,link,projection};

},{"../../modules/connectivity/operations.js":"modules/connectivity/operations.js","../../vendor/qr/QRCode/index.js":"vendor/qr/QRCode/index.js","../../vendor/qr/QRCode/QRErrorCorrectLevel.js":"vendor/qr/QRCode/QRErrorCorrectLevel.js"}],
"server/live/experimental.cjs": [function(module,exports,require){
'use strict';
const {service}=require('./foundation.cjs');
const O=require('../../modules/connectivity/operations.js');
const D=require('./display.cjs');
const A=require('./arbitration.cjs');
const M=require('../../modules/live/meetings.js');
const P=require('../../modules/connectivity/providers.js');
const {randomUUID,randomBytes,createHash}=require('node:crypto');
const MAX=96*1024,IMPORT_MAX=2*1024*1024+65536;
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const TOKEN=/^[a-f0-9]{48}$/;
class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}
function check(ok,msg,status=400){if(!ok)throw new ApiError(status,msg);}
function id(value){check(typeof value==='string'&&UUID.test(value),'Identidade inválida.');return value;}
const hash=token=>createHash('sha256').update(token).digest('hex');
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','X-Content-Type-Options':'nosniff'}});
async function readBody(req){
 check(!req.headers.get('content-length')||Number(req.headers.get('content-length'))<=IMPORT_MAX,'Pedido grande demais.',413);
 check(req.body,'Pedido vazio.');const reader=req.body.getReader();let size=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>IMPORT_MAX){await reader.cancel();throw new ApiError(413,'Pedido grande demais.');}chunks.push(value);}}finally{reader.releaseLock();}
 let data;try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new ApiError(400,'JSON inválido.');}
 check(data&&typeof data==='object'&&!Array.isArray(data),'Pedido inválido.');check(size<=MAX||data.action==='import-copy','Pedido grande demais.',413);return data;
}
function createHandler({url,publicKey,serviceKey,fetcher=fetch}){
 check(typeof url==='string'&&typeof publicKey==='string'&&publicKey&&typeof serviceKey==='string'&&serviceKey,'Configuração de servidor indisponível.',503);
 url=url.replace(/\/$/,'');
 const call=async(path,key,token,body)=>{
  let r;try{r=await fetcher(url+path,{method:body===undefined?'GET':'POST',headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(15000)});}catch{throw new ApiError(503,'Serviço Live indisponível.');}
  let data;try{data=await r.json();}catch{throw new ApiError(503,'Resposta Live indisponível.');}
  if(!r.ok){const code=data?.code;throw new ApiError(code==='42501'||r.status===403?403:code==='23505'||code==='40001'?409:r.status===401?401:r.status===429?429:r.status>=500?503:400,code==='40001'?'Revisão desatualizada. Atualize e confira antes de salvar.':code==='23503'?'Desvincule o torneio dos eventos multicategorias antes de excluir.':code==='23505'?'Operação ou vínculo já utilizado.':r.status===429?'Muitas tentativas. Aguarde.':r.status===401?'Sessão expirada. Entre novamente.':code==='42501'||r.status===403?'Acesso indisponível.':'Operação recusada pelo serviço Live.');}
  return data;
 };
 const rpc=(name,args)=>call('/rest/v1/rpc/'+name,serviceKey,serviceKey,args);
 return async req=>{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Max-Age':'600'}});
  if(req.method!=='POST')return json({error:'Método inválido.'},405);
  try{
   const body=await readBody(req);
   if(body.action==='health'){const status=await rpc('ck_live_v10_status',{});check(status?.schema===10&&status.meetings===true&&status.collaboration===true,'Migração 010 não confirmada.',503);return json({protocol:1,schema:10,phase:'meetings'});}
   if(body.action==='display-read'){
    check(typeof body.watch==='string'&&TOKEN.test(body.watch),'Link indisponível.',403);
    check(body.since===undefined||Number.isSafeInteger(body.since)&&body.since>=0,'Revisão inválida.');
    const x=await rpc('ck_live_v5_display_read',{p_digest:hash(body.watch),p_since:body.since??null});
    return json(x.unchanged===true?{revision:x.revision,unchanged:true}:D.projection(x));
   }
   const token=req.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_.-]{20,8192})$/i)?.[1];
   check(token,'Autenticação necessária.',401);
   // Never trust decoded claims or the caller's actor field.
   const user=await call('/auth/v1/user',publicKey,token);
   const actor=id(user.id),permanent=user.is_anonymous===false;
   const args=()=>({p_actor:actor,p_session:id(body.id)});
   const owner=()=>{check(permanent,'Conta de organizador necessária.',403);return service({rpc,verifiedActorId:actor});};
   if(body.action==='display-manage'){
    owner();check(['status','create','revoke'].includes(body.mode),'Ação inválida.');
    const a={...args(),p_action:body.mode};
    if(body.mode==='create'){
     const raw=randomBytes(24).toString('hex'),link=D.link(body.base,url,publicKey,raw),matrix=D.matrix(link);
     const state=await rpc('ck_live_v5_display_manage',{...a,p_digest:hash(raw)});
     return json({...state,link,matrix});
    }
    return json(await rpc('ck_live_v5_display_manage',a));
   }
   if(body.action==='list')return json(await rpc('ck_live_v6_list',{p_actor:actor}));
   if(body.action==='meetings'){
    owner();const a={p_actor:actor,p_action:body.mode};
    if(body.mode==='list')return json({items:await rpc('ck_live_v10_meetings',a)});
    check(['save','delete'].includes(body.mode),'Ação de evento inválida.');
    const v=M.version(body.version);if(body.mode==='delete'){check(v!==null,'Versão obrigatória.');return json(await rpc('ck_live_v10_meetings',{...a,p_id:id(body.id),p_version:v}));}
    const record=M.record(body.record);
    return json(await rpc('ck_live_v10_meetings',{...a,p_id:record.id,p_version:v,p_record:record}));
   }
   if(body.action==='registry'){
    owner();
    if(body.mode==='list')return json({items:await rpc('ck_live_v8_registry',{p_actor:actor,p_action:'list'})});
    check(body.mode==='save','Ação de cadastro inválida.');
    const p=body.record;check(p&&typeof p.name==='string'&&typeof p.club==='string'&&typeof p.archived==='boolean'&&(p.baseElo===null||Number.isInteger(p.baseElo)),'Cadastro inválido.');
    const record=O.R.validate({id:id(p.id),name:p.name.trim(),club:p.club.trim(),baseElo:p.baseElo,archived:p.archived});
    check(body.version===null||Number.isSafeInteger(body.version)&&body.version>=0,'Versão inválida.');
    return json(await rpc('ck_live_v8_registry',{p_actor:actor,p_action:'save',p_id:record.id,p_record:record,p_version:body.version}));
   }
   if(body.action==='create')return json(await owner().create(body.input));
   if(body.action==='import-copy')return json(await owner().importCopy(body.input));
   if(body.action==='archive'){owner();check(typeof body.archived==='boolean','Estado inválido.');return json(await rpc('ck_live_v6_archive',{...args(),p_archived:body.archived}));}
   if(body.action==='delete'){owner();check(Number.isSafeInteger(body.revision)&&body.revision>=0,'Revisão inválida.');return json(await rpc('ck_live_v9_delete',{...args(),p_revision:body.revision}));}
   if(body.action==='join'){
    const short=A.normalizeCode(body.token),long=typeof body.token==='string'&&TOKEN.test(body.token);
    check(short||long,'Convite inválido.');
    const x=await rpc('ck_live_v7_join',{p_actor:actor,p_digest:hash(short||body.token),p_short:!!short});
    if(x.error==='rate')throw new ApiError(429,'Muitas tentativas de código. Aguarde um minuto.');
    if(x.error)throw new ApiError(403,'Convite indisponível: utilizado, revogado ou expirado. Solicite um novo convite.');
    return json(x);
   }
   if(body.action==='audit'){owner();return json({items:await rpc('ck_live_v7_audit',args())});}
   if(body.action==='invites'){
    owner();const a={...args(),p_action:body.mode};
    if(['create','edit'].includes(body.mode)){
     const permissions=body.permissions??['result'],first=body.firstTable??null,last=body.lastTable??null;
     // SQL validates the actual stored kind and the same scope under lock.
     A.scope(first,last,permissions,'individual');
     Object.assign(a,{p_permissions:permissions,p_first:first,p_last:last});
     if(body.mode==='edit'){
      check(Number.isSafeInteger(body.version)&&body.version>=0,'Versão do convite inválida.');
      return json({items:await rpc('ck_live_v7_invites',{...a,p_id:id(body.inviteId),p_version:body.version})});
     }
     check(typeof body.name==='string'&&body.name.trim().length>=1&&body.name.trim().length<=80,'Informe o nome do árbitro.');
     const raw=randomBytes(24).toString('hex'),code=A.shortCode();
     let link,matrix;
     if(body.base!==undefined){
      const u=new URL(body.base);
      check(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname.endsWith('/live.html')&&u.href.length<=512,'Endereço de convite inválido.');
      check(/^sb_publishable_[a-zA-Z0-9_-]+$/.test(publicKey)||(()=>{try{return JSON.parse(Buffer.from(publicKey.split('.')[1],'base64url')).role==='anon';}catch{return false;}})(),'Chave pública inválida.');
      u.hash=new URLSearchParams({url,key:publicKey,invite:raw});link=u.href;matrix=D.matrix(link);
     }
     const items=await rpc('ck_live_v7_invites',{...a,p_id:randomUUID(),p_digest:hash(raw),p_code_digest:hash(A.normalizeCode(code)),p_name:body.name.trim()});return json({items,token:raw,code,...(link?{link,matrix}:{})});
    }
    check(['list','revoke'].includes(body.mode),'Ação inválida.');
    return json({items:await rpc('ck_live_v7_invites',{...a,...(body.mode==='revoke'?{p_id:id(body.inviteId)}:{})})});
   }
   if(body.action==='result3'&&!(body.role==='arbiter'&&body.input?.command?.confirm===true)){
    const role=body.role;check(['admin','arbiter'].includes(role),'Perfil inválido.');
    if(role==='admin')owner();
    const request=P.commandEnvelope(body.input,role),cmd=request.command;
    check(cmd.type==='result'&&Number.isSafeInteger(cmd.round)&&Number.isSafeInteger(cmd.game)&&cmd.game>=0&&(cmd.board===undefined||Number.isSafeInteger(cmd.board)&&cmd.board>=0)&&Object.keys(cmd).every(k=>['type','round','game','board','result',...(role==='admin'?['confirm']:[])].includes(k)),'Resultado inválido.',403);
    const a={...args(),...(role==='admin'?{p_role:role}:{}),p_base:request.revision,p_operation:request.operationId,p_command:cmd};
    const resultRpc=role==='admin'?'ck_live_v3_result':'ck_live_v7_result';
    const response=x=>{check(x.id===body.id&&x.operation?.id===request.operationId,'Recibo inválido.',503);return role==='arbiter'?A.projection(x):{...x,projection:O.projection(x.payload,x.kind)};};
    for(let attempt=0;attempt<4;attempt++){
     const state=await rpc(resultRpc,a);
     if(state.operation)return json(response(state));
     if(role==='arbiter')A.rule(state,cmd);
     const p=O.projection(state.payload,state.kind),g=p.games.find(x=>x.game===cmd.game&&x.board===cmd.board);
     check(cmd.round===p.round&&g?.black&&!p.reviewed&&(role==='admin'||g.result==null),'Partida indisponível ou resultado já registrado.',409);
     const next=O.apply(state.payload,state.kind,cmd,role==='admin'?'Organizador (Live)':'Árbitro: '+state.memberName,'Live');
     check(Buffer.byteLength(JSON.stringify(next),'utf8')<=2*1024*1024,'Limite de armazenamento desta sessão.');
     try{return json(response(await rpc(resultRpc,{...a,p_revision:state.revision,p_payload:next})));}catch(e){if(e.status!==409||attempt===3)throw e;}
    }
   }
   check(['read','command','result3'].includes(body.action),'Ação inválida.');
   if(body.role==='admin')return json(body.action==='read'?await owner().read(id(body.id)):await owner().execute(id(body.id),body.input));
   check(body.role==='arbiter','Perfil inválido.');
   const a=args();
   if(body.action==='read')return json(A.projection(await rpc('ck_live_v7_member_read',a)));
   // Validate envelope as an administrative envelope, then independently
   // authorize exactly the delegated operations, never any owner commands.
   const request=P.commandEnvelope(body.input,'admin'),cmd=request.command;
   check(['result','advance','review','reopen','generate','incident','resolveIncident'].includes(cmd.type),'Operação não autorizada.',403);
   const params={...a,p_revision:request.revision,p_operation:request.operationId,p_command:cmd};
   const state=await rpc('ck_live_v7_member_commit',params);
   if(state.operation){check(state.id===body.id&&state.operation.id===request.operationId,'Recibo inválido.',503);return json(A.projection(state));}
   check(state.revision===request.revision,'Revisão desatualizada.',409);
   A.rule(state,cmd);
   const next=O.apply(state.payload,state.kind,cmd,'Árbitro: '+state.memberName,'Live');
   check(Buffer.byteLength(JSON.stringify(next),'utf8')<=2*1024*1024,'Limite de armazenamento desta sessão.');
   const saved=await rpc('ck_live_v7_member_commit',{...params,p_payload:next});check(saved.id===body.id&&saved.operation?.id===request.operationId,'Recibo inválido.',503);return json(A.projection(saved));
  }catch(e){return json({error:e instanceof ApiError||[403,409].includes(e.status)?e.message:'Operação inválida ou não permitida.'},e instanceof ApiError||[403,409].includes(e.status)?e.status:400);}
 };
}
module.exports={createHandler};

},{"./foundation.cjs":"server/live/foundation.cjs","../../modules/connectivity/operations.js":"modules/connectivity/operations.js","./display.cjs":"server/live/display.cjs","./arbitration.cjs":"server/live/arbitration.cjs","../../modules/live/meetings.js":"modules/live/meetings.js","../../modules/connectivity/providers.js":"modules/connectivity/providers.js","node:crypto":"node:crypto"}],
"server/live/foundation.cjs": [function(module,exports,require){
'use strict';
// Trusted-server orchestration, NOT an HTTP endpoint. The dependency rpc must
// execute with service_role on a trusted backend after verifying the user JWT.
// Never accept actorId or a replacement payload from a browser's request body.
const O=require('../../modules/connectivity/operations');
const {createHash}=require('node:crypto');
const P=require('../../modules/connectivity/providers');
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const MAX=2*1024*1024;
function check(ok,msg){if(!ok)throw Error(msg);}
function identity(value){check(typeof value==='string'&&uuid.test(value),'Identidade Live inválida.');return value;}
function size(value,max){const raw=JSON.stringify(value);check(typeof raw==='string'&&Buffer.byteLength(raw,'utf8')<=max,'Dados Live acima do limite.');return raw;}
function service({rpc,verifiedActorId}){
 check(typeof rpc==='function','Transporte de servidor obrigatório.');
 const actor=identity(verifiedActorId);
 const args=id=>({p_actor:actor,p_session:identity(id)});
 function projection(response,id,kind,operation){
  check(response?.id===id&&['individual','team'].includes(response.kind)&&(!kind||response.kind===kind)&&Number.isSafeInteger(response.revision)&&response.revision>=0,'Resposta Live inválida.');
  const parsed=O.B.parse(JSON.stringify(response.payload));
  check(parsed.version===O.B.VERSION&&parsed.scope===(response.kind==='individual'?'event':'full')&&!parsed.meetings.length&&parsed.events.length===(response.kind==='individual'?1:0)&&parsed.teamEvents.length===(response.kind==='team'?1:0),'Carga Live inválida.');
  const data=O.F.payload(parsed,response.kind,id);
  if(operation)check(response.operation?.id===operation.operationId&&typeof response.operation.replayed==='boolean'&&response.operation.appliedRevision===operation.revision+1&&response.operation.appliedRevision<=response.revision,'Recibo Live inválido.');
  return {...response,payload:data,projection:O.projection(data,response.kind)};
 }
 async function create(input){
  const id=identity(input?.creationId),kind=input.kind??'individual';
  check(['individual','team'].includes(kind),'Tipo de competição inválido.');
  const settings=kind==='individual'?O.N.settings(input.settings):O.teamSettings(input.settings);
  const tournament=kind==='individual'?O.N.create(settings,id):O.makeTeam(settings,id);
  const payload=O.F.payload({events:kind==='individual'?[tournament]:[],teamEvents:kind==='team'?[tournament]:[],registry:[],meetings:[]},kind,id);
  size(payload,MAX);
  const result=await rpc('ck_live_create',{...args(id),p_kind:kind,p_request:{kind,settings},p_payload:payload});
  return projection(result,id,kind);
 }
 // Import is a new identity, never a replacement of an existing session.
 async function importCopy(input){
  const newId=identity(input?.creationId),raw=size(input?.backup,MAX);
  const parsed=O.B.parse(raw);
  check(parsed.version===O.B.VERSION&&!parsed.meetings.length&&parsed.events.length+parsed.teamEvents.length===1,'Selecione um backup v10 com uma única competição.');
  const kind=parsed.events.length?'individual':'team',original=O.competition(parsed,kind);
  check(newId!==original.id,'A cópia precisa de uma nova identidade.');
  const normalized=O.F.payload(parsed,kind,original.id);
  // Preserve the origin (including rating source) via the common backup planner.
  const copy=O.B.plan({events:[],teamEvents:[],registry:[],meetings:[]},normalized,'copy',()=>newId).db;
  const payload=O.F.payload(copy,kind,newId);
  size(payload,MAX);
  const fingerprint=createHash('sha256').update(O.F.canonical(normalized)).digest('hex');
  const result=await rpc('ck_live_create',{...args(newId),p_kind:kind,p_request:{kind,import:fingerprint},p_payload:payload});
  return projection(result,newId,kind);
 }
 async function read(id){return projection(await rpc('ck_live_read_for_owner',args(id)),id);}
 async function execute(id,input){
  const request=P.commandEnvelope(input,'admin'),command=request.command;
  const linked=['enrollRegistry','linkRegistry'].includes(command.type);
  if(linked){check(Object.keys(command).every(k=>['type','registryId','registryVersion',...(command.type==='linkRegistry'?['id','confirm']:['rating'])].includes(k)),'Comando de cadastro inválido.');if(command.type==='enrollRegistry'||command.registryId!==null){identity(command.registryId);check(Number.isSafeInteger(command.registryVersion)&&command.registryVersion>=0,'Versão do cadastro inválida.');}}
  size(command,65536);
  const a={...args(id),p_revision:request.revision,p_operation:request.operationId,p_command:command};
  const old=await rpc('ck_live_receipt',a);
  if(old!==null)return projection(old,id,null,request);
  const current=await read(id);
  if(current.revision!==request.revision){
   // A parallel retry may have committed between receipt lookup and read.
   const replay=await rpc('ck_live_receipt',a);
   if(replay!==null)return projection(replay,id,null,request);
   throw Error('Revisão Live desatualizada. Consulte o estado confirmado.');
  }
  let effective=command,commit='ck_live_commit';
  if(linked&&command.registryId!==null){
   const row=await rpc('ck_live_v8_registry',{p_actor:actor,p_action:'read',p_id:command.registryId});
   check(row.id===command.registryId&&row.version===command.registryVersion&&!row.archived,'Cadastro alterado ou arquivado. Atualize.');
   const record=O.R.validate({id:row.id,name:row.name,club:row.club,baseElo:row.baseElo,archived:row.archived});
   effective={...command,record};commit='ck_live_v8_commit_registry';
  }
  const next=O.apply(current.payload,current.kind,effective,'Organizador (Live)','Live');
  size(next,MAX);
  return projection(await rpc(commit,{...a,p_payload:next}),id,current.kind,request);
 }
 return Object.freeze({create,read,execute,importCopy});
}
module.exports={service};

},{"../../modules/connectivity/operations":"modules/connectivity/operations.js","node:crypto":"node:crypto","../../modules/connectivity/providers":"modules/connectivity/providers.js"}],
"vendor/qr/QRCode/QR8bitByte.js": [function(module,exports,require){
var QRMode = require('./QRMode');

function QR8bitByte(data) {
	this.mode = QRMode.MODE_8BIT_BYTE;
	this.data = data;
}

QR8bitByte.prototype = {

	getLength : function() {
		return this.data.length;
	},
	
	write : function(buffer) {
		for (var i = 0; i < this.data.length; i++) {
			// not JIS ...
			buffer.put(this.data.charCodeAt(i), 8);
		}
	}
};

module.exports = QR8bitByte;

},{"./QRMode":"vendor/qr/QRCode/QRMode.js"}],
"vendor/qr/QRCode/QRBitBuffer.js": [function(module,exports,require){
function QRBitBuffer() {
	this.buffer = [];
	this.length = 0;
}

QRBitBuffer.prototype = {

	get : function(index) {
		var bufIndex = Math.floor(index / 8);
		return ( (this.buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
	},
	
	put : function(num, length) {
		for (var i = 0; i < length; i++) {
			this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
		}
	},
	
	getLengthInBits : function() {
		return this.length;
	},
	
	putBit : function(bit) {
	
		var bufIndex = Math.floor(this.length / 8);
		if (this.buffer.length <= bufIndex) {
			this.buffer.push(0);
		}
	
		if (bit) {
			this.buffer[bufIndex] |= (0x80 >>> (this.length % 8) );
		}
	
		this.length++;
	}
};

module.exports = QRBitBuffer;

},{}],
"vendor/qr/QRCode/QRErrorCorrectLevel.js": [function(module,exports,require){
module.exports = {
	L : 1,
	M : 0,
	Q : 3,
	H : 2
};


},{}],
"vendor/qr/QRCode/QRMaskPattern.js": [function(module,exports,require){
module.exports = {
	PATTERN000 : 0,
	PATTERN001 : 1,
	PATTERN010 : 2,
	PATTERN011 : 3,
	PATTERN100 : 4,
	PATTERN101 : 5,
	PATTERN110 : 6,
	PATTERN111 : 7
};

},{}],
"vendor/qr/QRCode/QRMath.js": [function(module,exports,require){
var QRMath = {

	glog : function(n) {
	
		if (n < 1) {
			throw new Error("glog(" + n + ")");
		}
		
		return QRMath.LOG_TABLE[n];
	},
	
	gexp : function(n) {
	
		while (n < 0) {
			n += 255;
		}
	
		while (n >= 256) {
			n -= 255;
		}
	
		return QRMath.EXP_TABLE[n];
	},
	
	EXP_TABLE : new Array(256),
	
	LOG_TABLE : new Array(256)

};
	
for (var i = 0; i < 8; i++) {
	QRMath.EXP_TABLE[i] = 1 << i;
}
for (var i = 8; i < 256; i++) {
	QRMath.EXP_TABLE[i] = QRMath.EXP_TABLE[i - 4]
		^ QRMath.EXP_TABLE[i - 5]
		^ QRMath.EXP_TABLE[i - 6]
		^ QRMath.EXP_TABLE[i - 8];
}
for (var i = 0; i < 255; i++) {
	QRMath.LOG_TABLE[QRMath.EXP_TABLE[i] ] = i;
}

module.exports = QRMath;

},{}],
"vendor/qr/QRCode/QRMode.js": [function(module,exports,require){
module.exports = {
    MODE_NUMBER :       1 << 0,
    MODE_ALPHA_NUM :    1 << 1,
    MODE_8BIT_BYTE :    1 << 2,
    MODE_KANJI :        1 << 3
};

},{}],
"vendor/qr/QRCode/QRPolynomial.js": [function(module,exports,require){
var QRMath = require('./QRMath');

function QRPolynomial(num, shift) {
	if (num.length === undefined) {
		throw new Error(num.length + "/" + shift);
	}

	var offset = 0;

	while (offset < num.length && num[offset] === 0) {
		offset++;
	}

	this.num = new Array(num.length - offset + shift);
	for (var i = 0; i < num.length - offset; i++) {
		this.num[i] = num[i + offset];
	}
}

QRPolynomial.prototype = {

	get : function(index) {
		return this.num[index];
	},
	
	getLength : function() {
		return this.num.length;
	},
	
	multiply : function(e) {
	
		var num = new Array(this.getLength() + e.getLength() - 1);
	
		for (var i = 0; i < this.getLength(); i++) {
			for (var j = 0; j < e.getLength(); j++) {
				num[i + j] ^= QRMath.gexp(QRMath.glog(this.get(i) ) + QRMath.glog(e.get(j) ) );
			}
		}
	
		return new QRPolynomial(num, 0);
	},
	
	mod : function(e) {
	
		if (this.getLength() - e.getLength() < 0) {
			return this;
		}
	
		var ratio = QRMath.glog(this.get(0) ) - QRMath.glog(e.get(0) );
	
		var num = new Array(this.getLength() );
		
		for (var i = 0; i < this.getLength(); i++) {
			num[i] = this.get(i);
		}
		
		for (var x = 0; x < e.getLength(); x++) {
			num[x] ^= QRMath.gexp(QRMath.glog(e.get(x) ) + ratio);
		}
	
		// recursive call
		return new QRPolynomial(num, 0).mod(e);
	}
};

module.exports = QRPolynomial;

},{"./QRMath":"vendor/qr/QRCode/QRMath.js"}],
"vendor/qr/QRCode/QRRSBlock.js": [function(module,exports,require){
var QRErrorCorrectLevel = require('./QRErrorCorrectLevel');

function QRRSBlock(totalCount, dataCount) {
	this.totalCount = totalCount;
	this.dataCount  = dataCount;
}

QRRSBlock.RS_BLOCK_TABLE = [

	// L
	// M
	// Q
	// H

	// 1
	[1, 26, 19],
	[1, 26, 16],
	[1, 26, 13],
	[1, 26, 9],
	
	// 2
	[1, 44, 34],
	[1, 44, 28],
	[1, 44, 22],
	[1, 44, 16],

	// 3
	[1, 70, 55],
	[1, 70, 44],
	[2, 35, 17],
	[2, 35, 13],

	// 4		
	[1, 100, 80],
	[2, 50, 32],
	[2, 50, 24],
	[4, 25, 9],
	
	// 5
	[1, 134, 108],
	[2, 67, 43],
	[2, 33, 15, 2, 34, 16],
	[2, 33, 11, 2, 34, 12],
	
	// 6
	[2, 86, 68],
	[4, 43, 27],
	[4, 43, 19],
	[4, 43, 15],
	
	// 7		
	[2, 98, 78],
	[4, 49, 31],
	[2, 32, 14, 4, 33, 15],
	[4, 39, 13, 1, 40, 14],
	
	// 8
	[2, 121, 97],
	[2, 60, 38, 2, 61, 39],
	[4, 40, 18, 2, 41, 19],
	[4, 40, 14, 2, 41, 15],
	
	// 9
	[2, 146, 116],
	[3, 58, 36, 2, 59, 37],
	[4, 36, 16, 4, 37, 17],
	[4, 36, 12, 4, 37, 13],
	
	// 10		
	[2, 86, 68, 2, 87, 69],
	[4, 69, 43, 1, 70, 44],
	[6, 43, 19, 2, 44, 20],
	[6, 43, 15, 2, 44, 16],

	// 11
	[4, 101, 81],
	[1, 80, 50, 4, 81, 51],
	[4, 50, 22, 4, 51, 23],
	[3, 36, 12, 8, 37, 13],

	// 12
	[2, 116, 92, 2, 117, 93],
	[6, 58, 36, 2, 59, 37],
	[4, 46, 20, 6, 47, 21],
	[7, 42, 14, 4, 43, 15],

	// 13
	[4, 133, 107],
	[8, 59, 37, 1, 60, 38],
	[8, 44, 20, 4, 45, 21],
	[12, 33, 11, 4, 34, 12],

	// 14
	[3, 145, 115, 1, 146, 116],
	[4, 64, 40, 5, 65, 41],
	[11, 36, 16, 5, 37, 17],
	[11, 36, 12, 5, 37, 13],

	// 15
	[5, 109, 87, 1, 110, 88],
	[5, 65, 41, 5, 66, 42],
	[5, 54, 24, 7, 55, 25],
	[11, 36, 12],

	// 16
	[5, 122, 98, 1, 123, 99],
	[7, 73, 45, 3, 74, 46],
	[15, 43, 19, 2, 44, 20],
	[3, 45, 15, 13, 46, 16],

	// 17
	[1, 135, 107, 5, 136, 108],
	[10, 74, 46, 1, 75, 47],
	[1, 50, 22, 15, 51, 23],
	[2, 42, 14, 17, 43, 15],

	// 18
	[5, 150, 120, 1, 151, 121],
	[9, 69, 43, 4, 70, 44],
	[17, 50, 22, 1, 51, 23],
	[2, 42, 14, 19, 43, 15],

	// 19
	[3, 141, 113, 4, 142, 114],
	[3, 70, 44, 11, 71, 45],
	[17, 47, 21, 4, 48, 22],
	[9, 39, 13, 16, 40, 14],

	// 20
	[3, 135, 107, 5, 136, 108],
	[3, 67, 41, 13, 68, 42],
	[15, 54, 24, 5, 55, 25],
	[15, 43, 15, 10, 44, 16],

	// 21
	[4, 144, 116, 4, 145, 117],
	[17, 68, 42],
	[17, 50, 22, 6, 51, 23],
	[19, 46, 16, 6, 47, 17],

	// 22
	[2, 139, 111, 7, 140, 112],
	[17, 74, 46],
	[7, 54, 24, 16, 55, 25],
	[34, 37, 13],

	// 23
	[4, 151, 121, 5, 152, 122],
	[4, 75, 47, 14, 76, 48],
	[11, 54, 24, 14, 55, 25],
	[16, 45, 15, 14, 46, 16],

	// 24
	[6, 147, 117, 4, 148, 118],
	[6, 73, 45, 14, 74, 46],
	[11, 54, 24, 16, 55, 25],
	[30, 46, 16, 2, 47, 17],

	// 25
	[8, 132, 106, 4, 133, 107],
	[8, 75, 47, 13, 76, 48],
	[7, 54, 24, 22, 55, 25],
	[22, 45, 15, 13, 46, 16],

	// 26
	[10, 142, 114, 2, 143, 115],
	[19, 74, 46, 4, 75, 47],
	[28, 50, 22, 6, 51, 23],
	[33, 46, 16, 4, 47, 17],

	// 27
	[8, 152, 122, 4, 153, 123],
	[22, 73, 45, 3, 74, 46],
	[8, 53, 23, 26, 54, 24],
	[12, 45, 15, 28, 46, 16],

	// 28
	[3, 147, 117, 10, 148, 118],
	[3, 73, 45, 23, 74, 46],
	[4, 54, 24, 31, 55, 25],
	[11, 45, 15, 31, 46, 16],

	// 29
	[7, 146, 116, 7, 147, 117],
	[21, 73, 45, 7, 74, 46],
	[1, 53, 23, 37, 54, 24],
	[19, 45, 15, 26, 46, 16],

	// 30
	[5, 145, 115, 10, 146, 116],
	[19, 75, 47, 10, 76, 48],
	[15, 54, 24, 25, 55, 25],
	[23, 45, 15, 25, 46, 16],

	// 31
	[13, 145, 115, 3, 146, 116],
	[2, 74, 46, 29, 75, 47],
	[42, 54, 24, 1, 55, 25],
	[23, 45, 15, 28, 46, 16],

	// 32
	[17, 145, 115],
	[10, 74, 46, 23, 75, 47],
	[10, 54, 24, 35, 55, 25],
	[19, 45, 15, 35, 46, 16],

	// 33
	[17, 145, 115, 1, 146, 116],
	[14, 74, 46, 21, 75, 47],
	[29, 54, 24, 19, 55, 25],
	[11, 45, 15, 46, 46, 16],

	// 34
	[13, 145, 115, 6, 146, 116],
	[14, 74, 46, 23, 75, 47],
	[44, 54, 24, 7, 55, 25],
	[59, 46, 16, 1, 47, 17],

	// 35
	[12, 151, 121, 7, 152, 122],
	[12, 75, 47, 26, 76, 48],
	[39, 54, 24, 14, 55, 25],
	[22, 45, 15, 41, 46, 16],

	// 36
	[6, 151, 121, 14, 152, 122],
	[6, 75, 47, 34, 76, 48],
	[46, 54, 24, 10, 55, 25],
	[2, 45, 15, 64, 46, 16],

	// 37
	[17, 152, 122, 4, 153, 123],
	[29, 74, 46, 14, 75, 47],
	[49, 54, 24, 10, 55, 25],
	[24, 45, 15, 46, 46, 16],

	// 38
	[4, 152, 122, 18, 153, 123],
	[13, 74, 46, 32, 75, 47],
	[48, 54, 24, 14, 55, 25],
	[42, 45, 15, 32, 46, 16],

	// 39
	[20, 147, 117, 4, 148, 118],
	[40, 75, 47, 7, 76, 48],
	[43, 54, 24, 22, 55, 25],
	[10, 45, 15, 67, 46, 16],

	// 40
	[19, 148, 118, 6, 149, 119],
	[18, 75, 47, 31, 76, 48],
	[34, 54, 24, 34, 55, 25],
	[20, 45, 15, 61, 46, 16]
];

QRRSBlock.getRSBlocks = function(typeNumber, errorCorrectLevel) {
	
	var rsBlock = QRRSBlock.getRsBlockTable(typeNumber, errorCorrectLevel);
	
	if (rsBlock === undefined) {
		throw new Error("bad rs block @ typeNumber:" + typeNumber + "/errorCorrectLevel:" + errorCorrectLevel);
	}

	var length = rsBlock.length / 3;
	
	var list = [];
	
	for (var i = 0; i < length; i++) {

		var count = rsBlock[i * 3 + 0];
		var totalCount = rsBlock[i * 3 + 1];
		var dataCount  = rsBlock[i * 3 + 2];

		for (var j = 0; j < count; j++) {
			list.push(new QRRSBlock(totalCount, dataCount) );	
		}
	}
	
	return list;
};

QRRSBlock.getRsBlockTable = function(typeNumber, errorCorrectLevel) {

	switch(errorCorrectLevel) {
	case QRErrorCorrectLevel.L :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
	case QRErrorCorrectLevel.M :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
	case QRErrorCorrectLevel.Q :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
	case QRErrorCorrectLevel.H :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
	default :
		return undefined;
	}
};

module.exports = QRRSBlock;

},{"./QRErrorCorrectLevel":"vendor/qr/QRCode/QRErrorCorrectLevel.js"}],
"vendor/qr/QRCode/QRUtil.js": [function(module,exports,require){
var QRMode = require('./QRMode');
var QRPolynomial = require('./QRPolynomial');
var QRMath = require('./QRMath');
var QRMaskPattern = require('./QRMaskPattern');

var QRUtil = {

    PATTERN_POSITION_TABLE : [
        [],
        [6, 18],
        [6, 22],
        [6, 26],
        [6, 30],
        [6, 34],
        [6, 22, 38],
        [6, 24, 42],
        [6, 26, 46],
        [6, 28, 50],
        [6, 30, 54],        
        [6, 32, 58],
        [6, 34, 62],
        [6, 26, 46, 66],
        [6, 26, 48, 70],
        [6, 26, 50, 74],
        [6, 30, 54, 78],
        [6, 30, 56, 82],
        [6, 30, 58, 86],
        [6, 34, 62, 90],
        [6, 28, 50, 72, 94],
        [6, 26, 50, 74, 98],
        [6, 30, 54, 78, 102],
        [6, 28, 54, 80, 106],
        [6, 32, 58, 84, 110],
        [6, 30, 58, 86, 114],
        [6, 34, 62, 90, 118],
        [6, 26, 50, 74, 98, 122],
        [6, 30, 54, 78, 102, 126],
        [6, 26, 52, 78, 104, 130],
        [6, 30, 56, 82, 108, 134],
        [6, 34, 60, 86, 112, 138],
        [6, 30, 58, 86, 114, 142],
        [6, 34, 62, 90, 118, 146],
        [6, 30, 54, 78, 102, 126, 150],
        [6, 24, 50, 76, 102, 128, 154],
        [6, 28, 54, 80, 106, 132, 158],
        [6, 32, 58, 84, 110, 136, 162],
        [6, 26, 54, 82, 110, 138, 166],
        [6, 30, 58, 86, 114, 142, 170]
    ],

    G15 : (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0),
    G18 : (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0),
    G15_MASK : (1 << 14) | (1 << 12) | (1 << 10)    | (1 << 4) | (1 << 1),

    getBCHTypeInfo : function(data) {
        var d = data << 10;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) >= 0) {
            d ^= (QRUtil.G15 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) ) );    
        }
        return ( (data << 10) | d) ^ QRUtil.G15_MASK;
    },

    getBCHTypeNumber : function(data) {
        var d = data << 12;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) >= 0) {
            d ^= (QRUtil.G18 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) ) );    
        }
        return (data << 12) | d;
    },

    getBCHDigit : function(data) {

        var digit = 0;

        while (data !== 0) {
            digit++;
            data >>>= 1;
        }

        return digit;
    },

    getPatternPosition : function(typeNumber) {
        return QRUtil.PATTERN_POSITION_TABLE[typeNumber - 1];
    },

    getMask : function(maskPattern, i, j) {
        
        switch (maskPattern) {
            
        case QRMaskPattern.PATTERN000 : return (i + j) % 2 === 0;
        case QRMaskPattern.PATTERN001 : return i % 2 === 0;
        case QRMaskPattern.PATTERN010 : return j % 3 === 0;
        case QRMaskPattern.PATTERN011 : return (i + j) % 3 === 0;
        case QRMaskPattern.PATTERN100 : return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 === 0;
        case QRMaskPattern.PATTERN101 : return (i * j) % 2 + (i * j) % 3 === 0;
        case QRMaskPattern.PATTERN110 : return ( (i * j) % 2 + (i * j) % 3) % 2 === 0;
        case QRMaskPattern.PATTERN111 : return ( (i * j) % 3 + (i + j) % 2) % 2 === 0;

        default :
            throw new Error("bad maskPattern:" + maskPattern);
        }
    },

    getErrorCorrectPolynomial : function(errorCorrectLength) {

        var a = new QRPolynomial([1], 0);

        for (var i = 0; i < errorCorrectLength; i++) {
            a = a.multiply(new QRPolynomial([1, QRMath.gexp(i)], 0) );
        }

        return a;
    },

    getLengthInBits : function(mode, type) {

        if (1 <= type && type < 10) {

            // 1 - 9

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 10;
            case QRMode.MODE_ALPHA_NUM  : return 9;
            case QRMode.MODE_8BIT_BYTE  : return 8;
            case QRMode.MODE_KANJI      : return 8;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 27) {

            // 10 - 26

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 12;
            case QRMode.MODE_ALPHA_NUM  : return 11;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 10;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 41) {

            // 27 - 40

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 14;
            case QRMode.MODE_ALPHA_NUM  : return 13;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 12;
            default :
                throw new Error("mode:" + mode);
            }

        } else {
            throw new Error("type:" + type);
        }
    },

    getLostPoint : function(qrCode) {
        
        var moduleCount = qrCode.getModuleCount();
        var lostPoint = 0;
        var row = 0; 
        var col = 0;

        
        // LEVEL1
        
        for (row = 0; row < moduleCount; row++) {

            for (col = 0; col < moduleCount; col++) {

                var sameCount = 0;
                var dark = qrCode.isDark(row, col);

                for (var r = -1; r <= 1; r++) {

                    if (row + r < 0 || moduleCount <= row + r) {
                        continue;
                    }

                    for (var c = -1; c <= 1; c++) {

                        if (col + c < 0 || moduleCount <= col + c) {
                            continue;
                        }

                        if (r === 0 && c === 0) {
                            continue;
                        }

                        if (dark === qrCode.isDark(row + r, col + c) ) {
                            sameCount++;
                        }
                    }
                }

                if (sameCount > 5) {
                    lostPoint += (3 + sameCount - 5);
                }
            }
        }

        // LEVEL2

        for (row = 0; row < moduleCount - 1; row++) {
            for (col = 0; col < moduleCount - 1; col++) {
                var count = 0;
                if (qrCode.isDark(row,     col    ) ) count++;
                if (qrCode.isDark(row + 1, col    ) ) count++;
                if (qrCode.isDark(row,     col + 1) ) count++;
                if (qrCode.isDark(row + 1, col + 1) ) count++;
                if (count === 0 || count === 4) {
                    lostPoint += 3;
                }
            }
        }

        // LEVEL3

        for (row = 0; row < moduleCount; row++) {
            for (col = 0; col < moduleCount - 6; col++) {
                if (qrCode.isDark(row, col) && 
                        !qrCode.isDark(row, col + 1) && 
                         qrCode.isDark(row, col + 2) && 
                         qrCode.isDark(row, col + 3) && 
                         qrCode.isDark(row, col + 4) && 
                        !qrCode.isDark(row, col + 5) && 
                         qrCode.isDark(row, col + 6) ) {
                    lostPoint += 40;
                }
            }
        }

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount - 6; row++) {
                if (qrCode.isDark(row, col) &&
                        !qrCode.isDark(row + 1, col) &&
                         qrCode.isDark(row + 2, col) &&
                         qrCode.isDark(row + 3, col) &&
                         qrCode.isDark(row + 4, col) &&
                        !qrCode.isDark(row + 5, col) &&
                         qrCode.isDark(row + 6, col) ) {
                    lostPoint += 40;
                }
            }
        }

        // LEVEL4
        
        var darkCount = 0;

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount; row++) {
                if (qrCode.isDark(row, col) ) {
                    darkCount++;
                }
            }
        }
        
        var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
        lostPoint += ratio * 10;

        return lostPoint;       
    }

};

module.exports = QRUtil;

},{"./QRMode":"vendor/qr/QRCode/QRMode.js","./QRPolynomial":"vendor/qr/QRCode/QRPolynomial.js","./QRMath":"vendor/qr/QRCode/QRMath.js","./QRMaskPattern":"vendor/qr/QRCode/QRMaskPattern.js"}],
"vendor/qr/QRCode/index.js": [function(module,exports,require){
//---------------------------------------------------------------------
// QRCode for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//   http://www.opensource.org/licenses/mit-license.php
//
// The word "QR Code" is registered trademark of 
// DENSO WAVE INCORPORATED
//   http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------
// Modified to work in node for this project (and some refactoring)
//---------------------------------------------------------------------

var QR8bitByte = require('./QR8bitByte');
var QRUtil = require('./QRUtil');
var QRPolynomial = require('./QRPolynomial');
var QRRSBlock = require('./QRRSBlock');
var QRBitBuffer = require('./QRBitBuffer');

function QRCode(typeNumber, errorCorrectLevel) {
	this.typeNumber = typeNumber;
	this.errorCorrectLevel = errorCorrectLevel;
	this.modules = null;
	this.moduleCount = 0;
	this.dataCache = null;
	this.dataList = [];
}

QRCode.prototype = {
	
	addData : function(data) {
		var newData = new QR8bitByte(data);
		this.dataList.push(newData);
		this.dataCache = null;
	},
	
	isDark : function(row, col) {
		if (row < 0 || this.moduleCount <= row || col < 0 || this.moduleCount <= col) {
			throw new Error(row + "," + col);
		}
		return this.modules[row][col];
	},

	getModuleCount : function() {
		return this.moduleCount;
	},
	
	make : function() {
		// Calculate automatically typeNumber if provided is < 1
		if (this.typeNumber < 1 ){
			var typeNumber = 1;
			for (typeNumber = 1; typeNumber < 40; typeNumber++) {
				var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, this.errorCorrectLevel);

				var buffer = new QRBitBuffer();
				var totalDataCount = 0;
				for (var i = 0; i < rsBlocks.length; i++) {
					totalDataCount += rsBlocks[i].dataCount;
				}

				for (var x = 0; x < this.dataList.length; x++) {
					var data = this.dataList[x];
					buffer.put(data.mode, 4);
					buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
					data.write(buffer);
				}
				if (buffer.getLengthInBits() <= totalDataCount * 8)
					break;
			}
			this.typeNumber = typeNumber;
		}
		this.makeImpl(false, this.getBestMaskPattern() );
	},
	
	makeImpl : function(test, maskPattern) {
		
		this.moduleCount = this.typeNumber * 4 + 17;
		this.modules = new Array(this.moduleCount);
		
		for (var row = 0; row < this.moduleCount; row++) {
			
			this.modules[row] = new Array(this.moduleCount);
			
			for (var col = 0; col < this.moduleCount; col++) {
				this.modules[row][col] = null;//(col + row) % 3;
			}
		}
	
		this.setupPositionProbePattern(0, 0);
		this.setupPositionProbePattern(this.moduleCount - 7, 0);
		this.setupPositionProbePattern(0, this.moduleCount - 7);
		this.setupPositionAdjustPattern();
		this.setupTimingPattern();
		this.setupTypeInfo(test, maskPattern);
		
		if (this.typeNumber >= 7) {
			this.setupTypeNumber(test);
		}
	
		if (this.dataCache === null) {
			this.dataCache = QRCode.createData(this.typeNumber, this.errorCorrectLevel, this.dataList);
		}
	
		this.mapData(this.dataCache, maskPattern);
	},

	setupPositionProbePattern : function(row, col)  {
		
		for (var r = -1; r <= 7; r++) {
			
			if (row + r <= -1 || this.moduleCount <= row + r) continue;
			
			for (var c = -1; c <= 7; c++) {
				
				if (col + c <= -1 || this.moduleCount <= col + c) continue;
				
				if ( (0 <= r && r <= 6 && (c === 0 || c === 6) ) || 
                     (0 <= c && c <= 6 && (r === 0 || r === 6) ) || 
                     (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
					this.modules[row + r][col + c] = true;
				} else {
					this.modules[row + r][col + c] = false;
				}
			}		
		}		
	},
	
	getBestMaskPattern : function() {
	
		var minLostPoint = 0;
		var pattern = 0;
	
		for (var i = 0; i < 8; i++) {
			
			this.makeImpl(true, i);
	
			var lostPoint = QRUtil.getLostPoint(this);
	
			if (i === 0 || minLostPoint >  lostPoint) {
				minLostPoint = lostPoint;
				pattern = i;
			}
		}
	
		return pattern;
	},
	
	createMovieClip : function(target_mc, instance_name, depth) {
	
		var qr_mc = target_mc.createEmptyMovieClip(instance_name, depth);
		var cs = 1;
	
		this.make();

		for (var row = 0; row < this.modules.length; row++) {
			
			var y = row * cs;
			
			for (var col = 0; col < this.modules[row].length; col++) {
	
				var x = col * cs;
				var dark = this.modules[row][col];
			
				if (dark) {
					qr_mc.beginFill(0, 100);
					qr_mc.moveTo(x, y);
					qr_mc.lineTo(x + cs, y);
					qr_mc.lineTo(x + cs, y + cs);
					qr_mc.lineTo(x, y + cs);
					qr_mc.endFill();
				}
			}
		}
		
		return qr_mc;
	},

	setupTimingPattern : function() {
		
		for (var r = 8; r < this.moduleCount - 8; r++) {
			if (this.modules[r][6] !== null) {
				continue;
			}
			this.modules[r][6] = (r % 2 === 0);
		}
	
		for (var c = 8; c < this.moduleCount - 8; c++) {
			if (this.modules[6][c] !== null) {
				continue;
			}
			this.modules[6][c] = (c % 2 === 0);
		}
	},
	
	setupPositionAdjustPattern : function() {
	
		var pos = QRUtil.getPatternPosition(this.typeNumber);
		
		for (var i = 0; i < pos.length; i++) {
		
			for (var j = 0; j < pos.length; j++) {
			
				var row = pos[i];
				var col = pos[j];
				
				if (this.modules[row][col] !== null) {
					continue;
				}
				
				for (var r = -2; r <= 2; r++) {
				
					for (var c = -2; c <= 2; c++) {
					
						if (Math.abs(r) === 2 || 
                            Math.abs(c) === 2 ||
                            (r === 0 && c === 0) ) {
							this.modules[row + r][col + c] = true;
						} else {
							this.modules[row + r][col + c] = false;
						}
					}
				}
			}
		}
	},
	
	setupTypeNumber : function(test) {
	
		var bits = QRUtil.getBCHTypeNumber(this.typeNumber);
        var mod;
	
		for (var i = 0; i < 18; i++) {
			mod = (!test && ( (bits >> i) & 1) === 1);
			this.modules[Math.floor(i / 3)][i % 3 + this.moduleCount - 8 - 3] = mod;
		}
	
		for (var x = 0; x < 18; x++) {
			mod = (!test && ( (bits >> x) & 1) === 1);
			this.modules[x % 3 + this.moduleCount - 8 - 3][Math.floor(x / 3)] = mod;
		}
	},
	
	setupTypeInfo : function(test, maskPattern) {
	
		var data = (this.errorCorrectLevel << 3) | maskPattern;
		var bits = QRUtil.getBCHTypeInfo(data);
        var mod;
	
		// vertical		
		for (var v = 0; v < 15; v++) {
	
			mod = (!test && ( (bits >> v) & 1) === 1);
	
			if (v < 6) {
				this.modules[v][8] = mod;
			} else if (v < 8) {
				this.modules[v + 1][8] = mod;
			} else {
				this.modules[this.moduleCount - 15 + v][8] = mod;
			}
		}
	
		// horizontal
		for (var h = 0; h < 15; h++) {
	
			mod = (!test && ( (bits >> h) & 1) === 1);
			
			if (h < 8) {
				this.modules[8][this.moduleCount - h - 1] = mod;
			} else if (h < 9) {
				this.modules[8][15 - h - 1 + 1] = mod;
			} else {
				this.modules[8][15 - h - 1] = mod;
			}
		}
	
		// fixed module
		this.modules[this.moduleCount - 8][8] = (!test);
	
	},
	
	mapData : function(data, maskPattern) {
		
		var inc = -1;
		var row = this.moduleCount - 1;
		var bitIndex = 7;
		var byteIndex = 0;
		
		for (var col = this.moduleCount - 1; col > 0; col -= 2) {
	
			if (col === 6) col--;
	
			while (true) {
	
				for (var c = 0; c < 2; c++) {
					
					if (this.modules[row][col - c] === null) {
						
						var dark = false;
	
						if (byteIndex < data.length) {
							dark = ( ( (data[byteIndex] >>> bitIndex) & 1) === 1);
						}
	
						var mask = QRUtil.getMask(maskPattern, row, col - c);
	
						if (mask) {
							dark = !dark;
						}
						
						this.modules[row][col - c] = dark;
						bitIndex--;
	
						if (bitIndex === -1) {
							byteIndex++;
							bitIndex = 7;
						}
					}
				}
								
				row += inc;
	
				if (row < 0 || this.moduleCount <= row) {
					row -= inc;
					inc = -inc;
					break;
				}
			}
		}
		
	}

};

QRCode.PAD0 = 0xEC;
QRCode.PAD1 = 0x11;

QRCode.createData = function(typeNumber, errorCorrectLevel, dataList) {
	
	var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectLevel);
	
	var buffer = new QRBitBuffer();
	
	for (var i = 0; i < dataList.length; i++) {
		var data = dataList[i];
		buffer.put(data.mode, 4);
		buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
		data.write(buffer);
	}

	// calc num max data.
	var totalDataCount = 0;
	for (var x = 0; x < rsBlocks.length; x++) {
		totalDataCount += rsBlocks[x].dataCount;
	}

	if (buffer.getLengthInBits() > totalDataCount * 8) {
		throw new Error("code length overflow. (" + 
            buffer.getLengthInBits() + 
            ">" +  
            totalDataCount * 8 + 
            ")");
	}

	// end code
	if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
		buffer.put(0, 4);
	}

	// padding
	while (buffer.getLengthInBits() % 8 !== 0) {
		buffer.putBit(false);
	}

	// padding
	while (true) {
		
		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD0, 8);
		
		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD1, 8);
	}

	return QRCode.createBytes(buffer, rsBlocks);
};

QRCode.createBytes = function(buffer, rsBlocks) {

	var offset = 0;
	
	var maxDcCount = 0;
	var maxEcCount = 0;
	
	var dcdata = new Array(rsBlocks.length);
	var ecdata = new Array(rsBlocks.length);
	
	for (var r = 0; r < rsBlocks.length; r++) {

		var dcCount = rsBlocks[r].dataCount;
		var ecCount = rsBlocks[r].totalCount - dcCount;

		maxDcCount = Math.max(maxDcCount, dcCount);
		maxEcCount = Math.max(maxEcCount, ecCount);
		
		dcdata[r] = new Array(dcCount);
		
		for (var i = 0; i < dcdata[r].length; i++) {
			dcdata[r][i] = 0xff & buffer.buffer[i + offset];
		}
		offset += dcCount;
		
		var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
		var rawPoly = new QRPolynomial(dcdata[r], rsPoly.getLength() - 1);

		var modPoly = rawPoly.mod(rsPoly);
		ecdata[r] = new Array(rsPoly.getLength() - 1);
		for (var x = 0; x < ecdata[r].length; x++) {
            var modIndex = x + modPoly.getLength() - ecdata[r].length;
			ecdata[r][x] = (modIndex >= 0)? modPoly.get(modIndex) : 0;
		}

	}
	
	var totalCodeCount = 0;
	for (var y = 0; y < rsBlocks.length; y++) {
		totalCodeCount += rsBlocks[y].totalCount;
	}

	var data = new Array(totalCodeCount);
	var index = 0;

	for (var z = 0; z < maxDcCount; z++) {
		for (var s = 0; s < rsBlocks.length; s++) {
			if (z < dcdata[s].length) {
				data[index++] = dcdata[s][z];
			}
		}
	}

	for (var xx = 0; xx < maxEcCount; xx++) {
		for (var t = 0; t < rsBlocks.length; t++) {
			if (xx < ecdata[t].length) {
				data[index++] = ecdata[t][xx];
			}
		}
	}

	return data;

};

module.exports = QRCode;

},{"./QR8bitByte":"vendor/qr/QRCode/QR8bitByte.js","./QRUtil":"vendor/qr/QRCode/QRUtil.js","./QRPolynomial":"vendor/qr/QRCode/QRPolynomial.js","./QRRSBlock":"vendor/qr/QRCode/QRRSBlock.js","./QRBitBuffer":"vendor/qr/QRCode/QRBitBuffer.js"}]
};
const cache=new Map();
function load(id){if(id==="node:crypto")return nodeCrypto;if(cache.has(id))return cache.get(id).exports;const [fn,deps]=modules[id];const m={exports:{}};cache.set(id,m);fn(m,m.exports,spec=>load(deps[spec]));return m.exports;}
export const createHandler=load("server/live/experimental.cjs").createHandler;
