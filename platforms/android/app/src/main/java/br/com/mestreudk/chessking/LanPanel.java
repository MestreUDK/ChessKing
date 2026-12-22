package br.com.mestreudk.chessking;

import android.app.AlertDialog;
import android.graphics.Color;
import android.net.http.SslError;
import android.view.View;
import android.webkit.*;
import android.widget.*;
import java.io.ByteArrayInputStream;
import java.util.Collections;

/** Separate WebView for the LAN. It never receives the offline native bridge. */
final class LanPanel {
    private final MainActivity activity;
    private final FrameLayout root;
    private final WebView local;
    private LinearLayout panel;
    private WebView remote;
    private TextView status;
    private AlertDialog dialog;
    LanPanel(MainActivity activity, FrameLayout root, WebView local) {
        this.activity=activity;this.root=root;this.local=local;
    }
    boolean visible(){return panel!=null&&panel.getVisibility()==View.VISIBLE;}
    void open() {
        if(panel!=null){local.setVisibility(View.GONE);panel.setVisibility(View.VISIBLE);return;}
        if(dialog!=null&&dialog.isShowing())return;
        LinearLayout form=new LinearLayout(activity);form.setOrientation(LinearLayout.VERTICAL);
        int p=(int)(20*activity.getResources().getDisplayMetrics().density);form.setPadding(p,0,p,0);
        TextView hint=new TextView(activity);
        hint.setText("Conecte-se a um ChessKing Host já aberto em outro dispositivo da mesma rede privada. HTTP não é criptografado; use apenas uma rede e um organizador confiáveis.");
        form.addView(hint);
        EditText input=new EditText(activity);input.setSingleLine(true);input.setHint("192.168.1.10:8081 ou link completo");
        input.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_URI);
        input.setSaveEnabled(false);input.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        input.setTransformationMethod(android.text.method.PasswordTransformationMethod.getInstance());
        form.addView(input);
        CheckBox show=new CheckBox(activity);show.setText("Mostrar endereço ou convite");
        show.setOnCheckedChangeListener((b,checked)->{input.setTransformationMethod(checked?null:android.text.method.PasswordTransformationMethod.getInstance());input.setSelection(input.length());});
        form.addView(show);
        RadioGroup roles=new RadioGroup(activity);
        String[] labels={"Árbitro","Espectador","Telão"};String[] paths={"/arbiter","/","/display"};
        for(int i=0;i<labels.length;i++){RadioButton rb=new RadioButton(activity);rb.setId(100+i);rb.setText(labels[i]);roles.addView(rb);}
        roles.check(100);form.addView(roles);
        TextView info=new TextView(activity);info.setText("O link completo determina o papel. Com apenas o endereço, informe o código na tela do Host.");form.addView(info);
        dialog=new AlertDialog.Builder(activity).setTitle("Conectar ao Host da rede").setView(form).setNegativeButton("Cancelar",null).setPositiveButton("Conectar",null).create();
        dialog.setOnShowListener(d->dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            try {LanAddress a=LanAddress.parse(input.getText().toString(),paths[roles.getCheckedRadioButtonId()-100]);dialog.dismiss();start(a);}
            catch(IllegalArgumentException e){input.setError(e.getMessage());}
        }));
        dialog.show();
    }
    private Button button(String title,Runnable action){Button b=new Button(activity);b.setText(title);b.setAllCaps(false);b.setOnClickListener(v->action.run());return b;}
    private void start(LanAddress a){
        panel=new LinearLayout(activity);panel.setOrientation(LinearLayout.VERTICAL);panel.setBackgroundColor(Color.WHITE);
        LinearLayout toolbar=new LinearLayout(activity);
        toolbar.addView(button("Local",this::hide));toolbar.addView(button("Recarregar",()->{status.setText("Reconectando…");remote.reload();}));
        toolbar.addView(button("Encerrar",this::confirmClose));panel.addView(toolbar);
        status=new TextView(activity);status.setPadding(12,4,12,4);status.setText("Conectando a "+a.origin+" · rede privada");panel.addView(status);
        remote=new WebView(activity);
        WebSettings s=remote.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setSupportMultipleWindows(false);s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);s.setMediaPlaybackRequiresUserGesture(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(remote,false);
        remote.setWebChromeClient(new WebChromeClient()); // confirm/prompt from the existing arbiter UI
        remote.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return !r.isForMainFrame()||!a.page(r.getUrl().toString());}
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
                if(a.sameOrigin(r.getUrl().toString())&&(!r.isForMainFrame()||a.page(r.getUrl().toString())))return null;
                return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onPageFinished(WebView w,String url){if(a.page(url)&&!status.getText().toString().startsWith("Falha"))status.setText(a.origin+" · rede privada");}
            @Override public void onReceivedError(WebView w,WebResourceRequest r,WebResourceError e){if(r.isForMainFrame())status.setText("Falha de conexão. Confira a rede e o Host; use Recarregar.");}
            @Override public void onReceivedHttpError(WebView w,WebResourceRequest r,WebResourceResponse e){if(r.isForMainFrame())status.setText("Falha HTTP "+e.getStatusCode()+". Confira o endereço e a porta LAN.");}
            @Override public void onReceivedSslError(WebView w,SslErrorHandler h,SslError e){h.cancel();}
        });
        remote.setDownloadListener((url,agent,d,mime,len)->Toast.makeText(activity,"Downloads não disponíveis no painel remoto.",Toast.LENGTH_SHORT).show());
        panel.addView(remote,new LinearLayout.LayoutParams(-1,0,1));
        root.addView(panel,new FrameLayout.LayoutParams(-1,-1));local.setVisibility(View.GONE);
        remote.loadUrl(a.url);
    }
    void hide(){if(panel!=null){panel.setVisibility(View.GONE);local.setVisibility(View.VISIBLE);}}
    private void confirmClose(){
        new AlertDialog.Builder(activity).setTitle("Encerrar acesso no aparelho?")
            .setMessage("Confira a fila de operações no painel de árbitro antes de encerrar. Pode ser necessário um novo convite para acessar novamente. Para voltar ao modo Local sem perder a sessão em memória, use Local.")
            .setNegativeButton("Cancelar",null).setPositiveButton("Encerrar",(d,w)->{destroy();local.setVisibility(View.VISIBLE);}).show();
    }
    void destroy(){
        if(dialog!=null){dialog.dismiss();dialog=null;}
        if(remote!=null){remote.stopLoading();panel.removeView(remote);remote.destroy();remote=null;}
        if(panel!=null){root.removeView(panel);panel=null;}
    }
}
