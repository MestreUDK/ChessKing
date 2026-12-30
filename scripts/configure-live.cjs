'use strict';
// Build-time configuration, public credentials only. No network, no secret logs.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const C=require('../modules/live/client.js');
const DEFAULT=path.resolve(__dirname,'../modules/live/project-config.js');
function read(file=DEFAULT){
 const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{timeout:1000});
 return C.boundProject(ctx.ChessLiveProject);
}
function configured(env,existing){
 const ref=(env.SUPABASE_PROJECT_REF||'').trim(),key=(env.SUPABASE_PUBLISHABLE_KEY||'').trim();
 if(ref&&!/^[a-z0-9]{20}$/.test(ref))throw Error('SUPABASE_PROJECT_REF inválido: informe somente o identificador de 20 caracteres.');
 if(key&&!ref)throw Error('Configure a variável SUPABASE_PROJECT_REF.');
 if(ref&&key)return C.config('https://'+ref+'.supabase.co',key);
 if(existing&&(!ref||existing.url==='https://'+ref+'.supabase.co'))return existing;
 throw Error('Live não configurado. Defina SUPABASE_PROJECT_REF e SUPABASE_PUBLISHABLE_KEY em Actions > Variables ou preencha modules/live/project-config.js.');
}
function write(file,env){
 const c=configured(env,read(file));
 fs.writeFileSync(file,'/* Configuração pública do ChessKing Live. Nunca inclua chaves privilegiadas. */\nglobalThis.ChessLiveProject = '+JSON.stringify(c,null,2)+';\n');
 return c;
}
if(require.main===module){try{write(DEFAULT,process.env);console.log('OK — projeto público do Live incorporado ao pacote.');}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={read,configured,write};
