/* Shared permanent registry presentation; stores and mutations stay with providers. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../players/registry'),require('../players/categories'));else root.ChessManagerRegistry=factory(root.ChessRegistry,root.ChessCategories);})(globalThis,function(R,C){
'use strict';
const fmt=v=>v==null?'—':typeof v==='number'?v.toLocaleString('pt-BR',{maximumFractionDigits:2}):String(v);
const queryState=new Map();
function sorted(records){return [...records].sort((a,b)=>Number(a.archived)-Number(b.archived)||(b.rating??-1)-(a.rating??-1)||a.name.localeCompare(b.name,'pt-BR'));}
function filter(records,query='',state='all'){const q=C.norm(query);return sorted(records).filter(p=>(state==='all'||(state==='archived')===!!p.archived)&&C.norm(p.name+' '+p.club).includes(q));}
function csvRows(records){return [['Nome','Turma / clube','Elo base','Elo local','Delta','Torneios concluídos','Partidas jogadas','Vitórias','Empates','Derrotas','Situação'],...records.map(p=>[p.name,p.club,p.baseElo,p.rating??null,p.delta??null,p.events??null,p.played??null,p.wins??null,p.draws??null,p.losses??null,p.archived?'Arquivado':'Ativo'])];}
function record(id,fields){const p={id,name:String(fields.name??'').trim(),club:String(fields.club??'').trim(),baseElo:String(fields.baseElo??'').trim()===''?null:Number(fields.baseElo),archived:!!fields.archived};return R.validate(p);}
function node(host,tag,text,cls){const n=host.ownerDocument.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function btn(host,text,fn){const e=node(host,'button',text,'secondary');e.type='button';e.addEventListener('click',fn);return e;}
function field(host,label,input){const l=node(host,'label',undefined,'field');l.append(node(host,'span',label),input);host.append(l);return l;}
function mountEditor(host,p,id){
 const n=node(host,'input'),c=node(host,'input'),elo=node(host,'input'),archived=node(host,'input');
 n.type=c.type='text';n.value=p?.name??'';n.required=true;n.maxLength=100;c.value=p?.club??'';c.maxLength=80;elo.type='number';elo.value=String(p?.baseElo??'');elo.min=1;elo.max=4000;elo.step=1;archived.type='checkbox';archived.checked=!!p?.archived;
 field(host,'Nome completo',n);field(host,'Turma / clube',c);field(host,'Elo base (opcional)',elo);const l=node(host,'label',undefined,'manager-report-check');l.append(archived,node(host,'span','Arquivado'));host.append(l,node(host,'p','Alterar o cadastro não modifica inscrições, Elos iniciais ou resultados anteriores.','muted'));
 return ()=>record(id,{name:n.value,club:c.value,baseElo:elo.value,archived:archived.checked});
}
function mountProfile(host,p){
 host.append(node(host,'p',(p.club||'Sem turma / clube')+' · '+(p.archived?'Arquivado':'Ativo'),'muted'));
 const metrics=node(host,'div',undefined,'profile-metrics');for(const [label,value] of [['Elo base',p.baseElo],['Elo local',p.rating],['Δ acumulado',p.delta],['Torneios concluídos',p.events],['Partidas jogadas',p.played],['Vitórias / empates / derrotas',p.wins==null?null:p.wins+'/'+p.draws+'/'+p.losses]]){const card=node(host,'div');card.append(node(host,'small',label),node(host,'strong',fmt(value)));metrics.append(card);}host.append(metrics,node(host,'h3','Histórico de torneios'));
 if(!Array.isArray(p.history)){host.append(node(host,'p','Histórico não carregado. Consulte as estatísticas confirmadas.','muted'));return;}
 if(!p.history.length){host.append(node(host,'p','Ainda sem torneios vinculados.','muted'));return;}
 const list=node(host,'div',undefined,'registry-history');for(const h of p.history){const card=node(host,'article',undefined,'game');card.append(node(host,'strong',h.name),node(host,'p',h.format+' · '+(h.finished?(h.counted?'Concluído':'Cópia não contabilizada'):'Em andamento'),'muted'),node(host,'p',h.position+'º · '+fmt(h.points)+' pts · Elo inicial '+fmt(h.initial)+' · Δ '+fmt(h.delta)+(h.finished?'':' (provisório)')));list.append(card);}host.append(list);
}
function mountList(host,records,options={}){
 host.replaceChildren();const key=options.key,saved=queryState.get(key)||{},search=node(host,'input'),state=node(host,'select'),bar=node(host,'div',undefined,'manager-report-filters'),counts=node(host,'p',undefined,'muted'),area=node(host,'div');
 search.type='search';search.placeholder='Buscar nome ou turma / clube';search.setAttribute('aria-label',search.placeholder);search.value=saved.query??'';state.setAttribute('aria-label','Situação do cadastro');for(const [v,l] of [['all','Todos'],['active','Ativos'],['archived','Arquivados']]){const o=node(host,'option',l);o.value=v;state.append(o);}state.value=saved.state??'all';bar.append(search,state);
 const tools=node(host,'div',undefined,'toolbar');for(const [label,cb] of [['+ Novo cadastro',options.add],['Atualizar',options.refresh],['Consultar histórico / Elo local',options.loadHistory],['Exportar cadastro JSON',options.json]])if(cb)tools.append(btn(host,label,cb));if(options.csv)tools.append(btn(host,'CSV do filtro',()=>options.csv(csvRows(filter(records,search.value,state.value)))));
 host.append(tools,bar,counts,area);
 function draw(){if(key)queryState.set(key,{query:search.value,state:state.value});const ranks=new Map(sorted(records).filter(p=>!p.archived&&p.rating!=null).map((p,i)=>[p.id,i+1]));const rows=filter(records,search.value,state.value),limit=options.limit??150;counts.textContent=rows.length+' de '+records.length+' cadastros · '+records.filter(p=>!p.archived).length+' ativos · '+records.filter(p=>p.archived).length+' arquivados';area.replaceChildren();
 if(!rows.length){area.append(node(host,'p','Nenhum cadastro encontrado.','muted'));return;}
 const wrap=node(host,'div',undefined,'table-wrap manager-report-table'),table=node(host,'table'),thead=node(host,'thead'),tr=node(host,'tr'),body=node(host,'tbody');for(const h of ['Rank','Jogador','Turma / clube','Elo base','Elo local','Torneios','V/E/D','Situação','Ações'])tr.append(node(host,'th',h));thead.append(tr);table.append(thead,body);wrap.append(table);area.append(wrap);
 for(const p of rows.slice(0,limit)){const r=node(host,'tr'),name=node(host,'td',undefined,'name'),actions=node(host,'td');if(options.profile)name.append(btn(host,p.name,()=>options.profile(p)));else name.textContent=p.name;r.append(node(host,'td',fmt(ranks.get(p.id))),name,...[p.club,p.baseElo,p.rating,p.events,p.wins==null?null:p.wins+'/'+p.draws+'/'+p.losses,p.archived?'Arquivado':'Ativo'].map(v=>node(host,'td',fmt(v))),actions);if(options.edit)actions.append(btn(host,'Editar',()=>options.edit(p)));if(options.archive)actions.append(btn(host,p.archived?'Reativar':'Arquivar',()=>options.archive(p)));body.append(r);}
 if(rows.length>limit)area.append(node(host,'p','Exibindo '+limit+' registros. Refine a busca; o CSV inclui todos os registros do filtro.','muted'));
 }
 search.oninput=state.onchange=draw;draw();
}
return {sorted,filter,csvRows,record,mountEditor,mountProfile,mountList};
});
