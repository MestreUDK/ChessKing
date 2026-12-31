/* Live report pages use the same authenticated HTTPS client, never the Local store. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ChessLiveReports=api;})(globalThis,function(){
'use strict';
const MAX_SESSIONS=50,MAX_BYTES=32*1024*1024;
function reportConfig(client,bound,stored){const fixed=client.boundProject(bound);if(fixed)return fixed;if(!stored)throw Error('Configure o Live primeiro.');return client.resolveProject(null,stored);}
function context(){const bound=ChessLive.boundProject(globalThis.ChessLiveProject);const stored=bound?null:JSON.parse(localStorage.getItem('chessking-live-config-v1')||'null');const c=reportConfig(ChessLive,bound,stored);const api=ChessLive.client(c,sessionStorage,fetch,{locks:navigator.locks});if(!api.user()||api.user().is_anonymous)throw Error('Entre como organizador no Live.');return api;}
async function snapshot(api,id){if(!/^[0-9a-f-]{36}$/.test(id??''))throw Error('Competição inválida.');const x=await api.api('read',{id,role:'admin'});if(x.id!==id||!x.payload||!['individual','team'].includes(x.kind))throw Error('Dados confirmados indisponíveis.');return x;}
async function dataset(api,id=null){
 const list=(await api.api('list')).filter(s=>s.role==='admin');
 const selected=id?list.filter(s=>s.id===id):list;
 if(id&&!selected.length)throw Error('Competição indisponível.');
 if(selected.length>MAX_SESSIONS)throw Error('Histórico acima de 50 torneios. Abra as estatísticas de uma competição específica.');
 const db={events:[],teamEvents:[],registry:[],meetings:[]},regs=new Map();let bytes=0;
 const account=await api.api('registry',{mode:'list'});
 for(const p of account.items)regs.set(p.id,{id:p.id,name:p.name,club:p.club,baseElo:p.baseElo,archived:p.archived});
 // Stable identity order: reproducible, not a calendar chronology.
 for(const s of [...selected].sort((a,b)=>a.id.localeCompare(b.id))){
  const x=await snapshot(api,s.id);bytes+=new TextEncoder().encode(JSON.stringify(x.payload)).length;if(bytes>MAX_BYTES)throw Error('Histórico acima de 32 MiB. Abra uma competição específica.');
  db.events.push(...x.payload.events);db.teamEvents.push(...x.payload.teamEvents);
  for(const p of x.payload.registry)if(!regs.has(p.id))regs.set(p.id,p);
 }
 db.registry=[...regs.values()];return db;
}
return {reportConfig,context,snapshot,dataset,MAX_SESSIONS,MAX_BYTES};
});
