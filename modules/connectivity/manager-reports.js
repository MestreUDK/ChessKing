/* Shared classification, cross-table and awards UI. Persistence belongs to the caller. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../../core/engine'),require('../../core/tournament'),require('../teams/teams'),require('../players/categories'),require('../../core/interface'));else root.ChessManagerReports=factory(root.ChessEngine,root.ChessTournament,root.ChessTeams,root.ChessCategories,root.ChessInterface);})(globalThis,function(E,N,T,C,U){
'use strict';
const filters=new Map();
const number=v=>v==null?'—':typeof v==='number'?v.toLocaleString('pt-BR',{maximumFractionDigits:3}):String(v);
function ranking(t,kind='individual'){
 const [headers,...rows]=kind==='team'?T.rankingRows(t):N.rankingRows(t);
 const players=kind==='individual'?E.standings(t):[];
 return {kind,headers,rows:rows.map((values,i)=>({values,id:players[i]?.id??null,active:players[i]?.active!==false})),finished:kind==='team'?T.finished(t):E.finished(t),knockout:kind==='individual'&&E.knockout(t),ties:kind==='individual'?E.tieOrder(t):[]};
}
function projectionRanking(s){
 if(s.kind==='team')return {kind:'team',finished:s.finished,headers:['Posição','Equipe','PC','PT','V','E','D','BH','Folgas'],rows:s.teamRankDetails.map(p=>({values:[p.position,p.name,p.mp,p.bp,p.wins,p.draws,p.losses,p.bh,p.byes]})),ties:[]};
 const ties=s.settings.tieOrder,knockout=['ko','deko'].includes(s.settings.format);
 return {kind:'individual',finished:s.finished,knockout,ties,headers:['Posição','Jogador','Turma / Clube','Elo inicial','Pontos',...(knockout?['Situação']:[]),...ties.map(k=>E.CRITERIA[k].label),...(!ties.includes('wins')?['Vitórias']:[]),'Empates','Derrotas','BYE','Delta Elo estimado'],rows:s.rankDetails.map(p=>({id:p.id,active:s.players?.find(x=>x.id===p.id)?.active!==false,values:[p.position,p.name,p.club,p.elo,p.points,...(knockout?[p.status]:[]),...p.values.map(v=>v??null),...(!ties.includes('wins')?[p.wins]:[]),p.draws,p.losses,p.byes,p.delta]}))};
}
function make(host,tag,txt,cls){const e=host.ownerDocument.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;}
function button(host,label,fn){const e=make(host,'button',label,'secondary');e.type='button';e.onclick=fn;return e;}
function pick(host,options,value){const e=make(host,'select');for(const [id,label] of options){const o=make(host,'option',label);o.value=id;e.append(o);}e.value=value;return e;}
function table(host,headers,rows,{profile,highlight=false,nameColumn=1}={}){
 const wrap=make(host,'div',undefined,'table-wrap manager-report-table'),t=make(host,'table'),head=make(host,'thead'),body=make(host,'tbody'),hr=make(host,'tr');
 for(const h of headers)hr.append(make(host,'th',h));head.append(hr);t.append(head,body);wrap.append(t);host.append(wrap);
 return rows.map((r,i)=>{const tr=make(host,'tr');if(highlight&&i===0)tr.classList.add('rank1');for(const [j,v] of r.values.entries()){const td=make(host,'td');if(j===nameColumn){td.className='name';if(profile&&r.id)td.append(button(host,number(v),()=>profile(r)));else td.textContent=number(v);if(r.active===false)td.append(make(host,'span',' (inativo)'));}else td.textContent=number(v);tr.append(td);}body.append(tr);return tr;});
}
function searchable(host,headers,rows,options={}){
 const key=options.key,search=make(host,'input'),count=make(host,'p',undefined,'muted'),bar=make(host,'div',undefined,'manager-report-filters');
 search.type='search';search.placeholder=options.placeholder||'Buscar jogador, turma ou equipe';search.setAttribute('aria-label',search.placeholder);search.value=filters.get(key)?.query??'';bar.append(search,count);host.append(bar);
 const trs=table(host,headers,rows,options);
 const update=()=>{const q=C.norm(search.value);if(key)filters.set(key,{query:search.value});let n=0;trs.forEach((tr,i)=>{tr.hidden=!C.norm(rows[i].values.join(' ')).includes(q);if(!tr.hidden)n++;});count.textContent=n+' de '+rows.length+' registros';};search.oninput=update;update();
}
function mountRanking(host,m,options={}){
 host.replaceChildren();host.append(make(host,'p',(m.finished?'Resultado final':'Resultado parcial')+(m.ties.length?' · '+m.ties.map(k=>E.CRITERIA[k].label).join(' → '):''),'muted'));
 searchable(host,m.headers,m.rows,{...options,highlight:true});
 if(m.knockout)host.append(make(host,'p','A chave define o campeão e a ordem de eliminação; posições parciais são informativas.','muted'));
 if(m.kind==='team')host.append(make(host,'p','PC = pontos de confronto; PT = pontos de tabuleiro; BH = soma dos PC dos adversários. Empate absoluto compartilha a posição. PT de confrontos abertos são provisórios.','muted'));
 if(m.kind==='individual'){const d=make(host,'details');d.append(make(host,'summary','Critérios de desempate'));for(const k of Object.keys(E.CRITERIA))d.append(make(host,'p',E.CRITERIA[k].label+' — '+E.CRITERIA[k].name+': '+E.CRITERIA[k].help));d.append(make(host,'p','Modelo 2026: BH e SB consideram adversários virtuais, W.O. e ausências; ARO exclui partidas não jogadas. Empates absolutos devem ser resolvidos segundo o regulamento.','muted'));host.append(d,make(host,'p','Δ Elo é estimativo e não oficial. DE aparece somente quando aplicado; ARO ausente é exibido como —.','muted'));}
}
function mountCross(host,t,options={}){
 const m=U.cross(t,E);host.append(make(host,'p','Número do adversário, cor e pontos por rodada.','muted'));
 searchable(host,m.headers,m.rows.map(p=>({values:[p.position,p.name,...p.cells,p.points]})),{key:options.key,placeholder:'Buscar jogador na tabela cruzada'});
 host.append(make(host,'p','B = brancas, P = pretas, F = W.O., FS = folga solicitada, ? = resultado pendente.','muted'));
}
function mountIndividuals(host,t,options={}){
 const rows=T.individuals(t),headers=['Jogador','Equipe','Pontos','Vitórias jogadas','Resultados'];host.append(make(host,'p','Pontos individuais, inclusive W.O.; não é rating oficial. Reservas sem partidas não aparecem por tabuleiro.','muted'));
 const view=pick(host,[['all','Geral'],...Array.from({length:t.boards},(_,i)=>[String(i+1),'Tabuleiro '+(i+1)])],'all'),area=make(host,'div');view.setAttribute('aria-label','Classificação por tabuleiro');host.append(view,area);
 function draw(){area.replaceChildren();const n=view.value;const r=n==='all'?rows:rows.filter(x=>x.boards[n]).map(x=>({...x,...x.boards[n]})).sort((a,b)=>b.points-a.points||b.wins-a.wins||a.name.localeCompare(b.name,'pt-BR'));searchable(area,headers,r.map(p=>({values:[p.name,p.team,p.points,p.wins,p.appearances]})),{key:options.key,placeholder:'Buscar jogador ou equipe',nameColumn:0});}view.onchange=draw;draw();
}
function mountBoard(host,t,{save,onError=()=>{}}={}){
 const n=t.rounds.length;if(!n){host.append(make(host,'p','Gere a primeira rodada para visualizar os confrontos.','muted'));return;}
 host.append(make(host,'p',E.knockout(t)?'Chave dinâmica: acompanha os jogadores entre etapas geradas, sem prever adversários futuros.':'Panorama dos confrontos, resultados e folgas já gerados.','muted'));
 const choices=t.rounds.map(r=>[String(r.no),'Rodada '+r.no]),a=pick(host,choices,'1'),b=pick(host,choices,String(Math.min(n,4))),grid=make(host,'div',undefined,'manager-report-filters'),tools=make(host,'div',undefined,'toolbar'),info=make(host,'p',undefined,'muted'),preview=make(host,'div',undefined,'board-preview');preview.tabIndex=0;preview.setAttribute('aria-label','Quadro visual rolável');info.setAttribute('aria-live','polite');field(grid,'De',a);field(grid,'Até',b);
 let snap=null,busy=false;
 const prev=button(host,'‹ Anterior',()=>{const end=+a.value-1;if(end<1)return;a.value=String(Math.max(1,end-3));b.value=String(end);draw();}),next=button(host,'Próximo ›',()=>{const start=+b.value+1;if(start>n)return;a.value=String(start);b.value=String(Math.min(n,start+3));draw();}),all=button(host,'Todas',()=>{a.value='1';b.value=String(n);draw();});
 const svg=button(host,'Baixar SVG',()=>exportBoard('svg')),png=button(host,'Baixar PNG',()=>exportBoard('png'));tools.append(prev,next,all,svg,png);host.append(grid,tools,info,preview);
 function buttons(){prev.disabled=+a.value<=1;next.disabled=+b.value>=n;svg.disabled=busy||!snap;png.disabled=busy||!snap||snap.width>12000||snap.height>12000||snap.width*snap.height>24000000;}
 function draw(){const from=+a.value,to=+b.value,range=t.rounds.filter(r=>r.no>=from&&r.no<=to),count=range.reduce((sum,r)=>sum+r.games.length,0);snap=null;preview.replaceChildren();if(!range.length||range.length>50||count>1800){info.textContent='Escolha um intervalo de até 50 rodadas e 1.800 confrontos/folgas.';}else{snap=U.board(t,E,from,to);preview.append(host.ownerDocument.importNode(new DOMParser().parseFromString(snap.svg,'image/svg+xml').documentElement,true));preview.scrollLeft=preview.scrollTop=0;info.textContent='Rodadas '+from+'–'+to+' de '+n+' · '+count+' confrontos/folgas.';}buttons();if(snap&&png.disabled&&!busy)info.textContent+=' PNG indisponível neste tamanho; use SVG ou reduza o intervalo.';}
 async function exportBoard(ext){if(!snap||busy)return;busy=true;buttons();try{await save(snap,ext);}catch(e){onError(e.message);}finally{busy=false;buttons();}}
 a.onchange=()=>{if(+a.value>+b.value)b.value=a.value;draw();};b.onchange=()=>{if(+b.value<+a.value)a.value=b.value;draw();};draw();
}
const rule=g=>g.type==='all'?'Todos os inscritos':g.type==='age'?g.min+' a '+g.max+' anos':C.TYPES[g.type]+': '+g.value;
function awardModel(t){
 const ties=E.tieOrder(t);return {name:t.name,finished:E.finished(t),exclusive:!!t.exclusiveAwards,columns:C.columns(t),ties,groups:C.report(t).map(g=>({...g,rows:g.rows.map(p=>({...p,ties:ties.map(k=>p[k]??'—'),status:E.knockout(t)?E.status(t,p):p.active===false?'Inativo':'Ativo'}))}))};
}
function projectedAwards(s){
 return {name:s.name,finished:s.finished,exclusive:s.exclusiveAwards,columns:s.settings.reportColumns,ties:s.settings.tieOrder,groups:(s.awards??[]).map(g=>({...g,rows:(s.awardReport??[]).find(x=>x.id===g.id)?.rows.map(p=>({...p,id:s.rankDetails?.find(x=>x.position===p.global)?.id,active:p.status!=='Inativo'}))??[]}))};
}
const awardHeaders=m=>m.columns.flatMap(k=>k==='ties'?m.ties.map(x=>E.CRITERIA[x].label):[C.COLUMNS[k]]);
const awardValues=(m,p)=>m.columns.flatMap(k=>k==='ties'?p.ties:[p[k]??'—']);
function awardRows(m,{group='all',only=false}={}){
 const headers=awardHeaders(m),out=[['Torneio','Resultado','Grupo','Regra','Posição no grupo','Jogador','Pontos','Prêmio',...headers]];
 for(const g of m.groups.filter(g=>group==='all'||g.id===group)){if(!g.rows.length&&!only)out.push([m.name,m.finished?'Final':'Prévia',g.name,rule(g),'','','','',...headers.map(()=> '')]);for(const p of g.rows.filter(p=>!only||p.award!=null))out.push([m.name,m.finished?'Final':'Prévia',g.name,rule(g),p.position,p.name,p.points,p.award??'',...awardValues(m,p)]);}return out;
}
function mountAwards(host,m,options={}){
 host.replaceChildren();const saved=filters.get(options.key)??{},bar=make(host,'div',undefined,'manager-report-filters'),toolbar=make(host,'div',undefined,'toolbar'),area=make(host,'div');
 host.append(make(host,'h2','Categorias e premiações'),make(host,'p',(m.finished?'Resultado final':'Prévia — torneio em andamento')+' · '+(m.exclusive?'Prêmios exclusivos':'Prêmios acumuláveis'),'muted'),make(host,'p','A posição no grupo preserva a ordem geral. Inativos não recebem prêmios. Resolva empates absolutos antes da homologação.','muted'));
 for(const [label,fn] of [['Configurar premiação',options.onConfigure],['Colunas dos relatórios',options.onColumns],['Dados dos jogadores',options.onMetadata],['Imprimir / PDF',options.onPrint]])if(fn)toolbar.append(button(host,label,fn));
 const select=pick(host,[['all','Todos os grupos'],...m.groups.map(g=>[g.id,g.name])],m.groups.some(g=>g.id===saved.group)?saved.group:'all');select.setAttribute('aria-label','Grupo de premiação');
 const only=make(host,'input'),label=make(host,'label');only.type='checkbox';only.checked=!!saved.only;label.append(only,make(host,'span','Somente premiados'));bar.append(select,label);if(options.onCsv)toolbar.append(button(host,'CSV do filtro',()=>options.onCsv(awardRows(m,{group:select.value,only:only.checked}))));host.append(toolbar,bar,area);
 function draw(){if(options.key)filters.set(options.key,{group:select.value,only:only.checked});area.replaceChildren();for(const g of m.groups.filter(g=>select.value==='all'||g.id===select.value)){const section=make(host,'section',undefined,'award-group');section.append(make(host,'h3',g.name),make(host,'p',rule(g)+' · '+g.rows.length+' participantes · '+g.rows.filter(p=>p.award!=null).length+' premiados','muted'));const rows=g.rows.filter(p=>!only.checked||p.award!=null);if(rows.length)table(section,['Pos.','Jogador','Pontos',m.finished?'Prêmio':'Prévia',...awardHeaders(m)],rows.map(p=>({id:p.id,active:p.active,values:[p.position,p.name,p.points,p.award==null?'—':p.award+'º prêmio',...awardValues(m,p)]})),{profile:options.profile});else section.append(make(host,'p','Nenhum participante neste filtro.','muted'));area.append(section);}if(!m.groups.length)area.append(make(host,'p','Nenhum grupo configurado.','muted'));}
 select.onchange=only.onchange=draw;draw();
}
function field(host,label,input){const l=make(host,'label',undefined,'field');l.append(make(host,'span',label),input);host.append(l);return l;}
function mountAwardEditor(host,{groups,exclusive,players=[],newId=()=>crypto.randomUUID()}){
 const check=make(host,'input');check.type='checkbox';check.checked=exclusive;field(host,'Uma premiação por jogador (ordem dos grupos)',check);const area=make(host,'div');host.append(area);
 function add(g){if(area.children.length>=100)return;const card=make(host,'div',undefined,'settings-group manager-award-editor'),input=(type,v)=>{const el=make(host,'input');el.type=type;el.value=String(v??'');return el;};
 const n=input('text',g.name),ty=pick(host,Object.entries(C.TYPES),g.type),top=input('number',g.top),val=input('text',g.value),min=input('number',g.min??0),max=input('number',g.max??120);n.required=true;n.maxLength=80;val.maxLength=80;for(const [e,limit] of [[top,200],[min,120],[max,120]]){e.min=0;e.max=limit;e.step=1;e.required=true;}
 field(card,'Nome do grupo',n);field(card,'Critério',ty);field(card,'Quantidade de premiados (0 = somente classificação)',top);const vf=field(card,'Valor exato',val),mf=field(card,'Idade mínima',min),xf=field(card,'Idade máxima',max);
 const suggestions=make(host,'select');suggestions.setAttribute('aria-label','Valores cadastrados');const sf=field(card,'Valores cadastrados',suggestions);suggestions.onchange=()=>{if(suggestions.value)val.value=suggestions.value;};
 function toggle(){val.disabled=vf.hidden=!['category','school','club'].includes(ty.value);val.required=!val.disabled;min.disabled=max.disabled=mf.hidden=xf.hidden=ty.value!=='age';suggestions.replaceChildren();const vals=[...new Set(players.map(p=>p[ty.value]).filter(Boolean))];for(const [v,l] of [['','Selecione (opcional)'],...vals.map(x=>[x,x])]){const o=make(host,'option',l);o.value=v;suggestions.append(o);}sf.hidden=val.disabled||!vals.length;suggestions.disabled=sf.hidden;}
 ty.onchange=toggle;toggle();const bar=make(host,'div',undefined,'toolbar');bar.append(button(host,'↑ Subir',()=>{if(card.previousElementSibling)area.insertBefore(card,card.previousElementSibling);}),button(host,'↓ Descer',()=>{if(card.nextElementSibling)area.insertBefore(card.nextElementSibling,card);}),button(host,'Remover grupo',()=>card.remove()));card.append(bar);area.append(card);
 card.read=()=>{if(top.value.trim()===''||(!min.disabled&&(min.value.trim()===''||max.value.trim()==='')))throw Error('Preencha os campos numéricos do grupo.');const result={id:g.id,name:n.value.trim(),type:ty.value,top:Number(top.value)};if(!val.disabled)result.value=val.value.trim();if(!min.disabled){result.min=Number(min.value);result.max=Number(max.value);}return C.validateGroup(result);};}
 for(const g of groups)add(g);host.append(button(host,'+ Grupo',()=>add({id:newId(),name:'',type:'all',top:3})),make(host,'p','A ordem dos grupos determina a prioridade da premiação exclusiva.','muted'));
 return ()=>{const result={groups:[...area.children].map(c=>c.read()),exclusive:check.checked};C.validateEvent({awards:result.groups,exclusiveAwards:result.exclusive});return result;};
}
function mountColumns(host,columns){const checks=[];host.append(make(host,'p','Posição no grupo, jogador, pontos e prêmio sempre aparecem.','muted'));for(const [k,n] of Object.entries(C.COLUMNS)){const e=make(host,'input');e.type='checkbox';e.checked=columns.includes(k);const l=make(host,'label',undefined,'manager-report-check');l.append(e,make(host,'span',n));host.append(l);checks.push([k,e]);}return ()=>checks.filter(([,e])=>e.checked).map(([k])=>k);}
return {ranking,projectionRanking,mountRanking,mountCross,mountIndividuals,mountBoard,awardModel,projectedAwards,awardRows,mountAwards,mountAwardEditor,mountColumns};
});
