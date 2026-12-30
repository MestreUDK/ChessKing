'use strict';
const {app,BrowserWindow,Menu,dialog,session,shell,webContents}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const {ORIGIN,isPage,isResource,isDownload,isLivePage,options}=require('./policy.cjs');
const {startServer}=require('./child.cjs');
const {resolveStorage}=require('./storage.cjs');
const smoke=process.argv.includes('--desktop-smoke');
const root=app.isPackaged?path.dirname(process.execPath):path.resolve(__dirname,'../..');
const storage=resolveStorage(root,{localAppData:process.env.LOCALAPPDATA,smoke});
const {data,profile}=storage;
const node=path.join(root,'runtime','node.exe');
const result=path.join(root,'desktop-smoke-result.json');
const version=require(path.join(root,'package.json')).version;
let main=null,host=null,lan=false,busy=true,quitting=false,allowQuit=false,transition=null;
function showError(message){if(!smoke)dialog.showErrorBox('ChessKing — atenção',String(message));}
function focus(){if(main&&!main.isDestroyed()){if(main.isMinimized())main.restore();main.show();main.focus();}}
function lockNavigation(contents){
 contents.on('will-navigate',(event,legacyUrl)=>{const url=event.url||legacyUrl;if(isDownload(url)){event.preventDefault();contents.downloadURL(url);}else if(!isPage(url))event.preventDefault();});
 contents.on('will-redirect',(event,legacyUrl)=>{if(!isPage(event.url||legacyUrl))event.preventDefault();});
 contents.on('will-attach-webview',event=>event.preventDefault());
 contents.setWindowOpenHandler(({url})=>{
  if(!isPage(url))return {action:'deny'};
  return {action:'allow',overrideBrowserWindowOptions:{width:1100,height:800,minWidth:600,minHeight:440,autoHideMenuBar:false,webPreferences:options(),icon:path.join(root,'assets/icons/icon-192.png')}};
 });
}
function configureSession(){
 const s=session.defaultSession;
 s.setPermissionRequestHandler((wc,permission,callback,details)=>callback(permission==='clipboard-sanitized-write'&&isPage(details.requestingUrl||wc?.getURL())));
 s.setPermissionCheckHandler((wc,permission,origin)=>permission==='clipboard-sanitized-write'&&origin===ORIGIN&&isPage(wc?.getURL()));
 s.webRequest.onBeforeRequest((details,callback)=>{let source;try{source=(details.webContents||(details.webContentsId?webContents.fromId(details.webContentsId):null))?.getURL();}catch{}callback({cancel:!isResource(details.url,source)});});
 s.on('will-download',(event,item)=>{
  if(!isResource(item.getURL())){event.preventDefault();return;}
  // Retain Chromium's Save dialog; don't automatically overwrite existing files.
  if(smoke){item.setSavePath(path.join(data,'smoke-download'));return;}
  item.setSaveDialogOptions({title:'Salvar arquivo — ChessKing',defaultPath:path.join(app.getPath('downloads'),path.basename(item.getFilename()))});
 });
}
async function readyToSwitch(){
 if(!main||main.isDestroyed())return false;
 const url=main.webContents.getURL();
 if(isLivePage(url)&&new URL(url).pathname.endsWith('/live.html'))return main.webContents.executeJavaScript("typeof chesskingLiveReady==='function' && chesskingLiveReady()");
 if(new URL(url).origin===ORIGIN&&new URL(url).pathname==='/')return main.webContents.executeJavaScript("typeof chesskingNetworkReady==='function' && chesskingNetworkReady()");
 return main.webContents.executeJavaScript("!document.querySelector('dialog[open]')");
}
async function openScreen(which){
 if(busy||quitting||!main||main.isDestroyed())return;
 if(!smoke&&!(await readyToSwitch())){showError('Salve os resultados, feche formulários e resolva a fila antes de alternar.');return;}
 await main.loadURL(ORIGIN+(which==='local'?'/local/':which==='live'?'/live/live.html':'/'));focus();
}
async function pdf(){
 const w=BrowserWindow.getFocusedWindow();if(!w||!isPage(w.webContents.getURL())||busy)return;
 try{const {canceled,filePath}=await dialog.showSaveDialog(w,{title:'Salvar documento em PDF',defaultPath:'ChessKing.pdf',filters:[{name:'PDF',extensions:['pdf']}]});
 if(!canceled&&filePath){const bytes=await w.webContents.printToPDF({printBackground:true,preferCSSPageSize:true});fs.writeFileSync(filePath,bytes);}}
 catch(e){showError('Não foi possível salvar o PDF: '+e.message);}
}
function menu(){
 const safe=fn=>()=>Promise.resolve().then(fn).catch(e=>showError(e.message));
 Menu.setApplicationMenu(Menu.buildFromTemplate([
  {label:'ChessKing',submenu:[
   {label:'Todos os torneios',enabled:!busy,accelerator:'Ctrl+1',click:safe(()=>openScreen('live'))},
   {label:'Ferramentas locais e rede',enabled:!busy,accelerator:'Ctrl+3',click:safe(()=>openScreen('host'))},
   {label:'Local clássico — dados antigos',enabled:!busy,accelerator:'Ctrl+2',click:safe(()=>openScreen('local'))},
   {type:'separator'},
   {label:lan?'Desativar rede local':'Ativar rede local…',enabled:!busy,click:safe(()=>{if(!transition){transition=changeNetwork(!lan).finally(()=>{transition=null;});}return transition;})},
   {label:lan?'Rede privada ativa (porta 8081)':'Rede desativada',enabled:false},
   {type:'separator'},
   {label:'Abrir pasta de dados',enabled:!busy,click:safe(async()=>{const e=await shell.openPath(data);if(e)showError(e);})},
   {label:'Sair',accelerator:'Alt+F4',click:()=>app.quit()}
  ]},
  {label:'Editar',submenu:[{role:'undo',label:'Desfazer'},{role:'redo',label:'Refazer'},{type:'separator'},{role:'cut',label:'Recortar'},{role:'copy',label:'Copiar'},{role:'paste',label:'Colar'},{role:'selectAll',label:'Selecionar tudo'}]},
  {label:'Visualizar',submenu:[{role:'reload',label:'Recarregar',enabled:!busy},{role:'resetZoom',label:'Tamanho original'},{role:'zoomIn',label:'Aumentar zoom'},{role:'zoomOut',label:'Diminuir zoom'},{role:'togglefullscreen',label:'Tela cheia'}]},
  {label:'Documento',submenu:[{label:'Imprimir…',accelerator:'Ctrl+P',enabled:!busy,click:()=>{const w=BrowserWindow.getFocusedWindow();if(w&&isPage(w.webContents.getURL()))w.webContents.print({},(ok,error)=>{if(!ok&&error!=='Print job canceled')showError(error||'Impressão não concluída.');});}},{label:'Salvar página em PDF…',enabled:!busy,click:safe(pdf)}]},
  {label:'Ajuda',submenu:[{label:'Sobre o ChessKing',click:()=>dialog.showMessageBox({type:'info',title:'Sobre',message:'ChessKing '+version,detail:(storage.installed?'Edição instalada':'Edição portátil')+' • Desktop Windows • Local, Host e Live experimental\nProf.º Vinícius de Moraes'})}]}
 ]));
}
async function launch(enabled){
 const instance=startServer({root,node,data,lan:enabled,onExit:error=>{
  if(host!==instance||quitting||busy)return;
  showError('O servidor interno parou. '+error.message+'\nAbra novamente o ChessKing.');app.quit();
 }});
 host=instance;
 try{await instance.started;}catch(e){try{await instance.stop();}catch{}if(host===instance)host=null;throw e;}
 lan=enabled;
}
async function changeNetwork(enabled,confirmed=false){
 if(busy||quitting||enabled===lan)return;
 const ready=readyToSwitch;
 if(!confirmed&&!(await ready())){showError('Salve as seleções, feche os formulários e confira a fila antes de alterar a rede.');return;}
 if(!confirmed){const {response}=await dialog.showMessageBox(main,{type:'warning',title:'Rede local ChessKing',buttons:['Cancelar',enabled?'Ativar rede':'Desativar rede'],defaultId:0,cancelId:0,message:enabled?'Ativar colaboração na rede privada?':'Encerrar o acesso pela rede?',detail:'O torneio e a base SQLite permanecem os mesmos. Avise os árbitros antes de continuar. O servidor será reiniciado; convites e dados persistem. Use somente redes privadas confiáveis. O HTTP não é criptografado. Não encaminhe portas para a internet.'});if(response!==1)return;}
 if(!confirmed&&!(await ready())){showError('Uma edição começou. Termine a operação antes de alterar a rede.');return;}
 busy=true;menu();
 // Close report windows before restart; local storage is kept in the persistent profile.
 for(const w of BrowserWindow.getAllWindows())if(w!==main)w.destroy();
 try{
  await main.loadURL('about:blank'); // trusted main-process navigation, no exposed preload.
  const previous=host;host=null;await previous.stop();
  try{await launch(enabled);}catch(e){showError('Não foi possível alterar a rede. '+e.message+'\nRestaurando o modo somente neste PC.');await launch(false);}
  await main.loadURL(ORIGIN+'/live/live.html');
 }catch(e){showError(e.message);app.quit();}
 finally{busy=false;menu();}
}
async function shutdown(){
 if(quitting)return;quitting=true;busy=true;menu();
 // Keep the last windows alive until the server has safely closed the database.
 try{if(transition)await transition;if(host)await host.stop();}catch(e){showError(e.message);}
 allowQuit=true;app.quit();
}
function createWindow(){
 main=new BrowserWindow({width:1280,height:850,minWidth:760,minHeight:520,show:false,title:'ChessKing '+version,icon:path.join(root,'assets/icons/icon-192.png'),backgroundColor:'#152c27',webPreferences:options()});
 main.on('close',event=>{if(!allowQuit){event.preventDefault();app.quit();}});
 main.on('closed',()=>{main=null;});
}
async function runSmoke(){
 const assert=require('node:assert/strict');
 const checks=[];
 const check=(name,value)=>{assert(value,name);checks.push(name);};
 const get=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(3000)});return r.json();};
 check('Gerenciador principal',await main.webContents.executeJavaScript("!!document.querySelector('#sessions') && !!document.querySelector('#new')"));
 await openScreen('local');
 check('Janela Local',await main.webContents.executeJavaScript("document.title.includes('ChessKing') && !!document.querySelector('#openHost')"));
 await main.webContents.executeJavaScript("localStorage.setItem('desktop-smoke','ok')");
 await openScreen('host');
 check('Painel Host',await main.webContents.executeJavaScript("!!document.querySelector('#new-tournament')"));
 await openScreen('live');
 check('Live integrado',await main.webContents.executeJavaScript("!!document.querySelector('#config-form') && typeof ChessLivePlatform!=='undefined' && typeof require==='undefined'"));
 await openScreen('host');
 const downloaded=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Download não concluído')),12000);session.defaultSession.once('will-download',(_e,item)=>{item.once('done',(_ev,state)=>{clearTimeout(timer);state==='completed'?resolve():reject(Error('Download '+state));});});});
 await main.webContents.executeJavaScript("const a=document.createElement('a');a.href='/api/v1/catalog/backup';a.click();true",true);
 await downloaded;
 check('Backup JSON pelo Desktop',!!JSON.parse(fs.readFileSync(path.join(data,'smoke-download'),'utf8')));
 check('Rede desligada por padrão',!(await get(ORIGIN+'/api/v1/config')).lanEnabled);
 await changeNetwork(true,true);
 check('Rede ativa',(await get(ORIGIN+'/api/v1/config')).lanEnabled);
 check('Servidor de espectadores separado',(await get('http://127.0.0.1:8081/api/v1/health')).mode==='viewer');
 await changeNetwork(false,true);
 check('Rede novamente desligada',!(await get(ORIGIN+'/api/v1/config')).lanEnabled);
 await openScreen('local');
 check('Perfil Local persistente',await main.webContents.executeJavaScript("localStorage.getItem('desktop-smoke')==='ok'"));
 check('Renderer isolado',await main.webContents.executeJavaScript("typeof require==='undefined' && typeof process==='undefined'"));
 check('PDF nativo',(await main.webContents.printToPDF({})).subarray(0,4).toString()==='%PDF');
 const popup=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Janela auxiliar não abriu')),10000);main.webContents.once('did-create-window',w=>{clearTimeout(timer);resolve(w);});});
 await main.webContents.executeJavaScript("window.open('/local/documents.html','_blank','noopener'); true",true);
 const w=await popup;
 for(let i=0;i<100&&(!isPage(w.webContents.getURL())||w.webContents.isLoading());i++)await new Promise(r=>setTimeout(r,100));
 check('Janela auxiliar',isPage(w.webContents.getURL()));w.destroy();
 await host.stop();host=null;
 check('SQLite criado',fs.existsSync(path.join(data,'chessking-host.db')));
 check('Pasta de dados da edição',storage.installed?storage.persistent===path.join(process.env.LOCALAPPDATA,'ChessKing','data'):storage.persistent===path.join(root,'data'));
 fs.writeFileSync(result,JSON.stringify({ok:true,checks,installed:storage.installed,persistent:storage.persistent},null,2));
 allowQuit=true;app.quit();
}
try{
 fs.mkdirSync(profile,{recursive:true});
 app.setPath('userData',profile);
 app.setPath('sessionData',profile);
 app.setName('ChessKing');
 app.setAppUserModelId('br.com.mestreudk.chessking');
 if(!app.requestSingleInstanceLock()){allowQuit=true;app.quit();}
 else{
  app.on('second-instance',focus);
  app.on('web-contents-created',(_event,contents)=>lockNavigation(contents));
  app.on('before-quit',event=>{if(!allowQuit){event.preventDefault();void shutdown();}});
  app.on('window-all-closed',()=>app.quit());
  app.whenReady().then(async()=>{
   if(!fs.existsSync(node))throw Error('Runtime ausente. Extraia todos os arquivos do pacote.');
   configureSession();menu();await launch(false);createWindow();
   if(quitting)return;await main.loadURL(ORIGIN+'/live/live.html');main.maximize();main.show();busy=false;menu();
   if(smoke)await runSmoke();
  }).catch(async e=>{
   if(smoke){fs.writeFileSync(result,JSON.stringify({ok:false,error:e.stack||e.message}));}
   else showError('Não foi possível iniciar. Feche outras instâncias do ChessKing e verifique as portas 8080/8081.\n'+e.message);
   await shutdown();
  });
 }
}catch(e){showError(e.message);allowQuit=true;app.quit();}
