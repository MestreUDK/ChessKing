/* Common read-only catalogue. No payload synchronization or authority transfer. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ChessCatalog=api;})(globalThis,function(){
'use strict';
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
function entry(s,source){
 if(!s||typeof s.id!=='string'||!s.id||s.id.length>200||typeof s.name!=='string'||!s.name.trim()||!['individual','team'].includes(s.kind))return null;
 if(source!=='local'&&!uuid.test(s.id))return null;
 return {id:s.id,name:s.name,kind:s.kind,source,connection:source==='live'?'live':source==='host'&&s.network===true?'host':'local',archived:!!s.archivedAt,role:source==='live'?s.role:'admin',state:s.archivedAt?'Arquivado':s.finished?'Concluído':s.state==='closed'?'Sessão encerrada':source==='live'?'':s.round?'Em andamento':'Inscrições abertas'};
}
function local(raw,E,T){
 if(raw===null)return [];
 const data=JSON.parse(raw);if(!data||!Array.isArray(data.events)||data.teamEvents!==undefined&&!Array.isArray(data.teamEvents))throw Error('Dados locais indisponíveis; abra o gerenciador para conferir.');
 return [...data.events.map(t=>[t,'individual',E]),...(data.teamEvents??[]).map(t=>[t,'team',T])].map(([t,kind,m])=>entry({...t,kind,round:t.rounds?.length,finished:m.finished(t)},'local')).filter(Boolean);
}
function remote(rows,source){if(!Array.isArray(rows)||!['host','live'].includes(source))throw Error('Catálogo indisponível.');return rows.map(x=>entry(x,source)).filter(x=>x&&['admin','arbiter'].includes(x.role));}
function matches(row,query='',mode='all',archived=false){return row.archived===archived&&(mode==='all'||row.connection===mode)&&norm(row.name).includes(norm(query).trim());}
function merge(localRows,onlineRows){return [...localRows,...onlineRows].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{sensitivity:'base'})||a.source.localeCompare(b.source)||a.id.localeCompare(b.id)||a.role.localeCompare(b.role));}
function localHref(row,native){
 if(!row||!['local','host'].includes(row.source)||native!==(row.source==='host')||(native&&!uuid.test(row.id)))throw Error('Torneio local inválido.');
 const q=new URLSearchParams({ckTournament:row.id,ckKind:row.kind});
 return (native?'/':'index.html')+'?'+q.toString();
}
function requested(search){
 const q=new URLSearchParams(search),id=q.get('ckTournament'),kind=q.get('ckKind');
 return id&&id.length<=200&&['individual','team'].includes(kind)?{id,kind}:null;
}
return {local,remote,merge,matches,localHref,requested,uuid};
});
