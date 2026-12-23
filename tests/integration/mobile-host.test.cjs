'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const {openStore}=require('../../server/host/database'),{createServer}=require('../../server/host/http'),{buildAndroidAssets}=require('../../scripts/build-android-assets.cjs');
const root=path.resolve(__dirname,'../..');
const listen=s=>new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',()=>resolve(s.address().port));});
function request(port,route,headers={}){return new Promise((resolve,reject)=>{http.get({hostname:'127.0.0.1',port,path:route,headers},r=>{let raw='';r.setEncoding('utf8');r.on('data',c=>raw+=c);r.on('end',()=>resolve({status:r.statusCode,raw}));}).on('error',reject);});}
test('organizador móvel exige cookie secreto antes de servir qualquer recurso; LAN não serve administração',async t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ck-mobile-auth-')),store=openStore(path.join(tmp,'db.sqlite'));
 const secret='a'.repeat(64),admin=createServer(store,{lanPort:8081,lanAddress:'192.168.43.1',adminSecret:secret}),lan=createServer(store,{admin:false,lanAddress:'192.168.43.1'});
 t.after(async()=>{await Promise.all([admin,lan].map(s=>new Promise(r=>s.close(r))));store.stop();fs.rmSync(tmp,{recursive:true,force:true});});
 const a=await listen(admin),l=await listen(lan);
 for(const route of ['/','/api/v1/health','/api/v1/config','/api/v1/catalog','/api/v1/catalog/backup','/app.js']){
  assert.equal((await request(a,route)).status,403);
  assert.equal((await request(a,route,{Cookie:'ck_mobile_admin='+'b'.repeat(64)})).status,403);
  assert.equal((await request(a,route,{Cookie:'ck_mobile_admin='+secret})).status,200);
 }
 assert.equal(JSON.parse((await request(a,'/api/v1/health',{Cookie:'ck_mobile_admin='+secret})).raw).mobile,true);
 const config=JSON.parse((await request(a,'/api/v1/config',{Cookie:'ck_mobile_admin='+secret})).raw);
 assert.deepEqual(config.lan,['http://192.168.43.1:8081']);
 assert.equal((await request(a,'/',{Cookie:'ck_mobile_admin='+secret+'; ck_mobile_admin='+secret})).status,403);
 assert.equal((await request(l,'/api/v1/catalog',{Cookie:'ck_mobile_admin='+secret})).status,403);
 assert.equal((await request(l,'/arbiter')).status,200);
});
test('APK prepara Host original separado do Core offline; não cria um segundo motor',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ck-mobile-host-'));t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const target=buildAndroidAssets(path.join(tmp,'chesskingAssets')),host=path.join(target,'host');
 for(const f of ['server/host/database.js','server/host/http.js','core/engine.js','modules/connectivity/providers.js','vendor/qr/QRCode/index.js','package.json'])
  assert.deepEqual(fs.readFileSync(path.join(host,f)),fs.readFileSync(path.join(root,f)));
 assert(!fs.existsSync(path.join(target,'www','host-entry.cjs')));
 const entry=require(path.join(host,'host-entry.cjs'));
 for(const ip of ['192.168.43.1','10.0.0.1','172.16.1.1','172.31.1.1'])assert(entry.privateIp(ip));
 for(const ip of ['127.0.0.1','8.8.8.8','172.32.0.1','::1','0.0.0.0','192.168.1.01'])assert(!entry.privateIp(ip));
});
test('runtime Android opcional usa binário empacotado e não expõe ponte nativa no organizador',()=>{
 const base=path.join(root,'platforms/android/app/src/main/java/br/com/mestreudk/chessking');
 const runtime=fs.readFileSync(path.join(base,'MobileHostRuntime.java'),'utf8'),panel=fs.readFileSync(path.join(base,'HostPanel.java'),'utf8');
 assert.match(runtime,/nativeLibraryDir,"libchessking_node.so"/);assert.match(runtime,/CK_MOBILE_ADMIN/);assert.match(runtime,/getOutputStream\(\).close/);
 assert.doesNotMatch(panel,/addJavascriptInterface/);assert.match(panel,/HttpOnly; SameSite=Strict/);assert.match(panel,/FLAG_KEEP_SCREEN_ON/);
 assert.match(panel,/chesskingNetworkReady/);assert.match(panel,/download\(url\)/);
 const workflow=fs.readFileSync(path.join(root,'.github/workflows/build-android.yml'),'utf8');
 assert.match(workflow,/incluir_host:/);assert.match(workflow,/needs: runtime/);assert.match(workflow,/lib\/arm64-v8a\/libchessking_node.so/);
});

