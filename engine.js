/* ChessKing — motor suíço simplificado, não homologado. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ChessEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const RESULTS={'1-0':[1,0],'0-1':[0,1],'½-½':[.5,.5],'1F-0F':[1,0],'0F-1F':[0,1],'0F-0F':[0,0],BYE:[1,0]};
const played=r=>['1-0','0-1','½-½'].includes(r);
const suggest=n=>Math.max(1,Math.min(n-1+(n%2),Math.ceil(Math.log2(Math.max(2,n)))));
function stats(t, rounds=t.rounds){
 const map=new Map(t.players.map(p=>[p.id,{...p,points:0,wins:0,draws:0,losses:0,byes:0,fullFree:0,whites:0,blacks:0,colors:[],opponents:[],cells:[],bh:0,bh1:0,sb:0,delta:0}]));
 for(const rd of rounds){for(const g of rd.games){let a=map.get(g.white),b=map.get(g.black);if(!a)continue;const res=RESULTS[g.result];if(!b){if(g.result==='BYE'){a.points+=g.byePoints??1;a.byes++;if((g.byePoints??1)===1)a.fullFree++;}a.cells.push({round:rd.no,opp:null,color:'',result:g.result,points:g.byePoints??1});continue;}
 a.opponents.push(b.id);b.opponents.push(a.id);a.cells.push({round:rd.no,opp:b.id,color:'B',result:g.result,points:res?.[0]});b.cells.push({round:rd.no,opp:a.id,color:'P',result:g.result,points:res?.[1]});
 if(!res)continue;a.points+=res[0];b.points+=res[1];if(res[0]===1)a.wins++;if(res[1]===1)b.wins++;if(res[0]===.5){a.draws++;b.draws++;}if(res[0]===0)a.losses++;if(res[1]===0)b.losses++;
 if(played(g.result)){a.whites++;b.blacks++;a.colors.push('W');b.colors.push('B');if(a.elo!=null&&b.elo!=null){const e=1/(1+10**((b.elo-a.elo)/400));a.delta+=(t.k||20)*(res[0]-e);b.delta+=(t.k||20)*(res[1]-(1-e));}}else{if(res[0]===1)a.fullFree++;if(res[1]===1)b.fullFree++;}
 }}
 for(const s of map.values()){const vals=[];for(const c of s.cells){if(c.points===undefined)continue; // local, deliberately simplified unplayed-round treatment
 if(c.opp&&played(c.result)){const v=map.get(c.opp).points;vals.push(v);s.sb+=v*c.points;}}
 s.bh=vals.reduce((a,b)=>a+b,0);s.bh1=vals.length?s.bh-Math.min(...vals):0;}
 return map;
}
function rank(t,rounds=t.rounds){const m=stats(t,rounds);let keys=t.tie==='sb'?['sb','bh','bh1','wins']:t.tie==='wins'?['wins','bh','bh1','sb']:['bh1','bh','sb','wins'];return [...m.values()].sort((a,b)=>b.points-a.points||keys.reduce((r,k)=>r||b[k]-a[k],0)||(b.elo??-1)-(a.elo??-1)||a.seed-b.seed);}
function seedSort(a,b){return (b.elo??-1)-(a.elo??-1)||a.seed-b.seed;}
function colorCost(p,c){const hist=p.colors;const balance=p.whites-p.blacks+(c==='W'?1:-1);const triple=hist.length>=2&&hist.at(-1)===c&&hist.at(-2)===c;return (Math.abs(balance)>2?5000:0)+(triple?5000:0)+Math.abs(balance)*12+(hist.at(-1)===c?8:0);}
function orientation(a,b,round,firstWhite){let x=colorCost(a,'W')+colorCost(b,'B'),y=colorCost(a,'B')+colorCost(b,'W');if(x===y){const preferred=(Math.min(a.seed,b.seed)+round+(firstWhite?0:1))%2===0;return preferred?{white:a.id,black:b.id,cost:x}:{white:b.id,black:a.id,cost:y};}return x<y?{white:a.id,black:b.id,cost:x}:{white:b.id,black:a.id,cost:y};}
function pair(t){const prev=t.rounds;if(prev.some(r=>r.games.some(g=>!g.result)))throw Error('Conclua todos os resultados antes de gerar outra rodada.');if(prev.length>=t.limit)throw Error('Todas as rodadas previstas foram geradas.');const m=stats(t),p=[...m.values()].filter(x=>x.active!==false).sort((a,b)=>b.points-a.points||seedSort(a,b));if(p.length<2)throw Error('São necessários pelo menos dois jogadores ativos.');const no=prev.length+1;
 const byeCandidates=p.length%2?[...p].reverse().filter(x=>!x.byes&&!x.fullFree):[null];if(!byeCandidates.length)throw Error('Não há jogador elegível para uma nova folga automática.');
 let nodes=0;let bounded=false;let answer=null;
 for(const bye of byeCandidates){const list=p.filter(x=>x!==bye);if(no===1){const h=list.length/2;const games=list.slice(0,h).map((a,i)=>{const b=list[i+h];const white=(i%2===0)===t.firstWhite?a:b;return {white:white.id,black:(white===a?b:a).id,result:null};});answer={games,bye};break;}
 const ix=new Map(list.map((p,i)=>[p.id,i]));const edges=new Map();for(const a of list){const cand=[];for(const b of list){if(a===b||a.opponents.includes(b.id))continue;const o=orientation(a,b,no,t.firstWhite);const gap=Math.abs(a.points-b.points);const group=list.filter(x=>x.points===a.points);const desired=Math.max(1,Math.floor(group.length/2));const dist=Math.abs(ix.get(a.id)-ix.get(b.id));cand.push({...o,other:b.id,score:gap*100000+o.cost+Math.abs(dist-desired)*4});}edges.set(a.id,cand.sort((a,b)=>a.score-b.score||ix.get(a.other)-ix.get(b.other)));}
 function solve(left,strict){if(!left.size)return [];if(++nodes>90000){bounded=true;return null;}let a=null,opts=null;for(const id of left){const options=edges.get(id).filter(e=>left.has(e.other)&&(!strict||e.cost<5000));if(!options.length)return null;if(!opts||options.length<opts.length){a=id;opts=options;}}for(const e of opts){const next=new Set(left);next.delete(a);next.delete(e.other);const rest=solve(next,strict);if(rest)return [{white:e.white,black:e.black,result:null,cost:e.cost},...rest];if(bounded)return null;}return null;}
 let games=solve(new Set(list.map(x=>x.id)),true);if(!games&&!bounded)games=solve(new Set(list.map(x=>x.id)),false);if(games){games.sort((a,b)=>Math.max(m.get(b.white).points,m.get(b.black).points)-Math.max(m.get(a.white).points,m.get(a.black).points)||Math.min(ix.get(a.white),ix.get(a.black))-Math.min(ix.get(b.white),ix.get(b.black)));answer={games,bye};break;}if(bounded)break;
 }
 if(!answer)throw Error(bounded?'Limite de busca atingido. Revise as rodadas ou reduza o número previsto. Nenhum confronto repetido foi criado.':'Não foi possível emparceirar sem repetir confrontos. Revise as rodadas ou encerre o torneio.');
 const warnings=answer.games.some(g=>g.cost>=5000)?['Não foi possível respeitar todas as preferências de cor nesta busca. Confira os confrontos.']:[];const games=answer.games.map(({white,black,result})=>({white,black,result}));if(answer.bye)games.push({white:answer.bye.id,black:null,result:'BYE',byePoints:t.byePoints});return {no,games,warnings};
}
return {RESULTS,played,suggest,stats,rank,pair};});
