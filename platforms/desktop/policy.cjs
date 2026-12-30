'use strict';
// Only the administration origin, never the LAN listener or arbitrary websites.
const ORIGIN='http://127.0.0.1:8080';
const ADMIN_PAGES=new Set(['/','/local','/local/','/local/index.html','/local/display.html','/local/documents.html','/local/statistics.html','/reports/documents.html','/reports/statistics.html','/reports/display.html','/live/live.html','/live/live-display.html','/live/documents.html','/live/statistics.html']);
function isPage(raw){try{const u=new URL(raw);return u.origin===ORIGIN&&!u.username&&!u.password&&ADMIN_PAGES.has(u.pathname);}catch{return false;}}
function isLivePage(raw){try{return isPage(raw)&&new URL(raw).pathname.startsWith('/live/');}catch{return false;}}
function isLiveNetwork(raw){try{const u=new URL(raw);if(u.username||u.password||u.port||!/^([a-z0-9-]+)\.supabase\.co$/.test(u.hostname))return false;
 if(u.protocol==='wss:')return u.pathname==='/realtime/v1/websocket';
 return u.protocol==='https:'&&(['/auth/v1/token','/auth/v1/signup','/auth/v1/logout','/functions/v1/chessking-live','/rest/v1/ck_live_signal'].includes(u.pathname));
 }catch{return false;}}
function isResource(raw,source){if(isLivePage(source)&&isLiveNetwork(raw))return true;try{const u=new URL(raw);return raw==='about:blank'||(u.origin===ORIGIN&&!u.username&&!u.password)||u.protocol==='data:'||(u.protocol==='blob:'&&u.origin===ORIGIN);}catch{return false;}}
function isDownload(raw){try{const u=new URL(raw);return u.origin===ORIGIN&&!u.username&&!u.password&&(u.pathname==='/api/v1/catalog/backup'||u.pathname==='/api/v1/catalog/meeting-backup'||/^\/api\/v1\/exports\/[a-f0-9]{48}$/.test(u.pathname)||/^\/api\/v1\/sessions\/[0-9a-f-]{36}\/(backup|standings|rounds|cross|return|audit-csv)$/.test(u.pathname));}catch{return false;}}
const options=()=>({nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,allowRunningInsecureContent:false,webviewTag:false,devTools:false});
module.exports={ORIGIN,isPage,isResource,isDownload,isLivePage,isLiveNetwork,options};
