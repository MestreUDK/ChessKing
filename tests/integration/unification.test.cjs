'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'../..');
const H=require('../../server/host/core'),{openStore}=require('../../server/host/database'),{createServer}=require('../../server/host/http');
const {buildWeb,entries}=require('../../scripts/build-web.cjs');
test('Host usa os mesmos objetos CommonJS do Core, sem cópia vendorizada',()=>{
 for(const [key,file] of Object.entries({E:'core/engine.js',T:'modules/teams/teams.js',A:'modules/arbitration/arbitration.js',F:'modules/connectivity/transfer.js',B:'modules/backup/backup.js'}))assert.strictEqual(H[key],require(path.join(root,file)),key);
 assert(!fs.existsSync(path.join(root,'vendor/chessking')));
 assert.equal(require('../../package.json').version,'3.5.8');
});
test('versão da distribuição coincide entre Desktop, PWA e interfaces do Host',()=>{
 const version=require('../../package.json').version;
 assert.equal(require('../../platforms/desktop/package.json').version,version);
 for(const file of ['sw.js','index.html','platforms/windows/main.go','server/host/frontend/index.html','server/host/frontend/arbiter.html','server/host/frontend/viewer.html']){
  const content=fs.readFileSync(path.join(root,file),'utf8');
  assert(content.includes(version),file+' deve indicar '+version);
 }
});
test('distribuição web contém apenas recursos públicos e todos os arquivos do precache',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ckweb-'));t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));const target=buildWeb(path.join(tmp,'web'));
 assert.deepEqual(fs.readdirSync(target).sort(),[...entries].sort());
 const sw=fs.readFileSync(path.join(target,'sw.js'),'utf8');for(const [,f] of sw.matchAll(/'\.\/([^']+)'/g))assert(fs.existsSync(path.join(target,f)),f);
 for(const f of ['server','server.js','vendor','data','tests','package.json','.github','platforms'])assert(!fs.existsSync(path.join(target,f)),f);
 assert.throws(()=>buildWeb(target),/destino/);
});
test('HTTP integrado mantém painel administrativo separado da LAN e não serve arquivos do repositório',async t=>{
 const store=openStore(':memory:'),admin=createServer(store),lan=createServer(store,{admin:false});
 t.after(async()=>{try{await Promise.all([admin,lan].map(s=>new Promise(r=>{s.close(r);s.closeAllConnections();})));}finally{store.stop();}});
 await Promise.all([admin,lan].map(s=>new Promise((r,j)=>{s.once('error',j);s.listen(0,'127.0.0.1',r);})));const base=s=>'http://127.0.0.1:'+s.address().port;
 const get=(s,p)=>fetch(base(s)+p,{signal:AbortSignal.timeout(5000)});
 const health=await(await get(admin,'/api/v1/health')).json();assert.equal(health.version,'3.5.8');assert.equal(health.host,'0.4.3-dev');assert.equal(health.mode,'admin');
 assert.match(await(await get(admin,'/')).text(),/Meus torneios/);assert.match(await(await get(lan,'/')).text(),/ChessKing Display/);
 for(const s of [admin,lan])for(const p of ['/server.js','/package.json','/core/engine.js','/data/chessking-host.db','/vendor/qr/QRCode/index.js'])assert([403,404].includes((await get(s,p)).status),p);
 assert.equal((await get(lan,'/api/v1/config')).status,403);assert.equal((await get(admin,'/reports/display.html')).status,200);assert.equal((await get(admin,'/import-sources.js')).status,200);assert([403,404].includes((await get(lan,'/import-sources.js')).status));assert([403,404].includes((await get(lan,'/reports/display.html')).status));
});

test('identidade visual compartilhada e estrutura de três abas essenciais',()=>{
 const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'../..');
 const read=p=>fs.readFileSync(path.join(root,p),'utf8');
 assert.match(read('assets/css/style.css'),/^@import url\("theme.css"\)/);
 assert.match(read('server/host/frontend/style.css'),/^@import url\("\/theme.css"\)/);
 assert.match(read('assets/css/theme.css'),/html\[data-theme=dark\]/);
 assert.match(read('sw.js'),/assets\/css\/theme.css/);
 const h=read('server/host/frontend/index.html'),m=h.match(/class="primary-tabs"[^>]*>(.*?)<\/div>/);
 assert.deepEqual([...m[1].matchAll(/data-tab="([^"]+)"/g)].map(x=>x[1]),['players','rounds','standings']);
 for(const id of ['manager-select','manager-metrics','manager-shortcuts','interface-mode','queue-shortcut','quick-data','quick-settings','tournament-heading','tab-collab'])assert.equal([...h.matchAll(new RegExp('id="'+id+'"','g'))].length,1,id);
 assert.match(h,/src="\/local\/core\/interface.js"/);
 const ui=read('server/host/frontend/app.js');assert.match(ui,/ChessInterface.normalize/);assert.match(ui,/ChessInterface.visible/);assert.match(ui,/currentSend=cmd=>change/);
});
