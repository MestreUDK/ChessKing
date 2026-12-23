package br.com.mestreudk.chessking;

import android.app.Activity;
import android.content.Intent;
import android.content.Context;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintManager;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import androidx.webkit.WebViewAssetLoader;
import org.json.JSONObject;
import java.io.*;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.HashSet;
import java.util.Arrays;
import java.util.Collections;

public final class MainActivity extends Activity {
    static final String ORIGIN = "https://appassets.androidplatform.net";
    static final String PREFIX = "/assets/www/";
    static final String HOME = ORIGIN + PREFIX + "index.html";
    private static final int PICK=41, SAVE=42;
    private WebView web;
    private LanPanel lan;
    private HostPanel host;
    private SnapshotStore store;
    private ValueCallback<Uri[]> picker;
    private File pending;
    private boolean saving;
    private static final Set<String> PAGES=new HashSet<>(Arrays.asList("index.html","documents.html","statistics.html","display.html"));
    private static final String CSP="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' data: blob:; font-src 'self' data:; manifest-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";

    static boolean asset(Uri uri) {
        if(uri==null || !"https".equals(uri.getScheme()) || !"appassets.androidplatform.net".equals(uri.getHost()) || uri.getPort()!=-1 || uri.getUserInfo()!=null)return false;
        String path=uri.getPath();
        return path!=null && path.startsWith(PREFIX) && !path.contains("..") && !path.contains("\\") && !path.contains("//");
    }
    static boolean page(Uri uri) { return asset(uri)&&PAGES.contains(uri.getPath().substring(PREFIX.length())); }
    private static WebResourceResponse blocked() { return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",Collections.emptyMap(),new ByteArrayInputStream(new byte[0])); }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(21,44,39));
        getWindow().setNavigationBarColor(Color.rgb(21,44,39));
        store=new SnapshotStore(this,"chessking-android.db");
        if(state!=null){
            String name=state.getString("pendingFile");
            if(name!=null && name.matches("ck-export-[A-Za-z0-9_-]+\\.tmp")){
                File f=new File(getCacheDir(),name);if(f.isFile())pending=f;
            }
        }
        File[] exports=getCacheDir().listFiles((dir,name)->name.startsWith("ck-export-")&&name.endsWith(".tmp"));
        if(exports!=null)for(File f:exports)if(!f.equals(pending))f.delete();
        web=new WebView(this);
        FrameLayout layout=new FrameLayout(this);
        layout.setBackgroundColor(Color.rgb(21,44,39));
        layout.addView(web,new FrameLayout.LayoutParams(-1,-1));
        if(Build.VERSION.SDK_INT>=35){
            layout.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets bars=insets.getInsets(android.view.WindowInsets.Type.systemBars()|android.view.WindowInsets.Type.displayCutout()|android.view.WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);return insets;
            });
        }
        setContentView(layout);
        lan=new LanPanel(this,layout,web);
        host=new HostPanel(this,layout,web);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true); // only the system document chooser supplies selected content URIs
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        WebView.setWebContentsDebuggingEnabled(false);
        WebViewAssetLoader loader=new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){return !req.isForMainFrame()||!page(req.getUrl());}
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                Uri uri=req.getUrl();
                if(!asset(uri)||!"GET".equals(req.getMethod())||(req.isForMainFrame()&&!page(uri)))return blocked();
                WebResourceResponse r=loader.shouldInterceptRequest(uri);
                if(r==null)return blocked();
                if(page(uri)){
                    Map<String,String> headers=new HashMap<>();
                    if(r.getResponseHeaders()!=null)headers.putAll(r.getResponseHeaders());
                    headers.put("Content-Security-Policy",CSP);
                    headers.put("Cache-Control","no-store");
                    r.setResponseHeaders(headers);
                }
                return r;
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
                return chooseFile(callback,page(Uri.parse(view.getUrl()==null?"":view.getUrl())));
            }
        });
        web.setDownloadListener((url,agent,disposition,mime,length)->message("Use os controles de exportação do ChessKing."));
        web.addJavascriptInterface(new Bridge(),"ChessKingNative");
        // Reopen Home on process recreation, not a stale WebView history or form.
        if(host.available())host.open();else web.loadUrl(HOME);
    }

    boolean chooseFile(ValueCallback<Uri[]> callback,boolean trusted){
        if(picker!=null||!trusted){callback.onReceiveValue(null);return true;}
        picker=callback;
        Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("*/*");
        try{startActivityForResult(i,PICK);}catch(Exception e){picker=null;callback.onReceiveValue(null);message("Seletor de arquivos indisponível.");}
        return true;
    }
    boolean saveHostFile(String name,String mime,byte[] bytes){
        if(bytes.length>SnapshotStore.MAX_BYTES)return false;
        return new Bridge().saveFile(name,mime,Base64.encodeToString(bytes,Base64.NO_WRAP));
    }
    WebView managerView(){return host==null?null:host.managerView();}
    String legacyRaw(){return store.readRaw();}
    void exportLegacy(){
        new Thread(()->{
            try{String raw=LegacyMigration.envelope(legacyRaw());if(!saveHostFile("ChessKing-Local-antigo.json","application/json",raw.getBytes(java.nio.charset.StandardCharsets.UTF_8)))throw new IOException("Conclua a exportação anterior.");}
            catch(Exception e){message(e.getMessage());}
        },"ChessKing-legacy-export").start();
    }
    void openRemoteHost(){if(lan!=null)lan.open();}
    void returnFromLan(){if(host!=null&&host.available())host.open();else if(web!=null)web.setVisibility(android.view.View.VISIBLE);}
    void printHost(WebView view){
        if(view==null||!HostPanel.page(view.getUrl()))return;
        try{PrintManager manager=(PrintManager)getSystemService(Context.PRINT_SERVICE);manager.print("ChessKing",view.createPrintDocumentAdapter("ChessKing"),null);}
        catch(Exception e){message("Impressão indisponível neste aparelho.");}
    }
    private void hostMenu(){
        if(host!=null&&host.available()){host.open();return;}
        new android.app.AlertDialog.Builder(this).setTitle("ChessKing Host")
          .setItems(new String[]{"Conectar a outro Host","Sobre a edição Host"},(d,i)->{if(i==0)lan.open();else host.open();})
          .setNegativeButton("Cancelar",null).show();
    }
    private void message(String text){runOnUiThread(()->Toast.makeText(this,text,Toast.LENGTH_LONG).show());}
    private static String response(boolean ok,String key,Object value){
        try{return new JSONObject().put("ok",ok).put(key,value==null?JSONObject.NULL:value).toString();}
        catch(Exception e){return "{\"ok\":false,\"error\":\"Falha de armazenamento.\"}";}
    }
    public final class Bridge {
        @JavascriptInterface public void openLan(){runOnUiThread(()->{if(lan!=null&&web!=null&&page(Uri.parse(web.getUrl()==null?"":web.getUrl())))hostMenu();});}
        @JavascriptInterface public String readSnapshot(){
            try{return response(true,"raw",store.readRaw());}
            catch(Exception e){return response(false,"error","Não foi possível ler o banco local. Preserve os dados.");}
        }
        @JavascriptInterface public String writeSnapshot(String raw,String expected,boolean initial){
            try{if(host!=null&&host.available())return response(false,"error","Use o Gerenciador SQLite. Os dados antigos ficam preservados para migração.");return response(true,"saved",store.writeRaw(raw,initial?null:expected));}
            catch(Exception e){return response(false,"error","Não foi possível gravar o torneio. Verifique o armazenamento e o limite de 32 MiB.");}
        }
        @JavascriptInterface public boolean saveFile(String name,String mime,String encoded){
            synchronized(MainActivity.this){
                if(pending!=null||saving||encoded==null||encoded.length()>((SnapshotStore.MAX_BYTES+2L)/3)*4)return false;
                File tmp=null;
                try{
                    byte[] bytes=Base64.decode(encoded,Base64.DEFAULT);
                    if(bytes.length>SnapshotStore.MAX_BYTES)return false;
                    tmp=File.createTempFile("ck-export-", ".tmp",getCacheDir());
                    try(FileOutputStream out=new FileOutputStream(tmp)){out.write(bytes);}
                    pending=tmp;
                    final String filename=safeName(name), type=safeMime(mime);
                    runOnUiThread(()->{
                        Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                        i.addCategory(Intent.CATEGORY_OPENABLE);i.setType(type);i.putExtra(Intent.EXTRA_TITLE,filename);
                        try{startActivityForResult(i,SAVE);}catch(Exception e){clearPending();message("Não foi possível abrir o seletor de destino.");}
                    });
                    return true;
                }catch(Exception e){if(tmp!=null)tmp.delete();return false;}
            }
        }
        @JavascriptInterface public void printPage(){runOnUiThread(()->{
            if(web==null||!page(Uri.parse(web.getUrl()==null?"":web.getUrl())))return;
            try{PrintManager manager=(PrintManager)getSystemService(Context.PRINT_SERVICE);manager.print("ChessKing",web.createPrintDocumentAdapter("ChessKing"),null);}
            catch(Exception e){message("Impressão indisponível neste aparelho.");}
        });}
    }
    static String safeName(String name){
        String clean=name==null?"":name.replaceAll("[\\p{Cntrl}/\\\\:*?\"<>|]","_").trim();
        if(clean.isEmpty()||clean.equals(".")||clean.equals(".."))return "ChessKing.txt";
        return clean.length()>180?clean.substring(0,180):clean;
    }
    static String safeMime(String type){
        return type!=null && type.matches("[a-zA-Z0-9.+-]+/[a-zA-Z0-9.+-]+") && type.length()<=100?type:"application/octet-stream";
    }
    private synchronized void clearPending(){if(pending!=null)pending.delete();pending=null;saving=false;}
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        Uri uri=data==null?null:data.getData();
        if(code==PICK){
            ValueCallback<Uri[]> callback=picker;picker=null;
            if(callback!=null)callback.onReceiveValue(result==RESULT_OK&&uri!=null&&"content".equals(uri.getScheme())?new Uri[]{uri}:null);
        }else if(code==SAVE){
            final File f;
            synchronized(this){
                if(saving)return;
                if(result!=RESULT_OK||uri==null||!"content".equals(uri.getScheme())||pending==null){clearPending();return;}
                f=pending;saving=true;
            }
            new Thread(()->{
                try{
                  try(InputStream in=new FileInputStream(f);OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                    if(out==null)throw new IOException("Destino indisponível");
                    byte[] bytes=new byte[65536];int n;while((n=in.read(bytes))!=-1)out.write(bytes,0,n);
                    out.flush();
                  }
                  message("Arquivo exportado.");
                }catch(Exception e){message("Falha ao salvar. Confira o destino e exporte novamente.");}
                finally{clearPending();}
            },"ChessKing-export").start();
        }
    }
    @Override protected void onSaveInstanceState(Bundle state){
        synchronized(this){if(pending!=null&&!saving)state.putString("pendingFile",pending.getName());}
        super.onSaveInstanceState(state);
    }
    @Override public void onBackPressed(){
        if(lan!=null&&lan.visible()){lan.hide();return;}
        if(host!=null&&host.visible()){host.back();return;}
        if(web!=null&&web.canGoBack())web.goBack();
        else super.onBackPressed();
    }
    @Override protected void onDestroy(){
        if(picker!=null){picker.onReceiveValue(null);picker=null;}
        if(host!=null){host.destroy();host=null;}
        if(lan!=null){lan.destroy();lan=null;}
        if(web!=null){web.removeJavascriptInterface("ChessKingNative");if(web.getParent() instanceof android.view.ViewGroup)((android.view.ViewGroup)web.getParent()).removeView(web);web.destroy();web=null;}
        if(store!=null)store.close();
        super.onDestroy();
    }
}
