/* Platform adapter: one Live UI, browser-public links, loopback-only native routing. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ChessLivePlatform=api;})(globalThis,function(){
'use strict';
const PUBLIC='https://mestreudk.github.io/ChessKing/';
function native(loc){return loc.protocol==='http:'&&loc.hostname==='127.0.0.1'&&loc.pathname.startsWith('/live/');}
function shareBase(loc,page){if(!['live.html','live-display.html'].includes(page))throw Error('Página Live inválida.');const u=new URL(page,native(loc)?PUBLIC:loc.href);if(u.protocol!=='https:')throw Error('O link público precisa usar HTTPS.');return u.href;}
function invite(raw){const u=new URL(raw.trim());if(u.protocol!=='https:'||u.username||u.password||u.search||!u.pathname.endsWith('/live.html')||u.href.length>4096)throw Error('Link de convite inválido.');const q=new URLSearchParams(u.hash.slice(1)),token=q.get('invite');if(!/^[a-f0-9]{48}$/.test(token??'')&&!/^CK-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/i.test(token??''))throw Error('Convite inválido.');return {url:q.get('url'),key:q.get('key'),token};}
return {native,shareBase,invite,PUBLIC};
});
