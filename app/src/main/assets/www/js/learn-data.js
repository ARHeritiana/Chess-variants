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
 {t:'Other draws:\n- **Repetition:** the same position three times (you may claim it). Five times ends the game.\n- **Fifty moves** each with no capture and no pawn move (you may claim it). 75 ends the game.\n- **Too little material** to mate, such as king against king, or king and one bishop or knight against king. On the Cylinder and Bounce surfaces only bare kings count.',fen:'8/8/3k4/8/8/4N3/3K4/8 w - - 0 1'}
]}
],
drills:[
 {id:'kqk',m:'flat',title:'King and queen against king',goal:'mate',fen:'8/8/8/4k3/8/8/8/3QK3 w - - 0 1',par:7,limit:50,t:'Checkmate the bare king.',tip:'Use the queen to **box the king in**, a knight’s jump away from it, then bring your king up to help. Watch out for **stalemate**.'},
 {id:'krk',m:'flat',title:'King and rook against king',goal:'mate',fen:'8/8/8/4k3/8/8/8/R3K3 w - - 0 1',par:14,limit:50,t:'Checkmate the bare king.',tip:'**Cut the king off** with the rook, then walk your king toward it. Check when the kings face each other.'},
 {id:'kbbk',m:'flat',title:'Two bishops against king',goal:'mate',fen:'8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1',par:17,limit:50,t:'Checkmate the bare king with king and two bishops.',tip:'Side by side, the bishops make a wall the king cannot cross. Push it toward a corner.'},
 {id:'kpk',m:'flat',title:'King and pawn: win',goal:'promote',fen:'8/8/8/3k4/8/4K3/4P3/8 w - - 0 1',limit:40,t:'Make a queen and keep it.',tip:'**Lead with your king**, not the pawn. Take the **opposition**: stand facing the other king with one square between you.'},
 {id:'kpkd',m:'flat',title:'King and pawn: hold the draw',goal:'hold',fen:'8/4k3/8/4PK2/8/8/8/8 b - - 0 1',limit:30,t:'You are Black. Stop the pawn from queening.',tip:'**Keep the opposition**: when the white king moves, face it again with one square between you.'},
 {id:'lucena',m:'flat',title:'Rook ending: build a bridge',goal:'promote',fen:'1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1',limit:40,t:'Make a queen and keep it (the Lucena position).',tip:'**Rook to the fourth rank** first. Then walk the king out, and block the checks with the rook.'},
 {id:'philidor',m:'flat',title:'Rook ending: hold the draw',goal:'hold',fen:'4k3/8/8/4K3/4P3/8/r7/7R b - - 0 1',limit:30,t:'You are Black. Hold the draw (the Philidor defence).',tip:'Keep your rook on **your third rank** (the 6th) until the pawn moves to it, then check the king from behind.'}
]};
