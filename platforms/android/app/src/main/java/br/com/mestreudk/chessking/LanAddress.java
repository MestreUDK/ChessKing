package br.com.mestreudk.chessking;

import java.net.URI;
import java.util.regex.Pattern;

/** Only explicit private IPv4 addresses are accepted; no DNS or public URL. */
final class LanAddress {
    private static final Pattern IP = Pattern.compile("(?:0|[1-9][0-9]{0,2})(?:\\.(?:0|[1-9][0-9]{0,2})){3}");
    final String origin, url;
    private LanAddress(String origin, String url) { this.origin=origin; this.url=url; }
    static boolean privateIp(String host) {
        if(host==null || !IP.matcher(host).matches())return false;
        String[] s=host.split("\\."); int[] n=new int[4];
        for(int i=0;i<4;i++){n[i]=Integer.parseInt(s[i]);if(n[i]>255)return false;}
        return n[0]==10 || (n[0]==172 && n[1]>=16 && n[1]<=31) || (n[0]==192 && n[1]==168);
    }
    static boolean pagePath(String path) { return "/".equals(path)||"/arbiter".equals(path)||"/display".equals(path); }
    static LanAddress parse(String input, String role) {
        if(input==null||input.length()>512||!pagePath(role))throw new IllegalArgumentException("Endereço inválido.");
        String raw=input.trim();
        if(!raw.contains("://"))raw="http://"+raw;
        try {
            URI u=new URI(raw);
            if(!"http".equals(u.getScheme())||!privateIp(u.getHost())||u.getRawUserInfo()!=null||u.getRawQuery()!=null)
                throw new IllegalArgumentException();
            int port=u.getPort()==-1?8081:u.getPort();
            if(port<1024||port>65535)throw new IllegalArgumentException();
            String path=u.getRawPath(), token=u.getRawFragment();
            if(path==null||path.isEmpty()||("/".equals(path)&&token==null))path=role;
            if(!pagePath(path))throw new IllegalArgumentException();
            if(token!=null&&!token.matches("/arbiter".equals(path)?"[A-Za-z0-9_-]{43}":"[A-Za-z0-9_-]{32}"))
                throw new IllegalArgumentException();
            String origin="http://"+u.getHost()+":"+port;
            return new LanAddress(origin,origin+path+(token==null?"":"#"+token));
        }catch(Exception e){throw new IllegalArgumentException("Use o endereço privado do Host (ex.: 192.168.1.10:8081) ou o link de convite completo.");}
    }
    boolean sameOrigin(String value) {
        try {
            URI u=new URI(value), base=new URI(origin);
            return "http".equals(u.getScheme())&&base.getHost().equals(u.getHost())&&u.getPort()==base.getPort()&&u.getRawUserInfo()==null;
        }catch(Exception e){return false;}
    }
    boolean page(String value) {
        try{return sameOrigin(value)&&pagePath(new URI(value).getRawPath())&&new URI(value).getRawQuery()==null;}
        catch(Exception e){return false;}
    }
}
