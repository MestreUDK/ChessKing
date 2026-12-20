'use strict';
// Planejamento sem efeitos colaterais. A confirmação é refeita sob transação no SQLite.
const {B,F,competition,R}=require('./core');
const M=require('../../modules/events/events');
const {createHash,randomUUID}=require('node:crypto');
const hash=s=>createHash('sha256').update(s).digest('hex');
const clone=x=>JSON.parse(JSON.stringify(x));
const origin=(t,k)=>k==='individual'?R.source(t):t.source||t.id;
const check=(ok,m)=>{if(!ok)throw Error(m);};
function stableId(value){const h=hash(value);return h.slice(0,8)+'-'+h.slice(8,12)+'-5'+h.slice(13,16)+'-a'+h.slice(17,20)+'-'+h.slice(20,32);}
function fields(p){return {id:p.id,name:p.name,club:p.club,baseElo:p.baseElo,archived:p.archived};}
function sameRecord(a,b){return F.canonical(fields(a))===F.canonical(fields(b));}
function plan(d,catalog,sessions,mode,uid=randomUUID){
 check(['merge','copy'].includes(mode),'Modo de importação inválido.');
 check(d.events.length+d.teamEvents.length<=200,'Importe até 200 competições por arquivo.');
 check(d.registry.length<=5000,'Importe até 5.000 cadastros por arquivo.');
 const c=clone(catalog),registry=new Map(c.registry.map(p=>[p.id,p])),known=new Map(registry),mapping=new Map(),stats={individualAdded:0,teamAdded:0,competitionsSkipped:0,registryAdded:0,registryReused:0,registryIsolated:0,meetingsAdded:0,meetingsSkipped:0},items=[],warnings=[],add=[];
 const existing=sessions.map(s=>({s,t:competition(JSON.parse(s.payload),s.kind)}));
 for(const {s,t} of existing)if(s.kind==='individual')for(const p of JSON.parse(s.payload).registry){if(!known.has(p.id))known.set(p.id,p);else if(!registry.has(p.id)&&(!known.get(p.id)||!sameRecord(known.get(p.id),p)))known.set(p.id,null);}
 for(const source of d.registry){
  const p=fields(source);let id=p.id,conflict=false;
  // IDs legados e colisões recebem identidade estável editável no catálogo.
  if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)||known.has(id)&&(!known.get(id)||!sameRecord(known.get(id),p))){
   conflict=known.has(id)&&(!known.get(id)||!sameRecord(known.get(id),p));id=stableId('registry:'+F.canonical(p));
   let n=0;while(known.has(id)&&(!known.get(id)||!sameRecord(known.get(id),{...p,id})))id=stableId('registry:'+F.canonical(p)+':'+(++n));
  }
  mapping.set(source.id,id);
  if(registry.has(id)){stats.registryReused++;}else{const record={...p,id};R.validate(record);c.registry.push(record);known.set(id,record);registry.set(id,record);stats.registryAdded++;if(conflict)stats.registryIsolated++;}
 }
 check(c.registry.length<=5000,'O catálogo resultante ultrapassaria 5.000 cadastros.');
 const maps={individual:new Map(),team:new Map()},newIds=new Set(sessions.map(s=>s.id));
 function fresh(){const id=uid();check(!newIds.has(id),'Identidade repetida.');newIds.add(id);return id;}
 for(const [kind,list] of [['individual',d.events],['team',d.teamEvents]]){
  for(const original of list){
   const src=origin(original,kind);check(src.length<=256&&original.id.length<=256,'Identidade de competição acima do limite.');
   const candidates=existing.filter(x=>x.s.kind===kind);
   const exact=candidates.filter(x=>origin(x.t,kind)===src&&(x.s.id===original.id||x.s.tournament_id===original.id||x.s.backup_source_id===original.id));
   const related=candidates.filter(x=>origin(x.t,kind)===src);
   const matches=exact.length?exact:related;
   if(mode==='merge'&&matches.length){
    stats.competitionsSkipped++;const chosen=matches.length===1?matches[0]:matches.find(x=>x.s.id===original.id);
    if(chosen)maps[kind].set(original.id,chosen.s.id);
    else warnings.push('Origem ambígua: '+original.name+'. Eventos que dependem dela serão ignorados.');
    items.push({kind,name:original.name,action:'skip',reason:chosen?'Já existe uma competição com esta identidade/origem. Dados atuais preservados.':'Há várias competições da mesma origem.'});continue;
   }
   const id=fresh(),t=clone(original);t.id=id;if(kind==='individual'){t.ratingSource=src;for(const p of t.players)if(p.registryId!==undefined)p.registryId=mapping.get(p.registryId);}else t.source=src;
   maps[kind].set(original.id,id);add.push({id,kind,t,sourceId:original.id});
   stats[kind==='individual'?'individualAdded':'teamAdded']++;items.push({kind,name:t.name,action:'add',rounds:t.rounds.length});
  }
 }
 const groups=new Set(c.meetings.flatMap(g=>[g.id,g.source||g.id]));
 for(const g of d.meetings){
  if(mode==='merge'&&(groups.has(g.id)||groups.has(g.source||g.id))){stats.meetingsSkipped++;continue;}
  const refs=[],keys=new Set();let missing=false;
  for(const r of g.refs){const id=maps[r.kind].get(r.id);if(!id){missing=true;break;}const k=M.key({...r,id});if(keys.has(k)){missing=true;break;}keys.add(k);refs.push({kind:r.kind,id,start:r.start});}
  if(missing){stats.meetingsSkipped++;warnings.push('Evento ignorado por vínculos ambíguos: '+g.name);continue;}
  c.meetings.push({id:fresh(),source:g.source||g.id,name:g.name,refs});stats.meetingsAdded++;
 }
 const projected={events:existing.filter(x=>x.s.kind==='individual').map(x=>({...x.t,id:x.s.id})),teamEvents:existing.filter(x=>x.s.kind==='team').map(x=>({...x.t,id:x.s.id})),registry:c.registry,meetings:c.meetings};
 for(const x of add)(x.kind==='individual'?projected.events:projected.teamEvents).push(x.t);
 M.validate(projected);
 return {catalog:c,add,stats,items,warnings};
}
function token(raw,mode,revision,sessions){return hash(F.canonical([hash(raw),mode,revision,sessions.map(s=>[s.id,s.revision,s.state])]));}
module.exports={plan,token,hash};