test('receita ARM64 liga cpufeatures do NDK aos alvos Android e preserva ferramentas host',()=>{
 const recipe=fs.readFileSync(path.join(root,'scripts/build-android-runtime.sh'),'utf8');
 const workflow=fs.readFileSync(path.join(root,'.github/workflows/build-android.yml'),'utf8');
 assert.match(recipe,/if \[\[ "\$abi" == arm64-v8a \]\]; then/);
 assert.match(recipe,/cpu_dir="\$ndk\/sources\/android\/cpufeatures"/);
 assert.match(recipe,/"\$CC" -O2 -fPIC .*"\$cpu_dir\/cpu-features.c" -o "\$cpu_obj"/);
 assert.match(recipe,/android_getCpuFeatures\(\)/);
 assert.match(recipe,/"\$CC" .*"\$work\/ck-cpu-probe.c" "\$cpu_obj" -ldl -o/);
 assert.match(recipe,/target_ldflags="\$target_ldflags \$cpu_obj -ldl"/);
 assert.match(recipe,/make_args=\("LDFLAGS.target=\$target_ldflags"\)/);
 assert.doesNotMatch(recipe,/export LDFLAGS=.*cpu_obj|LDFLAGS.host=.*cpu_obj/);
 assert.match(workflow,/hashFiles\('scripts\/build-android-runtime.sh', 'scripts\/patch-android-v8.py'\)/);
});

test('runtime Android aplica fallback V8 antes de configurar e preserva cache em falhas',()=>{
 const recipe=fs.readFileSync(path.join(root,'scripts/build-android-runtime.sh'),'utf8');
 const patch=fs.readFileSync(path.join(root,'scripts/patch-android-v8.py'),'utf8');
 const workflow=fs.readFileSync(path.join(root,'.github/workflows/build-android.yml'),'utf8');
 assert(recipe.indexOf('patch-android-v8.py') < recipe.indexOf('./android-configure'));
 assert.match(patch,/V8_TRAP_HANDLER_SUPPORTED/);
 assert.match(patch,/V8_TRAP_HANDLER_VIA_SIMULATOR/);
 assert.match(patch,/raise ValueError/);
 assert.match(recipe,/make -C out BUILDTYPE=Release .* mksnapshot/);
 assert.match(recipe,/CC.target=ccache/);
 assert.match(recipe,/CXX.host=ccache/);
 assert.match(workflow,/actions\/cache\/restore@v5/);
 assert.match(workflow,/always\(\) && !cancelled\(\) && steps.object-cache.outcome == 'success'/);
 assert.match(workflow,/actions\/cache\/save@v5/);
});

test('painel Host Android utiliza CookieManager do WebView, sem imports Java ambíguos',()=>{
 const panel=fs.readFileSync(path.join(root,'platforms/android/app/src/main/java/br/com/mestreudk/chessking/HostPanel.java'),'utf8');
 assert.match(panel,/^import android\.webkit\.CookieManager;$/m);
 assert.doesNotMatch(panel,/^import (java\.net\.(?:\*|CookieManager)|android\.webkit\.\*);$/m);
 assert.match(panel,/CookieManager cm=CookieManager\.getInstance\(\)/);
 assert.match(panel,/CookieManager\.getInstance\(\)\.setCookie/);
 assert.match(panel,/cm\.setAcceptThirdPartyCookies\(admin,false\)/);
});

