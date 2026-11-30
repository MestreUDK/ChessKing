/* ChessKing — motor suíço simplificado, não homologado. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ChessEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const RESULTS={'1-0':[1,0],'0-1':[0,1],'½-½':[.5,.5],'1F-0F':[1,0],'0F-1F':[0,1],'0F-0F':[0,0],BYE:[1,0]};
const CRITERIA={
 bh1:{label:'BH-1',name:'Buchholz Cut-1',help:'Soma dos pontos dos adversários jogados, descartando o menor.'},
 bh:{label:'BH',name:'Buchholz',help:'Soma dos pontos dos adversários jogados.'},
 sb:{label:'SB',name:'Sonneborn-Berger',help:'Pontos dos adversários vencidos mais metade dos pontos dos adversários com quem empatou.'},
 wins:{label:'V',name:'Vitórias',help:'Número de vitórias, incluindo W.O.; não inclui BYE.'},
 de:{label:'DE',name:'Confronto direto',help:'Pontos nos jogos efetivamente disputados entre os empatados neste estágio. Só é aplicado se todos do grupo se enfrentaram; caso contrário, passa ao próximo critério.'},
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
 const map=new Map(t.players.map(p=>[p.id,{...p,points:0,wins:0,draws:0,losses:0,byes:0,allocatedByes:0,fullFree:0,whites:0,blacks:0,colors:[],opponents:[],cells:[],bh:0,bh1:0,bh2:0,bhm:0,sb:0,ps:0,bw:0,aro:null,de:null,delta:0}]));
 for(const rd of rounds){for(const g of rd.games){let a=map.get(g.white),b=map.get(g.black);if(!a)continue;const res=RESULTS[g.result];if(!b){if(g.result==='BYE'){a.points+=g.byePoints??1;a.byes++;if(g.byeKind!=='requested')a.allocatedByes++;if((g.byePoints??1)===1)a.fullFree++;}a.cells.push({round:rd.no,opp:null,color:'',result:g.result,points:g.byePoints??1,byeKind:g.byeKind||'automatic'});continue;}
 a.opponents.push(b.id);b.opponents.push(a.id);a.cells.push({round:rd.no,opp:b.id,color:'B',result:g.result,points:res?.[0]});b.cells.push({round:rd.no,opp:a.id,color:'P',result:g.result,points:res?.[1]});
 if(!res)continue;a.points+=res[0];b.points+=res[1];if(res[0]===1)a.wins++;if(res[1]===1)b.wins++;if(res[0]===.5){a.draws++;b.draws++;}if(res[0]===0)a.losses++;if(res[1]===0)b.losses++;
 if(played(g.result)){if(res[1]===1)b.bw++;a.whites++;b.blacks++;a.colors.push('W');b.colors.push('B');if(a.elo!=null&&b.elo!=null){const e=1/(1+10**((b.elo-a.elo)/400));a.delta+=(t.k||20)*(res[0]-e);b.delta+=(t.k||20)*(res[1]-(1-e));}}else{if(res[0]===1)a.fullFree++;if(res[1]===1)b.fullFree++;}
 }for(const s of map.values())s.ps+=s.points;}
 for(const s of map.values()){const vals=[],ratings=[];for(const c of s.cells){if(c.points===undefined)continue; // local, deliberately simplified unplayed-round treatment
 if(c.opp&&played(c.result)){const v=map.get(c.opp).points;vals.push(v);ratings.push(map.get(c.opp).elo);s.sb+=v*c.points;}}
 vals.sort((a,b)=>a-b);const sum=a=>a.reduce((x,y)=>x+y,0);
 s.bh=sum(vals);s.bh1=sum(vals.slice(1));s.bh2=sum(vals.slice(2));s.bhm=sum(vals.slice(1,-1));
 s.aro=ratings.length&&ratings.every(v=>Number.isFinite(v)&&v>0)?Math.round(sum(ratings)/ratings.length):null;}
 return map;
}
// Apply each criterion only within the still-tied group; never use a pairwise DE comparator.
function rank(t,rounds=t.rounds){
 const m=stats(t,rounds),keys=tieOrder(t),groups=(rows,get)=>{const buckets=new Map();for(const p of rows){const v=get(p);if(!buckets.has(v))buckets.set(v,[]);buckets.get(v).push(p);}return [...buckets.entries()].sort((a,b)=>b[0]-a[0]).map(x=>x[1]);};
 function split(rows,i){if(rows.length<=1)return rows;if(i>=keys.length)return rows.sort(seedSort);const key=keys[i];
  if(key==='de'){
   const ids=new Set(rows.map(p=>p.id));const matches=rows.map(p=>p.cells.filter(c=>ids.has(c.opp)&&played(c.result)));
   if(matches.some(a=>new Set(a.map(c=>c.opp)).size!==rows.length-1))return split(rows,i+1);
   rows.forEach((p,j)=>p.de=matches[j].reduce((a,c)=>a+c.points,0));
  }
  if(key==='aro'&&rows.some(p=>p.aro===null))return split(rows,i+1);
  return groups(rows,p=>p[key]).flatMap(g=>split(g,i+1));
 }
 return groups([...m.values()],p=>p.points).flatMap(g=>split(g,0));
}
function seedSort(a,b){return (b.elo??-1)-(a.elo??-1)||a.seed-b.seed;}
function colorCost(p,c){const hist=p.colors;const balance=p.whites-p.blacks+(c==='W'?1:-1);const triple=hist.length>=2&&hist.at(-1)===c&&hist.at(-2)===c;return (Math.abs(balance)>2?5000:0)+(triple?5000:0)+Math.abs(balance)*12+(hist.at(-1)===c?8:0);}
function orientation(a,b,round,firstWhite){let x=colorCost(a,'W')+colorCost(b,'B'),y=colorCost(a,'B')+colorCost(b,'W');if(x===y){const preferred=(Math.min(a.seed,b.seed)+round+(firstWhite?0:1))%2===0;return preferred?{white:a.id,black:b.id,cost:x}:{white:b.id,black:a.id,cost:y};}return x<y?{white:a.id,black:b.id,cost:x}:{white:b.id,black:a.id,cost:y};}
const validBye=v=>[0,.5,1].includes(v);
function nextRoster(t){if(t.rounds.some(r=>r.games.some(g=>!g.result)))throw Error('Conclua todos os resultados antes de gerar outra rodada.');if(t.rounds.length>=t.limit)throw Error('Todas as rodadas previstas foram geradas.');const active=t.players.filter(p=>p.active!==false);if(active.length<2)throw Error('São necessários pelo menos dois jogadores ativos.');return {available:active.filter(p=>!validBye(p.nextBye)).map(p=>p.id),requested:active.filter(p=>validBye(p.nextBye)).map(p=>({white:p.id,black:null,result:'BYE',byePoints:p.nextBye,byeKind:'requested'}))};}
function pair(t){const prev=t.rounds,{available,requested}=nextRoster(t);const m=stats(t),p=available.map(id=>m.get(id)).sort((a,b)=>b.points-a.points||seedSort(a,b));const no=prev.length+1;
 if(!p.length)return {no,games:requested,warnings:['Todos os jogadores ativos solicitaram folga nesta rodada.']};
 const byeCandidates=p.length%2?[...p].reverse().filter(x=>!x.allocatedByes&&!x.fullFree):[null];if(!byeCandidates.length)throw Error('Não há jogador elegível para uma nova folga automática.');
 let nodes=0;let bounded=false;let answer=null;
 for(const bye of byeCandidates){const list=p.filter(x=>x!==bye);if(no===1){const h=list.length/2;const games=list.slice(0,h).map((a,i)=>{const b=list[i+h];const white=(i%2===0)===t.firstWhite?a:b;return {white:white.id,black:(white===a?b:a).id,result:null};});answer={games,bye};break;}
 const ix=new Map(list.map((p,i)=>[p.id,i]));const edges=new Map();for(const a of list){const cand=[];for(const b of list){if(a===b||a.opponents.includes(b.id))continue;const o=orientation(a,b,no,t.firstWhite);const gap=Math.abs(a.points-b.points);const group=list.filter(x=>x.points===a.points);const desired=Math.max(1,Math.floor(group.length/2));const dist=Math.abs(ix.get(a.id)-ix.get(b.id));cand.push({...o,other:b.id,score:gap*100000+o.cost+Math.abs(dist-desired)*4});}edges.set(a.id,cand.sort((a,b)=>a.score-b.score||ix.get(a.other)-ix.get(b.other)));}
 function solve(left,strict){if(!left.size)return [];if(++nodes>90000){bounded=true;return null;}let a=null,opts=null;for(const id of left){const options=edges.get(id).filter(e=>left.has(e.other)&&(!strict||e.cost<5000));if(!options.length)return null;if(!opts||options.length<opts.length){a=id;opts=options;}}for(const e of opts){const next=new Set(left);next.delete(a);next.delete(e.other);const rest=solve(next,strict);if(rest)return [{white:e.white,black:e.black,result:null,cost:e.cost},...rest];if(bounded)return null;}return null;}
 let games=solve(new Set(list.map(x=>x.id)),true);if(!games&&!bounded)games=solve(new Set(list.map(x=>x.id)),false);if(games){games.sort((a,b)=>Math.max(m.get(b.white).points,m.get(b.black).points)-Math.max(m.get(a.white).points,m.get(a.black).points)||Math.min(ix.get(a.white),ix.get(a.black))-Math.min(ix.get(b.white),ix.get(b.black)));answer={games,bye};break;}if(bounded)break;
 }
 if(!answer)throw Error(bounded?'Limite de busca atingido. Revise as rodadas ou reduza o número previsto. Nenhum confronto repetido foi criado.':'Não foi possível emparceirar sem repetir confrontos. Revise as rodadas ou encerre o torneio.');
 const warnings=answer.games.some(g=>g.cost>=5000)?['Não foi possível respeitar todas as preferências de cor nesta busca. Confira os confrontos.']:[];const games=answer.games.map(({white,black,result})=>({white,black,result}));if(answer.bye)games.push({white:answer.bye.id,black:null,result:'BYE',byePoints:t.byePoints,byeKind:'automatic'});return {no,games:[...games,...requested],warnings};
}
// Build a complete, validated manual round; requested absences remain separate.
function manualRound(t,games,existing=null){
 let available,requested,no,previous;
 if(existing){if(existing!==t.rounds.at(-1)||existing.games.some(g=>g.black&&g.result))throw Error('Limpe os resultados das mesas antes de alterar os confrontos.');no=existing.no;previous=t.rounds.slice(0,-1);requested=existing.games.filter(g=>!g.black&&g.byeKind==='requested').map(g=>({...g}));available=existing.games.filter(g=>g.black||g.byeKind!=='requested').flatMap(g=>g.black?[g.white,g.black]:[g.white]);}
 else{({available,requested}=nextRoster(t));no=t.rounds.length+1;previous=t.rounds;}
 const expected=new Set(available),seen=new Set(),m=stats(t,previous),warnings=['Emparceiramento manual: confira as regras e preferências de cor.'];let allocated=0;
 function take(id){if(!expected.has(id)||seen.has(id))throw Error('Cada jogador disponível deve aparecer exatamente uma vez. Confira os nomes repetidos ou ausentes.');seen.add(id);}
 const clean=games.map(g=>{take(g.white);if(g.black){take(g.black);if(m.get(g.white).opponents.includes(g.black))throw Error('Confronto repetido: '+m.get(g.white).name+' × '+m.get(g.black).name+'.');if(colorCost(m.get(g.white),'W')>=5000||colorCost(m.get(g.black),'B')>=5000){if(!warnings.includes('Há uma preferência forte de cor não atendida.'))warnings.push('Há uma preferência forte de cor não atendida.');}return {white:g.white,black:g.black,result:null};}if(++allocated>1||!validBye(g.byePoints))throw Error('Folga de emparceiramento inválida.');const p=m.get(g.white);if(p.allocatedByes||p.fullFree)warnings.push('Atenção: '+p.name+' já recebeu folga de emparceiramento ou vitória sem jogar. Exceção manual.');return {white:g.white,black:null,result:'BYE',byePoints:g.byePoints,byeKind:'manual'};});
 if(seen.size!==expected.size||allocated!==available.length%2)throw Error('Inclua todos os jogadores disponíveis e exatamente uma folga se o número for ímpar.');
 return {no,games:[...clean.filter(g=>g.black),...clean.filter(g=>!g.black),...requested],warnings,manual:true};
}
function consumeRequests(t,rd){for(const g of rd.games)if(g.byeKind==='requested'){const p=t.players.find(p=>p.id===g.white);if(p)delete p.nextBye;}}
function restoreRequests(t,rd){for(const g of rd.games)if(g.byeKind==='requested'){const p=t.players.find(p=>p.id===g.white);if(p&&p.active!==false&&!validBye(p.nextBye))p.nextBye=g.byePoints;}}
return {RESULTS,CRITERIA,PRESETS,validOrder,tieOrder,played,suggest,stats,rank,pair,nextRoster,manualRound,validBye,consumeRequests,restoreRequests};});
