'use strict';
// Compile the actual shared CommonJS modules into an ESM dependency graph.
// No npm downloads, eval or duplicated handwritten chess rules.
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
const main='server/live/experimental.cjs',sources=new Map();
// Git checkout may use CRLF on Windows. Generate a canonical LF bundle.
const normalizeEol=text=>text.replace(/\r\n/g,'\n');
function visit(rel){
 if(sources.has(rel))return;
 let source=normalizeEol(fs.readFileSync(path.join(root,rel),'utf8'));const deps={};
 sources.set(rel,{source,deps});
 for(const m of source.matchAll(/require\(['"]([^'"]+)['"]\)/g)){
  const spec=m[1];if(spec==='node:crypto'){deps[spec]=spec;continue;}
  if(!spec.startsWith('.'))throw Error('Dependência Live não prevista: '+spec);
  let file=path.resolve(root,path.dirname(rel),spec);
  if(!fs.existsSync(file))file+='.js';
  const child=path.relative(root,file).split(path.sep).join('/');
  if(child.startsWith('..'))throw Error('Dependência externa');deps[spec]=child;visit(child);
 }
}
function bundle(){
 sources.clear();visit(main);
 return '// Gerado por scripts/build-live-edge.cjs — não editar.\nimport * as nodeCrypto from "node:crypto";\nimport {Buffer} from "node:buffer";\nconst modules = {\n'+[...sources].sort(([a],[b])=>a<b?-1:1).map(([rel,{source,deps}])=>JSON.stringify(rel)+': [function(module,exports,require){\n'+source+'\n},'+JSON.stringify(deps)+']').join(',\n')+'\n};\nconst cache=new Map();\nfunction load(id){if(id==="node:crypto")return nodeCrypto;if(cache.has(id))return cache.get(id).exports;const [fn,deps]=modules[id];const m={exports:{}};cache.set(id,m);fn(m,m.exports,spec=>load(deps[spec]));return m.exports;}\nexport const createHandler=load('+JSON.stringify(main)+').createHandler;\n';
}
if(require.main===module){const out=path.join(root,'supabase/functions/chessking-live/engine.mjs'),s=bundle();if(process.argv.includes('--check')){if(normalizeEol(fs.readFileSync(out,'utf8'))!==s)throw Error('Bundle Live desatualizado');}else fs.writeFileSync(out,s);}
module.exports={bundle,normalizeEol};