test('runtime unificado abre sem rede, importa legado sem apagar e reabre a mesma base em LAN e Local',async t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ck-mobile-unified-')),target=buildAndroidAssets(path.join(tmp,'chesskingAssets'));
 const {run,privateIp}=require(path.join(target,'host/host-entry.cjs'));
 const {PassThrough}=require('node:stream'),{randomUUID}=require('node:crypto'),net=require('node:net');
 const {N,E,B}=require('../../server/host/core');
 const data=path.join(tmp,'persistent'),secret='c'.repeat(64);
 let instance; t.after(async()=>{if(instance)await instance.stop();fs.rmSync(tmp,{recursive:true,force:true});});
 async function start(ip=null,lanPort=8081){instance=await run({data,ip,secret,port:0,lanPort,stdin:new PassThrough()});return 'http://127.0.0.1:'+instance.port;}
 async function stop(){await instance.stop();instance=null;}
 const cookies={Cookie:'ck_mobile_admin='+secret};
 async function get(base,p){const res=await fetch(base+'/api/v1/'+p,{headers:cookies});assert.equal(res.status,200);return res.json();}
 async function post(base,p,body){const {csrf}=await get(base,'config');const res=await fetch(base+'/api/v1/'+p,{method:'POST',headers:{...cookies,Origin:base,'Content-Type':'application/json','X-ChessKing-CSRF':csrf},body:typeof body==='string'?body:JSON.stringify(body)});const result=await res.json();assert(res.ok,result.error);return result;}
 let base=await start();assert.equal((await get(base,'config')).lanEnabled,false);
 assert.equal((await fetch(base+'/api/v1/catalog')).status,403);
 let created=await post(base,'sessions/create',{creationId:randomUUID(),settings:{name:'Host anterior',format:'swiss',mode:'manual',limit:2,color:'white'}});
 for(const command of [{type:'enroll',list:'Ana\nBruno',columns:[]},{type:'generate'},{type:'result',round:1,game:0,result:'1-0'}])created=await post(base,'sessions/'+created.id+'/command',{revision:created.revision,operationId:randomUUID().replaceAll("-",""),command});
 const nativeId=created.id;
 const legacy=N.create({name:'Local antigo',format:'swiss',mode:'manual',limit:1,color:'white'},'old-local');
 legacy.players=[{id:'p1',name:'Carla',seed:1,elo:1500,club:'',active:true},{id:'p2',name:'Davi',seed:2,elo:1500,club:'',active:true}];
 legacy.rounds.push(E.nextRound(legacy));legacy.rounds[0].games[0].result='0-1';
 const raw=JSON.stringify(B.envelope({events:[legacy],registry:[],teamEvents:[],meetings:[]}));
 let preview=await post(base,'catalog/backup-preview?mode=merge',raw);assert.equal(preview.stats.individualAdded,1);assert.equal((await get(base,'sessions')).length,1);
 const operation=randomUUID();await post(base,'catalog/backup-import?mode=merge&preview='+preview.token+'&operation='+operation,raw);
 assert.equal((await get(base,'catalog/backup-receipt?operation='+operation)).committed,true);
 preview=await post(base,'catalog/backup-preview?mode=merge',raw);assert.equal(preview.stats.competitionsSkipped,1);
 await post(base,'catalog/backup-import?mode=merge&preview='+preview.token+'&operation='+randomUUID(),raw);
 assert.equal((await get(base,'sessions')).length,2);
 await stop();
 let ip;try{ip=Object.values(os.networkInterfaces()).flat().find(x=>x&&privateIp(x.address))?.address;}catch{}
 if(ip){
  const socket=net.createServer();await new Promise((r,j)=>{socket.once('error',j);socket.listen(0,ip,r);});const p=socket.address().port;await new Promise(r=>socket.close(r));
  base=await start(ip,p);assert.equal((await get(base,'config')).lanEnabled,true);
  assert.equal((await get(base,'sessions/'+nativeId)).games[0].result,'1-0');
  assert.equal((await fetch('http://'+ip+':'+p+'/api/v1/catalog')).status,403);
  await stop();
 }else t.diagnostic('Sem IPv4 privado no executor; alternância LAN física pendente.');
 base=await start();let catalog=await get(base,'catalog/data');
 assert.equal(catalog.events.length,2);assert.equal(catalog.events.find(x=>x.id===nativeId).rounds[0].games[0].result,'1-0');
 assert.equal(catalog.events.find(x=>x.ratingSource==='old-local').rounds[0].games[0].result,'0-1');
 assert.equal((await get(base,'config')).lanEnabled,false);
 await stop();
});

test('Android Host inicia Gerenciador sem Wi-Fi, protege snapshot antigo e usa protocolo de migração existente',()=>{
 const java=path.join(root,'platforms/android/app/src/main/java/br/com/mestreudk/chessking');
 const main=fs.readFileSync(path.join(java,'MainActivity.java'),'utf8'),panel=fs.readFileSync(path.join(java,'HostPanel.java'),'utf8'),migration=fs.readFileSync(path.join(java,'LegacyMigration.java'),'utf8');
 assert.match(main,/if\(host.available\(\)\)host.open\(\);else web.loadUrl\(HOME\)/);
 assert.match(main,/if\(host!=null&&host.available\(\)\)return response\(false/);
 assert.match(panel,/start\(null\)/);assert.match(panel,/runtime.stop\(\)/);assert.match(panel,/chesskingNetworkReady/);
 assert.match(migration,/backup-preview\?mode=merge/);assert.match(migration,/backup-import\?mode=merge/);assert.match(migration,/backup-receipt/);
 assert.doesNotMatch(migration,/writeRaw|deleteDatabase|addJavascriptInterface/);
});
