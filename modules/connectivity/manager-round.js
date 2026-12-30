/* Shared round presentation. Authority, revision and persistence belong to each caller. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ChessManagerRound=factory();})(globalThis,function(){
'use strict';
const RESULTS=Object.freeze([['1-0','1–0 · Brancas vencem'],['½-½','½–½ · Empate'],['0-1','0–1 · Pretas vencem'],['1F-0F','W.O. · Brancas vencem'],['0F-1F','W.O. · Pretas vencem'],['0F-0F','W.O. duplo']].map(Object.freeze));
const options=knockout=>RESULTS.filter(([v])=>!knockout||v!=='0F-0F');
const pending=(g,knockout)=>!!g.black&&(!g.result||knockout&&g.result==='½-½'&&!g.advance);
const normalize=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
const searchText=g=>['Mesa '+g.table,g.white,g.black,g.stage].filter(Boolean).join(' ');
const matches=(g,query)=>normalize(searchText(g)).includes(normalize(query));
const visible=(g,{query='',pendingOnly=false,knockout=false,draft=false}={})=>draft||matches(g,query)&&(!pendingOnly||pending(g,knockout));
const byeLabels={schedule:'Folga do calendário',advance:'Avanço sem partida',requested:'Folga solicitada',manual:'Folga manual'};
const fmt=v=>typeof v==='number'?v.toLocaleString('pt-BR',{maximumFractionDigits:3}):String(v??'');
function resultLabel(g,knockout){
 if(!g.black)return g.byePoints!=null?'BYE · '+fmt(g.byePoints)+' pt':g.result||'Folga';
 return (g.result||'Pendente')+(g.advance?' · Avança: '+g.advance:knockout&&g.result==='½-½'?' · Desempate pendente':'');
}
function roundStatus(games,knockout,reviewed){return reviewed?'Conferida · protegida':!games.length?'Nenhuma partida':games.some(g=>pending(g,knockout))?'Resultados pendentes':'Resultados completos · aguardando conferência';}
function generationBlock({finished=false,enough=true,complete=true,reviewRequired=false}={}){
 if(finished)return 'Torneio concluído.';
 if(!enough)return 'Cadastre pelo menos dois participantes.';
 if(!complete)return 'Conclua os resultados e desempates da rodada anterior.';
 if(reviewRequired)return 'Confira e confirme as rodadas anteriores antes de avançar.';
 return '';
}
function make(doc,tag,text,cls){const n=doc.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;}
function button(doc,label,fn,cls){const b=make(doc,'button',label,cls);b.type='button';b.onclick=fn;return b;}
function card(doc,g,{knockout=false}={}){
 const box=make(doc,'article',undefined,'game manager-game');
 const top=make(doc,'div',undefined,'game-top');top.append(make(doc,'strong',g.black?'Mesa '+g.table+(g.stage?' · '+g.stage:''):byeLabels[g.byeKind]||'Folga'),make(doc,'span',g.black&&pending(g,knockout)?'Pendente':'Concluída','manager-game-state'));
 const players=make(doc,'div',undefined,'opponents manager-opponents');
 function side(title,name,detail){const p=make(doc,'div');p.append(make(doc,'small',title,'side'),make(doc,'strong',name));if(detail)p.append(make(doc,'small',detail));return p;}
 players.append(side(g.black?'♔ BRANCAS':'JOGADOR',g.white,g.whiteDetail));if(g.black)players.append(make(doc,'span','×'),side('♚ PRETAS',g.black,g.blackDetail));
 const label=make(doc,'p',resultLabel(g,knockout),'manager-confirmed');label.dataset.confirmed='1';box.append(top,players,label);
 return {box,label};
}
// Keep the actual select mounted; integrations control when reconciliation is allowed.
function resultControl(doc,g,{knockout=false,value=g.result||'',onChange=()=>{},onSave=()=>{},onHold=()=>{},onRelease=()=>{}}={}){
 const row=make(doc,'div',undefined,'manager-result-actions'),select=make(doc,'select'),hint=make(doc,'small',undefined,'manager-help');
 select.setAttribute('aria-label','Resultado mesa '+g.table);const none=make(doc,'option','Selecione o resultado');none.value='';select.append(none);
 for(const [v,l] of options(knockout)){const o=make(doc,'option',l);o.value=v;select.append(o);}
 select.value=value;select.dataset.saved=g.result||'';
 const save=button(doc,'Salvar',()=>{if(!save.disabled)onSave(select.value);},'primary');
 function refresh(){const dirty=select.value!==select.dataset.saved;hint.textContent=select.dataset.queued?select.dataset.queued+' · Consulte a fila local.':dirty&&select.value?'Seleção ainda não salva.':'';select.disabled=!!select.dataset.queued;save.disabled=!!select.dataset.queued||!select.value||!dirty;}
 select.onpointerdown=onHold;select.onblur=onRelease;select.onchange=()=>{onRelease();onChange(select.value);refresh();};
 row.append(select,save,hint);refresh();return {row,select,save,hint,refresh};
}
function boardActions(parent,g,{canClear=false,canSwap=false,canBye=false,clear,swap,bye}={}){
 const doc=parent.ownerDocument,row=make(doc,'div',undefined,'manager-round-tools');
 if(canClear&&g.black&&g.result&&clear)row.append(button(doc,'Limpar resultado',clear));
 if(canSwap&&g.black&&!g.result&&swap)row.append(button(doc,'Inverter cores',swap));
 if(canBye&&!g.black&&bye)row.append(button(doc,'Alterar pontos da folga',bye));
 if(row.children.length)parent.append(row);return row;
}
function mountBye(parent,value){
 const doc=parent.ownerDocument,l=make(doc,'label','Pontos da folga','manager-field'),select=make(doc,'select');select.name='points';
 for(const v of [0,.5,1]){const opt=make(doc,'option',fmt(v)+' ponto(s)');opt.value=String(v);select.append(opt);}select.value=String(value);l.append(select);parent.append(l);return select;
}
function reviewTable(parent,games,knockout=false){
 const doc=parent.ownerDocument,w=make(doc,'div',undefined,'table-wrap review-table'),t=make(doc,'table'),head=make(doc,'thead'),hr=make(doc,'tr'),body=make(doc,'tbody');
 w.tabIndex=0;w.setAttribute('aria-label','Resultados das mesas');for(const h of ['Mesa','Brancas / BYE','Pretas','Resultado']){const th=make(doc,'th',h);th.scope='col';hr.append(th);}head.append(hr);
 for(const g of games){const tr=make(doc,'tr');for(const v of [g.black?g.table:'BYE',g.white,g.black??'—',resultLabel(g,knockout)])tr.append(make(doc,'td',v));body.append(tr);}
 t.append(head,body);w.append(t);parent.append(w);return w;
}
function mountReview(parent,games,{knockout=false,reviewed=false,allowReview=false,allowReopen=false,partial=false,note='',noteInput=false,operator='',at=null,warnings=[]}={}){
 const doc=parent.ownerDocument;parent.append(make(doc,'p',partial?(reviewed?'Conferida · protegida':'Consulta das mesas autorizadas'):roundStatus(games,knockout,reviewed),'notice'));reviewTable(parent,games,knockout);
 if(partial)parent.append(make(doc,'p','Você visualiza somente as mesas autorizadas. A conferência protege a rodada inteira; confirme as demais mesas com o organizador.','manager-help'));
 for(const w of warnings)parent.append(make(doc,'p',w,'notice warn'));
 if(reviewed&&(operator||at))parent.append(make(doc,'p',[operator,at?new Date(at).toLocaleString('pt-BR'):null].filter(Boolean).join(' · '),'manager-help'));if(note)parent.append(make(doc,'p','Observação: '+note));
 if(allowReview&&!reviewed){const l=make(doc,'label',undefined,'manager-field'),c=make(doc,'input');c.type='checkbox';c.name='checked';c.required=true;l.append(c,make(doc,'span','Conferi os resultados, folgas e decisões de desempate da rodada.'));const n=make(doc,'textarea');n.name='note';n.maxLength=500;n.rows=2;const field=make(doc,'label','Observação (opcional)','manager-field');field.append(n);parent.append(l);if(noteInput)parent.append(field);}
 if(allowReopen&&reviewed){const reason=make(doc,'textarea');reason.name='reason';reason.required=true;reason.maxLength=500;reason.rows=3;const field=make(doc,'label','Motivo da reabertura (obrigatório)','manager-field');field.append(reason);parent.append(make(doc,'p','A rodada ficará desbloqueada para as correções permitidas pelo formato. A conferência precisará ser refeita.','manager-help'),field);}
}
return {options,pending,normalize,searchText,matches,visible,resultLabel,roundStatus,generationBlock,card,resultControl,boardActions,mountBye,reviewTable,mountReview};
});
