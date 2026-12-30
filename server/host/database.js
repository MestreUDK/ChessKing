'use strict';
const {DatabaseSync}=require('node:sqlite');
const {randomUUID,randomBytes,createHash}=require('node:crypto');
const {F,B,A,E,N,competition,apply,projection,participantCommands,teamCommands,teamSettings,makeTeam,R,T}=require('./core');
const P=require('./permissions');
const X=require('./exports');
const Catalog=require('./catalog');
const BackupImport=require('./backup-import');
const hash=s=>createHash('sha256').update(s).digest('hex');
const now=()=>new Date().toISOString();
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
const alphabet='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const shortPattern=/^CK-[0-9A-HJKMNP-TV-Z]{4}-?[0-9A-HJKMNP-TV-Z]{4}$/i;
const normalizeCode=s=>typeof s==='string'&&shortPattern.test(s.trim())?'CK-'+s.trim().toUpperCase().slice(3).replace('-',''):null;
const codeHash=s=>hash('short-invite:'+s);
const newCode=()=>{const raw=Array.from(randomBytes(8),b=>alphabet[b&31]).join('');return 'CK-'+raw.slice(0,4)+'-'+raw.slice(4);};
const viewerCode=s=>typeof s==='string'&&/^CK-V-[0-9A-HJKMNP-TV-Z]{4}-?[0-9A-HJKMNP-TV-Z]{4}$/i.test(s.trim())?'CK-V-'+s.trim().toUpperCase().slice(5).replace('-',''):null;
const viewerCodeHash=s=>hash('viewer-code:'+s);
const secret=()=>randomBytes(32).toString('base64url');
const deadline=hours=>new Date(Date.now()+hours*3600000).toISOString();
class HostError extends Error{constructor(message,status=400){super(message);this.status=status;}}
function openStore(filename){
 const db=new DatabaseSync(filename);try{
 const integrity=db.prepare('PRAGMA quick_check').all();if(integrity.length!==1||integrity[0].quick_check!=='ok')throw new HostError('Banco SQLite com falha de integridade. Preserve a pasta data e restaure uma cópia verificada.',503);
 db.exec('PRAGMA trusted_schema=OFF');db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,transfer_id TEXT NOT NULL UNIQUE,kind TEXT NOT NULL,tournament_id TEXT NOT NULL,request TEXT NOT NULL,payload TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 0,state TEXT NOT NULL CHECK(state IN ('active','closed')),created TEXT NOT NULL,updated TEXT NOT NULL,viewer_hash TEXT);
 CREATE UNIQUE INDEX IF NOT EXISTS active_tournament ON sessions(kind,tournament_id) WHERE state='active';
 CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,session_id TEXT NOT NULL REFERENCES sessions(id),revision INTEGER NOT NULL,at TEXT NOT NULL,action TEXT NOT NULL);`);
 db.exec(`CREATE TABLE IF NOT EXISTS collaborators(
 id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id), invite_hash TEXT UNIQUE, token_hash TEXT UNIQUE,
 name TEXT, first_table INTEGER, last_table INTEGER, created TEXT NOT NULL, invite_expires TEXT NOT NULL,
 joined TEXT, access_expires TEXT, revoked TEXT);
 CREATE INDEX IF NOT EXISTS collab_session ON collaborators(session_id);`);
 if(!db.prepare('PRAGMA table_info(collaborators)').all().some(c=>c.name==='permissions'))db.exec(`ALTER TABLE collaborators ADD COLUMN permissions TEXT NOT NULL DEFAULT '["result"]'`);
 const collabColumns=db.prepare('PRAGMA table_info(collaborators)').all().map(c=>c.name);
 if(!collabColumns.includes('code_hash'))db.exec('ALTER TABLE collaborators ADD COLUMN code_hash TEXT');
 if(!collabColumns.includes('code_expires'))db.exec('ALTER TABLE collaborators ADD COLUMN code_expires TEXT');
 db.exec('CREATE UNIQUE INDEX IF NOT EXISTS collab_code_hash ON collaborators(code_hash) WHERE code_hash IS NOT NULL');
 const sessionColumns=db.prepare('PRAGMA table_info(sessions)').all().map(c=>c.name);
 for(const c of ['viewer_code_hash','viewer_code_expires','viewer_generation'])if(!sessionColumns.includes(c))db.exec('ALTER TABLE sessions ADD COLUMN '+c+' TEXT');
 db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS viewer_code_idx ON sessions(viewer_code_hash) WHERE viewer_code_hash IS NOT NULL;
 CREATE TABLE IF NOT EXISTS viewer_access(token_hash TEXT PRIMARY KEY,session_id TEXT NOT NULL REFERENCES sessions(id),expires TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS viewer_access_session ON viewer_access(session_id);`);
 if(!sessionColumns.includes('creation_hash'))db.exec('ALTER TABLE sessions ADD COLUMN creation_hash TEXT');
 if(!sessionColumns.includes('backup_source_id'))db.exec('ALTER TABLE sessions ADD COLUMN backup_source_id TEXT');
 if(!sessionColumns.includes('archived_at'))db.exec('ALTER TABLE sessions ADD COLUMN archived_at TEXT');
 if(!sessionColumns.includes('round_revision'))db.exec('ALTER TABLE sessions ADD COLUMN round_revision INTEGER NOT NULL DEFAULT 0');
 db.exec(`CREATE TABLE IF NOT EXISTS game_revisions(session_id TEXT NOT NULL REFERENCES sessions(id),round INTEGER NOT NULL,game INTEGER NOT NULL,board INTEGER NOT NULL,revision INTEGER NOT NULL,PRIMARY KEY(session_id,round,game,board));`);
 db.exec(`CREATE TABLE IF NOT EXISTS operation_receipts(
 session_id TEXT NOT NULL REFERENCES sessions(id), actor_key TEXT NOT NULL, operation_id TEXT NOT NULL,
 request_hash TEXT NOT NULL, applied_revision INTEGER NOT NULL, created TEXT NOT NULL,
 PRIMARY KEY(session_id,actor_key,operation_id));`);
 db.exec(`CREATE TABLE IF NOT EXISTS host_catalog(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,data TEXT NOT NULL); INSERT OR IGNORE INTO host_catalog VALUES(1,0,'{"registry":[],"meetings":[]}'); CREATE TABLE IF NOT EXISTS catalog_receipts(id TEXT PRIMARY KEY,digest TEXT NOT NULL,revision INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS backup_receipts(id TEXT PRIMARY KEY,digest TEXT NOT NULL,result TEXT NOT NULL);`);
 db.exec('CREATE TABLE IF NOT EXISTS deleted_sessions(id TEXT PRIMARY KEY,transfer_id TEXT NOT NULL UNIQUE)');
 const columns=db.prepare('PRAGMA table_info(audit)').all().map(c=>c.name);
 if(!columns.includes('actor'))db.exec("ALTER TABLE audit ADD COLUMN actor TEXT NOT NULL DEFAULT 'Organizador (Host)'");
 if(!columns.includes('actor_id'))db.exec('ALTER TABLE audit ADD COLUMN actor_id TEXT');
 if(!columns.includes('detail'))db.exec('ALTER TABLE audit ADD COLUMN detail TEXT');
 if(db.prepare('PRAGMA foreign_key_check').get())throw new HostError('Banco SQLite com vínculos inconsistentes. Preserve a pasta data e restaure uma cópia verificada.',503);
 const listeners=new Set();let pending=null,stopped=false;
 const subscribe=fn=>{listeners.add(fn);return ()=>listeners.delete(fn);};
 const tx=fn=>{db.exec('BEGIN IMMEDIATE');pending=new Set();let v;try{v=fn();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');pending=null;throw e;}const changed=pending;pending=null;for(const id of changed)for(const fn of [...listeners]){try{fn(id);}catch{/* A notification must never undo or misreport a committed transaction. */}}return v;};
 function get(id){const s=db.prepare('SELECT * FROM sessions WHERE id=?').get(id);if(!s)throw new HostError('Sessão não encontrada.',404);return s;}
 function managerMetrics(s){const t=competition(JSON.parse(s.payload),s.kind);if(s.kind==='individual')return N.metrics(t);const r=t.rounds.at(-1),games=rr=>rr.matches.flatMap(m=>m.boards);return {participants:t.teams.length,completedRounds:t.rounds.filter(T.done).length,roundLimit:T.exhausted(t)?t.rounds.length:T.limit(t),completedGames:t.rounds.flatMap(games).filter(g=>g.result).length,pending:r?games(r).filter(g=>!g.result).length:0};}
 function summary(s){const p=editableProjection(s);return {id:s.id,native:!!s.creation_hash,revision:s.revision,state:s.state,archivedAt:s.archived_at??null,metrics:managerMetrics(s),created:s.created,updated:s.updated,viewer:!!s.viewer_hash,viewerGeneration:s.viewer_generation,viewerCodeExpires:s.viewer_code_expires,...p};}
 function check(s,revision){if(!Number.isSafeInteger(revision)||revision!==s.revision)throw new HostError('Revisão desatualizada. Atualize antes de alterar.',409);if(s.state!=='active')throw new HostError('Sessão encerrada.',409);}
 // A round-wide barrier invalidates every outstanding result after generation/review/reopen.
 function editableProjection(s){const p=projection(JSON.parse(s.payload),s.kind),versions=new Map(db.prepare('SELECT game,board,revision FROM game_revisions WHERE session_id=? AND round=?').all(s.id,p.round).map(x=>[`${x.game}:${x.board}`,x.revision]));for(const g of p.games)g.gameRevision=Math.max(s.round_revision,versions.get(`${g.game}:${g.board??-1}`)??0);return p;}
 const matchCommand=(s,cmd)=>cmd?.type==='result'||cmd?.type==='advance';
 function checkCommand(s,revision,cmd){
  if(!matchCommand(s,cmd)||cmd.gameRevision===undefined){check(s,revision);return;}
  if(s.state!=='active')throw new HostError('Sessão encerrada.',409);
  if(!Number.isSafeInteger(revision)||revision<0||revision>s.revision||!Number.isSafeInteger(cmd.gameRevision)||cmd.gameRevision<0||cmd.gameRevision>revision)throw new HostError('Revisão desatualizada ou inválida.',409);
  const p=editableProjection(s),g=p.games.find(g=>g.game===cmd.game&&(s.kind==='individual'?cmd.board===undefined:g.board===cmd.board));
  if(cmd.round!==p.round||!g?.black)throw new HostError('Rodada ou partida alterada. Confira os dados atuais.',409);
  if(p.reviewed)throw new HostError('Rodada conferida e protegida. Reabra antes de alterar.',409);
  if(g.gameRevision!==cmd.gameRevision)throw new HostError('Esta partida ou a proteção da rodada mudou. Confira o resultado atual antes de salvar.',409);
 }
 function recordRevision(s,cmd){const revision=s.revision+1;if(matchCommand(s,cmd))db.prepare('INSERT INTO game_revisions(session_id,round,game,board,revision) VALUES(?,?,?,?,?) ON CONFLICT(session_id,round,game,board) DO UPDATE SET revision=excluded.revision').run(s.id,cmd.round,cmd.game,s.kind==='team'?cmd.board:-1,revision);else if(['generate','review','reopen','lineup','manualPairing','editBye','undoRound','clearResult','tournamentSettings','arbitrationSettings','historicalResult','swapColors','teamCorrection','teamUndo'].includes(cmd.type))db.prepare('UPDATE sessions SET round_revision=? WHERE id=?').run(revision,s.id);}
 // Receipts are committed with the mutation and its audit. Authenticate before lookup.
 // Canonical JSON tolerates key ordering, but never a changed revision or command.
 function receipt(s,actor,revision,cmd,operationId){
  if(operationId===undefined)return null; // compatibility with v0.4.0 clients
  if(typeof operationId!=='string'||!/^[a-f0-9]{32}$/.test(operationId))throw new HostError('Identificador de operação inválido.');
  if(!Number.isSafeInteger(revision)||!cmd||typeof cmd!=='object'||Array.isArray(cmd))throw new HostError('Operação inválida.');
  const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
  const digest=hash(canonical([revision,cmd]));
  const old=db.prepare('SELECT request_hash,applied_revision FROM operation_receipts WHERE session_id=? AND actor_key=? AND operation_id=?').get(s.id,actor,operationId);
  if(old&&old.request_hash!==digest)throw new HostError('Identificador já utilizado com outra operação. Confira o histórico.',409);
  return {id:operationId,actor,digest,old};
 }
 function finishReceipt(s,r,snapshot){
  if(!r)return snapshot;
  const appliedRevision=r.old?r.old.applied_revision:s.revision+1;
  if(!r.old)db.prepare('INSERT INTO operation_receipts(session_id,actor_key,operation_id,request_hash,applied_revision,created) VALUES(?,?,?,?,?,?)').run(s.id,r.actor,r.id,r.digest,appliedRevision,now());
  return {...snapshot,operation:{id:r.id,appliedRevision,replayed:!!r.old}};
 }
 const audit=(id,r,op,actor='Organizador (Host)',actorId=null,detail=null)=>{db.prepare('INSERT INTO audit(session_id,revision,at,action,actor,actor_id,detail) VALUES(?,?,?,?,?,?,?)').run(id,r,now(),op,actor,actorId,detail);pending?.add(id);};
 async function importRequest(raw){const p=await F.verifyRequest(F.parse(raw));return tx(()=>{
  if(db.prepare('SELECT id FROM deleted_sessions WHERE transfer_id=?').get(p.transferId))throw new HostError('Este envio pertence a um torneio excluído. Importe um backup como nova cópia.',409);
  const old=db.prepare('SELECT * FROM sessions WHERE transfer_id=?').get(p.transferId);if(old){if(old.request!==F.serialize(p))throw new HostError('Identificador de envio já utilizado.',409);return summary(old);}
  if(db.prepare("SELECT id FROM sessions WHERE kind=? AND tournament_id=? AND state='active'").get(p.kind,p.tournamentId))throw new HostError('Já existe uma sessão ativa desta competição.',409);
  const id=randomUUID(),ts=now();db.prepare("INSERT INTO sessions(id,transfer_id,kind,tournament_id,request,payload,state,created,updated) VALUES(?,?,?,?,?,?,'active',?,?)").run(id,p.transferId,p.kind,p.tournamentId,F.serialize(p),JSON.stringify(p.payload),ts,ts);audit(id,0,'import');return summary(get(id));});}
 // Native creation uses a client-generated id and persists its fingerprint atomically.
 async function createNative(input){
  const id=input?.creationId;
  if(typeof id!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id))throw new HostError('Identificador de criação inválido.');
  const kind=input.kind??'individual';if(!['individual','team'].includes(kind))throw new HostError('Tipo de competição inválido.');
  const settings=kind==='team'?teamSettings(input.settings):N.settings(input.settings),digest=hash(F.canonical(kind==='team'?{kind,settings}:settings));
  const t=kind==='team'?makeTeam(settings,randomUUID()):N.create(settings,randomUUID());
  const p=await F.createRequest({events:kind==='individual'?[t]:[],registry:[],teamEvents:kind==='team'?[t]:[],meetings:[]},kind,t.id);
  return tx(()=>{
   if(db.prepare('SELECT id FROM deleted_sessions WHERE id=?').get(id))throw new HostError('Esta criação pertence a um torneio excluído. Inicie uma nova criação.',409);
   const old=db.prepare('SELECT * FROM sessions WHERE id=?').get(id);
   if(old){if(old.creation_hash!==digest)throw new HostError('Identificador de criação já utilizado. Confira a lista de torneios.',409);return summary(old);}
   const ts=now();
   db.prepare("INSERT INTO sessions(id,transfer_id,kind,tournament_id,request,payload,state,created,updated,creation_hash) VALUES(?,?,?,?,?,?,'active',?,?,?)").run(id,p.transferId,p.kind,p.tournamentId,F.serialize(p),JSON.stringify(p.payload),ts,ts,digest);
   audit(id,0,'create','Organizador (Host)',null,JSON.stringify({name:t.name,format:t.format}));
   return summary(get(id));
  });
 }
 function sessionRows(){return db.prepare('SELECT * FROM sessions ORDER BY created,rowid').all();}
 function readCatalog(){const row=db.prepare('SELECT revision,data FROM host_catalog WHERE id=1').get();return {revision:row.revision,data:JSON.parse(row.data)};}
 function catalog(){const c=readCatalog();return {...Catalog.report(c.data,sessionRows()),revision:c.revision,sessions:sessionRows().map(s=>({id:s.id,kind:s.kind,name:competition(JSON.parse(s.payload),s.kind).name,state:s.state}))};}
 function backupStatus(){const c=readCatalog(),rows=db.prepare('SELECT id,revision FROM sessions ORDER BY id').all();return {hasData:!!(rows.length||c.data.registry.length||c.data.meetings.length),fingerprint:hash(JSON.stringify([c.revision,rows]))};}
 function catalogData(){const d=Catalog.aggregate(readCatalog().data,sessionRows());return B.parse(JSON.stringify(B.envelope(d)));}
 function backupPreview(raw,mode){const d=B.parse(raw),c=readCatalog(),rows=sessionRows(),plan=BackupImport.plan(d,c.data,rows,mode);return {token:BackupImport.token(raw,mode,c.revision,rows),mode,stats:plan.stats,items:plan.items,warnings:plan.warnings};}
 function receiptResult(r){const result=JSON.parse(r.result),deletedSessions=result.sessions.filter(id=>db.prepare('SELECT id FROM deleted_sessions WHERE id=?').get(id));return deletedSessions.length?{...result,deletedSessions,warnings:[...(result.warnings??[]),'Há torneios desta importação que foram excluídos posteriormente. Faça nova prévia se desejar importar cópias.']}:result;}
 function backupReceipt(id){if(!Catalog.uuid(id))throw new HostError('Identificador de importação inválido.');const r=db.prepare('SELECT result FROM backup_receipts WHERE id=?').get(id);return r?{committed:true,...receiptResult(r)}:{committed:false};}
 async function backupImport(raw,mode,token,id){
  if(!Catalog.uuid(id)||typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)||!['merge','copy'].includes(mode))throw new HostError('Confirmação de importação inválida.');
  const digest=hash(F.canonical([BackupImport.hash(raw),mode,token])),oldReceipt=()=>db.prepare('SELECT * FROM backup_receipts WHERE id=?').get(id);
  function replay(r){if(r.digest!==digest)throw new HostError('Identificador de importação já utilizado.',409);return {...receiptResult(r),replayed:true};}
  let old=oldReceipt();if(old)return replay(old);
  const d=B.parse(raw),c=readCatalog(),rows=sessionRows();
  if(token!==BackupImport.token(raw,mode,c.revision,rows))throw new HostError('O banco mudou desde a prévia. Confira os dados e faça uma nova prévia.',409);
  const plan=BackupImport.plan(d,c.data,rows,mode),packages=[];
  for(const item of plan.add){const t=item.t,kind=item.kind,p=await F.createRequest({events:kind==='individual'?[t]:[],teamEvents:kind==='team'?[t]:[],registry:plan.catalog.registry,meetings:[]},kind,t.id);packages.push({item,p,serialized:F.serialize(p)});}
  return tx(()=>{old=oldReceipt();if(old)return replay(old);const current=readCatalog();if(token!==BackupImport.token(raw,mode,current.revision,sessionRows()))throw new HostError('O banco mudou desde a prévia. Confira os dados e faça uma nova prévia.',409);
   const ts=now(),ids=[];
   for(const {item,p,serialized} of packages){
    db.prepare("INSERT INTO sessions(id,transfer_id,kind,tournament_id,request,payload,state,created,updated,creation_hash,backup_source_id) VALUES(?,?,?,?,?,?,'active',?,?,?,?)").run(item.id,p.transferId,p.kind,p.tournamentId,serialized,JSON.stringify(p.payload),ts,ts,hash('backup:'+id+':'+item.id),item.sourceId);
    audit(item.id,0,'backup-import','Organizador (Host)',null,JSON.stringify({name:item.t.name,source:item.sourceId,operationId:id}));ids.push(item.id);
   }
   if(F.canonical(plan.catalog)!==F.canonical(current.data))db.prepare('UPDATE host_catalog SET revision=revision+1,data=? WHERE id=1').run(JSON.stringify(plan.catalog));
   const result={operationId:id,stats:plan.stats,warnings:plan.warnings,sessions:ids};db.prepare('INSERT INTO backup_receipts VALUES(?,?,?)').run(id,digest,JSON.stringify(result));return {...result,replayed:false};
  });
 }
 function catalogCommand(input){return tx(()=>{const {revision,operationId,command}=input??{};if(!Catalog.uuid(operationId)||!Number.isSafeInteger(revision)||!command)throw new HostError('Operação de catálogo inválida.');const digest=hash(F.canonical([revision,command])),r=db.prepare('SELECT * FROM catalog_receipts WHERE id=?').get(operationId),c=readCatalog();
  if(r){if(r.digest!==digest)throw new HostError('Identificador de catálogo já usado.',409);return {...catalog(),operation:{id:operationId,replayed:true}};}
  if(c.revision!==revision)throw new HostError('Catálogo alterado. Atualize antes de salvar.',409);
  const next=Catalog.apply(c.data,command,sessionRows());db.prepare('UPDATE host_catalog SET revision=revision+1,data=? WHERE id=1').run(JSON.stringify(next));db.prepare('INSERT INTO catalog_receipts VALUES(?,?,?)').run(operationId,digest,revision+1);return {...catalog(),operation:{id:operationId,replayed:false}};
 });}
 function roster(s){
  const t=competition(JSON.parse(s.payload),s.kind);
  if(s.kind==='team')return {teamRankDetails:T.standings(t).map(p=>({name:p.name,position:p.position,mp:p.mp,bp:p.bp,wins:p.wins,draws:p.draws,losses:p.losses,bh:p.bh,byes:p.byes})),history:t.rounds.map(r=>{let table=0;return {no:r.no,complete:T.done(r),reviewed:false,warnings:[],matches:r.matches.map(m=>{const a=T.team(t,m.a),b=m.b?T.team(t,m.b):null,score=T.score(m);return {a:a.name,b:b?.name??null,aScore:score.a,bScore:score.b,mpA:score.mpA,mpB:score.mpB,complete:score.complete,games:m.boards.map(g=>({table:++table,white:(g.aWhite?a:b).members.find(p=>p.id===(g.aWhite?g.a:g.b))?.name,black:(g.aWhite?b:a).members.find(p=>p.id===(g.aWhite?g.b:g.a))?.name,result:g.result}))};})};}),teams:t.teams,settings:{format:t.format,boards:t.boards,limit:T.limit(t)},canEditTeams:s.state==='active'&&!t.rounds.length,canGenerate:t.teams.length>=2,canManual:s.state==='active'&&t.format==='swiss'&&!T.finished(t)&&t.teams.length>=2&&t.rounds.every(T.done),lineups:t.rounds.at(-1)?.matches??[]};
  return {rankDetails:E.standings(t).map((p,i)=>({id:p.id,position:i+1,name:p.name,points:p.points,elo:p.elo,club:p.club,values:E.tieOrder(t).map(k=>p[k]),wins:p.wins,draws:p.draws,losses:p.losses,byes:p.byes,delta:p.elo==null?null:p.delta,status:E.status(t,p)})),history:t.rounds.map(r=>{let table=0;return {no:r.no,stage:r.stage??null,warnings:r.warnings??[],reviewed:A.reviewed(t,r),complete:E.roundDone(r),games:r.games.map((g,i)=>({game:i,table:g.black?String(++table):'Folga',white:t.players.find(p=>p.id===g.white)?.name,black:t.players.find(p=>p.id===g.black)?.name??null,result:g.result,byePoints:g.byePoints??null,byeKind:g.byeKind??null,advance:g.advance?t.players.find(p=>p.id===g.advance)?.name:null}))};}),diagnostic:A.diagnose(t),players:t.players,awards:require('../../modules/players/categories').groups(t),exclusiveAwards:!!t.exclusiveAwards,awardReport:require('../../modules/players/categories').report(t).map(g=>({id:g.id,name:g.name,rows:g.rows.map(p=>({name:p.name,position:p.position,award:p.award,points:p.points,global:p.global,category:p.category,school:p.school,club:p.club,age:p.age,elo:p.elo,wins:p.wins,draws:p.draws,losses:p.losses,ties:E.tieOrder(t).map(k=>p[k]??'—'),status:E.knockout(t)?E.status(t,p):p.active===false?'Inativo':'Ativo'}))})),canEnroll:s.state==='active'&&N.canEnroll(t),canAvailability:s.state==='active'&&!E.fixed(t)&&N.canEnroll(t),canSetActive:s.state==='active'&&N.canSetActive(t),canManual:s.state==='active'&&!E.fixed(t)&&N.canEnroll(t)&&t.players.filter(p=>p.active!==false).length>=2,canReplacePairing:s.state==='active'&&!E.fixed(t)&&!!t.rounds.length&&!A.reviewed(t,t.rounds.at(-1))&&t.rounds.at(-1).games.every(g=>!g.black||!g.result),pairing:t.rounds.at(-1)?.games??[],byePoints:t.byePoints,canEditPlayers:s.state==='active'&&!t.rounds.length,settings:{format:E.format(t),limit:t.limit,auto:!!t.auto,firstWhite:t.firstWhite,byePoints:t.byePoints,k:t.k,tieOrder:E.tieOrder(t),tieModel:t.tieModel||'legacy',required:!!A.get(t).required,exchange:t.exchange??{},reportColumns:require('../../modules/players/categories').columns(t)},canGenerate:t.players.filter(p=>p.active!==false).length>=2};
 }
 function incidents(s){if(s.kind!=='individual')return {};const t=competition(JSON.parse(s.payload),s.kind);return {incidents:A.get(t).incidents,incidentRounds:t.rounds.map(r=>r.no)};}
 function commandDetail(s,cmd,updated){const p=projection(JSON.parse(s.payload),s.kind),next=projection(updated,s.kind);
  if(['manualPairing','availability','editBye'].includes(cmd.type))return JSON.stringify({round:next.round,game:cmd.game??null,reason:cmd.reason??null,participants:cmd.players?.length??null});
  if(cmd.type==='teamCorrection'){const old=competition(JSON.parse(s.payload),s.kind).rounds.find(r=>r.no===cmd.round)?.matches[cmd.game]?.boards[cmd.board];return JSON.stringify({round:cmd.round,game:cmd.game,board:cmd.board,before:old?.result,after:cmd.result});}
  if(cmd.type==='historicalResult'){const old=competition(JSON.parse(s.payload),s.kind).rounds.find(r=>r.no===cmd.round)?.games[cmd.game];return JSON.stringify({round:cmd.round,game:cmd.game,before:old?.result,after:cmd.result});}
  if(cmd.type==='linkRegistry'){const a=competition(JSON.parse(s.payload),s.kind).players.find(p=>p.id===cmd.id),b=competition(updated,s.kind).players.find(p=>p.id===cmd.id);return JSON.stringify({id:cmd.id,before:a?.registryId??null,after:b?.registryId??null});}
  if(cmd.type==='playerActive')return JSON.stringify({id:cmd.id,active:cmd.active});
  if(cmd.type==='editPlayer'){const a=competition(JSON.parse(s.payload),s.kind).players.find(p=>p.id===cmd.id),b=competition(updated,s.kind).players.find(p=>p.id===cmd.id);return JSON.stringify({id:cmd.id,before:a?.name,after:b?.name,fields:['name','elo','club','category','school','age'].filter(k=>a?.[k]!==b?.[k])});}
  if(cmd.type==='playerMetadata')return JSON.stringify({id:cmd.id,fields:cmd.player});
  if(['tournamentSettings','arbitrationSettings','exchangeSettings','reportSettings','undoRound','clearResult'].includes(cmd.type))return JSON.stringify({round:cmd.round??next.round,game:cmd.game??null,before:cmd.type==='clearResult'?p.games.find(g=>g.game===cmd.game)?.result:undefined,settings:cmd.settings??cmd.metadata??cmd.columns??cmd.required});
  if(teamCommands.includes(cmd.type))return JSON.stringify({id:cmd.id??null,round:cmd.round??null,game:cmd.game??null,name:cmd.team?.name??null});
  if(participantCommands.includes(cmd.type)){const before=competition(JSON.parse(s.payload),s.kind),after=competition(updated,s.kind);return JSON.stringify({countBefore:before.players.length,countAfter:after.players.length,id:cmd.id??null,name:after.players.find(p=>p.id===cmd.id)?.name??before.players.find(p=>p.id===cmd.id)?.name??null});}
  if(cmd.type==='incident'){const i=A.get(competition(updated,s.kind)).incidents.at(-1);return JSON.stringify({id:i.id,category:i.type,round:i.round,description:i.description});}
  if(cmd.type==='resolveIncident'){const i=A.get(competition(updated,s.kind)).incidents.find(i=>i.id===cmd.id);return JSON.stringify({id:i.id,round:i.round,status:i.status,resolution:i.resolution});}
  if(cmd.type==='result'||cmd.type==='advance'){const match=g=>g.game===cmd.game&&(s.kind==='individual'||g.board===cmd.board),g=p.games.find(match),n=next.games.find(match);return JSON.stringify({round:p.round,table:g?.table,before:cmd.type==='result'?g?.result:g?.advance,after:cmd.type==='result'?n?.result:n?.advance});}
  return JSON.stringify({round:cmd.type==='generate'?next.round:cmd.round??p.round,...(cmd.type==='reopen'?{reason:cmd.reason}:{})});
 }
 function auditFilters(id,{before=null,action='',query=''}={}){get(id);if(before!==null&&(!Number.isSafeInteger(before)||before<1)||typeof action!=='string'||action.length>80||typeof query!=='string'||query.length>200)throw new HostError('Filtro inválido.');
  const clauses=['session_id=?'],args=[id];if(before!==null){clauses.push('id<?');args.push(before);}if(action){clauses.push('action=?');args.push(action);}if(query.trim()){clauses.push("instr(lower(coalesce(actor,'')||' '||action||' '||coalesce(detail,'')||' '||coalesce(actor_id,'')),lower(?))>0");args.push(query.trim());}
  return {where:clauses.join(' AND '),args};
 }
 function auditHistory(id,options){const {where,args}=auditFilters(id,options);
  const rows=db.prepare('SELECT id,revision,at,action,actor,actor_id AS actorId,detail FROM audit WHERE '+where+' ORDER BY id DESC LIMIT 101').all(...args);const page=rows.slice(0,100);return {rows:page,nextBefore:rows.length>100?page.at(-1).id:null,actions:db.prepare('SELECT DISTINCT action FROM audit WHERE session_id=? ORDER BY action').all(id).map(x=>x.action)};
 }
 function auditCsv(id,options){const {where,args}=auditFilters(id,options);const rows=db.prepare('SELECT revision,at,actor,actor_id AS actorId,action,detail FROM audit WHERE '+where+' ORDER BY id DESC LIMIT 10001').all(...args);if(rows.length>10000)throw new HostError('Mais de 10 mil registros. Refine os filtros.');const csv=X.csv([['Revisão','Data/hora (UTC)','Responsável','ID do responsável','Ação','Detalhe'],...rows.map(r=>[r.revision,r.at,r.actor,r.actorId,r.action,r.detail])]);if(Buffer.byteLength(csv)>8*1024*1024)throw new HostError('CSV acima de 8 MiB. Refine os filtros.');return csv;}
 function command(id,revision,cmd,operationId){return tx(()=>{const s=get(id),r=receipt(s,'host',revision,cmd,operationId);if(r?.old)return finishReceipt(s,r,summary(s));checkCommand(s,revision,cmd);let effective=cmd;if(cmd.type==='linkRegistry'){if(s.kind!=='individual'||!s.creation_hash)throw new HostError('Vínculo disponível somente para competições do Gerenciador, não transferências com retorno.');if(cmd.registryId!==null&&typeof cmd.registryId!=='string')throw new HostError('Cadastro inválido.');const reg=cmd.registryId===null?null:readCatalog().data.registry.find(p=>p.id===cmd.registryId);if(cmd.registryId!==null&&(!reg||reg.archived))throw new HostError('Cadastro não encontrado ou arquivado.');effective={type:cmd.type,id:cmd.id,registryId:cmd.registryId,record:reg,confirm:cmd.confirm};}
 if(cmd.type==='enrollRegistry'){if(s.kind!=='individual'||!s.creation_hash)throw new HostError('Vínculos novos somente em torneios criados no Host.');const c=readCatalog(),reg=c.data.registry.find(p=>p.id===cmd.registryId);if(!reg||reg.archived)throw new HostError('Cadastro não encontrado ou arquivado.');const rating=R.summaries(Catalog.aggregate(c.data,sessionRows())).get(reg.id)?.rating;effective={type:cmd.type,record:reg,rating};}const updated=apply(JSON.parse(s.payload),s.kind,effective);db.prepare('UPDATE sessions SET payload=?,revision=revision+1,updated=? WHERE id=?').run(JSON.stringify(updated),now(),id);recordRevision(s,cmd);audit(id,s.revision+1,cmd.type,'Organizador (Host)',null,commandDetail(s,cmd,updated));return finishReceipt(s,r,summary(get(id)));});}
 function close(id,revision){return tx(()=>{const s=get(id);check(s,revision);db.prepare("UPDATE sessions SET state='closed',viewer_hash=NULL,viewer_code_hash=NULL,viewer_code_expires=NULL,viewer_generation=NULL,revision=revision+1,updated=? WHERE id=?").run(now(),id);db.prepare('UPDATE collaborators SET revoked=?,invite_hash=NULL,code_hash=NULL,token_hash=NULL WHERE session_id=? AND revoked IS NULL').run(now(),id);db.prepare('DELETE FROM viewer_access WHERE session_id=?').run(id);audit(id,revision+1,'close');return summary(get(id));});}
 function remove(id,revision,confirmation){return tx(()=>{const s=get(id);if(!Number.isSafeInteger(revision)||s.revision!==revision)throw new HostError('Revisão desatualizada. Atualize antes de excluir.',409);if(confirmation!=='EXCLUIR')throw new HostError('Digite EXCLUIR para confirmar.');const c=readCatalog();if(c.data.meetings.some(m=>m.refs.some(r=>r.id===id)))throw new HostError('Torneio vinculado a um evento. Retire o vínculo em Eventos antes de excluir.',409);if(s.state==='active'&&(s.viewer_hash||db.prepare('SELECT id FROM collaborators WHERE session_id=? AND revoked IS NULL').get(id)))throw new HostError('Encerre a sessão colaborativa antes de excluir.',409);db.prepare('INSERT INTO deleted_sessions(id,transfer_id) VALUES(?,?)').run(id,s.transfer_id);for(const table of ['viewer_access','collaborators','game_revisions','operation_receipts','audit'])db.prepare('DELETE FROM '+table+' WHERE session_id=?').run(id);db.prepare('DELETE FROM sessions WHERE id=?').run(id);db.prepare('UPDATE host_catalog SET revision=revision+1 WHERE id=1').run();pending?.add(id);return {id,deleted:true};});}
 function archive(id,revision,archived){return tx(()=>{const s=get(id);if(typeof archived!=='boolean'||!Number.isSafeInteger(revision))throw new HostError('Estado ou revisão inválida.');if(s.revision!==revision)throw new HostError('Revisão desatualizada.',409);if(s.state!=='closed')throw new HostError('Encerre a sessão antes de arquivar.',409);if(Boolean(s.archived_at)===archived)return summary(s);db.prepare('UPDATE sessions SET archived_at=?,revision=revision+1,updated=? WHERE id=?').run(archived?now():null,now(),id);audit(id,revision+1,archived?'archive':'unarchive');return summary(get(id));});}
 async function exportReturn(id){const s=get(id);if(s.creation_hash)throw new HostError('Torneio criado no Host. Exporte o backup JSON para importar no modo Local.',409);if(s.state!=='closed')throw new HostError('Encerre a sessão antes de exportar o retorno.',409);return F.serialize(await F.createReturn(F.parse(s.request),JSON.parse(s.payload)));}
 function exportData(id,format){const s=get(id);if(!['backup','standings','rounds','cross'].includes(format))throw new HostError('Exportação inválida.');return X[format](JSON.parse(s.payload),s.kind);}
 function viewer(id,revision,enabled){return tx(()=>{const s=get(id);check(s,revision);
  const token=enabled?randomBytes(24).toString('base64url'):null;let code=null,codeExpires=null,generation=null;
  if(enabled){do{code='CK-V-'+newCode().slice(3);}while(db.prepare('SELECT 1 FROM sessions WHERE viewer_code_hash=?').get(viewerCodeHash(viewerCode(code))));codeExpires=deadline(2);generation=randomUUID();}
  db.prepare('UPDATE sessions SET viewer_hash=?,viewer_code_hash=?,viewer_code_expires=?,viewer_generation=?,revision=revision+1,updated=? WHERE id=?').run(token?hash(token):null,code?viewerCodeHash(viewerCode(code)):null,codeExpires,generation,now(),id);
  db.prepare('DELETE FROM viewer_access WHERE session_id=?').run(id);audit(id,revision+1,enabled?'viewer-enable':'viewer-revoke');return {token,code,codeExpires,generation,session:summary(get(id))};});}
 function viewerJoin(code){return tx(()=>{const normalized=viewerCode(code);if(!normalized)throw new HostError('Código de visualização inválido ou expirado.',403);
  const s=db.prepare("SELECT * FROM sessions WHERE viewer_code_hash=? AND viewer_code_expires>? AND state='active' AND viewer_hash IS NOT NULL").get(viewerCodeHash(normalized),now());if(!s)throw new HostError('Código de visualização inválido ou expirado.',403);
  db.prepare('DELETE FROM viewer_access WHERE expires<=?').run(now());
  if(db.prepare('SELECT COUNT(*) AS n FROM viewer_access WHERE session_id=?').get(s.id).n>=512)throw new HostError('Limite de acessos por código. Solicite o link ao organizador.',429);
  const token=secret(),expires=deadline(24);db.prepare('INSERT INTO viewer_access VALUES(?,?,?)').run(hash(token),s.id,expires);return {token,expires};});}
 function viewerSession(token){if(typeof token!=='string'||!(/^[A-Za-z0-9_-]{32}$/.test(token)||tokenPattern.test(token)))throw new HostError('Chave inválida ou revogada.',403);
  const s=token.length===32?db.prepare("SELECT * FROM sessions WHERE viewer_hash=? AND state='active'").get(hash(token)):db.prepare("SELECT s.* FROM sessions s JOIN viewer_access a ON s.id=a.session_id WHERE a.token_hash=? AND a.expires>? AND s.state='active' AND s.viewer_hash IS NOT NULL").get(hash(token),now());
  if(!s)throw new HostError('Chave inválida ou revogada.',403);return s;}
 function view(token){const s=viewerSession(token);const p=projection(JSON.parse(s.payload),s.kind);p.games.forEach(g=>{delete g.advanceChoices;});return {revision:s.revision,...p};}
 function members(id){get(id);return db.prepare('SELECT id,name,first_table AS firstTable,last_table AS lastTable,created,invite_expires AS inviteExpires,joined,access_expires AS accessExpires,revoked,permissions,code_expires AS codeExpires FROM collaborators WHERE session_id=? ORDER BY created DESC').all(id).map(c=>({...c,permissions:JSON.parse(c.permissions),status:c.revoked?'revoked':(c.joined?c.accessExpires:c.inviteExpires)<=now()?'expired':c.joined?'joined':'pending'}));}
 function invite(id,revision,firstTable=null,lastTable=null,permissions=P.DEFAULT){return tx(()=>{const s=get(id);check(s,revision);
  const perms=P.scope(firstTable,lastTable,permissions,s.kind);
  if(db.prepare('SELECT COUNT(*) AS n FROM collaborators WHERE session_id=?').get(id).n>=256)throw new HostError('Limite de 256 convites por sessão.',409);
  const cid=randomUUID(),token=secret(),expires=deadline(2);
  const codeExpires=deadline(.25);
  db.prepare('UPDATE collaborators SET code_hash=NULL WHERE code_expires<=? AND code_hash IS NOT NULL').run(now());
  let code,digest;do{code=newCode();digest=codeHash(normalizeCode(code));}while(db.prepare('SELECT id FROM collaborators WHERE code_hash=?').get(digest));
  db.prepare('INSERT INTO collaborators(id,session_id,invite_hash,first_table,last_table,created,invite_expires,permissions,code_hash,code_expires) VALUES(?,?,?,?,?,?,?,?,?,?)').run(cid,id,hash(token),firstTable,lastTable,now(),expires,JSON.stringify(perms),digest,codeExpires);
  db.prepare('UPDATE sessions SET revision=revision+1,updated=? WHERE id=?').run(now(),id);audit(id,revision+1,'invite-create','Organizador (Host)',null,JSON.stringify({id:cid,firstTable,lastTable,permissions:perms}));
  return {token,code,codeExpires,id:cid,expires,session:summary(get(id))};});}
 function join(token,name){const code=normalizeCode(token);if(!code&&(typeof token!=='string'||!tokenPattern.test(token)))throw new HostError('Convite inválido, utilizado, expirado ou revogado.',403);
  if(typeof name!=='string'||!name.trim()||name.trim().length>60||/[\u0000-\u001f\u007f-\u009f]/u.test(name))throw new HostError('Informe um nome ou apelido de até 60 caracteres.');
  return tx(()=>{const c=code?db.prepare('SELECT * FROM collaborators WHERE code_hash=? AND joined IS NULL AND revoked IS NULL AND invite_expires>? AND code_expires>?').get(codeHash(code),now(),now()):db.prepare('SELECT * FROM collaborators WHERE invite_hash=? AND joined IS NULL AND revoked IS NULL AND invite_expires>?').get(hash(token),now());
   if(!c)throw new HostError('Convite inválido, utilizado, expirado ou revogado.',403);const s=get(c.session_id);if(s.state!=='active')throw new HostError('Sessão encerrada.',403);
   const access=secret(),ts=now(),expires=deadline(24);name=name.trim();
   db.prepare('UPDATE collaborators SET invite_hash=NULL,code_hash=NULL,token_hash=?,name=?,joined=?,access_expires=? WHERE id=?').run(hash(access),name,ts,expires,c.id);
   audit(s.id,s.revision,'arbiter-join',name,c.id);return {token:access,expires,id:c.id,name};});}
 function authenticated(token){if(typeof token!=='string'||!tokenPattern.test(token))throw new HostError('Acesso inválido, expirado ou revogado.',403);
  const c=db.prepare('SELECT * FROM collaborators WHERE token_hash=? AND revoked IS NULL AND access_expires>?').get(hash(token),now());if(!c)throw new HostError('Acesso inválido, expirado ou revogado.',403);
  const s=get(c.session_id);if(s.state!=='active')throw new HostError('Sessão encerrada.',403);return {c,s};}
 const allowedTable=(c,g)=>!!g?.black&&Number.isSafeInteger(Number(g.table))&&(c.first_table===null||Number(g.table)>=c.first_table&&Number(g.table)<=c.last_table);
 function arbiterView(token){const {c,s}=authenticated(token),p=editableProjection(s),permissions=P.read(c,s.kind);p.games=p.games.filter(g=>allowedTable(c,g)).map(g=>{if(!permissions.includes('advance'))delete g.advanceChoices;return g;});return {revision:s.revision,...p,...(permissions.some(k=>['incident','resolveIncident'].includes(k))?incidents(s):{}),member:{id:c.id,name:c.name,firstTable:c.first_table,lastTable:c.last_table,expires:c.access_expires,permissions}};}
 function arbiterCommand(token,revision,cmd,operationId){return tx(()=>{const {c,s}=authenticated(token),r=receipt(s,'arbiter:'+c.id,revision,cmd,operationId);if(r?.old)return finishReceipt(s,r,arbiterView(token));checkCommand(s,revision,cmd);
  const perms=P.read(c,s.kind),has=p=>perms.includes(p),deny=()=>{throw new HostError('Operação não autorizada pelas permissões do árbitro (por padrão, somente resultados pendentes).',403);};
  const p=projection(JSON.parse(s.payload),s.kind);let clean,detail;
  if(!cmd||!['result','advance','review','reopen','generate','incident','resolveIncident'].includes(cmd.type))deny();
  if(cmd.type==='result'||cmd.type==='advance'){
   if(cmd.type==='result'&&!has('result')&&!has('correct')||cmd.type==='advance'&&!has('advance'))deny();
   if(!Number.isSafeInteger(cmd.game)||cmd.game<0||(s.kind==='team'?(!Number.isSafeInteger(cmd.board)||cmd.board<0):cmd.board!==undefined))throw new HostError('Mesa ou tabuleiro inválido.');
   const g=p.games.find(g=>g.game===cmd.game&&(s.kind==='individual'||g.board===cmd.board));
   if(cmd.round!==p.round||!allowedTable(c,g))throw new HostError('Mesa ou rodada não autorizada.',403);
   if(p.reviewed)throw new HostError('Rodada conferida e protegida. Reabra a conferência antes de alterar.',409);
   if(cmd.type==='result'){
    if(g.result&&!has('correct'))throw new HostError('Resultado já registrado; solicite correção ao organizador.',409);
    if(!g.result&&!has('result')||cmd.confirm===true&&!has('correct'))deny();
    if(g.result&&cmd.confirm!==true)throw new HostError('Confirme a correção do resultado.',409);
    clean={type:'result',round:cmd.round,game:cmd.game,board:cmd.board,result:cmd.result,confirm:!!g.result};
    detail=`Rodada ${p.round} · Mesa ${g.table} · ${g.result??'Pendente'} → ${clean.result}`;
   }else{
    if(s.kind!=='individual'||g.advance&&!has('correct')||cmd.confirm===true&&!has('correct'))deny();
    if(g.advance&&cmd.confirm!==true)throw new HostError('Confirme a correção do avanço.',409);
    clean={type:'advance',round:cmd.round,game:cmd.game,advance:cmd.advance,confirm:!!g.advance};detail=`Rodada ${p.round} · Mesa ${g.table} · avanço: ${g.advanceChoices?.find(x=>x.id===cmd.advance)?.name??'inválido'}`;
   }
  }else if(['incident','resolveIncident'].includes(cmd.type)){
   if(c.first_table!==null||s.kind!=='individual'||!has(cmd.type))deny();
   clean=cmd.type==='incident'?{type:cmd.type,category:cmd.category,round:cmd.round,description:cmd.description}:{type:cmd.type,id:cmd.id,resolution:cmd.resolution,reopen:cmd.reopen};
  }else{
   if(c.first_table!==null||!has(cmd.type))deny();
   if(cmd.type!=='generate'&&(s.kind!=='individual'||cmd.round!==p.round))deny();
   clean={type:cmd.type,round:cmd.round,reason:cmd.reason};detail=cmd.type==='reopen'?`Rodada ${p.round} · Motivo: ${cmd.reason}`:`Rodada ${p.round}`;
  }
  const actor=`${c.name} (Árbitro ${c.id.slice(0,8)})`;
  const updated=apply(JSON.parse(s.payload),s.kind,clean,actor);
  db.prepare('UPDATE sessions SET payload=?,revision=revision+1,updated=? WHERE id=?').run(JSON.stringify(updated),now(),s.id);
  recordRevision(s,clean);audit(s.id,s.revision+1,'arbiter-'+cmd.type,c.name,c.id,detail??commandDetail(s,clean,updated));return finishReceipt(s,r,arbiterView(token));});}
 function updateMember(id,revision,memberId,firstTable,lastTable,permissions){return tx(()=>{const s=get(id);check(s,revision);const c=db.prepare('SELECT * FROM collaborators WHERE id=? AND session_id=? AND revoked IS NULL').get(memberId,id);if(!c)throw new HostError('Convite ou colaborador não encontrado.',404);
  if((c.joined?c.access_expires:c.invite_expires)<=now())throw new HostError('Acesso expirado. Crie um novo convite.',409);
  const perms=P.scope(firstTable,lastTable,permissions,s.kind),previous={firstTable:c.first_table,lastTable:c.last_table,permissions:P.read(c,s.kind)};
  db.prepare('UPDATE collaborators SET first_table=?,last_table=?,permissions=? WHERE id=?').run(firstTable,lastTable,JSON.stringify(perms),memberId);
  db.prepare('UPDATE sessions SET revision=revision+1,updated=? WHERE id=?').run(now(),id);audit(id,revision+1,'member-update','Organizador (Host)',null,JSON.stringify({id:memberId,previous,next:{firstTable,lastTable,permissions:perms}}));return summary(get(id));});}
 function revoke(id,revision,memberId){return tx(()=>{const s=get(id);check(s,revision);const c=db.prepare('SELECT * FROM collaborators WHERE id=? AND session_id=? AND revoked IS NULL').get(memberId,id);if(!c)throw new HostError('Convite ou colaborador não encontrado.',404);
  db.prepare('UPDATE collaborators SET revoked=?,invite_hash=NULL,code_hash=NULL,token_hash=NULL WHERE id=?').run(now(),memberId);
  db.prepare('UPDATE sessions SET revision=revision+1,updated=? WHERE id=?').run(now(),id);audit(id,revision+1,'invite-revoke','Organizador (Host)',null,memberId);return summary(get(id));});}
 function eventSession(role,token){
  if(typeof token!=='string')throw new HostError('Acesso inválido, expirado ou revogado.',403);
  let row;if(role==='viewer'){
   if(/^[A-Za-z0-9_-]{32}$/.test(token))row=db.prepare("SELECT id FROM sessions WHERE viewer_hash=? AND state='active'").get(hash(token));
   else if(tokenPattern.test(token))row=db.prepare("SELECT s.id FROM sessions s JOIN viewer_access a ON s.id=a.session_id WHERE a.token_hash=? AND a.expires>? AND s.state='active' AND s.viewer_hash IS NOT NULL").get(hash(token),now());
  }else if(role==='arbiter'&&tokenPattern.test(token))row=db.prepare("SELECT s.id FROM sessions s JOIN collaborators c ON s.id=c.session_id WHERE c.token_hash=? AND c.revoked IS NULL AND c.access_expires>? AND s.state='active'").get(hash(token),now());
  if(!row)throw new HostError('Acesso inválido, expirado ou revogado.',403);return row.id;
 }
 return {subscribe,eventSession,backupPreview,backupImport,backupReceipt,catalog,catalogData,backupStatus,catalogCommand,createNative,importRequest,command,close,archive,remove,auditHistory,auditCsv,exportReturn,exportData,viewer,viewerJoin,view,invite,join,arbiterView,arbiterCommand,updateMember,revoke,get:id=>({...summary(get(id)),...roster(get(id)),...incidents(get(id)),members:members(id),audit:db.prepare('SELECT revision,at,action,actor,actor_id AS actorId,detail FROM audit WHERE session_id=? ORDER BY id DESC LIMIT 100').all(id)}),list:()=>db.prepare('SELECT * FROM sessions ORDER BY created DESC').all().map(summary),stop:()=>{if(stopped)return;stopped=true;listeners.clear();db.close();}};
 }catch(e){db.close();throw e;}
}
module.exports={openStore,HostError};
