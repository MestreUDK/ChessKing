package br.com.mestreudk.chessking;
import android.content.Context;
import android.net.Uri;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class AndroidStorageTest {
 @Test public void sqlitePersistsLargeUnicodeAndRejectsStaleWrites(){
  Context c=InstrumentationRegistry.getInstrumentation().getTargetContext();
  String name="ck-test-"+System.nanoTime()+".db";
  SnapshotStore first=new SnapshotStore(c,name);
  try{
   assertNull(first.readRaw());
   StringBuilder b=new StringBuilder();for(int i=0;i<800000;i++)b.append("♞漢");
   String large=b.toString();
   assertTrue(first.writeRaw(large,null));assertFalse(first.writeRaw("stale",null));
   assertEquals(large,first.readRaw());first.close();
   try(SnapshotStore second=new SnapshotStore(c,name)){
    assertEquals(large,second.readRaw());assertTrue(second.writeRaw("novo",large));assertEquals("novo",second.readRaw());
   }
  }finally{first.close();c.deleteDatabase(name);}
 }
 @Test public void rejectsForeignAndNonPageNavigation(){
  assertTrue(MainActivity.page(Uri.parse(MainActivity.HOME)));
  assertTrue(MainActivity.page(Uri.parse(MainActivity.ORIGIN+MainActivity.PREFIX+"documents.html?event=1")));
  assertFalse(MainActivity.page(Uri.parse("https://example.org/index.html")));
  assertFalse(MainActivity.page(Uri.parse(MainActivity.ORIGIN+MainActivity.PREFIX+"core/app.js")));
  assertFalse(MainActivity.asset(Uri.parse(MainActivity.ORIGIN+MainActivity.PREFIX+"%2e%2e/secret")));
  assertFalse(MainActivity.asset(Uri.parse(MainActivity.ORIGIN+":444"+MainActivity.PREFIX+"index.html")));
 }
 @Test public void acceptsOnlyPrivateHostLinks(){
  LanAddress a=LanAddress.parse("192.168.1.10:8081","/arbiter");
  assertEquals("http://192.168.1.10:8081/arbiter",a.url);
  assertTrue(a.page("http://192.168.1.10:8081/display"));
  assertTrue(a.sameOrigin("http://192.168.1.10:8081/api/v1/arbiter"));
  assertFalse(a.page("http://192.168.1.10:8081/api/v1/arbiter"));
  assertFalse(a.sameOrigin("http://192.168.1.11:8081/arbiter"));
  assertFalse(a.sameOrigin("http://192.168.1.10:8080/arbiter"));
  String token=new String(new char[43]).replace('\0','a');
  assertEquals("http://10.0.0.2:8081/arbiter#"+token,LanAddress.parse("http://10.0.0.2:8081/arbiter#"+token,"/").url);
  for(String bad:new String[]{"http://example.org:8081","http://127.0.0.1:8081","http://192.168.1.2:8081/local/","https://192.168.1.2:8081","http://192.168.1.2:8081@8.8.8.8","http://172.32.0.1","http://192.168.1.2:8081/arbiter#bad","http://192.168.1.2:8081/?x=y"}){
   try{LanAddress.parse(bad,"/");fail("Aceitou endereço inválido");}catch(IllegalArgumentException expected){}
  }
 }
 @Test public void embeddedRuntimeCanExecuteSqlite() throws Exception {
  Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();
  MobileHostRuntime runtime=new MobileHostRuntime(context);
  org.junit.Assume.assumeTrue("APK cliente sem runtime",runtime.executable().isFile());
  assertTrue(runtime.available());
  java.lang.ProcessBuilder builder=new java.lang.ProcessBuilder(runtime.executable().getAbsolutePath(),"--jitless","-e",
      "const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync(':memory:');db.exec('CREATE TABLE t(x); INSERT INTO t VALUES (42)');if(db.prepare('SELECT x FROM t').get().x!==42)process.exit(1);db.close();");
  builder.environment().put("LD_LIBRARY_PATH",runtime.executable().getParent());
  builder.redirectErrorStream(true);
  java.lang.Process p=builder.start();
  try{assertTrue("Runtime não terminou",p.waitFor(30,TimeUnit.SECONDS));assertEquals(0,p.exitValue());}
  finally{if(p.isAlive())p.destroyForcibly();}
 }
 @Test public void hostEditionOpensManagerWithoutLan() throws Exception {
  Context c=InstrumentationRegistry.getInstrumentation().getTargetContext();
  org.junit.Assume.assumeTrue("APK cliente sem runtime",new MobileHostRuntime(c).available());
  try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)){
   for(int i=0;i<80;i++){
    AtomicReference<String> result=new AtomicReference<>();CountDownLatch latch=new CountDownLatch(1);
    scenario.onActivity(a->{WebView w=a.managerView();if(w==null){latch.countDown();return;}w.evaluateJavascript("Boolean(document.getElementById('new-tournament') && document.getElementById('network-pill').textContent === 'Somente neste dispositivo')",r->{result.set(r);latch.countDown();});});
    assertTrue(latch.await(4,TimeUnit.SECONDS));if("true".equals(result.get()))return;Thread.sleep(250);
   }
   fail("Gerenciador Local não carregou");
  }
 }
 @Test public void hostEditionLoadsBundledLiveWithoutNetworkOrBridge() throws Exception {
  Context c=InstrumentationRegistry.getInstrumentation().getTargetContext();
  org.junit.Assume.assumeTrue("APK cliente sem runtime",new MobileHostRuntime(c).available());
  try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)){
   boolean opened=false;
   for(int i=0;i<80;i++){
    AtomicReference<String> result=new AtomicReference<>();CountDownLatch latch=new CountDownLatch(1);
    final boolean navigating=opened;
    scenario.onActivity(a->{WebView w=a.managerView();if(w==null){latch.countDown();return;}
     w.evaluateJavascript(navigating?"Boolean(document.getElementById('config-form') && window.ChessLivePlatform && typeof ChessKingNative==='undefined')":"Boolean(document.getElementById('open-live') && typeof chesskingNetworkReady==='function' && chesskingNetworkReady())",r->{result.set(r);latch.countDown();});});
    assertTrue(latch.await(4,TimeUnit.SECONDS));
    if("true".equals(result.get())){
     if(opened)return;
     scenario.onActivity(a->a.managerView().loadUrl(MobileHostRuntime.ORIGIN+"/live/live.html"));opened=true;
    }
    Thread.sleep(250);
   }
   fail("Live nativo não carregou");
  }
 }
 @Test public void organizerNavigationIsRestrictedToLoopback(){
  assertTrue(HostPanel.page("http://127.0.0.1:8080/"));
  assertTrue(HostPanel.page("http://127.0.0.1:8080/live/live.html"));
  assertTrue(HostPanel.page("http://127.0.0.1:8080/live/statistics.html?live=1"));
  assertTrue(HostPanel.liveNetwork("https://example.supabase.co/auth/v1/token?grant_type=password"));
  assertTrue(HostPanel.liveNetwork("https://example.supabase.co/functions/v1/chessking-live"));
  assertFalse(HostPanel.liveNetwork("https://example.supabase.co.evil.org/functions/v1/chessking-live"));
  assertFalse(HostPanel.liveNetwork("https://example.supabase.co:444/auth/v1/token"));
  assertFalse(HostPanel.liveNetwork("http://example.supabase.co/auth/v1/token"));
  assertFalse(HostPanel.liveNetwork("https://example.supabase.co/rest/v1/private"));
  assertFalse(HostPanel.page("https://example.supabase.co/auth/v1/token"));
  assertTrue(HostPanel.page("http://127.0.0.1:8080/reports/documents.html?event=1"));
  assertFalse(HostPanel.page("http://192.168.1.10:8080/"));
  assertFalse(HostPanel.page("http://127.0.0.1:8081/"));
  assertFalse(HostPanel.page("http://127.0.0.1:8080/api/v1/catalog"));
  assertTrue(HostPanel.download("http://127.0.0.1:8080/api/v1/catalog/backup"));
  assertFalse(HostPanel.download("http://192.168.1.10:8080/api/v1/catalog/backup"));
 }
 @Test public void legacyMigrationEnvelopePreservesData() throws Exception {
  String raw="{\"events\":[{\"name\":\"♞\"}],\"registry\":[],\"teamEvents\":[],\"meetings\":[]}";
  org.json.JSONObject envelope=new org.json.JSONObject(LegacyMigration.envelope(raw));
  assertEquals("ChessKing",envelope.getString("format"));assertEquals(10,envelope.getInt("version"));
  assertEquals("♞",envelope.getJSONArray("events").getJSONObject(0).getString("name"));
  assertEquals(0,envelope.getJSONArray("meetings").length());
 }
 @Test public void opensBundledCoreInWebView() throws Exception {
  Context c=InstrumentationRegistry.getInstrumentation().getTargetContext();
  org.junit.Assume.assumeFalse("APK Host abre o Gerenciador",new MobileHostRuntime(c).available());
  try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)){
   AtomicReference<String> value=new AtomicReference<>();
   // Poll resource loading from the test thread without blocking the UI thread.
   for(int i=0;i<80;i++){
    CountDownLatch latch=new CountDownLatch(1);
    scenario.onActivity(a->{
     WebView w=(WebView)((android.widget.FrameLayout)((android.view.ViewGroup)a.findViewById(android.R.id.content)).getChildAt(0)).getChildAt(0);
     w.evaluateJavascript("Boolean(window.ChessEngine && window.ChessKingAndroidStorage && document.getElementById('newEvent') && !document.getElementById('openHost').hidden && document.getElementById('openHost').textContent === 'Host na rede')",r->{value.set(r);latch.countDown();});
    });
    assertTrue(latch.await(4,TimeUnit.SECONDS));
    if("true".equals(value.get()))return;
    Thread.sleep(250);
   }
   fail("Core offline não carregou");
  }
 }
}
