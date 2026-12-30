package br.com.mestreudk.chessking;

import android.app.AlertDialog;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.SslErrorHandler;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URI;
import java.net.URL;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

/** Organizer loopback panel. No JavaScript bridge and no public admin access. */
final class HostPanel {
    private final MainActivity activity;
    private final FrameLayout root;
    private final WebView local;
    private final MobileHostRuntime runtime;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final Handler handler=new Handler(Looper.getMainLooper());
    private boolean busy;
    private volatile boolean destroyed;
    private volatile boolean livePageActive;
    private LinearLayout panel;
    private WebView admin;
    private AlertDialog prompt;
    private TextView status;
    private String activeIp;
    private String credential;
    private int generation;
    HostPanel(MainActivity activity,FrameLayout root,WebView local){this.activity=activity;this.root=root;this.local=local;runtime=new MobileHostRuntime(activity);}
    boolean visible(){return panel!=null&&panel.getVisibility()==View.VISIBLE;}
    boolean active(){return panel!=null||busy;}
    boolean available(){return runtime.available();}
    void open(){
        if(panel!=null){local.setVisibility(View.GONE);panel.setVisibility(View.VISIBLE);return;}
        if(!available()){notice("Este APK não inclui o runtime Host. Use a edição Host para ter o Gerenciador unificado.");return;}
        panel=new LinearLayout(activity);panel.setOrientation(LinearLayout.VERTICAL);panel.setBackgroundColor(0xff152c27);
        LinearLayout bar=new LinearLayout(activity);
        bar.setGravity(android.view.Gravity.END);
        Button tools=button("Rede e ferramentas ▾",this::networkMenu);tools.setTextColor(0xffeaf2ec);tools.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xff25433a));bar.addView(tools);
        panel.addView(bar);status=new TextView(activity);status.setTextColor(0xffd5e7c7);panel.addView(status);
        root.addView(panel,new FrameLayout.LayoutParams(-1,-1));local.setVisibility(View.GONE);
        start(null);
    }
    private void networkMenu(){
        if(busy){notice("Aguarde a operação em andamento.");return;}
        if(admin==null){start(null);return;}
        String[] options={activeIp==null?"Ativar Host na rede":"Desativar rede (continuar Local)","Conectar a outro Host","Imprimir / salvar PDF","Recarregar painel","Todos os torneios","Dados antigos","Ferramentas locais"};
        prompt=new AlertDialog.Builder(activity).setTitle("Rede e ferramentas").setItems(options,(d,i)->{
            if(i==0){if(activeIp==null)chooseNetwork();else confirmChange(null);}
            else if(i==1)ready(activity::openRemoteHost);
            else if(i==2&&admin!=null&&page(admin.getUrl()))activity.printHost(admin);
            else if(i==4){if(admin!=null&&!MobileHostRuntime.ORIGIN.concat("/live/live.html").equals(admin.getUrl()))ready(()->admin.loadUrl(MobileHostRuntime.ORIGIN+"/live/live.html"));}
            else if(i==5)legacyMenu();
            else if(i==6)ready(()->admin.loadUrl(MobileHostRuntime.ORIGIN+"/"));
            else if(i==3)new AlertDialog.Builder(activity).setTitle("Recarregar painel?").setMessage("Seleções ainda não salvas podem ser descartadas. As operações confirmadas permanecem no banco.").setNegativeButton("Cancelar",null).setPositiveButton("Recarregar",(dialog,w)->{if(!busy&&admin!=null)ready(()->admin.reload());}).show();
        }).setNegativeButton("Cancelar",null).create();prompt.show();
    }
    private void chooseNetwork(){
        List<String> ips=MobileHostRuntime.addresses(activity);
        if(ips.isEmpty()){notice("Nenhum IPv4 privado detectado. Conecte o Wi-Fi ou ative um hotspot antes de ativar a rede.");return;}
        prompt=new AlertDialog.Builder(activity).setTitle("Hospedar torneio · rede privada").setItems(ips.toArray(new String[0]),(d,i)->confirmChange(ips.get(i))).setNegativeButton("Cancelar",null).create();prompt.show();
    }
    private void ready(Runnable action){
        if(busy||admin==null){notice("Aguarde o Gerenciador ficar disponível.");return;}
        admin.evaluateJavascript("location.pathname === '/' ? (typeof chesskingNetworkReady==='function' && chesskingNetworkReady()) : location.pathname==='/live/live.html' ? (typeof chesskingLiveReady==='function' && chesskingLiveReady()) : !document.querySelector('dialog[open]')",value->{
            if(!destroyed&&"true".equals(value)&&!busy)action.run();
            else if(!destroyed)notice("Feche formulários, salve os resultados e confira a fila antes de continuar.");
        });
    }
    private void confirmChange(String ip){
        ready(()->{
            prompt=new AlertDialog.Builder(activity).setTitle(ip==null?"Desativar rede local?":"Ativar Host neste celular?")
                .setMessage((ip==null?"Os participantes serão desconectados.":"Endereço: http://"+ip+":8081. Use apenas rede privada confiável (HTTP sem criptografia).")+"\n\nO mesmo banco SQLite será mantido. Os torneios, resultados e convites permanecem.")
                .setNegativeButton("Cancelar",null).setPositiveButton("Confirmar",(d,w)->ready(()->start(ip))).create();prompt.show();
        });
    }
    private void notice(String text){if(!destroyed)new AlertDialog.Builder(activity).setTitle("ChessKing").setMessage(text).setPositiveButton("OK",null).show();}
    private Button button(String label,Runnable action){Button b=new Button(activity);b.setAllCaps(false);b.setText(label);b.setOnClickListener(v->action.run());return b;}
    private void start(String ip){
        if(busy||destroyed)return;busy=true;generation++;handler.removeCallbacks(monitor);closeAdmin();setStatus("Preparando Gerenciador…");
        worker.submit(()->{
            try{
                if(!runtime.stop())throw new IOException("O servidor anterior ainda está ativo. Tente novamente.");
                String key=runtime.start(ip);
                handler.post(()->{if(destroyed)return;activeIp=ip;credential=key;openAdmin();});
            }catch(Exception e){
                if(ip!=null&&runtime.stop()){
                    try{String key=runtime.start(null);handler.post(()->{if(destroyed)return;activeIp=null;credential=key;openAdmin();notice("Falha ao ativar rede. Gerenciador restaurado em modo Local.");});return;}catch(Exception ignored){}
                }
                handler.post(()->{if(destroyed)return;busy=false;activeIp=null;activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);setStatus("Gerenciador indisponível. Toque Rede para tentar novamente.");notice(e.getMessage());});
            }
        });
    }
    private void setStatus(String text){if(status==null)return;status.setText(text);status.setVisibility(text.equals(modeLabel())?View.GONE:View.VISIBLE);}
    private String modeLabel(){return activeIp==null?"Local · SQLite · rede desativada":"Host ativo · http://"+activeIp+":8081";}
    private void legacyMenu(){
        if(busy){notice("Aguarde a operação em andamento.");return;}
        prompt=new AlertDialog.Builder(activity).setTitle("Dados antigos do Android").setItems(new String[]{"Migrar para o Gerenciador","Exportar backup antigo"},(d,i)->{
            if(i==0){if(activeIp!=null){notice("Desative a rede antes de migrar dados antigos.");return;}ready(this::previewLegacy);}
            else activity.exportLegacy();
        }).setNegativeButton("Cancelar",null).create();prompt.show();
    }
    private void migrationBusy(boolean value){
        busy=value;if(admin!=null)admin.setVisibility(value?View.INVISIBLE:View.VISIBLE);
        setStatus(value?"Processando migração…":modeLabel());
    }
    private void previewLegacy(){
        migrationBusy(true);final String key=credential;
        worker.submit(()->{
            try{
                String raw=LegacyMigration.envelope(activity.legacyRaw());LegacyMigration api=new LegacyMigration(key);
                org.json.JSONObject preview=api.preview(raw);
                String summary=LegacyMigration.summary(preview),token=preview.getString("token");
                handler.post(()->{
                    if(destroyed)return;migrationBusy(false);
                    prompt=new AlertDialog.Builder(activity).setTitle("Prévia de migração")
                        .setMessage(summary+"\n\nMesclar sem sobrescrever. A cópia antiga ficará preservada, mas somente o Gerenciador será usado para operar torneios.")
                        .setNegativeButton("Cancelar",null).setPositiveButton("Migrar",(d,w)->ready(()->commitLegacy(raw,token,key))).create();prompt.show();
                });
            }catch(Exception e){handler.post(()->{if(!destroyed){migrationBusy(false);notice(e.getMessage());}});}
        });
    }
    private void commitLegacy(String raw,String token,String key){
        if(!key.equals(credential)||activeIp!=null){notice("A configuração mudou. Faça uma nova prévia.");return;}
        migrationBusy(true);worker.submit(()->{
            try{String result=LegacyMigration.summary(new LegacyMigration(key).commit(raw,token));
                handler.post(()->{if(destroyed)return;migrationBusy(false);if(admin!=null)admin.loadUrl(MobileHostRuntime.ORIGIN+"/");notice("Migração concluída.\n"+result);});}
            catch(Exception e){handler.post(()->{if(!destroyed){migrationBusy(false);notice("Confira o Gerenciador e faça nova prévia se necessário. "+e.getMessage());}});}
        });
    }
    static boolean origin(String raw){
        try{URI u=new URI(raw);return "http".equals(u.getScheme())&&"127.0.0.1".equals(u.getHost())&&u.getPort()==8080&&u.getRawUserInfo()==null;}catch(Exception e){return false;}
    }
    static boolean page(String raw){
        if(!origin(raw))return false;
        String path=Uri.parse(raw).getPath();
        return livePage(raw)||"/".equals(path)||"/reports/documents.html".equals(path)||"/reports/statistics.html".equals(path)||"/reports/display.html".equals(path);
    }
    static boolean livePage(String raw){
        if(!origin(raw))return false;
        String p=Uri.parse(raw).getPath();
        return "/live/live.html".equals(p)||"/live/live-display.html".equals(p)||"/live/documents.html".equals(p)||"/live/statistics.html".equals(p);
    }
    static boolean liveNetwork(String raw){
        try{
            URI u=new URI(raw);String h=u.getHost(),p=u.getPath();
            return "https".equals(u.getScheme())&&h!=null&&h.matches("[a-z0-9-]+\\.supabase\\.co")&&u.getPort()==-1&&u.getRawUserInfo()==null&&
                ("/auth/v1/token".equals(p)||"/auth/v1/signup".equals(p)||"/auth/v1/logout".equals(p)||"/functions/v1/chessking-live".equals(p)||"/rest/v1/ck_live_signal".equals(p));
        }catch(Exception e){return false;}
    }
    static boolean download(String raw){
        if(!origin(raw))return false;
        String path=Uri.parse(raw).getPath();
        return path!=null&&(path.equals("/api/v1/catalog/backup")||path.equals("/api/v1/catalog/meeting-backup")||path.matches("/api/v1/exports/[a-f0-9]{48}")||path.matches("/api/v1/sessions/[0-9a-f-]{36}/(backup|standings|rounds|cross|return|audit-csv)"));
    }
    private void openAdmin(){
        if(panel==null)return;
        CookieManager cm=CookieManager.getInstance();
        // HttpOnly cookie authenticates every HTTP request on the private loopback port.
        cm.setCookie(MobileHostRuntime.ORIGIN,"ck_mobile_admin="+credential+"; Path=/; HttpOnly; SameSite=Strict",ok->{
            if(destroyed||panel==null)return;
            if(!ok){worker.submit(()->runtime.stop());busy=false;setStatus("Falha de autenticação. Toque Rede para tentar novamente.");notice("Não foi possível autenticar o painel local.");return;}
            admin=new WebView(activity);
            WebSettings s=admin.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
            s.setAllowFileAccess(false);s.setAllowContentAccess(true);s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);
            s.setSupportMultipleWindows(false);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setCacheMode(WebSettings.LOAD_NO_CACHE);
            cm.setAcceptThirdPartyCookies(admin,false);
            admin.setWebViewClient(new WebViewClient(){
                @Override public void onPageStarted(WebView w,String url,android.graphics.Bitmap icon){livePageActive=livePage(url);super.onPageStarted(w,url,icon);}
                @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
                    String url=r.getUrl().toString();if(!r.isForMainFrame())return true;
                    if(origin(url)&&"/print".equals(r.getUrl().getPath())){if(!busy&&w==admin&&page(w.getUrl()))activity.printHost(w);return true;}
                    if(origin(url)&&"/local/".equals(r.getUrl().getPath())){legacyMenu();return true;}
                    if(download(url)){export(url,null);return true;}return !page(url);
                }
                @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
                    if(origin(r.getUrl().toString())&&(!r.isForMainFrame()||page(r.getUrl().toString())||download(r.getUrl().toString())))return null;
                    if(!r.isForMainFrame()&&livePageActive&&liveNetwork(r.getUrl().toString()))return null;
                    return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
                }
                @Override public void onReceivedSslError(WebView w,SslErrorHandler h,SslError e){h.cancel();}
                @Override public void onReceivedError(WebView w,WebResourceRequest r,WebResourceError e){if(r.isForMainFrame()&&status!=null)setStatus("Host indisponível. Confira a rede e reinicie quando necessário.");}
            });
            admin.setWebChromeClient(new WebChromeClient(){
                @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams params){return activity.chooseFile(cb,page(w.getUrl()));}
            });
            admin.setDownloadListener((url,agent,disposition,mime,len)->{if(download(url))export(url,disposition);else notice("Formato de exportação não autorizado. Use os botões do ChessKing.");});
            panel.addView(admin,new LinearLayout.LayoutParams(-1,0,1));busy=false;setStatus(modeLabel());
            if(activeIp!=null)activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);else activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            admin.loadUrl(MobileHostRuntime.ORIGIN+"/live/live.html");
            handler.postDelayed(monitor,2500);
        });
    }
    private final Runnable monitor=new Runnable(){public void run(){
        if(destroyed||panel==null)return;if(busy){handler.postDelayed(this,2500);return;}
        final int runGeneration=generation;
        worker.submit(()->{boolean live=runtime.running();handler.post(()->{
            if(destroyed||panel==null||runGeneration!=generation)return;if(busy){handler.postDelayed(this,2500);return;}
            if(!live){start(null);notice("O runtime parou. Tentando recuperar o Gerenciador Local.");}
            else if(activeIp!=null&&!MobileHostRuntime.addresses(activity).contains(activeIp)){setStatus("Endereço da rede mudou ou caiu. Retorne à mesma rede ou pare e reinicie o Host.");handler.postDelayed(this,2500);}
            else{setStatus(modeLabel());handler.postDelayed(this,2500);}
        });});
    }};
    private void export(String url,String disposition){
        if(!download(url)||busy||credential==null)return;
        final String key=credential;
        worker.submit(()->{
            HttpURLConnection c=null;
            try{
                c=(HttpURLConnection)new URL(url).openConnection(Proxy.NO_PROXY);c.setConnectTimeout(5000);c.setReadTimeout(10000);c.setInstanceFollowRedirects(false);
                c.setRequestProperty("Cookie","ck_mobile_admin="+key);
                c.setRequestProperty("X-ChessKing-Export-Consume","1");
                if(c.getResponseCode()!=200)throw new IOException("Exportação indisponível.");
                String header=c.getHeaderField("Content-Disposition"),mime=c.getContentType();
                String name=URLUtil.guessFileName(url,header,mime);
                if(mime!=null)mime=mime.split(";",2)[0];
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                try(InputStream in=c.getInputStream()){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1){if(out.size()+n>SnapshotStore.MAX_BYTES)throw new IOException("Arquivo acima de 32 MiB.");out.write(b,0,n);}}
                if(!destroyed&&!activity.saveHostFile(name,mime,out.toByteArray()))throw new IOException("Conclua a exportação anterior.");
            }catch(Exception e){handler.post(()->notice(e.getMessage()));}finally{if(c!=null)c.disconnect();}
        });
    }
    void back(){
        if(busy){notice("Aguarde a operação em andamento.");return;}
        if(admin!=null&&page(admin.getUrl())&&!MobileHostRuntime.ORIGIN.concat("/live/live.html").equals(admin.getUrl())){ready(()->admin.loadUrl(MobileHostRuntime.ORIGIN+"/live/live.html"));return;}
        if(admin==null&&!busy){new AlertDialog.Builder(activity).setTitle("Sair?").setNegativeButton("Cancelar",null).setPositiveButton("Sair",(d,w)->shutdown()).show();return;}
        ready(()->admin.evaluateJavascript("(()=>{const b=document.getElementById('back-catalog');if(b&&!b.hidden){b.click();return true;}return false;})()", value->{if(!destroyed&&!"true".equals(value))new AlertDialog.Builder(activity).setTitle("Sair do ChessKing?")
            .setMessage("Os dados gravados permanecem no SQLite. Se a rede estiver ativa, os participantes serão desconectados.")
            .setNegativeButton("Cancelar",null).setPositiveButton("Sair",(d,w)->shutdown()).show();}));
    }
    private void shutdown(){
        if(busy)return;busy=true;generation++;handler.removeCallbacks(monitor);closeAdmin();setStatus("Encerrando Gerenciador…");
        worker.submit(()->{boolean stopped=runtime.stop();handler.post(()->{
            if(destroyed)return;busy=false;
            if(stopped)activity.finish();else{setStatus("Servidor ainda ativo. Tente novamente.");notice("Não foi possível encerrar o servidor com segurança.");}
        });});
    }
    WebView managerView(){return admin;}
    private void closeAdmin(){
        livePageActive=false;
        if(admin!=null){admin.stopLoading();panel.removeView(admin);admin.destroy();admin=null;}
        credential=null;
    }
    void destroy(){
        destroyed=true;handler.removeCallbacks(monitor);if(prompt!=null)prompt.dismiss();closeAdmin();
        if(panel!=null){root.removeView(panel);panel=null;}
        CookieManager.getInstance().setCookie(MobileHostRuntime.ORIGIN,"ck_mobile_admin=; Path=/; HttpOnly; Max-Age=0; SameSite=Strict");
        activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        worker.submit(()->runtime.stop());worker.shutdown();
    }
}
