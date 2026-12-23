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
    private LinearLayout panel;
    private WebView admin;
    private AlertDialog prompt;
    private TextView status;
    private String activeIp;
    private String credential;
    HostPanel(MainActivity activity,FrameLayout root,WebView local){this.activity=activity;this.root=root;this.local=local;runtime=new MobileHostRuntime(activity);}
    boolean visible(){return panel!=null&&panel.getVisibility()==View.VISIBLE;}
    boolean active(){return panel!=null||busy;}
    void open(){
        if(panel!=null){local.setVisibility(View.GONE);panel.setVisibility(View.VISIBLE);return;}
        if(busy)return;
        if(!runtime.available()){notice("Este APK não inclui o runtime Host. Gere a variante experimental com Host para seu aparelho.");return;}
        List<String> ips=MobileHostRuntime.addresses(activity);
        if(ips.isEmpty()){notice("Nenhum IPv4 privado detectado. Conecte o Wi-Fi ou ative um hotspot antes de iniciar.");return;}
        prompt=new AlertDialog.Builder(activity).setTitle("Hospedar torneio · rede privada")
            .setItems(ips.toArray(new String[0]),(d,i)->confirm(ips.get(i)))
            .setNegativeButton("Cancelar",null).create();
        // List dialog cannot combine a message with items.
        prompt.show();
    }
    private void confirm(String ip){
        prompt=new AlertDialog.Builder(activity).setTitle("Iniciar Host neste celular?")
            .setMessage("Endereço para participantes: http://"+ip+":8081\n\nUse apenas uma rede privada confiável (HTTP sem criptografia). Mantenha o aplicativo aberto e o Wi-Fi/hotspot ativo. Os torneios do Gerenciador ficam em uma base separada do Local clássico; importe por backup JSON.")
            .setNegativeButton("Cancelar",null).setPositiveButton("Iniciar",(d,w)->start(ip)).create();prompt.show();
    }
    private void notice(String text){if(!destroyed)new AlertDialog.Builder(activity).setTitle("ChessKing Host").setMessage(text).setPositiveButton("OK",null).show();}
    private Button button(String label,Runnable action){Button b=new Button(activity);b.setAllCaps(false);b.setText(label);b.setOnClickListener(v->action.run());return b;}
    private void start(String ip){
        if(busy||destroyed)return;busy=true;activeIp=ip;
        activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        panel=new LinearLayout(activity);panel.setOrientation(LinearLayout.VERTICAL);panel.setBackgroundColor(android.graphics.Color.WHITE);
        LinearLayout bar=new LinearLayout(activity);
        bar.addView(button("Local",this::hide));bar.addView(button("Parar Host",this::requestStop));bar.addView(button("Início",()->{if(admin!=null&&!MobileHostRuntime.ORIGIN.concat("/").equals(admin.getUrl()))admin.loadUrl(MobileHostRuntime.ORIGIN+"/");}));
        panel.addView(bar);status=new TextView(activity);status.setText("Preparando servidor…");panel.addView(status);root.addView(panel,new FrameLayout.LayoutParams(-1,-1));local.setVisibility(View.GONE);
        worker.submit(()->{
            try{String key=runtime.start(ip);handler.post(()->{if(destroyed)return;credential=key;busy=false;openAdmin();});}
            catch(Exception e){handler.post(()->{if(destroyed)return;busy=false;clear();notice(e.getMessage());});}
        });
    }
    static boolean origin(String raw){
        try{URI u=new URI(raw);return "http".equals(u.getScheme())&&"127.0.0.1".equals(u.getHost())&&u.getPort()==8080&&u.getRawUserInfo()==null;}catch(Exception e){return false;}
    }
    static boolean page(String raw){
        if(!origin(raw))return false;
        String path=Uri.parse(raw).getPath();
        return "/".equals(path)||"/reports/documents.html".equals(path)||"/reports/statistics.html".equals(path)||"/reports/display.html".equals(path);
    }
    static boolean download(String raw){
        if(!origin(raw))return false;
        String path=Uri.parse(raw).getPath();
        return path!=null&&(path.equals("/api/v1/catalog/backup")||path.matches("/api/v1/sessions/[0-9a-f-]{36}/(backup|standings|rounds|cross|return)"));
    }
    private void openAdmin(){
        if(panel==null)return;
        CookieManager cm=CookieManager.getInstance();
        // HttpOnly cookie authenticates every HTTP request on the private loopback port.
        cm.setCookie(MobileHostRuntime.ORIGIN,"ck_mobile_admin="+credential+"; Path=/; HttpOnly; SameSite=Strict",ok->{
            if(destroyed||panel==null)return;
            if(!ok){stopNow();notice("Não foi possível autenticar o painel local.");return;}
            admin=new WebView(activity);
            WebSettings s=admin.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
            s.setAllowFileAccess(false);s.setAllowContentAccess(true);s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);
            s.setSupportMultipleWindows(false);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setCacheMode(WebSettings.LOAD_NO_CACHE);
            cm.setAcceptThirdPartyCookies(admin,false);
            admin.setWebViewClient(new WebViewClient(){
                @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
                    String url=r.getUrl().toString();if(!r.isForMainFrame())return true;
                    if(origin(url)&&"/local/".equals(r.getUrl().getPath())){hide();return true;}
                    if(download(url)){export(url,null);return true;}return !page(url);
                }
                @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
                    if(origin(r.getUrl().toString())&&(!r.isForMainFrame()||page(r.getUrl().toString())||download(r.getUrl().toString())))return null;
                    return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
                }
                @Override public void onReceivedSslError(WebView w,SslErrorHandler h,SslError e){h.cancel();}
                @Override public void onReceivedError(WebView w,WebResourceRequest r,WebResourceError e){if(r.isForMainFrame()&&status!=null)status.setText("Host indisponível. Confira a rede e reinicie quando necessário.");}
            });
            admin.setWebChromeClient(new WebChromeClient(){
                @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams params){return activity.chooseFile(cb,page(w.getUrl()));}
            });
            admin.setDownloadListener((url,agent,disposition,mime,len)->{if(download(url))export(url,disposition);else notice("Exportação deste formato ainda não disponível no painel experimental. Use o backup JSON ou CSV.");});
            panel.addView(admin,new LinearLayout.LayoutParams(-1,0,1));status.setText("Host ativo · http://"+activeIp+":8081");
            admin.loadUrl(MobileHostRuntime.ORIGIN+"/");
            handler.postDelayed(monitor,2500);
        });
    }
    private final Runnable monitor=new Runnable(){public void run(){
        if(destroyed||panel==null||busy)return;
        worker.submit(()->{boolean live=runtime.running();handler.post(()->{
            if(destroyed||panel==null||busy)return;
            if(!live){stopNow();notice("O runtime parou. Os dados persistidos foram preservados; reinicie o Host.");}
            else if(!MobileHostRuntime.addresses(activity).contains(activeIp)){status.setText("Endereço da rede mudou ou caiu. Retorne à mesma rede ou pare e reinicie o Host.");handler.postDelayed(this,2500);}
            else{status.setText("Host ativo · http://"+activeIp+":8081");handler.postDelayed(this,2500);}
        });});
    }};
    void hide(){if(panel!=null){panel.setVisibility(View.GONE);local.setVisibility(View.VISIBLE);}}
    private void export(String url,String disposition){
        if(!download(url)||busy||credential==null)return;
        final String key=credential;
        worker.submit(()->{
            HttpURLConnection c=null;
            try{
                c=(HttpURLConnection)new URL(url).openConnection(Proxy.NO_PROXY);c.setConnectTimeout(5000);c.setReadTimeout(10000);c.setInstanceFollowRedirects(false);
                c.setRequestProperty("Cookie","ck_mobile_admin="+key);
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
    private void requestStop(){
        if(busy){notice("Aguarde a inicialização.");return;}
        if(admin==null){stopNow();return;}
        admin.evaluateJavascript("location.pathname !== '/' || (typeof chesskingNetworkReady==='function' && chesskingNetworkReady())",value->{
            if(!"true".equals(value)){notice("Feche formulários e confira a fila antes de parar o Host.");return;}
            new AlertDialog.Builder(activity).setTitle("Parar servidor?")
              .setMessage("Os participantes perderão a conexão. Os torneios e convites continuam no banco. Confirme os resultados e avise os árbitros.")
              .setNegativeButton("Cancelar",null).setPositiveButton("Parar",(d,w)->stopNow()).show();
        });
    }
    private void stopNow(){
        if(busy)return;busy=true;handler.removeCallbacks(monitor);
        if(status!=null)status.setText("Encerrando servidor…");
        worker.submit(()->{runtime.stop();handler.post(()->{if(destroyed)return;busy=false;clear();});});
    }
    private void clear(){
        if(admin!=null){admin.stopLoading();panel.removeView(admin);admin.destroy();admin=null;}
        if(panel!=null){root.removeView(panel);panel=null;}
        CookieManager.getInstance().setCookie(MobileHostRuntime.ORIGIN,"ck_mobile_admin=; Path=/; HttpOnly; Max-Age=0; SameSite=Strict");
        credential=null;activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);local.setVisibility(View.VISIBLE);
    }
    void destroy(){destroyed=true;handler.removeCallbacks(monitor);if(prompt!=null)prompt.dismiss();clear();worker.submit(runtime::stop);worker.shutdown();}
}
