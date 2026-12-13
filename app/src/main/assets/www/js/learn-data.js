/* Lessons and endgame drills (shown under Menu > Learn, run by learn.js).
   Every position, move and claim here is checked against the app's own move rules by tools/learn-tests/check.js,
   and the drills' results and par (fewest moves that win) by its endgame tables, so keep that test passing after an edit.

   Lesson step: t text · fen position (side to move = the learner) · show square(s) whose moves are drawn as dots
   · hl squares to highlight · arrow 'e2e4' on a text step · a task is a step with ok (accepted moves, UCI) or goal ('mate' | 'check')
   · no {uci: reply for that wrong move} · done text once solved · reply the other side's answer, played after a solved task.
   Drill: fen (side to move = the learner) · goal 'mate' | 'promote' | 'hold' · par (mate drills: fewest moves to mate with best play)
   · limit (moves you have) · t what to do · tip shown with the first hint. */
const LEARN={
lessons:[
{id:'pieces',m:'flat',title:'How the pieces move',steps:[
 {t:'The **rook** moves any number of squares along a rank or a file, until something is in the way. The dots show where it can go.',fen:'k7/8/8/8/3R4/8/8/7K w - - 0 1',show:'d4'},
 {t:'Capture the black bishop with the rook.',fen:'k7/8/8/3b4/8/8/3R4/7K w - - 0 1',ok:['d2d5'],done:'A piece **captures** by moving onto the enemy piece’s square.'},
 {t:'The **bishop** moves any distance diagonally. So it always stays on squares of one colour.',fen:'k7/8/8/8/3B4/8/8/7K w - - 0 1',show:'d4'},
 {t:'Capture the knight with the bishop.',fen:'k7/8/5n2/8/3B4/8/8/7K w - - 0 1',ok:['d4f6']},
 {t:'The **queen** combines the rook and the bishop: any distance along ranks, files and diagonals. It is the **strongest piece**.',fen:'k7/8/8/8/3Q4/8/8/7K w - - 0 1',show:'d4'},
 {t:'Capture the rook with the queen.',fen:'k7/6r1/8/8/3Q4/8/8/7K w - - 0 1',ok:['d4g7']},
 {t:'The **knight** jumps in an L: two squares one way, then one to the side. It is the only piece that can **jump over others**.',fen:'k7/8/8/8/3N4/8/8/7K w - - 0 1',show:'d4'},
 {t:'The knight is boxed in by its own pawns, but it can still jump out. Capture the black pawn.',fen:'k7/8/8/8/4p3/2PPP3/2PNP3/7K w - - 0 1',ok:['d2e4']},
 {t:'The **king** moves one square in any direction. It may **never** step onto a square that an enemy piece attacks.',fen:'k7/8/8/8/3K4/8/8/8 w - - 0 1',show:'d4'},
 {t:'The black rook has no defender. Capture it with the king.',fen:'k7/8/8/8/8/3K4/3r4/8 w - - 0 1',ok:['d3d2']},
 {t:'A **pawn** moves straight forward one square, or two from its starting square. It cannot move backwards.',fen:'k7/8/8/8/8/8/4P3/7K w - - 0 1',show:'e2'},
 {t:'Pawns capture differently: **one square diagonally forward**. Capture the knight.',fen:'k7/8/8/8/8/3n4/4P3/7K w - - 0 1',ok:['e2d3'],no:{e2e3:'That moves straight ahead. A pawn captures diagonally.',e2e4:'That moves straight ahead. A pawn captures diagonally.'}}
]},
{id:'mate',m:'flat',title:'Check and checkmate',steps:[
 {t:'A king that is attacked is **in check**. You must answer at once, in one of three ways:\n- **move** the king,\n- **block** the check,\n- or **capture** the piece that gives it.',fen:'4k3/8/8/8/8/8/4B3/r3K3 w - - 0 1',hl:['a1','e1']},
 {t:'The rook checks your king along the first rank. Block the check with the bishop.',fen:'4k3/8/8/8/8/8/4B3/r3K3 w - - 0 1',ok:['e2d1'],wrong:'That gets out of check too, but this time block it with the bishop.'},
 {t:'Now capture the piece that gives check.',fen:'4k3/8/8/8/8/8/R7/r3K3 w - - 0 1',ok:['a2a1'],wrong:'That answers the check, but capture the rook instead.'},
 {t:'When a king is in check and none of the three answers works, it is **checkmate** and the game is over.\nHere Black is mated: the rook checks along the back rank and the pawns block the king’s escape.',fen:'R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1',hl:['a8','g8']},
 {t:'Your turn. Checkmate in one move.',fen:'6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1',goal:'mate'},
 {t:'The king can help. Checkmate in one move with the queen.',fen:'7k/8/6K1/8/8/8/8/Q7 w - - 0 1',goal:'mate'},
 {t:'King and rook work together. Checkmate in one move.',fen:'4k3/8/4K3/8/8/8/8/7R w - - 0 1',goal:'mate'}
]},
{id:'castle',m:'flat',title:'Castling',steps:[
 {t:'**Castling** moves the king two squares toward a rook. The rook jumps to the square the king crossed. It tucks the king away and brings the rook into play.',fen:'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1',arrow:'e1g1'},
 {t:'Castle on the **short (king’s) side**: move the king two squares to the right.',fen:'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1',ok:['e1g1'],no:{e1c1:'That is the long side. Castle on the short side, toward the h-file rook.'}},
 {t:'You may castle only if:\n- the king and that rook **have not moved**,\n- the squares between them are **empty**,\n- the king is **not in check**, and does not cross or land on an attacked square.',fen:'r3k3/8/8/8/2b5/8/8/R3K2R w KQ - 0 1',hl:['f1']},
 {t:'The bishop attacks f1, so the king may not castle short. Castle on the long side.',fen:'r3k3/8/8/8/2b5/8/8/R3K2R w KQ - 0 1',ok:['e1c1']}
]},
{id:'ep',m:'flat',title:'En passant',steps:[
 {t:'Black’s pawn has just moved two squares, from d7 to d5, and landed beside your pawn.\nYou may capture it as if it had moved only one square: your pawn goes to d6 and the d5 pawn is removed. This is called **en passant**.',fen:'4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',arrow:'e5d6'},
 {t:'Capture en passant. It is allowed **only on the very next move**.',fen:'4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',ok:['e5d6']}
]},
{id:'promo',m:'flat',title:'Promotion',steps:[
 {t:'A pawn that reaches the last rank **must be promoted** to a queen, rook, bishop or knight. Push the pawn and make a queen.',fen:'8/4P3/8/8/8/k7/8/4K3 w - - 0 1',ok:['e7e8q'],no:{e7e8r:'A rook is legal, but a queen is stronger here.',e7e8b:'A bishop is legal, but a queen is stronger here.',e7e8n:'A knight is legal, but a queen is stronger here.'}},
 {t:'Sometimes a knight is better. Promote to a knight: it **gives check and attacks the queen** at the same time.',fen:'8/2q1P1k1/8/8/8/8/8/4K3 w - - 0 1',ok:['e7e8n'],no:{e7e8q:'A new queen would not give check, and Black’s queen would stay safe. Try a knight.'},done:'The knight checks the king on g7 and attacks the queen on c7. After the king moves, you take the queen.'}
]},
{id:'tactics',m:'flat',title:'Simple tactics',steps:[
 {t:'A **fork** attacks two pieces at once. Jump the knight to a square where it checks the king and attacks the rook.',fen:'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1',ok:['d5c7'],done:'The king must move, and then the knight takes the rook.',reply:'e8d7'},
 {t:'A **pin** holds a piece in front of a more valuable one. Pin the knight to the black king with your bishop.',fen:'4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1',ok:['f1b5'],done:'The knight cannot move now, because that would expose its own king.'},
 {t:'A **skewer** is the opposite: attack the valuable piece first, so it must move away and uncover the piece behind it.\nCheck the king so that the queen behind it is left hanging.',fen:'8/8/8/3k3q/8/8/8/R3K3 w - - 0 1',ok:['a1a5'],done:'The king has to step off the fifth rank, and the rook takes the queen.',reply:'d5e4'},
 {t:'Finish it: take the queen.',fen:'8/8/8/R6q/4k3/8/8/4K3 w - - 0 1',ok:['a5h5']}
]},
{id:'draws',m:'flat',title:'How a game is drawn',steps:[
 {t:'**Stalemate:** the side to move is not in check but has no legal move. The game is a draw at once. Here Black has no move.',fen:'7k/5Q2/6K1/8/8/8/8/8 b - - 0 1',hl:['h8']},
 {t:'A win can turn into a stalemate by accident. Checkmate in one move, and **be careful not to stalemate**.',fen:'7k/8/5QK1/8/8/8/8/8 w - - 0 1',goal:'mate'},
 {t:'Other draws:\n- **Repetition:** the same position three times (you may claim it). Five times ends the game.\n- **Fifty moves** each with no capture and no pawn move (you may claim it). 75 ends the game.\n- **Too little material** to mate, such as king against king, or king and one bishop or knight against king. On the Cylinder and Bounce surfaces only bare kings count.',fen:'8/8/3k4/8/8/4N3/3K4/8 w - - 0 1'}
]},
{id:'cyl',m:'cyl',title:'Cylinder: the board wraps around',steps:[
 {t:'On the Cylinder **the a- and h-files are joined**: a piece that steps off the left edge comes back on the right, and the other way round. The top and bottom are still walls.\nThe dots show the rook’s moves: its rank goes all the way round.',fen:'k7/8/8/8/1R6/8/8/7K w - - 0 1',show:'b4'},
 {t:'Going right, the pawn on d4 is in the way. Go the other way round and capture the knight on g4.',fen:'k7/8/8/8/1R1p2n1/8/8/7K w - - 0 1',ok:['b4g4'],no:{b4d4:'That takes the pawn. The knight is reached the other way round, across the seam.'}},
 {t:'**Diagonals wrap too.** A bishop on b1 runs off the a-file and carries on from the h-file.',fen:'k7/8/8/8/8/8/8/1B5K w - - 0 1',show:'b1'},
 {t:'Knights and kings **cross the seam** as well. Capture the rook with the knight: a1 and g2 are a knight’s jump apart here.',fen:'k7/8/8/8/8/8/6r1/N6K w - - 0 1',ok:['a1g2']},
 {t:'Pawns **capture across the seam**. Capture the pawn on h3 with the a-pawn.',fen:'k7/8/8/8/8/7p/P7/7K w - - 0 1',ok:['a2h3']},
 {t:'There are no side edges, so **there are no side corners**. On the flat board Rd8 would be mate. Play it and see what happens.',fen:'k7/pp6/8/8/8/8/8/3R2K1 w - - 0 1',ok:['d1d8'],reply:'a8h7',done:'The king escapes to h7, which is next to a8 across the seam.'},
 {t:'With a pawn on h7 the escape square is covered. Now give checkmate.',fen:'k7/pp5p/8/8/8/8/8/3R2K1 w - - 0 1',goal:'mate'},
 {t:'In practice:\n- mates happen only against the **top and bottom ranks**;\n- a rook on a rank covers **the whole rank**;\n- a- and h-pawns are **no longer edge pawns**;\n- king and queen still beat a bare king, but **king and rook usually cannot** force mate here.\nTry the Cylinder drills.',fen:'8/8/8/8/7K/8/8/k7 w - - 0 1',show:'h4'}
]},
{id:'bs',m:'bs',title:'Bounce · sides',steps:[
 {t:'**Bishops and queens bounce** off the a- and h-file walls like a billiard ball, and keep going. The top and bottom stay walls, and a slide ends if it comes back to its start.\nRooks, knights, kings and pawns move as usual.',fen:'k7/8/8/8/8/8/8/2B4K w - - 0 1',show:'c1'},
 {t:'Capture the rook on b4: the bishop gets there by bouncing off the a-file wall at a3.',fen:'k7/8/8/8/1r6/8/8/2B4K w - - 0 1',ok:['c1b4']},
 {t:'A bounced line can give check. Give check with the queen along a line that bounces off a wall.',fen:'8/8/1k6/8/8/8/8/3QK3 w - - 0 1',ok:['d1d2','d1g6','d1b5','d1c6'],wrong:'That doesn\u2019t give check.',no:{d1b1:'That check works on any board. Find one that bounces.',d1d4:'That check works on any board. Find one that bounces.',d1d6:'That check works on any board. Find one that bounces.',d1d8:'That check works on any board. Find one that bounces.',d1b3:'That check works on any board. Find one that bounces.'}},
 {t:'In practice:\n- bishops and queens **reach much further**, so they are worth more;\n- a king next to a side wall can be **checked from behind the wall**;\n- a bishop still stays on **squares of one colour**.',fen:'k7/8/8/8/8/8/8/2B4K w - - 0 1',show:'c1'}
]},
{id:'ba',m:'ba',title:'Bounce · all walls',steps:[
 {t:'Here bishops and queens **bounce off all four walls**. From c1 the bishop’s diagonals join into one long loop round the board. Rooks still stop at the walls.',fen:'k7/8/8/8/8/8/8/2B4K w - - 0 1',show:'c1'},
 {t:'Give check with the bishop. It will need to bounce on the way.',fen:'1k6/8/8/8/8/8/8/2B1K3 w - - 0 1',ok:['c1e3','c1d6','c1c5'],wrong:'That doesn\u2019t give check.',no:{c1f4:'That check works on any board. Find one that uses a bounce.'}},
 {t:'In practice:\n- the **back rank is no longer safe** from bishops and queens, which can come in off the top or bottom wall;\n- count **bounced lines** when you check whether a square is attacked.',fen:'1k6/8/8/8/8/4B3/8/4K3 w - - 0 1',show:'e3'}
]}
],
drills:[
 {id:'kqk',m:'flat',title:'King and queen against king',goal:'mate',fen:'8/8/8/4k3/8/8/8/3QK3 w - - 0 1',par:7,limit:50,t:'Checkmate the bare king.',tip:'Use the queen to **box the king in**, a knight’s jump away from it, then bring your king up to help. Watch out for **stalemate**.'},
 {id:'krk',m:'flat',title:'King and rook against king',goal:'mate',fen:'8/8/8/4k3/8/8/8/R3K3 w - - 0 1',par:14,limit:50,t:'Checkmate the bare king.',tip:'**Cut the king off** with the rook, then walk your king toward it. Check when the kings face each other.'},
 {id:'kbbk',m:'flat',title:'Two bishops against king',goal:'mate',fen:'8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1',par:17,limit:50,t:'Checkmate the bare king with king and two bishops.',tip:'Side by side, the bishops make a wall the king cannot cross. Push it toward a corner.'},
 {id:'kpk',m:'flat',title:'King and pawn: win',goal:'promote',fen:'8/8/8/3k4/8/4K3/4P3/8 w - - 0 1',limit:40,t:'Make a queen and keep it.',tip:'**Lead with your king**, not the pawn. Take the **opposition**: stand facing the other king with one square between you.'},
 {id:'kpkd',m:'flat',title:'King and pawn: hold the draw',goal:'hold',fen:'8/4k3/8/4PK2/8/8/8/8 b - - 0 1',limit:30,t:'You are Black. Stop the pawn from queening.',tip:'**Keep the opposition**: when the white king moves, face it again with one square between you.'},
 {id:'lucena',m:'flat',title:'Rook ending: build a bridge',goal:'promote',fen:'1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1',limit:40,t:'Make a queen and keep it (the Lucena position).',tip:'**Rook to the fourth rank** first. Then walk the king out, and block the checks with the rook.'},
 {id:'philidor',m:'flat',title:'Rook ending: hold the draw',goal:'hold',fen:'4k3/8/8/4K3/4P3/8/r7/7R b - - 0 1',limit:30,t:'You are Black. Hold the draw (the Philidor defence).',tip:'Keep your rook on **your third rank** (the 6th) until the pawn moves to it, then check the king from behind.'},
 {id:'cyl_kqk',m:'cyl',title:'Cylinder: king and queen against king',goal:'mate',fen:'8/8/8/4k3/8/8/8/3QK3 w - - 0 1',par:9,limit:50,t:'Checkmate the bare king. It can only be mated on the top or bottom rank.',tip:'There are no side walls: push the king toward the first or last rank.'},
 {id:'cyl_apawn',m:'cyl',title:'Cylinder: the a-pawn wins',goal:'promote',fen:'k7/8/1K6/P7/8/8/8/8 w - - 0 1',limit:40,t:'On the flat board this is a draw. Here the a-pawn is not an edge pawn. Make a queen and keep it.',tip:'The black king cannot hide in the corner: a8 has neighbours on the h-file.'},
 {id:'bs_kqk',m:'bs',title:'Bounce · sides: king and queen',goal:'mate',fen:'8/8/8/4k3/8/8/8/3QK3 w - - 0 1',par:7,limit:50,t:'Checkmate the bare king. Your queen’s diagonals bounce off the side walls.',tip:'Bounced lines also cover squares: count them when you box the king in.'},
 {id:'ba_kqk',m:'ba',title:'Bounce · all walls: king and queen',goal:'mate',fen:'8/8/8/4k3/8/8/8/3QK3 w - - 0 1',par:7,limit:50,t:'Checkmate the bare king. Your queen’s diagonals bounce off every wall.',tip:'The queen can attack the king’s rank from the wall behind it.'}
]};
