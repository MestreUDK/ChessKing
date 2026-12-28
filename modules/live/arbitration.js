/* UI helpers for delegated Live access. Server and SQL always authorize again. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ChessLiveArbitration=api;})(globalThis,function(){
'use strict';
const labels={result:'Lançar resultados',correct:'Corrigir resultados e decisões',advance:'Definir avanço em eliminatórias',review:'Conferir rodada',reopen:'Reabrir rodada conferida',generate:'Gerar rodada',incident:'Registrar ocorrências',resolveIncident:'Resolver / reabrir ocorrências'};
const globals=['review','reopen','generate','incident','resolveIncident'],individual=['advance','review','reopen','incident','resolveIncident'];
const has=(s,key)=>s?.role==='admin'||s?.member?.permissions?.includes(key)===true;
function validInvite(s){return typeof s==='string'&&(/^[a-f0-9]{48}$/.test(s)||/^CK(?:[-\s]?[0123456789ABCDEFGHJKMNPQRSTVWXYZ]){12}$/i.test(s.trim()));}
function permissions(node,kind,record={}){
 const box=node('div',undefined,'settings-group'),master=node('input');master.type='checkbox';
 const label=(name,el)=>{const l=node('label',undefined,'live-permission');l.append(el,node('span',name));return l;};
 const scope=node('select'),o1=node('option','Todas as mesas'),o2=node('option','Intervalo de mesas');o1.value='all';o2.value='range';scope.append(o1,o2);scope.value=record.firstTable!=null?'range':'all';
 const range=node('div',undefined,'form-grid'),first=node('input'),last=node('input');for(const e of [first,last]){e.type='number';e.min=1;e.max=384;e.required=true;}first.value=record.firstTable??1;last.value=record.lastTable??10;range.append(label('Mesa inicial',first),label('Mesa final',last));
 box.append(node('h3','Permissões do árbitro'),label('Mesas autorizadas',scope),range,label('Marcar todos os privilégios disponíveis',master));
 const checks={};for(const [key,name] of Object.entries(labels)){const e=node('input');e.type='checkbox';e.checked=(record.permissions??['result']).includes(key);checks[key]=e;box.append(label(name,e));}
 function sync(){const active=Object.values(checks).filter(x=>!x.disabled);master.checked=active.length>0&&active.every(x=>x.checked);master.indeterminate=active.some(x=>x.checked)&&!master.checked;}
 function refresh(){const limited=scope.value==='range';range.hidden=!limited;first.disabled=last.disabled=!limited;for(const [key,e] of Object.entries(checks)){e.disabled=(kind==='team'&&individual.includes(key))||(limited&&globals.includes(key));if(e.disabled)e.checked=false;}sync();}
 scope.onchange=refresh;master.onchange=()=>{for(const e of Object.values(checks))if(!e.disabled)e.checked=master.checked;sync();};for(const e of Object.values(checks))e.onchange=sync;refresh();
 return {box,read:()=>{const limited=scope.value==='range',a=limited?Number(first.value):null,b=limited?Number(last.value):null;if(limited&&(!Number.isInteger(a)||!Number.isInteger(b)||a<1||b<a||b>384))throw Error('Informe um intervalo de 1 a 384 mesas.');return {permissions:Object.keys(checks).filter(k=>checks[k].checked&&!checks[k].disabled),firstTable:a,lastTable:b};}};
}
function qr(node,matrix){const q=node('canvas',undefined,'display-qr'),n=matrix.length,scale=Math.max(3,Math.floor(320/(n+8)));q.width=q.height=(n+8)*scale;q.hidden=true;q.setAttribute('aria-label','QR Code do convite');const ctx=q.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,q.width,q.height);ctx.fillStyle='#000';matrix.forEach((r,y)=>[...r].forEach((bit,x)=>{if(bit==='1')ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale);}));return q;}
return {labels,has,validInvite,permissions,qr};
});
