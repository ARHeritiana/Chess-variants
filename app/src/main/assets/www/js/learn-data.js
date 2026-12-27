/* Lessons and endgame drills (shown under Menu > Learn, run by learn.js).
   Every position, move and claim here is checked against the app's own move rules by tools/learn-tests/check.js,
   and the drills' results and par (fewest moves that win) by its endgame tables, so keep that test passing after an edit.

   Every position comes from the Lichess databases (database.lichess.org, released under CC0): src names it, as a puzzle
   (lichess.org/training/ID, the position after the opponent's first move) or a game (lichess.org/ID#ply, after that many half-moves).
   Nothing is fetched from there by the app.
   Lesson step: t text · fen position (side to move = the learner) · show square(s) whose moves are drawn as dots
   · hl squares to highlight · arrow 'e2e4' on a text step · a task is a step with ok (accepted moves, UCI) or goal ('mate' | 'check')
   · no {uci: reply for that wrong move} · done text once solved · reply the other side's answer, played after a solved task.
   Drill: fen (side to move = the learner) · goal 'mate' | 'promote' | 'hold' · par (mate drills: fewest moves to mate with best play)
   · limit (moves you have) · t what to do · tip shown with the first hint. */
const LEARN={
lessons:[
{id:'pieces',m:'flat',title:'How the pieces move',steps:[
 {t:'The **rook** moves any number of squares along a rank or a file, until something is in the way. The dots show where it can go.',fen:'1b2k3/1R6/8/5K2/4r3/8/8/8 w - - 0 1',show:'b7',src:'lichess.org/training/JY3mR'},
 {t:'Capture the black bishop with the rook.',fen:'1b2k3/1R6/8/5K2/4r3/8/8/8 w - - 0 1',ok:['b7b8'],src:'lichess.org/training/JY3mR'},
 {t:'The **bishop** moves any distance diagonally. So it always stays on squares of one colour.',fen:'5n2/6B1/4k2P/8/6K1/p7/8/8 w - - 0 1',show:'g7',src:'lichess.org/training/g27Ay'},
 {t:'Capture the knight with the bishop.',fen:'5n2/6B1/4k2P/8/6K1/p7/8/8 w - - 0 1',ok:['g7f8'],done:'A piece **captures** by moving onto the enemy piece’s square.',src:'lichess.org/training/g27Ay'},
 {t:'The **queen** combines the rook and the bishop: any distance along ranks, files and diagonals. It is the **strongest piece**.',fen:'4nk2/5r2/6K1/8/5Q2/3p4/8/8 w - - 0 1',show:'f4',src:'lichess.org/training/K8CVK'},
 {t:'Capture the rook with the queen.',fen:'4nk2/5r2/6K1/8/5Q2/3p4/8/8 w - - 0 1',ok:['f4f7'],src:'lichess.org/training/K8CVK'},
 {t:'The **knight** jumps in an L: two squares one way, then one to the side. It is the only piece that can **jump over others**.',fen:'8/7p/p2r3k/2p2p1p/1p5K/5PN1/PP3rRP/8 w - - 0 1',show:'g3',src:'lichess.org/training/m7UVe'},
 {t:'The knight has pieces all around it, but it can still jump out. Capture the pawn on f5.',fen:'8/7p/p2r3k/2p2p1p/1p5K/5PN1/PP3rRP/8 w - - 0 1',ok:['g3f5'],no:{g3h5:'That is the pawn on h5. Capture the one on f5.'},src:'lichess.org/training/m7UVe'},
 {t:'The **king** moves one square in any direction. It may **never** step onto a square that an enemy piece attacks.',fen:'5k2/8/8/4r3/5K2/6P1/8/8 w - - 0 1',show:'f4',src:'lichess.org/training/udNsN'},
 {t:'The black rook has no defender. Capture it with the king.',fen:'5k2/8/8/4r3/5K2/6P1/8/8 w - - 0 1',ok:['f4e5'],src:'lichess.org/training/udNsN'},
 {t:'A **pawn** moves straight forward one square, or two from its starting square. It cannot move backwards. This one can also capture, as the next step shows.',fen:'7R/p7/1p3B2/5Bpp/7k/q3P1n1/5P1K/8 w - - 0 1',show:'f2',src:'lichess.org/training/MUIjY'},
 {t:'Pawns capture differently: **one square diagonally forward**. Capture the knight with a pawn.',fen:'7R/p7/1p3B2/5Bpp/7k/q3P1n1/5P1K/8 w - - 0 1',ok:['f2g3'],no:{f2f3:'That moves straight ahead. A pawn captures diagonally.',f2f4:'That moves straight ahead. A pawn captures diagonally.'},src:'lichess.org/training/MUIjY'}
]},
{id:'mate',m:'flat',title:'Check and checkmate',steps:[
 {t:'A king that is attacked is **in check**. You must answer at once, in one of three ways:\n- **move** the king,\n- **block** the check,\n- or **capture** the piece that gives it.',fen:'6r1/8/6KB/4kP2/6P1/8/8/8 w - - 0 1',hl:['g8','g6'],src:'lichess.org/training/Ppcsb'},
 {t:'The rook checks your king. Block the check with the bishop.',fen:'6r1/8/6KB/4kP2/6P1/8/8/8 w - - 0 1',ok:['h6g7'],wrong:'That gets out of check too, but this time block it with the bishop.',src:'lichess.org/training/Ppcsb'},
 {t:'Now the black queen gives check. Capture the piece that checks your king.',fen:'8/3R4/8/8/8/5K2/8/3q1k2 w - - 0 1',ok:['d7d1'],wrong:'That answers the check, but capture the queen instead.',src:'lichess.org/training/9ZHEN'},
 {t:'When a king is in check and none of the three answers works, it is **checkmate** and the game is over.\nHere Black is mated: the rook checks along the back rank and the pawns block the king’s escape.',fen:'4R1k1/5ppp/p7/1p6/8/r7/3K4/8 b - - 0 1',hl:['e8','g8'],src:'lichess.org/training/372jK'},
 {t:'Your turn. Checkmate in one move.',fen:'6k1/5ppp/8/8/8/2B4P/r2r4/4R2K w - - 0 1',goal:'mate',src:'lichess.org/training/ZrfQ8'},
 {t:'The king can help. Checkmate in one move with the queen.',fen:'8/8/8/8/8/4Q3/3K4/5kq1 w - - 0 1',goal:'mate',src:'lichess.org/training/VOCPu'},
 {t:'King and rook work together. Checkmate in one move.',fen:'4k3/2R5/4K3/8/8/8/8/5r2 w - - 0 1',goal:'mate',src:'lichess.org/training/1Zh8t'}
]},
{id:'castle',m:'flat',title:'Castling',steps:[
 {t:'**Castling** moves the king two squares toward a rook. The rook jumps to the square the king crossed. It tucks the king away and brings the rook into play.',fen:'rnb1k2r/ppp1q1pp/3pB2n/8/8/1QN2N2/P4PPP/R3K2R w KQkq - 0 1',arrow:'e1g1',src:'lichess.org/training/17H93'},
 {t:'Castle on the **short (king’s) side**: move the king two squares to the right.',fen:'rnb1k2r/ppp1q1pp/3pB2n/8/8/1QN2N2/P4PPP/R3K2R w KQkq - 0 1',ok:['e1g1'],no:{e1c1:'That is the long side. Castle on the short side, toward the h-file rook.'},src:'lichess.org/training/17H93'},
 {t:'You may castle only if:\n- the king and that rook **have not moved**,\n- the squares between them are **empty**,\n- the king is **not in check**, and does not cross or land on an attacked square.',fen:'r1b3kr/ppQ4p/2n4p/8/3Pp3/2N5/PPP2PqP/R3K2R w KQ - 0 1',hl:['f1'],src:'lichess.org/training/QkA1q'},
 {t:'The black queen attacks f1, so the king may not castle short. Castle on the long side.',fen:'r1b3kr/ppQ4p/2n4p/8/3Pp3/2N5/PPP2PqP/R3K2R w KQ - 0 1',ok:['e1c1'],src:'lichess.org/training/QkA1q'}
]},
{id:'ep',m:'flat',title:'En passant',steps:[
 {t:'Black’s pawn has just moved two squares, from g7 to g5, and landed beside your pawn.\nYou may capture it as if it had moved only one square: your pawn goes to g6 and the g5 pawn is removed. This is called **en passant**.',fen:'8/5K2/7p/5kpP/8/8/8/8 w - g6 0 1',arrow:'h5g6',src:'lichess.org/training/PuJBt'},
 {t:'Capture en passant. It is allowed **only on the very next move**.',fen:'8/5K2/7p/5kpP/8/8/8/8 w - g6 0 1',ok:['h5g6'],src:'lichess.org/training/PuJBt'}
]},
{id:'promo',m:'flat',title:'Promotion',steps:[
 {t:'A pawn that reaches the last rank **must be promoted** to a queen, rook, bishop or knight. Push the pawn and make a queen.',fen:'2k5/P3r3/3K4/8/8/8/8/8 w - - 0 1',ok:['a7a8q'],no:{a7a8r:'A rook is legal, but a queen is stronger here.',a7a8b:'A bishop is legal, but a queen is stronger here.',a7a8n:'A knight is legal, but a queen is stronger here.'},src:'lichess.org/training/ts0GQ'},
 {t:'Sometimes a knight is better. Promote to a knight: it **gives check and attacks the queen** at the same time.',fen:'8/4k1Pp/7q/4K3/8/8/6P1/8 w - - 0 1',ok:['g7g8n'],no:{g7g8q:'A new queen would not give check, and Black’s queen would stay on the board. Try a knight.'},done:'The knight checks the king on e7 and attacks the queen on h6. After the king moves, you take the queen.',src:'lichess.org/training/j1sXy'}
]},
{id:'tactics',m:'flat',title:'Simple tactics',steps:[
 {t:'A **fork** attacks two pieces at once. Jump the knight to a square where it checks the king and attacks the rook.',fen:'8/8/N7/3k4/8/5KP1/r7/8 w - - 0 1',ok:['a6b4'],done:'The king must move, and then the knight takes the rook.',reply:'d5e6',src:'lichess.org/training/NuWas'},
 {t:'A **pin** holds a piece in front of a more valuable one. Pin the knight to the black king with your bishop.',fen:'8/1k6/8/pK1n4/8/1P6/4B3/8 w - - 0 1',ok:['e2f3'],done:'The knight cannot move now, because that would expose its own king.',src:'lichess.org/training/Xi0RW'},
 {t:'A **skewer** is the opposite: attack the valuable piece first, so it must move away and uncover the piece behind it.\nCheck the king so that the queen behind it is left hanging.',fen:'8/R7/8/8/1k6/8/3K4/1q6 w - - 0 1',ok:['a7b7'],done:'The king has to step off the b-file, and the rook takes the queen.',reply:'b4c5',src:'lichess.org/training/PWOk9'},
 {t:'Finish it: take the queen.',fen:'8/1R6/8/2k5/8/8/3K4/1q6 w - - 0 1',ok:['b7b1'],src:'lichess.org/training/PWOk9'}
]},
{id:'draws',m:'flat',title:'How a game is drawn',steps:[
 {t:'**Stalemate:** the side to move is not in check but has no legal move. The game is a draw at once. Here Black has no move.',fen:'8/8/8/8/B7/6Q1/4K3/7k b - - 0 1',hl:['h1'],src:'lichess.org/x808ej77#117'},
 {t:'A win can turn into a stalemate by accident. Checkmate in one move, and **be careful not to stalemate**.',fen:'8/8/8/8/8/5K2/2Q5/7k w - - 0 1',goal:'mate',src:'lichess.org/ad5yuy8i#170'},
 {t:'Other draws:\n- **Repetition:** the same position three times (you may claim it). Five times ends the game.\n- **Fifty moves** each with no capture and no pawn move (you may claim it). 75 ends the game.\n- **Too little material** to mate, such as king against king, or king and one bishop or knight against king.',fen:'8/8/8/8/7k/4K3/5N2/8 w - - 0 1',src:'lichess.org/4lr189k7#96'}
]}
],
drills:[
 {id:'kqk',m:'flat',title:'King and queen against king',goal:'mate',fen:'1Q6/8/8/8/4k3/K7/8/8 w - - 0 1',par:9,limit:50,t:'Checkmate the bare king.',tip:'Use the queen to **box the king in**, a knight’s jump away from it, then bring your king up to help. Watch out for **stalemate**.',src:'lichess.org/pow1vljc#104'},
 {id:'krk',m:'flat',title:'King and rook against king',goal:'mate',fen:'8/8/1R6/8/3k4/8/7K/8 w - - 0 1',par:15,limit:50,t:'Checkmate the bare king.',tip:'**Cut the king off** with the rook, then walk your king toward it. Check when the kings face each other.',src:'lichess.org/3l1nukri#142'},
 {id:'kbbk',m:'flat',title:'Two bishops against king',goal:'mate',fen:'8/8/8/8/4k3/8/3K1B2/3B4 w - - 0 1',par:15,limit:50,t:'Checkmate the bare king with king and two bishops.',tip:'Side by side, the bishops make a wall the king cannot cross. Push it toward a corner.',src:'lichess.org/p91ma9x9#126'},
 {id:'kpk',m:'flat',title:'King and pawn: win',goal:'promote',fen:'8/8/8/4k3/2K5/8/1P6/8 w - - 0 1',limit:40,t:'Make a queen and keep it.',tip:'**Lead with your king**, not the pawn. Take the **opposition**: stand facing the other king with one square between you.',src:'lichess.org/nsccvvo7#92'},
 {id:'kpkd',m:'flat',title:'King and pawn: hold the draw',goal:'hold',fen:'8/5k2/8/5KP1/8/8/8/8 b - - 0 1',limit:30,t:'You are Black. Stop the pawn from queening.',tip:'**Keep the opposition**: when the white king moves, face it again with one square between you.',src:'lichess.org/h9e53zcy#89'},
 {id:'lucena',m:'flat',title:'Rook ending: build a bridge',goal:'promote',fen:'4k1K1/6P1/8/R7/8/7r/8/8 w - - 0 1',limit:40,t:'Make a queen and keep it (the Lucena position).',tip:'**Rook to the fourth rank** first. Then walk the king out, and block the checks with the rook.',src:'lichess.org/d8puapvy#110'},
 {id:'philidor',m:'flat',title:'Rook ending: hold the draw',goal:'hold',fen:'4k3/R7/6r1/3KP3/8/8/8/8 b - - 0 1',limit:30,t:'You are Black. Hold the draw (the Philidor defence).',tip:'Keep your rook on **your third rank** (the 6th) until the pawn moves to it, then check the king from behind.',src:'lichess.org/xos3m7nd#113'}
]};
