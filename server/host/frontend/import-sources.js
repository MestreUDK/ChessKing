/* Deterministic import conversion. The existing server preview/receipt protocol validates and commits. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('../../../modules/exchange/exchange'));
 else root.ChessImportSources=factory(root.ChessExchange);
})(globalThis,function(X){
 'use strict';
 const pack=d=>JSON.stringify({format:'ChessKing',version:10,scope:'full',events:d.events,registry:d.registry??[],teamEvents:d.teamEvents??[],meetings:d.meetings??[]});
 function local(raw){if(typeof raw!=='string')throw Error('Nenhum dado do Local clássico neste navegador. Abra o navegador original e exporte um backup JSON.');const d=JSON.parse(raw);if(!d||!Array.isArray(d.events)||['registry','teamEvents','meetings'].some(k=>d[k]!==undefined&&!Array.isArray(d[k])))throw Error('Dados locais inválidos; preserve o original.');if(!d.events.length&&!d.teamEvents?.length&&!d.registry?.length)throw Error('O Local clássico não contém competições ou cadastros.');return {raw:pack(d),warnings:['Os dados do navegador serão preservados. Após confirmar, continue a operar no Gerenciador; não edite a cópia clássica em paralelo.']};}
 async function trf(text,{mode,limit}){
  if(typeof text!=='string'||new TextEncoder().encode(text).length>2000000)throw Error('TRF acima do limite de 2 MB.');
  const parsed=X.parseTRF(text),bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text.replace(/\r\n/g,'\n').replace(/^\uFEFF/,''))),key=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
  let i=0;const t=X.importEvent(parsed,{mode,limit,uid:()=> 'trf-'+key+'-'+i++});
  return {raw:pack({events:[t]}),warnings:[...parsed.warnings,mode==='roster'?'Somente os participantes serão importados; os resultados do arquivo não serão usados.':'Confira as rodadas, critérios e pontuação antes de continuar.','TRF não é backup completo nem relatório oficial FIDE.']};
 }
 return {local,trf};
});
