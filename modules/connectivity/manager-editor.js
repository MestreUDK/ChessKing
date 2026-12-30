/* Shared organizer widgets. The caller owns persistence, permissions and revision checks. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../../core/tournament'),require('../arbitration/arbitration'),require('../players/categories'));else root.ChessManagerEditor=factory(root.ChessTournament,root.ChessArbitration,root.ChessCategories);})(globalThis,function(N,A,C){
'use strict';
const FIELDS=Object.freeze([
 ['name','Nome completo','text',100],['elo','Elo inicial (opcional)','number',4000],['club','Turma / clube (opcional)','text',80],['category','Categoria (opcional)','text',80],['school','Escola (opcional)','text',80],['age','Idade (opcional)','number',120]
].map(x=>Object.freeze(x)));
const sample={elo:'1500',club:'8º A',category:'Sub-14',school:'Escola A',age:'13'};
const fmt=v=>v==null?'—':typeof v==='number'?v.toLocaleString('pt-BR',{maximumFractionDigits:3}):String(v);
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
const sorted=players=>[...players].sort((a,b)=>(b.elo??-1)-(a.elo??-1)||(a.seed??0)-(b.seed??0)||a.name.localeCompare(b.name,'pt-BR'));
const matches=(p,q)=>norm([p.name,p.club,p.category,p.school,p.age].filter(v=>v!=null).join(' ')).includes(norm(q).trim());
const hasBye=p=>[0,0.5,1].includes(p.nextBye);
const situation=p=>p.active===false?'Inativo':hasBye(p)?'Folga · '+fmt(p.nextBye)+' pt':'Ativo';
const make=(doc,tag,label,cls)=>{const n=doc.createElement(tag);if(label!==undefined)n.textContent=String(label);if(cls)n.className=cls;return n;};
const field=(doc,title,control)=>{const l=make(doc,'label',undefined,'manager-field');l.append(make(doc,'span',title),control);return l;};
function button(doc,title,fn,cls){const b=make(doc,'button',title,cls);b.type='button';if(fn)b.addEventListener('click',fn);return b;}
function readPlayer(f){
 const p={};for(const [k,label,type,max] of FIELDS){const raw=String(f.get(k)??'').trim();if(type==='number'){const v=raw===''?null:Number(raw);if(v!==null&&(!Number.isSafeInteger(v)||v<0||v>max))throw Error(label+': informe um inteiro entre 0 e '+max+'.');p[k]=v;}else{if(raw.length>max||k==='name'&&!raw)throw Error(k==='name'?'Informe o nome do jogador (até 100 caracteres).':label+': limite de '+max+' caracteres.');p[k]=raw;}}
 Object.assign(p,C.validatePlayer(p));return p;
}
function mountPlayer(parent,p,{lockElo=false,late=false}={}){
 const doc=parent.ownerDocument,grid=make(doc,'div',undefined,'manager-form-grid');
 for(const [key,label,type,max] of FIELDS){const n=make(doc,'input');n.name=key;n.type=type;n.value=String(p?.[key]??'');if(type==='number'){n.min=0;n.max=max;n.step=1;}else n.maxLength=max;n.required=key==='name';n.readOnly=key==='elo'&&lockElo;grid.append(field(doc,label,n));}
 parent.append(grid);
 if(lockElo)parent.append(make(doc,'p','O Elo inicial permanece protegido após a primeira rodada.','manager-help'));
 if(late)parent.append(make(doc,'p','Inscrição tardia: o jogador entra na próxima rodada, com zero ponto pelas rodadas anteriores.','manager-help'));
}
function bulkFormat(keys){return {format:['Nome',...keys.map(k=>A.FIELDS[k])].join('; '),example:['Ana',...keys.map(k=>sample[k])].join(';')+'\nBruno'+';'.repeat(keys.length)};}
function readBulk(f,existing=0){
 const list=String(f.get('list')??''),columns=f.getAll('columns');
 if(list.length>60000)throw Error('A lista excede 60.000 caracteres.');
 const rows=A.parseBulk(list,columns);if(existing+rows.length>200)throw Error('Limite de 200 jogadores por torneio.');return {list,columns,rows};
}
function mountBulk(parent,{existing=0,late=false}={}){
 const doc=parent.ownerDocument,checks=make(doc,'div',undefined,'manager-checks'),controls=[],presets=make(doc,'div',undefined,'manager-actions'),format=make(doc,'p',undefined,'manager-help'),area=make(doc,'textarea'),count=make(doc,'p',undefined,'manager-help');
 area.name='list';area.required=true;area.rows=8;area.maxLength=60000;count.setAttribute('aria-live','polite');
 for(const k of A.KEYS){const c=make(doc,'input');c.type='checkbox';c.name='columns';c.value=k;c.checked=true;const l=make(doc,'label');l.append(c,doc.createTextNode(A.FIELDS[k]));checks.append(l);controls.push(c);}
 const keys=()=>controls.filter(c=>c.checked).map(c=>c.value);
 function refresh(){const cols=keys(),hint=bulkFormat(cols);format.textContent='Formato: '+hint.format;area.placeholder=hint.example;
  try{const rows=A.parseBulk(area.value,cols);count.textContent=existing+rows.length>200?'Limite de 200 jogadores por torneio.':rows.length+' jogador(es) válido(s).';}catch(e){count.textContent=area.value.trim()?e.message:'Nenhum jogador informado.';}}
 for(const [title,cols] of [['Todos os campos',A.KEYS],['Só nomes',[]],['Nome e idade',['age']]])presets.append(button(doc,title,()=>{controls.forEach(c=>c.checked=cols.includes(c.value));refresh();}));
 checks.addEventListener('change',refresh);area.addEventListener('input',refresh);
 parent.append(make(doc,'p','Uma pessoa por linha. Nome é obrigatório; selecione as colunas opcionais e separe os campos com ponto e vírgula.','manager-help'),checks,presets,format,field(doc,'Lista de jogadores',area),count);
 if(late)parent.append(make(doc,'p','Inscrição tardia: os novos jogadores começam com zero ponto pelas rodadas anteriores.','manager-help'));refresh();
}
function table(doc,headers,rows){
 const w=make(doc,'div',undefined,'table-wrap manager-table'),t=make(doc,'table'),head=make(doc,'thead'),h=make(doc,'tr'),body=make(doc,'tbody');
 for(const k of headers){const th=make(doc,'th',k);th.scope='col';h.append(th);}head.append(h);t.append(head,body);w.append(t);
 const tr=rows.map(row=>{const r=make(doc,'tr');for(const x of row){const cell=make(doc,'td');if(x&&typeof x==='object'&&typeof x.nodeType==='number')cell.append(x);else cell.textContent=fmt(x);r.append(cell);}body.append(r);return r;});
 return {element:w,rows:tr};
}
// Descriptor callbacks are supplied by each provider. No privileged actions are invented here.
function mountRoster(parent,players,{query='',onQuery=()=>{},profile,actions=()=>[]}={}){
 const doc=parent.ownerDocument,people=sorted(players);
 if(!people.length){parent.append(make(doc,'p','Nenhum jogador cadastrado.','manager-help'));return;}
 const search=make(doc,'input');search.type='search';search.placeholder='Buscar por nome, clube ou categoria';search.setAttribute('aria-label','Buscar participantes');search.value=query;
 const count=make(doc,'small',undefined,'manager-help');count.setAttribute('aria-live','polite');const line=make(doc,'div',undefined,'manager-search');line.append(search,count);parent.append(line);
 const rows=people.map((p,i)=>{
  const name=make(doc,'div'),link=button(doc,p.name,profile?()=>profile(p):null,'manager-profile-link');if(!profile)link.disabled=true;name.append(link);if(p.registryId)name.append(make(doc,'small','Cadastro vinculado','manager-help'));
  const state=make(doc,'span',situation(p),'manager-state '+(p.active===false?'inactive':hasBye(p)?'bye':'active'));
  const act=make(doc,'div',undefined,'manager-actions');
  for(const a of actions(p)){const b=button(doc,a.label,a.run,a.danger?'danger':undefined);b.disabled=!!a.disabled;act.append(b);}
  return [i+1,name,p.elo,p.club||'—',[p.category,p.school].filter(Boolean).join(' · ')||'—',p.age,state,act];
 });
 const view=table(doc,['#','Nome','Elo','Turma / clube','Categoria / escola','Idade','Situação','Ações'],rows);parent.append(view.element);
 function filter(){onQuery(search.value);let show=0;for(const [i,r] of view.rows.entries()){r.hidden=!matches(people[i],search.value);if(!r.hidden)show++;}count.textContent=show+' de '+people.length;}
 search.addEventListener('input',filter);filter();
}
function mountProfile(parent,t,id){
 const doc=parent.ownerDocument,m=N.playerProfile(t,id),p=m.player;
 parent.append(make(doc,'p',(p.club||'Sem turma / clube')+' · Elo: '+fmt(p.elo)+' · '+situation(p),'manager-help'));
 const cards=make(doc,'div',undefined,'manager-profile-metrics');for(const [label,value] of [['Posição',m.position+'º'],['Pontos',fmt(m.points)],['V / E / D',m.wins+' / '+m.draws+' / '+m.losses]]){const c=make(doc,'div',undefined,'metric');c.append(make(doc,'small',label),make(doc,'strong',value));cards.append(c);}parent.append(cards,make(doc,'p','Categoria: '+(p.category||'—')+' · Escola: '+(p.school||'—')+' · Idade: '+fmt(p.age),'manager-help'),make(doc,'h3','Histórico de partidas'));
 if(m.rounds.length)parent.append(table(doc,['Rod.','Adversário','Cor','Pts'],m.rounds.map(r=>[r.no,r.opponent,r.color,fmt(r.points)+(r.result?.includes('F')?' (W.O.)':'')])).element);else parent.append(make(doc,'p','Nenhuma rodada gerada.','manager-help'));
 const ties=make(doc,'div',undefined,'manager-ties');for(const k of m.ties){const a=make(doc,'span',k.label+' ');a.append(make(doc,'b',fmt(k.value)));ties.append(a);}parent.append(make(doc,'h3','Desempates'),ties);
}
return {FIELDS,readPlayer,readBulk,bulkFormat,sorted,matches,situation,mountPlayer,mountBulk,mountRoster,mountProfile};
});
