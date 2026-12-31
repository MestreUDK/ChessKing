/* ChessKing — cache atômico de cada versão, isolado pelo escopo da PWA. */
const VERSION='3.9.10';
const PREFIX='chessking-app:'+self.registration.scope+':';
const CACHE=PREFIX+VERSION;
const FILES=['./','./index.html','./live.html','./live-display.html','./modules/live/display-page.js','./assets/css/live.css','./modules/live/project-config.js','./modules/live/client.js','./modules/live/platform.js','./modules/live/sync.js','./modules/live/page.js','./modules/live/meetings.js','./modules/live/meetings-ui.js','./modules/live/arbitration.js','./modules/live/advanced.js','./modules/live/complement.js','./modules/live/reports-source.js','./documents.html','./assets/css/documents.css','./modules/documents/documents.js','./modules/documents/documents-page.js','./display.html','./assets/css/display.css','./modules/display/display.js','./modules/display/display-page.js','./statistics.html','./assets/css/statistics.css','./modules/statistics/statistics.js','./modules/statistics/statistics-page.js','./assets/css/style.css','./assets/css/theme.css','./assets/css/print.css','./core/app.js','./modules/connectivity/catalog.js','./modules/connectivity/manager-view.js','./modules/connectivity/manager-reports.js','./modules/connectivity/manager-registry.js','./assets/css/manager-reports.css','./modules/connectivity/manager-round.js','./assets/css/manager-round.css','./modules/connectivity/manager-settings.js','./assets/css/manager-settings.css','./modules/connectivity/manager-editor.js','./assets/css/manager-editor.css','./modules/connectivity/local.js','./modules/connectivity/download.js','./modules/connectivity/providers.js','./modules/connectivity/operations.js','./modules/connectivity/transfer.js','./core/interface.js','./modules/backup/backup.js','./modules/teams/teams.js','./modules/teams/teams-ui.js','./modules/events/events.js','./modules/events/events-ui.js','./core/engine.js','./core/tournament.js','./modules/players/registry.js','./modules/players/categories.js','./modules/arbitration/arbitration.js','./modules/exchange/exchange.js','./manifest.webmanifest','./assets/icons/icon.svg','./assets/icons/icon-192.png','./assets/icons/icon-512.png'];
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
  // A maintainer can bind/rotate the public project after publishing the app.
  // Prefer the current public config online, retaining the previous one offline.
  if(url.href===new URL('modules/live/project-config.js',self.registration.scope).href){
   try{const fresh=await fetch(req,{cache:'no-store'});if(fresh.ok){await cache.put(url.href,fresh.clone());return fresh;}if(!hit)return fresh;}catch(e){if(!hit)throw e;}
  }
  return hit||fetch(req);
 })());
});
