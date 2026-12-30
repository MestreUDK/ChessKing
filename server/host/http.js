'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {randomBytes,timingSafeEqual}=require('node:crypto');
const {HostError}=require('./database');
const {B}=require('./core');
const {matrix}=require('./qr');
const {createEvents}=require('./events');
const {createDownloads,MAX_BODY}=require('./downloads');
const root=path.join(__dirname,'frontend');
const project=path.resolve(__dirname,'../..');
const localRoots=new Set(['index.html','live.html','live-display.html','display.html','documents.html','statistics.html','manifest.webmanifest','sw.js']);
const localTypes={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
const localPolicy="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
const livePolicy=localPolicy.replace("connect-src 'self'","connect-src 'self' https://*.supabase.co wss://*.supabase.co");
function serveLocal(res,p,prefix='/local/'){
 const rel=p.slice(prefix.length)||'index.html',type=localTypes[path.extname(rel)];
 if(prefix==='/live/'&&localRoots.has(rel)&&!['live.html','live-display.html','documents.html','statistics.html'].includes(rel))return false;
 if(prefix==='/reports/'&&localRoots.has(rel)&&!['documents.html','statistics.html','display.html'].includes(rel))return false;
 if(!type||!(localRoots.has(rel)||/^(core|modules|assets)\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+$/.test(rel)))return false;
 const target=path.join(project,rel);
 if(!fs.existsSync(target)||!fs.statSync(target).isFile())return false;
 send(res,200,fs.readFileSync(target),type,{'Content-Security-Policy':prefix==='/live/'?livePolicy:localPolicy});return true;
}
function ips(){
 // Em ambientes restritos, preserve o loopback sem autorizar endereços desconhecidos.
 let interfaces;
 try { interfaces=os.networkInterfaces(); }
 catch (error) {
  if (error.code==='ERR_SYSTEM_ERROR'||error.code==='EPERM'||error.code==='EACCES') return [];
  throw error;
 }
 return Object.values(interfaces).flat().filter(x=>x&&x.family==='IPv4'&&!x.internal).map(x=>x.address);
}
const staticFiles={'/import-sources.js':['import-sources.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/tournaments.js':['tournaments.js','text/javascript; charset=utf-8'],'/advanced.js':['advanced.js','text/javascript; charset=utf-8'],'/viewer.js':['viewer.js','text/javascript; charset=utf-8'],'/common.js':['common.js','text/javascript; charset=utf-8'],'/arbiter.js':['arbiter.js','text/javascript; charset=utf-8']};
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
function send(res,status,body,type='application/json; charset=utf-8',extra={}){res.writeHead(status,{...headers,'Content-Type':type,...extra});res.end(type.startsWith('application/json')&&typeof body!=='string'?JSON.stringify(body):body);}
function file(res,name,type){send(res,200,fs.readFileSync(path.join(root,name)),type);}
async function body(req,limit=65536){if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw new HostError('Content-Type deve ser application/json.',415);if(Number(req.headers['content-length'])>limit){req.resume();throw new HostError('Arquivo acima do limite.',413);}const chunks=[];let size=0;for await(const c of req){size+=c.length;if(size>limit){req.resume();throw new HostError('Arquivo acima do limite.',413);}chunks.push(c);}return Buffer.concat(chunks).toString('utf8');}
async function json(req){try{const o=JSON.parse(await body(req));if(!o||typeof o!=='object'||Array.isArray(o))throw Error();return o;}catch(e){if(e instanceof HostError)throw e;throw new HostError('JSON inválido.');}}
function createServer(store,{admin=true,lanPort=null,lanAddress=null,adminSecret=null,eventOptions={}}={}){
 if(adminSecret!==null&&(!admin||typeof adminSecret!=='string'||!/^[a-f0-9]{64}$/.test(adminSecret)))throw Error('Credencial administrativa inválida.');
 const downloads=createDownloads();
 const lanIps=()=>lanAddress?[lanAddress]:ips();
 const authorized=req=>{
  const values=String(req.headers.cookie||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('ck_mobile_admin='));
  if(values.length!==1)return false;
  const token=values[0].slice('ck_mobile_admin='.length);
  return /^[a-f0-9]{64}$/.test(token)&&timingSafeEqual(Buffer.from(token),Buffer.from(adminSecret));
 };
 const csrf=randomBytes(32).toString('base64url');
 const events=createEvents(store,eventOptions);
 // Per-address fixed windows; bounded memory even on an untrusted LAN.
 const limits=new Map();
 function limit(req,kind,max,global=false){const now=Date.now(),key=kind+':'+(global?'all':req.socket.remoteAddress);let v=limits.get(key);
  if(!v||now>=v.until){if(limits.size>=2048){for(const [k,x] of limits)if(now>=x.until)limits.delete(k);if(limits.size>=2048&&!limits.has(key))throw new HostError('Servidor ocupado. Tente novamente.',429);}v={count:0,until:now+60000};limits.set(key,v);}
  if(v.count>=max)throw new HostError('Muitas tentativas. Tente novamente em um minuto.',429);v.count++;}
 const bearer=req=>{const value=req.headers.authorization;return typeof value==='string'&&/^Bearer [A-Za-z0-9_-]{32,43}$/.test(value)?value.slice(7):'';};
 function protectedRead(req,fn){const key='auth:'+req.socket.remoteAddress,v=limits.get(key);if(v&&Date.now()<v.until&&v.count>=20)throw new HostError('Muitas tentativas. Tente novamente em um minuto.',429);try{return fn();}catch(e){if(e.status===403)limit(req,'auth',20);throw e;}}
 const server=http.createServer({maxHeaderSize:8192,connectionsCheckingInterval:1000},async(req,res)=>{try{
  for(const k of ['host','origin','authorization','x-chessking-csrf','x-chessking-role'])if((req.headersDistinct[k]||[]).length>1)throw new HostError('Cabeçalho de segurança duplicado.',400);
  if(!req.url?.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\')||/[\x00-\x20\x7f]/.test(req.url))throw new HostError('Endereço de requisição inválido.',400);
  const port=server.address().port,host=req.headers.host,allowed=admin?[`127.0.0.1:${port}`]:[...lanIps(),'127.0.0.1'].filter(Boolean).map(i=>`${i}:${port}`);
  if(!allowed.includes(host))throw new HostError('Endereço não autorizado.',403);
  if(admin&&req.socket.remoteAddress!=='127.0.0.1')throw new HostError('Painel somente no computador do Host.',403);
  if(adminSecret!==null&&!authorized(req))throw new HostError('Painel administrativo privado.',403);
  const u=new URL(req.url,'http://'+host),p=u.pathname,method=req.method;
  if(req.headers.origin&&req.headers.origin!==`http://${host}`)throw new HostError('Origem não autorizada.',403);
  if(req.headers['sec-fetch-site']==='cross-site'&&!(method==='GET'&&p==='/'&&admin&&!req.headers.origin&&req.headers['sec-fetch-mode']==='navigate'&&req.headers['sec-fetch-dest']==='document'))throw new HostError('Origem não autorizada.',403);
  if(method==='GET'&&p==='/')return file(res,admin?'index.html':'viewer.html','text/html; charset=utf-8');
  if(method==='GET'&&p==='/display'&&!admin)return file(res,'viewer.html','text/html; charset=utf-8');
  if(method==='GET'&&p==='/arbiter'&&!admin)return file(res,'arbiter.html','text/html; charset=utf-8');
  if(method==='GET'&&admin&&p==='/local')return send(res,302,'','text/plain',{Location:'/local/'});
  if(method==='GET'&&admin&&p.startsWith('/local/')&&serveLocal(res,p))return;
  if(method==='GET'&&admin&&p==='/live/')return send(res,302,'','text/plain',{Location:'/live/live.html'});
  if(method==='GET'&&admin&&p.startsWith('/live/')&&serveLocal(res,p,'/live/'))return;
  if(method==='GET'&&admin&&p==='/reports/index.html')return send(res,302,'','text/plain',{Location:'/'});
  if(method==='GET'&&admin&&p.startsWith('/reports/')&&serveLocal(res,p,'/reports/'))return;
  if(method==='GET'&&admin&&p==='/host-core/engine.js')return send(res,200,fs.readFileSync(path.join(project,'core/engine.js')),'text/javascript; charset=utf-8');
  if(method==='GET'&&admin&&p==='/host-core/tournament.js')return send(res,200,fs.readFileSync(path.join(project,'core/tournament.js')),'text/javascript; charset=utf-8');
  if(method==='GET'&&p==='/print.css')return send(res,200,fs.readFileSync(path.join(project,'assets/css/print.css')),'text/css; charset=utf-8');
  if(method==='GET'&&p==='/theme.css')return send(res,200,fs.readFileSync(path.join(project,'assets/css/theme.css')),'text/css; charset=utf-8');
  if(method==='GET'&&p==='/manager-round.js')return send(res,200,fs.readFileSync(path.join(project,'modules/connectivity/manager-round.js')),'text/javascript; charset=utf-8');
  if(method==='GET'&&p==='/manager-round.css')return send(res,200,fs.readFileSync(path.join(project,'assets/css/manager-round.css')),'text/css; charset=utf-8');
  if(method==='GET'&&p==='/providers.js')return send(res,200,fs.readFileSync(path.join(__dirname,'../../modules/connectivity/providers.js')),'text/javascript; charset=utf-8');
  if(method==='GET'&&Object.hasOwn(staticFiles,p)&&(!admin?!['/app.js','/tournaments.js','/advanced.js','/import-sources.js'].includes(p):!['/viewer.js','/arbiter.js'].includes(p)))return file(res,...staticFiles[p]);
  if(method==='GET'&&p==='/api/v1/health')return send(res,200,{service:'ChessKing Host',version:require('../../package.json').version,core:require('../../package.json').version,host:'0.4.3-dev',mode:admin?'admin':'viewer',...(adminSecret!==null?{mobile:true}:{})});
  if(method==='GET'&&p==='/api/v1/events'){
   if(u.search)throw new HostError('Não envie credenciais na URL.',400);
   let id=null,authorize=null;
   if(admin){if(req.headers['x-chessking-csrf']!==csrf)throw new HostError('Credencial inválida.',403);}
   else{const role=req.headers['x-chessking-role'],token=bearer(req);if(!['viewer','arbiter'].includes(role))throw new HostError('Papel inválido.',403);authorize=()=>store.eventSession(role,token);id=protectedRead(req,authorize);}
   if(!events.connect(req,res,{id,authorize,headers}))throw new HostError('Limite de conexões em tempo real. Use a consulta periódica.',429);return;
  }
  if(!admin){
   if(method==='GET'&&p==='/api/v1/view')return send(res,200,protectedRead(req,()=>store.view(bearer(req))));
   if(method==='POST'&&p==='/api/v1/view/join'){if(req.headers.origin!==`http://${host}`)throw new HostError('Origem não autorizada.',403);limit(req,'viewer-join',20);limit(req,'viewer-short-join',120,true);const b=await json(req);return send(res,201,protectedRead(req,()=>store.viewerJoin(b.code)));}
   if(method==='GET'&&p==='/api/v1/arbiter')return send(res,200,protectedRead(req,()=>store.arbiterView(bearer(req))));
   if(method==='POST'&&['/api/v1/join','/api/v1/arbiter/command'].includes(p)){
    if(req.headers.origin!==`http://${host}`)throw new HostError('Origem não autorizada.',403);
    if(p==='/api/v1/join'){limit(req,'join',10);const b=await json(req);if(typeof b.token==='string'&&/^CK-/i.test(b.token.trim()))limit(req,'short-join',30,true);return send(res,201,store.join(b.token,b.name));}
    limit(req,'command',120);protectedRead(req,()=>store.eventSession('arbiter',bearer(req)));const b=await json(req);return send(res,200,protectedRead(req,()=>store.arbiterCommand(bearer(req),b.revision,b.command,b.operationId)));}
   throw new HostError('Acesso não autorizado nesta porta.',403);}

  if(method==='GET'&&p==='/api/v1/config')return send(res,200,{csrf,lanEnabled:!!lanPort,lan:lanPort?lanIps().map(ip=>`http://${ip}:${lanPort}`):[],...(adminSecret!==null?{mobile:true}:{})});
  // Read-only catalogue metadata for the shared navigation. Keep payloads and
  // administrative details out of the Live page's local listing.
  if(method==='GET'&&p==='/api/v1/catalog/entries')return send(res,200,store.list().map(({id,name,kind,state,archivedAt,finished,round})=>({id,name,kind,state,archivedAt,finished,round,network:!!lanPort&&state==='active'&&!archivedAt})));
  if(method==='GET'&&p==='/api/v1/catalog')return send(res,200,store.catalog());
  if(method==='GET'&&p==='/api/v1/catalog/backup-status')return send(res,200,store.backupStatus());
  if(method==='GET'&&p==='/api/v1/catalog/data')return send(res,200,store.catalogData());
  if(method==='GET'&&p==='/api/v1/catalog/meeting-backup'){const d=store.catalogData(),g=d.meetings?.find(x=>x.id===u.searchParams.get('event'));if(!g)throw new HostError('Evento não encontrado.',404);const data=B.meetingEnvelope(d,g);B.parse(JSON.stringify(data));return send(res,200,data,'application/json; charset=utf-8',{'Content-Disposition':'attachment; filename="ChessKing-evento-backup.json"'});}
  if(method==='GET'&&p==='/api/v1/catalog/backup')return send(res,200,store.catalogData(),'application/json; charset=utf-8',{'Content-Disposition':'attachment; filename="ChessKing-Host-competicoes.json"'});
  if(method==='GET'&&p==='/api/v1/sessions')return send(res,200,store.list());
  if(method==='POST'&&(req.headers['x-chessking-csrf']!==csrf||req.headers.origin!==`http://${host}`))throw new HostError('Credencial de operação ou origem inválida.',403);
  if(method==='POST'&&p==='/api/v1/exports'){let input;try{input=JSON.parse(await body(req,Math.ceil(MAX_BODY)));}catch(e){if(e instanceof HostError)throw e;throw new HostError('Exportação inválida.');}return send(res,201,{path:'/api/v1/exports/'+downloads.put(input)});}
  const exportMatch=p.match(/^\/api\/v1\/exports\/([a-f0-9]{48})$/);
  if(method==='GET'&&exportMatch){const item=downloads.take(exportMatch[1],req.headers['x-chessking-export-consume']==='1');if(!item)throw new HostError('Exportação expirada ou já baixada. Gere novamente.',404);return send(res,200,item.data,item.mime,{'Content-Disposition':'attachment; filename="'+item.name+'"','Content-Security-Policy':"sandbox; default-src 'none'"});}
  if(method==='GET'&&p==='/api/v1/catalog/backup-receipt')return send(res,200,store.backupReceipt(u.searchParams.get('operation')));
  if(method==='POST'&&p==='/api/v1/catalog/backup-preview')return send(res,200,store.backupPreview(await body(req,B.MAX_BYTES),u.searchParams.get('mode')));
  if(method==='POST'&&p==='/api/v1/catalog/backup-import')return send(res,200,await store.backupImport(await body(req,B.MAX_BYTES),u.searchParams.get('mode'),u.searchParams.get('preview'),u.searchParams.get('operation')));
  if(method==='POST'&&p==='/api/v1/catalog/command')return send(res,200,store.catalogCommand(await json(req)));
  if(method==='POST'&&p==='/api/v1/sessions/create')return send(res,201,await store.createNative(await json(req)));
  if(method==='POST'&&p==='/api/v1/sessions')return send(res,201,await store.importRequest(await body(req,B.MAX_BYTES)));
  const m=p.match(/^\/api\/v1\/sessions\/([0-9a-f-]{36})(?:\/(command|close|return|backup|standings|rounds|cross|viewer|invite|revoke|member|audit|audit-csv|archive|delete))?$/);
  if(m){const [,id,action]=m;if(method==='GET'&&!action)return send(res,200,store.get(id));if(method==='GET'&&action==='audit-csv')return send(res,200,store.auditCsv(id,{action:u.searchParams.get('action')??'',query:u.searchParams.get('q')??''}),'text/csv; charset=utf-8',{'Content-Disposition':'attachment; filename="chessking-auditoria.csv"'});if(method==='GET'&&action==='audit')return send(res,200,store.auditHistory(id,{before:u.searchParams.has('before')?Number(u.searchParams.get('before')):null,action:u.searchParams.get('action')??'',query:u.searchParams.get('q')??''}));if(method==='GET'&&['backup','standings','rounds','cross'].includes(action)){const ext=action==='backup'?'json':'csv',label={backup:'backup',standings:'classificacao',rounds:'rodadas',cross:'tabela-cruzada'}[action];return send(res,200,store.exportData(id,action),ext==='json'?'application/json; charset=utf-8':'text/csv; charset=utf-8',{'Content-Disposition':`attachment; filename="chessking-${id}-${label}.${ext}"`});}if(method==='GET'&&action==='return')return send(res,200,await store.exportReturn(id),'application/json; charset=utf-8',{'Content-Disposition':`attachment; filename="chessking-${id}-retorno.json"`});if(method==='POST'){const b=await json(req);if(action==='command')return send(res,200,store.command(id,b.revision,b.command??{},b.operationId));if(action==='delete')return send(res,200,store.remove(id,b.revision,b.confirmation));if(action==='archive')return send(res,200,store.archive(id,b.revision,b.archived));if(action==='close')return send(res,200,store.close(id,b.revision));if(action==='member')return send(res,200,store.updateMember(id,b.revision,b.memberId??'',b.firstTable,b.lastTable,b.permissions));if(action==='invite'||action==='revoke'){if(action==='invite'&&!lanPort)throw new HostError('Inicie em modo rede para criar convites.');if(action==='revoke')return send(res,200,store.revoke(id,b.revision,b.memberId??''));const invite=store.invite(id,b.revision,b.firstTable??null,b.lastTable??null,b.permissions);const links=lanIps().map(ip=>{const base=`http://${ip}:${lanPort}`,url=base+'/arbiter#'+invite.token;return {base,url,matrix:matrix(url)};});return send(res,200,{...invite,links});}if(action==='viewer'){if(!lanPort)throw new HostError('Inicie o Host com --lan para habilitar a visualização.');if(typeof b.enabled!=='boolean')throw new HostError('Estado inválido.');const r=store.viewer(id,b.revision,b.enabled);const links=r.token?lanIps().map(ip=>{const base=`http://${ip}:${lanPort}`,url=base+'/#'+r.token,display=base+'/display#'+r.token;return {base,url,display,matrix:matrix(url),displayMatrix:matrix(display)};}):[];return send(res,200,{...r,links});}}}
  throw new HostError('Recurso não encontrado.',404);
 }catch(e){if(!res.headersSent&&!res.destroyed){const internal=String(e.code||'').startsWith('ERR_SQLITE');if(internal)console.error('Falha SQLite:',e.code);send(res,internal?503:e.status||400,{error:internal?'Armazenamento indisponível. Preserve os dados e confira o Host antes de tentar novamente.':e.message||'Falha na operação.'});}}});
 server.closeEvents=()=>events.close();
 const close=server.close.bind(server);server.close=(...args)=>{downloads.clear();events.close();return close(...args);};
 server.requestTimeout=30000;server.headersTimeout=10000;server.maxHeadersCount=60;server.maxConnections=768;server.keepAliveTimeout=5000;return server;
}
module.exports={createServer,ips};
