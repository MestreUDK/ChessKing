'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm');
const {buildAndroidAssets}=require('../../scripts/build-android-assets.cjs');
const {create}=require('../../modules/connectivity/local');
const root=path.resolve(__dirname,'../..');
test('APK recebe os mesmos módulos do Core sem empacotar servidor, banco do usuário ou service worker',t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ck-android-'));t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const target=path.join(temp,'generatedChessKingAssets'),www=path.join(buildAndroidAssets(target),'www');
 for(const page of ['index.html','display.html','documents.html','statistics.html'])assert.match(fs.readFileSync(path.join(www,page),'utf8'),/<head><script src="android-bridge.js"><\/script>/);
 for(const file of ['core/engine.js','core/app.js','modules/connectivity/local.js','modules/backup/backup.js','assets/icons/icon-192.png'])assert.deepEqual(fs.readFileSync(path.join(www,file)),fs.readFileSync(path.join(root,file)));
 for(const f of ['server','server.js','data','package.json','platforms','sw.js'])assert(!fs.existsSync(path.join(www,f)),f);
 assert(fs.existsSync(path.join(www,'android-bridge.js')));
 fs.writeFileSync(path.join(www,'obsolete'),'old');buildAndroidAssets(target);assert(!fs.existsSync(path.join(www,'obsolete')));
 assert.throws(()=>buildAndroidAssets(path.join(temp,'other')),/Destino/);
});
test('Core delega CAS ao SQLite nativo sem mudar o contrato nem degradar para localStorage',()=>{
 const code=fs.readFileSync(path.join(root,'modules/connectivity/local.js'),'utf8');let raw=null,writes=0;
 const context=vm.createContext({ChessKingAndroidStorage:{getItem:()=>raw,compareAndSet:(k,newRaw,expected)=>{assert.equal(k,'chessking-v1');if(raw!==expected)return false;raw=newRaw;writes++;return true;}},localStorage:{getItem(){throw Error('não usar');}}});
 vm.runInContext(code,context);
 const p=context.ChessConnectivityLocal.create();
 assert.equal(p.readRaw(),null);assert.equal(p.writeRaw('{"events":[]}',null),'{"events":[]}');
 assert.throws(()=>p.writeRaw('{"events":[1]}',null),/mudaram/);
 assert.equal(p.readRaw(),'{"events":[]}');assert.equal(writes,1);
 const fallback=create({getItem:()=>null,setItem:()=>{}});assert.equal(fallback.readRaw(),null);
});
test('ponte Android conserva dados Unicode, conflitos e erros reportados pelo armazenamento',()=>{
 let raw=null,broken=false;
 const native={readSnapshot:()=>JSON.stringify(broken?{ok:false,error:'Banco indisponível'}:{ok:true,raw}),writeSnapshot:(next,expected,initial)=>{const saved=raw===(initial?null:expected);if(saved)raw=next;return JSON.stringify({ok:true,saved});}};
 const ctx=vm.createContext({ChessKingNative:native,window:{},document:{addEventListener(){}},HTMLAnchorElement:class{click(){}}});
 vm.runInContext(fs.readFileSync(path.join(root,'platforms/android/bridge.js'),'utf8'),ctx);
 const p=create(ctx.ChessKingAndroidStorage);
 assert.equal(p.readRaw(),null);const value='{"events":[{"name":"♞ João"}]}';p.writeRaw(value,null);assert.equal(p.readRaw(),value);
 assert.throws(()=>p.writeRaw('outro',null),/mudaram/);broken=true;assert.throws(()=>p.readRaw(),/Banco indisponível/);
});
test('manifesto Android concede somente rede para Host e cliente LAN e a versão vem do pacote principal',()=>{
 const manifest=fs.readFileSync(path.join(root,'platforms/android/app/src/main/AndroidManifest.xml'),'utf8');
 assert.deepEqual([...manifest.matchAll(/<uses-permission android:name="([^"]+)"/g)].map(m=>m[1]),['android.permission.INTERNET','android.permission.ACCESS_NETWORK_STATE']);assert.match(manifest,/android:allowBackup="false"/);assert.match(manifest,/android:usesCleartextTraffic="true"/);
 const gradle=fs.readFileSync(path.join(root,'platforms/android/app/build.gradle'),'utf8');assert.match(gradle,/versionName meta.version/);assert.match(gradle,/applicationId 'br.com.mestreudk.chessking'/);
});

test('workflows executam builds só manualmente e provisionam SDK antes da compilação',()=>{
 const read=name=>fs.readFileSync(path.join(root,'.github/workflows',name),'utf8');
 const triggers=s=>s.split(/^permissions:/m)[0].split(/^on:\s*$/m)[1];
 for(const file of ['build-windows.yml','build-android.yml']){
  const block=triggers(read(file));assert.match(block,/^  workflow_dispatch:/m);assert.doesNotMatch(block,/^  (push|pull_request|schedule|workflow_run):/m);
 }
 const checks=triggers(read('tests.yml'));assert.match(checks,/^  push:/m);assert.match(checks,/^  pull_request:/m);
 const android=read('build-android.yml');
 const setup=android.indexOf('uses: android-actions/setup-android@v4'),sdk=android.indexOf('sdkmanager --sdk_root='),gradle=android.indexOf('run: gradle --no-daemon');
 assert(setup>=0&&setup<sdk&&sdk<gradle);
 assert.match(android,/platforms;android-35/);assert.match(android,/build-tools;35\.0\.0/);
});

test('Android mantém o Core em origem empacotada e abre o Host em WebView separado sem ponte',()=>{
 const base=path.join(root,'platforms/android/app/src/main/java/br/com/mestreudk/chessking');
 const main=fs.readFileSync(path.join(base,'MainActivity.java'),'utf8'),lan=fs.readFileSync(path.join(base,'LanPanel.java'),'utf8');
 assert.match(main,/if\(!asset\(uri\)/);assert.match(main,/web.addJavascriptInterface\(new Bridge\(\),"ChessKingNative"\)/);
 assert.match(lan,/remote=new WebView\(activity\)/);assert.doesNotMatch(lan,/addJavascriptInterface|evaluateJavascript|setAllowFileAccess\(true\)|setAllowContentAccess\(true\)/);
 assert.match(lan,/a.sameOrigin/);assert.match(lan,/a.page/);assert.match(lan,/local.setVisibility\(View.VISIBLE\)/);
});
test('botão Android encaminha o acesso LAN sem executar o modal Host de PC',()=>{
 let cb,opened=0,prevented=false,stopped=false;
 const host={hidden:true,addEventListener(event,fn,capture){assert.equal(event,'click');assert.equal(capture,true);cb=fn;}};
 const document={getElementById:id=>id==='openHost'?host:null,addEventListener(event,fn){if(event==='DOMContentLoaded')fn();}};
 const ctx=vm.createContext({ChessKingNative:{openLan(){opened++;}},window:{},document,location:{pathname:'/assets/www/index.html'},HTMLAnchorElement:class{click(){}}});
 vm.runInContext(fs.readFileSync(path.join(root,'platforms/android/bridge.js'),'utf8'),ctx);
 assert.equal(host.hidden,false);assert.equal(host.textContent,'Host na rede');cb({preventDefault(){prevented=true;},stopImmediatePropagation(){stopped=true;}});
 assert.equal(opened,1);assert(prevented&&stopped);
});
