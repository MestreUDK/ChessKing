'use strict';
// Explicit allowlist: never publish SQLite, server code, runtime or secrets.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const entries=Object.freeze(['.nojekyll','index.html','live.html','live-display.html','display.html','documents.html','statistics.html','manifest.webmanifest','sw.js','core','modules','assets']);
function buildWeb(target){
 if(fs.existsSync(target))throw Error('O destino deve ser novo: '+target);
 // Validate configured public credentials; development builds may remain unbound.
 require('../modules/live/project-config.js');
 require('../modules/live/client.js').boundProject(globalThis.ChessLiveProject);
 fs.mkdirSync(target,{recursive:true});
 for(const item of entries)fs.cpSync(path.join(root,item),path.join(target,item),{recursive:true});
 return target;
}
if(require.main===module){try{console.log('Web estática: '+buildWeb(path.join(root,'dist','web')));}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={entries,buildWeb};
