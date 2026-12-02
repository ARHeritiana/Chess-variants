package app.chessonsurfaces;
// JVM test of LanLink over localhost. Run: tools/lan-tests/run.sh
import java.util.concurrent.*;
public class LanLinkTest {
  static BlockingQueue<String> qa=new LinkedBlockingQueue<>(), qb=new LinkedBlockingQueue<>();
  static { Thread t=new Thread(()->{try{Thread.sleep(80000);}catch(Exception e){} System.out.println("HUNG");System.exit(2);}); t.setDaemon(true); t.start(); }
  static String next(BlockingQueue<String> q) throws Exception { String s=q.poll(20,TimeUnit.SECONDS); if(s==null) throw new AssertionError("timeout"); return s; }
  static void expect(BlockingQueue<String> q,String prefix) throws Exception { String s=next(q); System.out.println("  "+s); if(!s.startsWith(prefix)) { System.out.println("FAIL expected "+prefix+" got "+s); System.exit(1);} }
  public static void main(String[] a) throws Exception {
    LanLink A=new LanLink((t,d)->qa.add(t+" "+d)), B=new LanLink((t,d)->qb.add(t+" "+d));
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
    System.out.println("host stops -> guest sees disconnected:"); A.leave(); expect(qb,"disconnected");
    System.out.println("join with nobody listening -> error:"); B.join("127.0.0.1",LanLink.PORT); expect(qb,"error");
    System.out.println("quote: "+LanLink.q("a\"b\\c</script> é\n"));
    A.shutdown(); B.shutdown(); System.out.println("ALL OK"); System.exit(0);
  }
}
