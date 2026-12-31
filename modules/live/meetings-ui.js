/* Private organizer panel: no write access to the linked tournaments. */
(function(root){
'use strict';
async function mount(container,ui){
 const {api,node,button,active,open}=ui,M=root.ChessLiveMeetings,E=root.ChessEvents;
 let groups=[],selected=null,editor=false,db=null;
 const text=(tag,value)=>node(tag,value),clear=()=>container.replaceChildren();
 const action=(label,fn,cls)=>button(label,async()=>{if(active())await fn();},cls);
 const close=()=>{container.hidden=true;clear();};
 const exportCSV=(rows,suffix)=>root.ChessDownload.save(root.ChessInterface.csv(rows),'ChessKing-evento-'+suffix+'.csv','text/csv;charset=utf-8');
 function toolbar(...items){const t=node('div',undefined,'live-actions');t.append(...items);return t;}
 async function list(prefer=selected?.id){
  const x=await api.api('meetings',{mode:'list'});if(!active())return;
  if(!Array.isArray(x.items))throw Error('Eventos indisponíveis.');
  groups=x.items.map(g=>({...M.record(g),version:M.version(g.version)}));selected=groups.find(g=>g.id===prefer)||null;db=null;draw();
 }
 async function view(g){
  selected=g;db=null;draw();
  const data=await M.load(api,g);if(!active()||selected!==g)return;db=data;draw();
 }
 async function save(g,version){const x=await api.api('meetings',{mode:'save',record:M.record(g),version});if(!active())return;editor=false;await list(x.id);if(selected)await view(selected);}
 function draw(){
  if(!active())return;editor=false;clear();
  container.append(text('h2','Eventos multicategorias · Live'),text('p','Agrupe competições da mesma conta. A numeração geral não modifica as mesas internas.'),toolbar(action('+ Evento',()=>edit(null),'primary'),action('Atualizar eventos',()=>list()),action('Fechar',close)));
  if(!groups.length)container.append(text('p','Nenhum evento cadastrado.'));
  for(const g of groups)container.append(toolbar(action(g.name,()=>view(g),g.id===selected?.id?'primary':''),text('span',g.refs.length+' competição(ões)')));
  const g=selected;if(!g)return;
  container.append(text('h3',g.name),toolbar(action('Editar / vincular',()=>edit(g)),action('Excluir evento',async()=>{if(!confirm('Excluir somente o agrupamento? Os torneios serão preservados.'))return;await api.api('meetings',{mode:'delete',id:g.id,version:g.version});await list(null);})));
  if(!db){container.append(action('Consultar mesas e resultados',()=>view(g)));return;}
  const rows=E.rows(db,g),over=E.overlaps(rows),conf=E.conflicts(rows);
  container.append(text('p',rows.length+' competições · '+rows.filter(r=>r.closed).length+' concluídas · '+rows.filter(r=>!r.closed&&r.last).length+' em andamento'));
  container.append(toolbar(action('Atualizar mapa',()=>view(g)),action('Distribuir mesas',()=>{if(confirm('Redistribuir os intervalos gerais?'))return save({...g,refs:E.allocate(db,g)},g.version);}),action('CSV de mesas',()=>{if(over.length)throw Error('Resolva as sobreposições antes de exportar.');return exportCSV([['Competição','Rodada','Mesa geral','Mesa interna','Brancas','Pretas','Resultado'],...E.tableRows(rows)],'mesas');}),action('CSV de premiações',()=>exportCSV([['Competição','Grupo','Nome','Posição','Situação'],...E.awards(rows).map(r=>[r.competition,r.group,r.name,r.place,r.closed?'Final':'Parcial'])],'premiacoes'))));
  for(const r of rows)container.append(toolbar(text('span',r.t.name+' · '+r.format+' · '+r.done+'/'+r.total+' rodadas · '+(r.count?'Mesas '+r.start+'–'+r.end:'Sem mesas')),action('Abrir torneio',()=>open(r.id))));
  for(const [a,b] of over)container.append(node('p','Sobreposição de mesas: '+a.t.name+' / '+b.t.name,'warn'));
  for(const c of conf.confirmed)container.append(node('p','Cadastro em mais de uma competição: '+c.name+' · '+c.competitions.join(', '),'warn'));
  for(const c of conf.possible)container.append(node('p','Possível nome repetido: '+c.name+' · '+c.competitions.join(', '),'muted'));
  const tables=E.tableRows(rows);
  if(tables.length){
   const table=node('table'),head=node('thead'),hr=node('tr'),body=node('tbody');
   for(const h of ['Competição','Rodada','Geral','Interna','Brancas','Pretas','Resultado'])hr.append(text('th',h));head.append(hr);
   for(const row of tables){const tr=node('tr');for(const value of row)tr.append(text('td',String(value)));body.append(tr);}
   table.append(head,body);const wrap=node('div',undefined,'table-wrap');wrap.style.overflowX='auto';wrap.append(table);container.append(text('h3','Mapa das últimas rodadas'),wrap);
  }
 }
 async function edit(g){
  const all=await api.api('list');if(!active())return;
  const choices=all.filter(x=>x.role==='admin'),id=g?.id??crypto.randomUUID();
  clear();editor=true;
  const form=node('form');form.dataset.meetingEditor='';
  const name=node('input');name.required=true;name.maxLength=100;name.value=g?.name??'';name.setAttribute('aria-label','Nome do evento');
  form.append(text('h3',g?'Editar evento':'Novo evento'),text('label','Nome do evento'),name,text('p','Selecione até 50 torneios próprios. Os intervalos podem ser ajustados depois.'));
  const entries=[];const order=new Map((g?.refs??[]).map((r,i)=>[r.id,i]));
  choices.sort((a,b)=>(order.get(a.id)??1e6)-(order.get(b.id)??1e6));
  for(const s of choices){
   const r=g?.refs.find(x=>x.id===s.id),box=node('input'),start=node('input'),label=text('label',s.name+' · '+(s.kind==='team'?'Equipes':'Individual')+(s.archivedAt?' · Arquivado':''));
   box.type='checkbox';box.checked=!!r;start.type='number';start.min='1';start.max='1000000';start.step='1';start.value=String(r?.start??1);start.disabled=!box.checked;start.required=true;
   start.setAttribute('aria-label','Primeira mesa: '+s.name);box.onchange=()=>{start.disabled=!box.checked;};
   label.prepend(box);form.append(toolbar(label,start));entries.push({s,box,start});
  }
  const submit=text('button','Salvar evento');submit.type='submit';submit.className='primary';
  form.append(toolbar(submit,action('Cancelar',()=>draw())));
  form.onsubmit=e=>{e.preventDefault();ui.run(async()=>{if(!active()||!editor)return;await save({id,name:name.value,refs:entries.filter(x=>x.box.checked).map(x=>({id:x.s.id,kind:x.s.kind,start:Number(x.start.value)}))},g?.version??null);});};
  container.append(form);
 }
 await list();
}
root.ChessLiveMeetingsUI={mount};
})(globalThis);
