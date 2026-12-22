'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),net=require('node:net'),{spawn}=require('node:child_process');
const {ORIGIN,isPage,isResource,isDownload,options}=require('../../platforms/desktop/policy.cjs');
const {startServer}=require('../../platforms/desktop/child.cjs');
const root=path.resolve(__dirname,'../..');
test('Desktop limita navegação e recursos ao organizador local, sem privilégios Node no renderer',()=>{
 for(const url of ['/','/local/','/local/documents.html?event=1','/reports/statistics.html','/local/display.html'])assert(isPage(ORIGIN+url),url);
 for(const url of ['https://example.org','http://127.0.0.1:8081/','http://localhost:8080/','http://127.0.0.1:8080.evil.com/','file:///C:/Windows/win.ini','javascript:alert(1)','data:text/html,hello','blob:'+ORIGIN+'/123','http://user@127.0.0.1:8080/','http://127.0.0.1:8080/api/v1/config','about:blank'])assert(!isPage(url),url);
 assert(isResource(ORIGIN+'/api/v1/config'));assert(isResource('blob:'+ORIGIN+'/a'));assert(isResource('data:image/png;base64,AA'));assert(!isResource('https://example.org/a'));assert(!isResource('http://127.0.0.1:8081/'));
 assert(isDownload(ORIGIN+'/api/v1/catalog/backup'));assert(isDownload(ORIGIN+'/api/v1/sessions/12345678-1234-1234-1234-123456789abc/rounds'));assert(!isDownload(ORIGIN+'/api/v1/config'));assert(!isDownload('http://127.0.0.1:8081/api/v1/catalog/backup'));
 assert.deepEqual(options(),{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,allowRunningInsecureContent:false,webviewTag:false,devTools:false});
});
test('Desktop usa a mesma versão e inclui somente shell/servidor no pacote Windows',()=>{
 assert.equal(require('../../platforms/desktop/package.json').version,require('../../package.json').version);
 const build=fs.readFileSync(path.join(root,'scripts/build-windows.ps1'),'utf8');
 assert.match(build,/SHA-256 do Electron divergente/);assert.match(build,/ChessKing\.exe/);assert.match(build,/--desktop-smoke/);
 assert.match(build,/ChessKing-Host\.exe/);
 const workflow=fs.readFileSync(path.join(root,'.github/workflows/build-windows.yml'),'utf8');
 assert.match(workflow,/ChessKing-v\$\{\{ steps\.chessking_version\.outputs\.version \}\}-Windows-x64/);
});
const get=async(url)=>{const r=await fetch(url,{signal:AbortSignal.timeout(4000)});assert.equal(r.status,200);return r.json();};
const listen=port=>new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(port,'127.0.0.1',()=>resolve(s));});
const close=s=>new Promise(resolve=>s.close(resolve));
test('processo filho Desktop inicia Local, persiste SQLite, reinicia LAN e encerra liberando portas',async t=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'ck-desktop-'));let child;
 t.after(async()=>{try{await child?.stop();}catch{}fs.rmSync(data,{recursive:true,force:true});});
 const start=async lan=>{child=startServer({root,node:process.execPath,data,lan});await child.started;};
 await start(false);assert.equal((await get(ORIGIN+'/api/v1/config')).lanEnabled,false);
 assert(fs.existsSync(path.join(data,'chessking-host.db')));
 await child.stop();const free=await listen(8080);await close(free);
 await start(true);assert.equal((await get(ORIGIN+'/api/v1/config')).lanEnabled,true);
 assert.equal((await get('http://127.0.0.1:8081/api/v1/health')).mode,'viewer');
 await child.stop();const admin=await listen(8080),viewer=await listen(8081);
 await close(admin);await close(viewer);
});
test('validação HTTP do pacote Windows identifica as duas interfaces por controles, independente dos textos',async t=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'ck-desktop-build-'));let child;
 t.after(async()=>{try{await child?.stop();}catch{}fs.rmSync(data,{recursive:true,force:true});});
 const build=fs.readFileSync(path.join(root,'scripts/build-windows.ps1'),'utf8');
 // Reuse the actual PowerShell predicates (these simple literal regexes are
 // compatible with both .NET and JavaScript), so stale checks fail before packaging.
 const marker=name=>{
  const m=build.match(new RegExp('\\$'+name+"\\.Content -notmatch '([^']+)'"));
  assert(m,'Validação de '+name+' ausente no script Windows');
  return new RegExp(m[1],'i');
 };
 const managerMarker=marker('page'),localMarker=marker('local');
 child=startServer({root,node:process.execPath,data,lan:true});await child.started;
 const html=async route=>{const r=await fetch(ORIGIN+route,{signal:AbortSignal.timeout(4000)});assert.equal(r.status,200);return r.text();};
 const manager=await html('/'),local=await html('/local/');
 assert.match(manager,managerMarker);assert.match(local,localMarker);
 assert.doesNotMatch(local,managerMarker);assert.doesNotMatch(manager,localMarker);
 assert.doesNotMatch('<html><title>ChessKing</title>Erro</html>',managerMarker);
 assert.doesNotMatch('<html><title>ChessKing</title>Erro</html>',localMarker);
});
test('Desktop rejeita uma porta ocupada sem conectar à aplicação alheia',async t=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'ck-desktop-occupied-'));const foreign=await listen(8080);
 t.after(async()=>{await close(foreign);fs.rmSync(data,{recursive:true,force:true});});
 const child=startServer({root,node:process.execPath,data,timeout:5000});
 await assert.rejects(child.started,/EADDRINUSE|ocupada/);await child.exited;
 assert(foreign.listening);
});
test('servidor Desktop encerra após perda do processo pai e recusa opção sem IPC',async t=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'ck-desktop-orphan-'));let child;
 t.after(async()=>{if(child&&child.exitCode===null){child.kill();await new Promise(r=>child.once('close',r));}fs.rmSync(data,{recursive:true,force:true});});
 const wait=(c,event)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('timeout '+event)),8000);c.once(event,(...args)=>{clearTimeout(timer);resolve(args);});});
 child=spawn(process.execPath,[path.join(root,'server.js'),'--desktop-parent','--data',data],{stdio:['ignore','ignore','ignore','ipc']});
 const [msg]=await wait(child,'message');assert.equal(msg.type,'chessking-ready');
 const closed=wait(child,'exit');child.disconnect();assert.equal((await closed)[0],0);
 const port=await listen(8080);await close(port);
 child=spawn(process.execPath,[path.join(root,'server.js'),'--desktop-parent','--data',data],{stdio:'ignore'});
 assert.equal((await wait(child,'close'))[0],1);
});
