'use strict';
// Catálogo administrativo. Sessões continuam sendo a autoridade dos resultados.
const {B,F,R,competition}=require('./core');
const M=require('../../modules/events/events.js');
const {randomUUID,createHash}=require('node:crypto');
const clone=x=>JSON.parse(JSON.stringify(x));
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(x);
function aggregate(catalog,sessions){
 const d={events:[],teamEvents:[],registry:clone(catalog.registry),meetings:clone(catalog.meetings)},byId=new Map(d.registry.map(p=>[p.id,p]));
 for(const s of sessions){
  const payload=JSON.parse(s.payload),t=clone(competition(payload,s.kind)),native=!!s.creation_hash;
  if(s.kind==='individual'){
   t.ratingSource=t.ratingSource||t.id;
   for(const p of payload.registry){
    let id=p.id;const old=byId.get(id);
    // Native linked snapshots share the explicitly selected catalog identity.
    // Imported conflicting IDs remain isolated, never silently overwrite a record.
    if(old&&!native&&F.canonical(old)!==F.canonical(p))id='host-'+createHash('sha256').update(s.id+'\0'+p.id).digest('hex');
    if(!byId.has(id)){const reg={...p,id};byId.set(id,reg);d.registry.push(reg);}
    if(id!==p.id)for(const player of t.players)if(player.registryId===p.id)player.registryId=id;
   }
   t.id=s.id;d.events.push(t);
  }else{t.source=t.source||t.id;t.id=s.id;d.teamEvents.push(t);}
 }
 return d;
}
function apply(catalog,command,sessions){
 const c=clone(catalog),op=command?.type;
 if(op==='saveRegistry'){
  const p=command.record;check(p&&uuid(p.id),'Identidade de cadastro inválida.');const record={id:p.id,name:typeof p.name==='string'?p.name.trim():'',club:typeof p.club==='string'?p.club.trim():'',baseElo:p.baseElo,archived:p.archived};R.validate(record);
  const i=c.registry.findIndex(x=>x.id===p.id);if(i<0){check(c.registry.length<5000,'Limite de 5.000 cadastros.');c.registry.push(record);}else c.registry[i]=record;
 }else if(op==='saveMeeting'){
  const g=command.meeting;check(g&&uuid(g.id)&&typeof g.name==='string'&&Array.isArray(g.refs),'Evento inválido.');
  const record={id:g.id,name:g.name.trim(),refs:g.refs.map(r=>({kind:r.kind,id:r.id,start:r.start}))};const i=c.meetings.findIndex(x=>x.id===g.id);if(i<0)c.meetings.push(record);else c.meetings[i]={...record,...(c.meetings[i].source?{source:c.meetings[i].source}:{})};
 }else if(op==='allocateMeeting'){
  const g=c.meetings.find(g=>g.id===command.id);check(g,'Evento não encontrado.');g.refs=M.allocate(aggregate(c,sessions),g);
 }else if(op==='removeMeeting'){check(c.meetings.some(g=>g.id===command.id),'Evento não encontrado.');c.meetings=c.meetings.filter(g=>g.id!==command.id);}
 else throw Error('Operação de catálogo inválida.');
 const d=aggregate(c,sessions);M.validate(d);return c;
}
function report(catalog,sessions){
 const d=aggregate(catalog,sessions),ratings=R.summaries(d);
 return {...catalog,registry:catalog.registry.map(p=>({...p,...ratings.get(p.id)})),meetings:catalog.meetings.map(g=>{const rows=M.rows(d,g);return {...g,rows:rows.map(({t,...r})=>({...r,name:t.name})),overlaps:M.overlaps(rows).map(([a,b])=>[a.t.name,b.t.name]),conflicts:M.conflicts(rows),tables:M.tableRows(rows),awards:M.awards(rows)};})};
}
module.exports={aggregate,apply,report,uuid};
