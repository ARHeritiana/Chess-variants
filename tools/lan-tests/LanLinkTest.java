package app.chessonsurfaces;
// JVM test of LanLink over localhost. Run: tools/lan-tests/run.sh
import java.util.concurrent.*;
public class LanLinkTest {
  static BlockingQueue<String> qa=new LinkedBlockingQueue<>(), qb=new LinkedBlockingQueue<>();
  static { Thread t=new Thread(()->{try{Thread.sleep(150000);}catch(Exception e){} System.out.println("HUNG");System.exit(2);}); t.setDaemon(true); t.start(); }
  static String next(BlockingQueue<String> q) throws Exception { String s=q.poll(20,TimeUnit.SECONDS); if(s==null) throw new AssertionError("timeout"); return s; }
  static void expect(BlockingQueue<String> q,String prefix) throws Exception { String s=next(q); System.out.println("  "+s); if(!s.startsWith(prefix)) { System.out.println("FAIL expected "+prefix+" got "+s); System.exit(1);} }
  static void check(boolean c,String m){ if(!c){System.out.println("FAIL "+m);System.exit(1);} System.out.println("  ok "+m); }
  public static void main(String[] a) throws Exception {
    java.nio.file.Path www=java.nio.file.Paths.get(System.getProperty("www","app/src/main/assets"));
    LanLink.Files F=p->java.nio.file.Files.newInputStream(www.resolve(p));
    LanLink A=new LanLink((t,d)->qa.add(t+" "+d),F), B=new LanLink((t,d)->qb.add(t+" "+d),F);
    System.out.println("host:"); A.host(); expect(qa,"listening {\"port\":47323");
    System.out.println("join:"); B.join("127.0.0.1",0); expect(qb,"connected"); expect(qa,"connected");
    A.send("{\"t\":\"hi\",\"name\":\"é\\u2028\"}"); expect(qb,"msg {\"t\":\"hi\"");
    B.send("{\"t\":\"mv\"}"); expect(qa,"msg {\"t\":\"mv\"}");
    System.out.println("pings are swallowed, link stays up past the 15 s read timeout:"); Thread.sleep(17000); if(!qa.isEmpty()||!qb.isEmpty()) throw new AssertionError("unexpected "+qa+qb);
    A.send("{\"t\":\"after\"}"); expect(qb,"msg {\"t\":\"after\"}");
    System.out.println("guest leaves -> host sees disconnected, guest sees nothing:"); B.send("{\"t\":\"bye\"}"); B.leave(); expect(qa,"msg {\"t\":\"bye\"}"); expect(qa,"disconnected");
    Thread.sleep(300); if(!qb.isEmpty()) throw new AssertionError("guest got "+qb);
    System.out.println("guest reconnects to the same host:"); B.join("127.0.0.1",LanLink.PORT); expect(qb,"connected"); expect(qa,"connected");
    B.send("x"); expect(qa,"msg x");
    System.out.println("web guest: files over HTTP");
    java.net.http.HttpClient hc=java.net.http.HttpClient.newBuilder().proxy(java.net.ProxySelector.of(null)).build();
    String base="http://127.0.0.1:"+LanLink.PORT;
    java.util.function.Function<String,java.net.http.HttpResponse<String>> get=u->{try{return hc.send(java.net.http.HttpRequest.newBuilder(java.net.URI.create(base+u)).build(),java.net.http.HttpResponse.BodyHandlers.ofString());}catch(Exception e){throw new RuntimeException(e);}};
    var r0=get.apply("/"); check(r0.statusCode()==302&&r0.headers().firstValue("location").orElse("").equals("/www/index.html?g=1"),"/ redirects to the game");
    var r1=get.apply("/www/index.html?g=1"); check(r1.statusCode()==200&&r1.body().contains("<title>Chess</title>")&&r1.headers().firstValue("content-type").orElse("").startsWith("text/html"),"index.html served");
    var r2=get.apply("/www/js/rs/engine.wasm"); check(r2.statusCode()==200&&r2.headers().firstValue("content-type").orElse("").equals("application/wasm"),"wasm served as application/wasm");
    check(get.apply("/www/../java/app/chessonsurfaces/LanLink.java").statusCode()==404,"no path traversal");
    check(get.apply("/www/%2e%2e/AndroidManifest.xml").statusCode()==404,"no encoded traversal");
    check(get.apply("/www/nothing.js").statusCode()==404,"missing file 404");
    if(!qa.isEmpty()) throw new AssertionError("file requests must not count as players: "+qa);
    System.out.println("web guest: WebSocket replaces the app guest");
    BlockingQueue<String> qw=new LinkedBlockingQueue<>();
    java.net.http.WebSocket ws=hc.newWebSocketBuilder().buildAsync(java.net.URI.create("ws://127.0.0.1:"+LanLink.PORT+"/ws"),new java.net.http.WebSocket.Listener(){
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
    B.join("127.0.0.1",LanLink.PORT); expect(qb,"connected"); expect(qa,"connected");
    java.net.Socket x=new java.net.Socket(); x.bind(new java.net.InetSocketAddress("127.0.0.2",0)); x.connect(new java.net.InetSocketAddress("127.0.0.1",LanLink.PORT));
    x.getOutputStream().write("{\"t\":\"hi\",\"name\":\"thief\"}\n".getBytes()); x.getOutputStream().flush();
    Thread.sleep(1000); check(qa.isEmpty(),"a second device does not replace the opponent who is still there");
    B.send("y"); expect(qa,"msg y"); x.close();
    java.net.Socket o=new java.net.Socket("127.0.0.1",LanLink.PORT);
    o.getOutputStream().write(("GET /ws HTTP/1.1\r\nHost: 127.0.0.1:"+LanLink.PORT+"\r\nOrigin: http://evil.example\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n").getBytes()); o.getOutputStream().flush();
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
    System.out.println("host stops -> guest sees disconnected:"); B.join("127.0.0.1",0); expect(qb,"connected"); expect(qa,"connected"); A.leave(); expect(qb,"disconnected");
    System.out.println("join with nobody listening -> error:"); B.join("127.0.0.1",LanLink.PORT); expect(qb,"error");
    check(LanLink.ownPage("app.example","https://app.example/www/index.html"),"the app's own page may load");
    check(!LanLink.ownPage("app.example","https://app.example.evil.net/www/index.html")&&!LanLink.ownPage("app.example","http://app.example/www/index.html")&&!LanLink.ownPage("app.example","https://other.net/")&&!LanLink.ownPage("app.example",null),"no other address may");
    System.out.println("quote: "+LanLink.q("a\"b\\c</script> é\n"));
    A.shutdown(); B.shutdown(); System.out.println("ALL OK"); System.exit(0);
  }
}
