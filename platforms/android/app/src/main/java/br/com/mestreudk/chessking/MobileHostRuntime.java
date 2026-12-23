package br.com.mestreudk.chessking;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.LinkProperties;
import android.net.LinkAddress;
import android.net.NetworkCapabilities;
import java.io.*;
import java.net.*;
import java.security.SecureRandom;
import java.util.*;
import java.util.concurrent.TimeUnit;

/** Runs only the executable embedded in the signed APK. No downloaded executable. */
final class MobileHostRuntime {
    static final String ORIGIN="http://127.0.0.1:8080";
    private final Context app;
    private Process process;
    private File code;
    private String secret;
    MobileHostRuntime(Context c){app=c.getApplicationContext();}
    File executable(){return new File(app.getApplicationInfo().nativeLibraryDir,"libchessking_node.so");}
    boolean available(){return executable().isFile()&&executable().canExecute();}
    static List<String> addresses(Context context){
        Set<String> result=new TreeSet<>();
        try{
            Enumeration<NetworkInterface> all=NetworkInterface.getNetworkInterfaces();
            while(all!=null&&all.hasMoreElements()){
                NetworkInterface n=all.nextElement();
                if(!n.isUp()||n.isLoopback()||n.isPointToPoint()||n.getName().matches("(?i)(rmnet|ccmni|pdp|tun|ppp).*"))continue;
                Enumeration<InetAddress> ips=n.getInetAddresses();
                while(ips.hasMoreElements()){
                    InetAddress ip=ips.nextElement();
                    if(ip instanceof Inet4Address&&LanAddress.privateIp(ip.getHostAddress()))result.add(ip.getHostAddress());
                }
            }
        }catch(Exception ignored){}
        // On newer Android versions getifaddrs may omit interfaces; obtain Wi-Fi/Ethernet links from Android as well.
        try{
            ConnectivityManager cm=(ConnectivityManager)context.getSystemService(Context.CONNECTIVITY_SERVICE);
            if(cm!=null)for(Network n:cm.getAllNetworks()){
                NetworkCapabilities caps=cm.getNetworkCapabilities(n);
                if(caps==null||(!caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)&&!caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)))continue;
                LinkProperties props=cm.getLinkProperties(n);
                if(props!=null)for(LinkAddress link:props.getLinkAddresses()){
                    InetAddress ip=link.getAddress();if(ip instanceof Inet4Address&&LanAddress.privateIp(ip.getHostAddress()))result.add(ip.getHostAddress());
                }
            }
        }catch(Exception ignored){}
        return new ArrayList<>(result);
    }
    private void copy(String name,File output)throws IOException{
        String[] list=app.getAssets().list(name);
        if(list!=null&&list.length>0){
            if(!output.mkdirs()&&!output.isDirectory())throw new IOException("Pasta indisponível.");
            for(String child:list)copy(name+"/"+child,new File(output,child));
        }else{
            try(InputStream in=app.getAssets().open(name);OutputStream out=new FileOutputStream(output)){
                byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)out.write(b,0,n);
            }
        }
    }
    private static void remove(File f){if(f==null)return;File[] children=f.listFiles();if(children!=null)for(File c:children)remove(c);f.delete();}
    synchronized String start(String ip)throws Exception{
        if(process!=null)throw new IOException("Host já iniciado.");
        if(!available())throw new IOException("Este APK não contém o runtime Host para a arquitetura do aparelho.");
        if(ip!=null&&!addresses(app).contains(ip))throw new IOException("Endereço local indisponível. Conecte o Wi-Fi ou hotspot.");
        byte[] key=new byte[32];new SecureRandom().nextBytes(key);StringBuilder hex=new StringBuilder();for(byte b:key)hex.append(String.format(Locale.ROOT,"%02x",b&255));secret=hex.toString();
        File data=new File(app.getFilesDir(),"host-data");if(!data.mkdirs()&&!data.isDirectory())throw new IOException("Banco indisponível.");
        code=File.createTempFile("ck-host-",".tmp",app.getCacheDir());if(!code.delete()||!code.mkdir())throw new IOException("Não foi possível preparar os módulos.");
        try{
            copy("host",code);
            ProcessBuilder pb=new ProcessBuilder(executable().getAbsolutePath(),"--jitless",new File(code,"host-entry.cjs").getAbsolutePath(),data.getAbsolutePath(),ip==null?"offline":ip);
            pb.directory(code);pb.redirectErrorStream(true);
            pb.environment().put("HOME",app.getFilesDir().getAbsolutePath());
            pb.environment().put("TMPDIR",app.getCacheDir().getAbsolutePath());
            pb.environment().put("LD_LIBRARY_PATH",executable().getParent());
            pb.environment().put("CK_MOBILE_ADMIN",secret);
            process=pb.start();
            final Process child=process;
            // Drain output, never log the credential or tournament data.
            new Thread(()->{try(InputStream in=child.getInputStream()){byte[] b=new byte[4096];while(in.read(b)!=-1){} }catch(IOException ignored){}},"CK-host-output").start();
            long deadline=android.os.SystemClock.elapsedRealtime()+15000;
            while(android.os.SystemClock.elapsedRealtime()<deadline){
                if(!child.isAlive())throw new IOException("Runtime encerrou antes de iniciar (código "+child.exitValue()+"). Verifique a compatibilidade ou as portas 8080/8081.");
                HttpURLConnection c=null;
                try{
                    c=(HttpURLConnection)new URL(ORIGIN+"/api/v1/health").openConnection(Proxy.NO_PROXY);
                    c.setConnectTimeout(500);c.setReadTimeout(500);c.setInstanceFollowRedirects(false);
                    c.setRequestProperty("Cookie",cookie());
                    if(c.getResponseCode()==200){
                        ByteArrayOutputStream out=new ByteArrayOutputStream();try(InputStream in=c.getInputStream()){byte[] b=new byte[1024];int n;while((n=in.read(b))!=-1){if(out.size()+n>4096)throw new IOException("Resposta inválida.");out.write(b,0,n);}}
                        org.json.JSONObject health=new org.json.JSONObject(out.toString("UTF-8"));
                        if("ChessKing Host".equals(health.optString("service"))&&"admin".equals(health.optString("mode"))&&health.optBoolean("mobile"))return secret;
                    }
                }catch(Exception ignored){}finally{if(c!=null)c.disconnect();}
                Thread.sleep(150);
            }
            throw new IOException("Host não respondeu no prazo.");
        }catch(Exception e){stop();throw e;}
    }
    synchronized String cookie(){return "ck_mobile_admin="+secret;}
    synchronized boolean running(){return process!=null&&process.isAlive();}
    synchronized boolean stop(){
        Process child=process;
        if(child!=null){
            try{child.getOutputStream().close();if(!child.waitFor(7,TimeUnit.SECONDS)){child.destroy();if(!child.waitFor(5,TimeUnit.SECONDS)){child.destroyForcibly();child.waitFor(3,TimeUnit.SECONDS);}}}
            catch(Exception e){child.destroyForcibly();}
        }
        if(child!=null&&child.isAlive())return false;
        process=null;secret=null;remove(code);code=null;return true;
    }
}
