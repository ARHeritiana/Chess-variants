package app.chessonsurfaces;
// JVM test of LanLink over localhost. Run: tools/lan-tests/run.sh
import java.util.concurrent.*;
public class LanLinkTest {
  static String FRESH="123456";
  static BlockingQueue<String> qa=new LinkedBlockingQueue<>(), qb=new LinkedBlockingQueue<>();
  static { Thread t=new Thread(()->{try{Thread.sleep(150000);}catch(Exception e){} System.out.println("HUNG");System.exit(2);}); t.setDaemon(true); t.start(); }
  static String next(BlockingQueue<String> q) throws Exception { String s=q.poll(20,TimeUnit.SECONDS); if(s==null) throw new AssertionError("timeout"); return s; }
  static void expect(BlockingQueue<String> q,String prefix) throws Exception { String s=next(q); System.out.println("  "+s); if(!s.startsWith(prefix)) { System.out.println("FAIL expected "+prefix+" got "+s); System.exit(1);} }
  static void check(boolean c,String m){ if(!c){System.out.println("FAIL "+m);System.exit(1);} System.out.println("  ok "+m); }
  public static void main(String[] a) throws Exception {
    java.nio.file.Path www=java.nio.file.Paths.get(System.getProperty("www","app/src/main/assets"));
    LanLink.Files F=p->java.nio.file.Files.newInputStream(www.resolve(p));
    LanLink A=new LanLink((t,d)->qa.add(t+" "+d),F), B=new LanLink((t,d)->qb.add(t+" "+d),F);
    System.out.println("host:"); A.host("123456"); expect(qa,"listening {\"port\":47323"); check(qa.isEmpty(),"listening is one event");
    System.out.println("join:"); B.join("127.0.0.1",0,"123456"); expect(qb,"connected"); expect(qa,"connected");
    A.send("{\"t\":\"hi\",\"name\":\"é\\u2028\"}"); expect(qb,"msg {\"t\":\"hi\"");
    B.send("{\"t\":\"mv\"}"); expect(qa,"msg {\"t\":\"mv\"}");
    System.out.println("pings are swallowed, link stays up past the 15 s read timeout:"); Thread.sleep(17000); if(!qa.isEmpty()||!qb.isEmpty()) throw new AssertionError("unexpected "+qa+qb);
    A.send("{\"t\":\"after\"}"); expect(qb,"msg {\"t\":\"after\"}");
    System.out.println("guest leaves -> host sees disconnected, guest sees nothing:"); B.send("{\"t\":\"bye\"}"); B.leave(); expect(qa,"msg {\"t\":\"bye\"}"); expect(qa,"disconnected");
    Thread.sleep(300); if(!qb.isEmpty()) throw new AssertionError("guest got "+qb);
    System.out.println("guest reconnects to the same host:"); B.join("127.0.0.1",LanLink.PORT,"123456"); expect(qb,"connected"); expect(qa,"connected");
    B.send("x"); expect(qa,"msg x");
    System.out.println("nobody joins without the join code:");
    {
      /* an app guest with no code, a wrong code, or with the game's first message and no code */
      for (String first : new String[]{"{\"t\":\"auth\",\"code\":\"\"}\n", "{\"t\":\"auth\",\"code\":\"000001\"}\n", "{\"t\":\"hi\",\"name\":\"x\"}\n"}) {
        java.net.Socket s=new java.net.Socket("127.0.0.1",LanLink.PORT); s.setSoTimeout(5000);
        s.getOutputStream().write(first.getBytes()); s.getOutputStream().flush();
        java.io.BufferedReader br=new java.io.BufferedReader(new java.io.InputStreamReader(s.getInputStream()));
        String l=br.readLine(); check("{\"t\":\"badcode\"}".equals(l),"an app guest is refused: "+first.trim());
        check(br.readLine()==null,"and the connection is closed"); s.close();
      }
      Thread.sleep(300); check(qa.isEmpty(),"no guest was announced to the host");
      /* a browser with no code, or a wrong one */
      for (String path : new String[]{"/ws","/ws?c=999999","/ws?c=12345","/ws?c=abcdef"}) {
        java.net.Socket s=new java.net.Socket("127.0.0.1",LanLink.PORT); s.setSoTimeout(5000);
        s.getOutputStream().write(("GET "+path+" HTTP/1.1\r\nHost: 127.0.0.1:"+LanLink.PORT+"\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n").getBytes());
        java.io.InputStream is=s.getInputStream(); byte[] buf=new byte[2048]; int n=0,m; try{while((m=is.read(buf,n,buf.length-n))>0)n+=m;}catch(java.net.SocketTimeoutException e){}
        String all=new String(buf,0,n,"ISO-8859-1"); check(all.contains("badcode")&&!all.contains("\"connected\""),"a browser is refused: "+path); s.close();
      }
      Thread.sleep(300); check(qa.isEmpty(),"and the host heard nothing of them");
    }
    System.out.println("web guest: files over HTTP");
    java.net.http.HttpClient hc=java.net.http.HttpClient.newBuilder().proxy(java.net.ProxySelector.of(null)).build();
    String base="http://127.0.0.1:"+LanLink.PORT;
    java.util.function.Function<String,java.net.http.HttpResponse<String>> get=u->{try{return hc.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(base+u)).build(),java.net.http.HttpResponse.BodyHandlers.ofString());}catch(Exception e){throw new RuntimeException(e);}};
    var r0=get.apply("/"); check(r0.statusCode()==302&&r0.headers().firstValue("location").orElse("").equals("/www/index.html?g=1"),"/ redirects to the game");
    var r0b=get.apply("/?c=123456"); check(r0b.statusCode()==302&&r0b.headers().firstValue("location").orElse("").equals("/www/index.html?g=1&c=123456"),"the join code in the address goes along to the game page");
    var r1=get.apply("/www/index.html?g=1"); check(r1.statusCode()==200&&r1.body().contains("<title>Chess</title>")&&r1.headers().firstValue("content-type").orElse("").startsWith("text/html"),"index.html served");
    var r2=get.apply("/www/js/rs/engine.wasm"); check(r2.statusCode()==200&&r2.headers().firstValue("content-type").orElse("").equals("application/wasm"),"wasm served as application/wasm");
    check(get.apply("/www/../java/app/chessonsurfaces/LanLink.java").statusCode()==404,"no path traversal");
    check(get.apply("/www/%2e%2e/AndroidManifest.xml").statusCode()==404,"no encoded traversal");
    check(get.apply("/www/nothing.js").statusCode()==404,"missing file 404");
    if(!qa.isEmpty()) throw new AssertionError("file requests must not count as players: "+qa);
    System.out.println("web guest: WebSocket replaces the app guest");
    BlockingQueue<String> qw=new LinkedBlockingQueue<>();
    java.net.http.WebSocket ws=hc.newWebSocketBuilder().buildAsync(java.net.URI.create("ws://127.0.0.1:"+LanLink.PORT+"/ws?c=123456"),new java.net.http.WebSocket.Listener(){
      StringBuilder sb=new StringBuilder();
      public java.util.concurrent.CompletionStage<?> onText(java.net.http.WebSocket w,CharSequence d,boolean last){sb.append(d);if(last){qw.add(sb.toString());sb.setLength(0);}w.request(1);return null;}
      public java.util.concurrent.CompletionStage<?> onClose(java.net.http.WebSocket w,int c,String r){qw.add("closed");return null;}}).join();
    expect(qa,"connected {\"web\":true}"); expect(qb,"disconnected");
    ws.sendText("{\"t\":\"hi\",\"name\":\"web\"}",true).join(); expect(qa,"msg {\"t\":\"hi\",\"name\":\"web\"}");
    String big="{\"t\":\"big\",\"x\":\""+"y".repeat(70000)+"\"}"; ws.sendText(big,true).join(); String got=next(qa); check(got.equals("msg "+big),"64 KB+ message from the browser");
    A.send("{\"t\":\"mv\"}"); String w1=next(qw); while(w1.equals("{\"t\":\"_p\"}")) w1=next(qw); check(w1.equals("{\"t\":\"mv\"}"),"host -> browser message");
    A.send(big.replace("big","big2")); String w2=next(qw); while(w2.equals("{\"t\":\"_p\"}")) w2=next(qw); check(w2.length()==big.length()+1,"host -> browser 64 KB+ message");
    System.out.println("browser pings keep the link up past the read timeout:");
    for(int i=0;i<5;i++){Thread.sleep(4000);ws.sendText("{\"t\":\"_p\"}",true).join();}
    check(qa.isEmpty(),"no disconnect while pinging");
    ws.sendClose(1000,"bye").join(); expect(qa,"disconnected");
    System.out.println("another device cannot take the game over; a page from another site cannot join:");
    B.join("127.0.0.1",LanLink.PORT,"123456"); expect(qb,"connected"); expect(qa,"connected");
    java.net.Socket x=new java.net.Socket(); x.bind(new java.net.InetSocketAddress("127.0.0.2",0)); x.connect(new java.net.InetSocketAddress("127.0.0.1",LanLink.PORT));
    x.getOutputStream().write("{\"t\":\"auth\",\"code\":\"123456\"}\n{\"t\":\"hi\",\"name\":\"thief\"}\n".getBytes()); x.getOutputStream().flush();
    Thread.sleep(1000); check(qa.isEmpty(),"a second device does not replace the opponent who is still there");
    B.send("y"); expect(qa,"msg y"); x.close();
    java.net.Socket o=new java.net.Socket("127.0.0.1",LanLink.PORT);
    o.getOutputStream().write(("GET /ws?c=123456 HTTP/1.1\r\nHost: 127.0.0.1:"+LanLink.PORT+"\r\nOrigin: http://evil.example\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n").getBytes()); o.getOutputStream().flush();
    String first=new java.io.BufferedReader(new java.io.InputStreamReader(o.getInputStream())).readLine(); o.close();
    check(first!=null&&first.contains("403"),"a WebSocket from a foreign Origin is refused: "+first);
    Thread.sleep(300); check(qa.isEmpty(),"and the opponent is undisturbed");
    B.leave(); expect(qa,"disconnected");
    System.out.println("many connections: the host keeps only a few open:");
    java.util.List<java.net.Socket> flood=new java.util.ArrayList<>(); int closed=0;
    for(int i=0;i<20;i++){flood.add(new java.net.Socket("127.0.0.1",LanLink.PORT));}
    Thread.sleep(500);
    for(java.net.Socket s:flood){s.setSoTimeout(300);try{if(s.getInputStream().read()<0)closed++;}catch(java.net.SocketTimeoutException e){}catch(Exception e){closed++;}}
    check(closed>=10,"extra connections are closed by the host ("+closed+" of 20)");
    for(java.net.Socket s:flood)s.close();
    Thread.sleep(1000);
    System.out.println("guessing: a few wrong codes and the code is changed, so it cannot be guessed:");
    {
      String fresh=null;
      for(int i=0;i<6&&fresh==null;i++){
        java.net.Socket s=new java.net.Socket("127.0.0.1",LanLink.PORT); s.setSoTimeout(5000);
        s.getOutputStream().write(("{\"t\":\"auth\",\"code\":\"00000"+i+"\"}\n").getBytes()); s.getOutputStream().flush();
        new java.io.BufferedReader(new java.io.InputStreamReader(s.getInputStream())).readLine(); s.close();
        Thread.sleep(100);
        for(String e:new java.util.ArrayList<>(qa)) if(e.startsWith("code ")) fresh=e.replaceAll(".*\"(\\d{6})\".*","$1");
      }
      check(fresh!=null&&!fresh.equals("123456"),"the host announces a new code: "+fresh);
      qa.clear();
      B.join("127.0.0.1",LanLink.PORT,"123456"); expect(qb,"connected"); expect(qb,"msg {\"t\":\"badcode\"}"); B.leave();
      Thread.sleep(500); check(qa.isEmpty(),"the old code no longer works"); qb.clear();/* the guest's own link closing is its own event */
      B.join("127.0.0.1",LanLink.PORT,fresh); expect(qb,"connected"); expect(qa,"connected"); B.leave(); expect(qa,"disconnected");
      FRESH=fresh;
    }
    System.out.println("host stops -> guest sees disconnected:"); B.join("127.0.0.1",0,FRESH); expect(qb,"connected"); expect(qa,"connected"); A.leave(); expect(qb,"disconnected");
    System.out.println("join with nobody listening -> error:"); B.join("127.0.0.1",LanLink.PORT,"123456"); expect(qb,"error");
    check(LanLink.ownPage("app.example","https://app.example/www/index.html"),"the app's own page may load");
    check(!LanLink.ownPage("app.example","https://app.example.evil.net/www/index.html")&&!LanLink.ownPage("app.example","http://app.example/www/index.html")&&!LanLink.ownPage("app.example","https://other.net/")&&!LanLink.ownPage("app.example",null),"no other address may");
    System.out.println("quote: "+LanLink.q("a\"b\\c</script> é\n"));
    A.shutdown(); B.shutdown(); System.out.println("ALL OK"); System.exit(0);
  }
}
