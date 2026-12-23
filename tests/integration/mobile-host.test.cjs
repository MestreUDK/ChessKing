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
