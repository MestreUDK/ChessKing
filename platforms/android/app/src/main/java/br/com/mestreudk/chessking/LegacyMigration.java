package br.com.mestreudk.chessking;

import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/** Reads a legacy snapshot without changing it; uses the existing transactional import protocol. */
final class LegacyMigration {
    static String envelope(String raw) throws Exception {
        if(raw==null)throw new IOException("Nenhum dado antigo encontrado neste aparelho.");
        JSONObject source=new JSONObject(raw), out=new JSONObject();
        out.put("format","ChessKing").put("version",10).put("scope","full");
        for(String key:new String[]{"events","registry","teamEvents","meetings"}){
            if(!source.has(key)&&!"events".equals(key))out.put(key,new JSONArray());
            else out.put(key,source.getJSONArray(key));
        }
        return out.toString();
    }
    private final String cookie;
    LegacyMigration(String credential){cookie="ck_mobile_admin="+credential;}
    private JSONObject request(String path,String raw,String csrf)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL(MobileHostRuntime.ORIGIN+path).openConnection(Proxy.NO_PROXY);
        try{
            c.setConnectTimeout(5000);c.setReadTimeout(45000);c.setInstanceFollowRedirects(false);
            c.setRequestProperty("Cookie",cookie);
            if(raw!=null){
                byte[] bytes=raw.getBytes(StandardCharsets.UTF_8);
                if(bytes.length>SnapshotStore.MAX_BYTES)throw new IOException("Backup acima de 32 MiB. Exporte os torneios separadamente.");
                c.setRequestMethod("POST");c.setDoOutput(true);
                c.setRequestProperty("Origin",MobileHostRuntime.ORIGIN);
                c.setRequestProperty("X-ChessKing-CSRF",csrf);
                c.setRequestProperty("Content-Type","application/json");
                c.setFixedLengthStreamingMode(bytes.length);
                try(java.io.OutputStream out=c.getOutputStream()){out.write(bytes);}
            }
            int status=c.getResponseCode();
            InputStream in=status==200?c.getInputStream():c.getErrorStream();
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            if(in!=null)try(InputStream source=in){byte[] b=new byte[4096];int n;while((n=source.read(b))!=-1){if(out.size()+n>SnapshotStore.MAX_BYTES)throw new IOException("Resposta acima do limite.");out.write(b,0,n);}}
            JSONObject result=new JSONObject(out.toString("UTF-8"));
            if(status!=200)throw new IOException(result.optString("error","Migração indisponível."));
            return result;
        }finally{c.disconnect();}
    }
    JSONObject preview(String raw)throws Exception{
        String csrf=request("/api/v1/config",null,null).getString("csrf");
        return request("/api/v1/catalog/backup-preview?mode=merge",raw,csrf);
    }
    JSONObject commit(String raw,String token)throws Exception{
        if(!token.matches("[a-f0-9]{64}"))throw new IOException("Prévia inválida.");
        String csrf=request("/api/v1/config",null,null).getString("csrf"),id=UUID.randomUUID().toString();
        try{return request("/api/v1/catalog/backup-import?mode=merge&preview="+token+"&operation="+id,raw,csrf);}
        catch(Exception e){
            // A lost response may follow a successful commit. Ask for its durable receipt.
            try{JSONObject receipt=request("/api/v1/catalog/backup-receipt?operation="+id,null,null);if(receipt.optBoolean("committed"))return receipt;}catch(Exception ignored){}
            throw e;
        }
    }
    static String summary(JSONObject result)throws Exception{
        JSONObject stats=result.getJSONObject("stats");
        String text="Individuais: "+stats.getInt("individualAdded")+"\nEquipes: "+stats.getInt("teamAdded")+"\nEventos: "+stats.getInt("meetingsAdded")+"\nCadastros novos: "+stats.getInt("registryAdded")+"\nCompetições já existentes, preservadas: "+stats.getInt("competitionsSkipped")+"\nCadastros conflitantes isolados: "+stats.getInt("registryIsolated")+"\nEventos já existentes ou ignorados: "+stats.getInt("meetingsSkipped");
        JSONArray items=result.optJSONArray("items");
        if(items!=null){for(int i=0;i<Math.min(items.length(),20);i++){JSONObject item=items.getJSONObject(i);text+="\n• "+item.getString("name")+" — "+("add".equals(item.getString("action"))?"adicionar":"preservar existente");}if(items.length()>20)text+="\n… e mais "+(items.length()-20)+" competições.";}
        JSONArray warnings=result.optJSONArray("warnings");
        if(warnings!=null)for(int i=0;i<warnings.length();i++)text+="\n• "+warnings.getString(i);
        return text;
    }
}
