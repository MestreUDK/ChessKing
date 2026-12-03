/* ChessKing — cache atômico de cada versão, isolado pelo escopo da PWA. */
const VERSION='3.1.0';
const PREFIX='chessking-app:'+self.registration.scope+':';
const CACHE=PREFIX+VERSION;
const FILES=['./','./index.html','./documents.html','./documents.css','./documents.js','./documents-page.js','./display.html','./display.css','./display.js','./display-page.js','./statistics.html','./statistics.css','./statistics.js','./statistics-page.js','./style.css','./app.js','./modules/connectivity/local.js','./modules/connectivity/transfer.js','./interface.js','./backup.js','./teams.js','./teams-ui.js','./events.js','./events-ui.js','./engine.js','./registry.js','./categories.js','./arbitration.js','./exchange.js','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png'];
const urls=new Set(FILES.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',event=>{
 // Download every asset without reusing stale HTTP-cache responses. A failure
 // leaves the previous worker active. Do not skipWaiting: open pages may still
 // be using the old scripts and schema.
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES.map(p=>new Request(new URL(p,self.registration.scope),{cache:'reload'})))));
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys()){
   if(key===CACHE)continue;
   if(key.startsWith(PREFIX)){await caches.delete(key);continue;}
   // Migrate old unscoped ChessKing caches only if every entry belongs to us.
   if(/^chessking-v\d+\.\d+\.\d+$/.test(key)){
    const old=await caches.open(key),entries=await old.keys();
    if(entries.length&&entries.every(r=>r.url.startsWith(self.registration.scope)))await caches.delete(key);
   }
  }
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;
 const url=new URL(req.url);if(!url.href.startsWith(self.registration.scope))return;
 if(req.mode==='navigate'){url.search='';url.hash='';}
 // Only actual app routes are resolved offline; do not silently turn an unknown
 // URL into the editor or use a stale asset from another release's cache.
 if(!urls.has(url.href))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE),hit=await cache.match(url.href);
  return hit||fetch(req);
 })());
});
