/* Packaged Android pages only. Resources come from the same offline Core. */
(()=>{
 'use strict';
 const bridge=globalThis.ChessKingNative;
 if(!bridge)return;
 const storage={
  getItem(key){if(key!=='chessking-v1')throw Error('Chave inválida');const r=JSON.parse(bridge.readSnapshot());if(!r.ok)throw Error(r.error);return r.raw;},
  setItem(){throw Error('Use a gravação condicional do ChessKing');},
  compareAndSet(key,raw,expected){if(key!=='chessking-v1')throw Error('Chave inválida');const r=JSON.parse(bridge.writeSnapshot(raw,expected===null?'':expected,expected===null));if(!r.ok)throw Error(r.error);return r.saved;}
 };
 Object.defineProperty(globalThis,'ChessKingAndroidStorage',{value:Object.freeze(storage),writable:false});
 const allowed=new Set(['index.html','documents.html','statistics.html','display.html']);
 function localPage(url){
  try{const next=new URL(url,location.href);return next.origin===location.origin&&next.pathname.startsWith('/assets/www/')&&allowed.has(next.pathname.slice('/assets/www/'.length))?next.href:null;}catch{return null;}
 }
 function open(url){const href=localPage(url);if(href)location.assign(href);else alert('Endereço indisponível nesta edição offline.');return null;}
 window.open=open;
 window.print=()=>bridge.printPage();
 async function save(anchor){
  try{
   const url=new URL(anchor.href,location.href);
   if(!['blob:','data:'].includes(url.protocol))throw Error('Exportação inválida.');
   const response=await fetch(url);if(!response.ok)throw Error('Arquivo indisponível.');
   const blob=await response.blob();if(blob.size>32*1024*1024)throw Error('Arquivo acima de 32 MiB.');
   const encoded=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',',2)[1]);reader.onerror=()=>reject(Error('Não foi possível ler o arquivo.'));reader.readAsDataURL(blob);});
   if(!bridge.saveFile(anchor.download||'ChessKing.txt',blob.type.split(';')[0]||'application/octet-stream',encoded))throw Error('Conclua a exportação anterior ou tente novamente.');
  }catch(e){alert(e.message);}
 }
 function intercept(a){if(a.hasAttribute('download')){void save(a);return true;}if(a.target==='_blank'){open(a.href);return true;}return false;}
 const original=HTMLAnchorElement.prototype.click;
 HTMLAnchorElement.prototype.click=function(){if(!intercept(this))return original.call(this);};
 document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(a&&intercept(a))e.preventDefault();},true);
 document.addEventListener('DOMContentLoaded',()=>{
  const host=document.getElementById('openHost');if(host){host.hidden=false;host.textContent='Host na rede';host.title='Hospedar neste celular ou conectar a outro Host';host.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();bridge.openLan();},true);}
  const install=document.getElementById('install');if(install)install.hidden=true;
  if(!location.pathname.endsWith('/index.html')){
   const header=document.querySelector('header');if(header){const back=document.createElement('button');back.type='button';back.textContent='Voltar ao torneio';back.onclick=()=>history.length>1?history.back():open('index.html');header.append(back);}
  }
 });
})();
