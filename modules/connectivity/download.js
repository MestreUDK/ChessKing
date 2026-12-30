/* Exportação no navegador e transferência temporária autorizada no Gerenciador. */
(function(root){
'use strict';
const MAX=8*1024*1024;
const nativeLive=()=>location.hostname==='127.0.0.1'&&location.pathname.startsWith('/live/');
function base64(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(Error('Falha ao preparar arquivo.'));r.readAsDataURL(blob);});}
async function save(value,name,mime,host=false){
 host=host||nativeLive();
 if(host)name=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_.-]/g,'-').replace(/^[^a-zA-Z0-9]+/,'ChessKing-');
 const blob=value instanceof Blob?value:new Blob([value],{type:mime});
 const a=document.createElement('a');a.download=name;
 if(!host){const url=URL.createObjectURL(blob);a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);return;}
 if(blob.size>MAX||!blob.size)throw Error('Arquivo vazio ou acima de 8 MiB. Reduza o intervalo ou o logotipo.');
 const c=await fetch('/api/v1/config',{cache:'no-store'});if(!c.ok)throw Error('Gerenciador indisponível.');
 const {csrf}=await c.json(),encoded=await base64(blob);
 const r=await fetch('/api/v1/exports',{method:'POST',headers:{'Content-Type':'application/json','X-ChessKing-CSRF':csrf},body:JSON.stringify({name,mime,base64:encoded})});
 const result=await r.json();if(!r.ok||!/^\/api\/v1\/exports\/[a-f0-9]{48}$/.test(result.path??''))throw Error(result.error||'Não foi possível preparar o download.');
 a.removeAttribute('download');a.href=result.path;document.body.append(a);a.click();a.remove();
}
async function png(snapshot){
 if(!snapshot||snapshot.width>12000||snapshot.height>12000||snapshot.width*snapshot.height>24000000)throw Error('Quadro grande demais para PNG. Reduza o intervalo ou use SVG.');
 const url=URL.createObjectURL(new Blob([snapshot.svg],{type:'image/svg+xml'}));
 try{const img=new Image();await new Promise((ok,fail)=>{img.onload=ok;img.onerror=()=>fail(Error('Não foi possível converter. Use SVG.'));img.src=url;});
 const canvas=document.createElement('canvas');canvas.width=snapshot.width;canvas.height=snapshot.height;const ctx=canvas.getContext('2d');if(!ctx)throw Error('PNG indisponível.');ctx.drawImage(img,0,0);const blob=await new Promise(ok=>canvas.toBlob(ok,'image/png'));if(!blob)throw Error('PNG indisponível.');return blob;
 }finally{URL.revokeObjectURL(url);}
}
async function print(host=false){try{if(root.ChessKingNative?.printPage){root.ChessKingNative.printPage();return;}if(host||nativeLive()||location.pathname.startsWith('/reports/')){const r=await fetch('/api/v1/config',{cache:'no-store'});if(!r.ok)throw Error('Gerenciador indisponível.');if((await r.json()).mobile){const a=document.createElement('a');a.href='/print';document.body.append(a);a.click();a.remove();return;}}root.print();}catch(e){alert(e.message);}}
root.ChessDownload={save,png,print};
})(globalThis);
