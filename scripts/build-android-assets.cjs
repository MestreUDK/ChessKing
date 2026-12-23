'use strict';
const fs=require('node:fs'),path=require('node:path');
const {buildWeb}=require('./build-web.cjs');
const root=path.resolve(__dirname,'..');
function buildAndroidAssets(target){
 const out=path.resolve(target),www=path.join(out,'www');
 // Only clear our generated subdirectory, never source or application data.
 if(path.basename(out)!=='generatedChessKingAssets'&&path.basename(out)!=='chesskingAssets')throw Error('Destino Android deve ser a pasta de assets gerados');
 if(fs.existsSync(www))fs.rmSync(www,{recursive:true,force:true});
 fs.mkdirSync(out,{recursive:true});buildWeb(www);
 // The APK supplies all assets; a service worker is unnecessary and can keep
 // outdated resources across installations. The PWA source remains untouched.
 fs.rmSync(path.join(www,'sw.js'));
 fs.copyFileSync(path.join(root,'platforms/android/bridge.js'),path.join(www,'android-bridge.js'));
 for(const page of ['index.html','documents.html','statistics.html','display.html']){
  const f=path.join(www,page);let source=fs.readFileSync(f,'utf8');
  source=source.replace('<head>','<head><script src="android-bridge.js"></script>');
  if(page==='index.html')source=source.replace('TORNEIOS DE XADREZ · LOCAL','TORNEIOS DE XADREZ · ANDROID');
  fs.writeFileSync(f,source);
 }
 const host=path.join(out,'host');
 if(fs.existsSync(host))fs.rmSync(host,{recursive:true,force:true});
 buildWeb(host);
 for(const item of ['server','vendor','package.json','LICENSE'])fs.cpSync(path.join(root,item),path.join(host,item),{recursive:true});
 fs.copyFileSync(path.join(root,'platforms/android/host-entry.cjs'),path.join(host,'host-entry.cjs'));
 return out;
}
if(require.main===module){if(!process.argv[2])throw Error('Informe o destino dos assets');console.log(buildAndroidAssets(process.argv[2]));}
module.exports={buildAndroidAssets};
