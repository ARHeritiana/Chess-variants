/* Lessons and endgame drills (shown under the Learn tab, run by learn.js).
   Every position, move and claim here is checked against the app's own move rules by tools/learn-tests/check.js,
   and the drills' results and par (fewest moves that win) by its endgame tables, so keep that test passing after an edit.

   The rules and endgame positions come from the Lichess databases (database.lichess.org, released under CC0): src names it, as a puzzle
   (lichess.org/training/ID, the position after the opponent's first move) or a game (lichess.org/ID#ply, after that many half-moves).
   Nothing is fetched from there by the app.
   A lesson with group 'traps' is listed under Opening traps; its steps have line (the moves from the start, checked to give
   fen) and last (highlighted) instead of src.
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
]},
/* ───── opening traps: each position is the start position with the moves in `line` played (the opening names and
   lines follow lichess-org/chess-openings, CC0, where they name them; every move was looked at with Stockfish).
   last: the move just made, highlighted on the board. ───── */
{id:'scholar',m:'flat',group:'traps',title:'Scholar’s mate, and how to stop it',steps:[
 {t:'**Scholar’s mate** is a four-move attack on **f7**, the square only the king defends.\nAfter 1.e4 e5 2.Bc4 Nc6, bring your queen out so that it aims at f7 too.',fen:'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 2 3',line:'e4 e5 Bc4 Nc6',last:'b8c6',ok:['d1h5','d1f3'],done:'Queen and bishop now both point at f7. It only works if Black misses the threat.'},
 {t:'Black played 3…Nf6??, attacking your queen but forgetting about f7. Checkmate.',fen:'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',line:'e4 e5 Bc4 Nc6 Qh5 Nf6',last:'g8f6',goal:'mate',done:'**Scholar’s mate**: the queen takes f7, and the bishop protects her.'},
 {t:'Now you are Black. White threatens Qxf7 mate. Stop it **and** chase the queen.',fen:'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',line:'e4 e5 Bc4 Nc6 Qh5',last:'d1h5',ok:['g7g6'],no:{g8f6:'That allows Qxf7, checkmate.',d8e7:'That defends f7. There is a move that also attacks the queen.',d8f6:'That defends f7. There is a move that also attacks the queen.'},done:'The queen has to move again.'},
 {t:'The queen went to f3 and threatens f7 again. Block her path and develop a piece.',fen:'r1bqkbnr/pppp1p1p/2n3p1/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 1 4',line:'e4 e5 Bc4 Nc6 Qh5 g6 Qf3',last:'h5f3',ok:['g8f6'],no:{d8e7:'That holds too, but develop the knight: it stands in the queen’s way.',d8f6:'That holds too, but develop the knight: it stands in the queen’s way.'},done:'The attack is over. White has moved the queen twice while you developed.'}
]},
{id:'liver',m:'flat',group:'traps',title:'The Fried Liver Attack',steps:[
 {t:'This is the **Two Knights Defence**. Your bishop already looks at f7. Attack it a second time.',fen:'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',line:'e4 e5 Nf3 Nc6 Bc4 Nf6',last:'g8f6',ok:['f3g5'],done:'Two pieces on f7. Black’s best answer is 4…d5.'},
 {t:'Black took back with 5…Nxd5?, the move the **Fried Liver** punishes. Sacrifice the knight on f7.',fen:'r1bqkb1r/ppp2ppp/2n5/3np1N1/2B5/8/PPPP1PPP/RNBQK2R w KQkq - 0 6',line:'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5',last:'f6d5',ok:['g5f7'],done:'The knight forks queen and rook, so the king has to take it.',reply:'e8f7'},
 {t:'Give a check that also attacks the knight on d5 again.',fen:'r1bq1b1r/ppp2kpp/2n5/3np3/2B5/8/PPPP1PPP/RNBQK2R w KQ - 0 7',line:'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7',last:'e8f7',ok:['d1f3'],done:'To keep the knight, the king has to walk into the middle of the board.',reply:'f7e6'},
 {t:'The d5 knight is pinned by your bishop. Bring one more piece to attack it.',fen:'r1bq1b1r/ppp3pp/2n1k3/3np3/2B5/5Q2/PPPP1PPP/RNB1K2R w KQ - 2 8',line:'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6',last:'f7e6',ok:['b1c3'],done:'You are a piece down, but the black king is stuck in the middle and the attack is very strong.'},
 {t:'Now you are Black. Do **not** take back on d5. Hit the bishop instead.',fen:'r1bqkb1r/ppp2ppp/2n2n2/3Pp1N1/2B5/8/PPPP1PPP/RNBQK2R b KQkq - 0 5',line:'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5',last:'e4d5',ok:['c6a5'],no:{f6d5:'That runs into the Fried Liver: White sacrifices on f7.'},done:'**5…Na5** is the usual answer. Black gives a pawn and gets quick development.'}
]},
{id:'fool',m:'flat',group:'traps',title:'Fool’s mate',steps:[
 {t:'The shortest possible game. White has moved the f- and g-pawns and opened the way to the king. Checkmate.',fen:'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2',line:'f3 e5 g4',last:'g2g4',goal:'mate',done:'**Fool’s mate**: mate on move two. Moving the f-pawn early is risky.'},
 {t:'The same idea works for White. Black weakened the king in the same way. Checkmate.',fen:'rnbqkbnr/ppppp2p/5p2/6p1/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3',line:'e4 g5 d4 f6',last:'f7f6',goal:'mate',done:'The queen uses the open diagonal to the king.'}
]},
{id:'legal',m:'flat',group:'traps',title:'Légal’s trap',steps:[
 {t:'Black’s bishop pins your f3 knight against your queen. Here the pin is not real: take the e5 pawn and leave the queen.',fen:'rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5',line:'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6',last:'g7g6',ok:['f3e5'],done:'If Black takes the queen, you mate. Black should take the knight instead.',reply:'g4d1'},
 {t:'Black took the queen. Your three small pieces now mate. Start with a check.',fen:'rn1qkbnr/ppp2p1p/3p2p1/4N3/2B1P3/2N5/PPPP1PPP/R1BbK2R w KQkq - 0 6',line:'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1',last:'g4d1',ok:['c4f7'],done:'The king has only one square.',reply:'e8e7'},
 {t:'Finish the job.',fen:'rn1q1bnr/ppp1kB1p/3p2p1/4N3/4P3/2N5/PPPP1PPP/R1BbK2R w KQ - 1 7',line:'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7',last:'e8e7',goal:'mate',done:'**Légal’s mate**: two knights and a bishop, with no queen.'},
 {t:'Now you are Black. The pinned knight has jumped. Don’t take the queen: take the knight.',fen:'rn1qkbnr/ppp2p1p/3p2p1/4N3/2B1P1b1/2N5/PPPP1PPP/R1BQK2R b KQkq - 0 5',line:'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5',last:'f3e5',ok:['d6e5'],no:{g4d1:'That takes the queen and gets mated: Bxf7+ and then Nd5.'},done:'White wins a pawn back with Qxg4, but you are still in the game.'}
]},
{id:'shilling',m:'flat',group:'traps',title:'The Blackburne Shilling trap',steps:[
 {t:'You are Black. Set the bait of the **Blackburne Shilling** gambit: move the knight to d4 and leave e5 unprotected.',fen:'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',line:'e4 e5 Nf3 Nc6 Bc4',last:'f1c4',ok:['c6d4'],done:'It is a trick, not a good move: White does well by not taking e5.',reply:'f3e5'},
 {t:'White grabbed the pawn with 4.Nxe5?. Attack the knight and the g2 pawn at once.',fen:'r1bqkbnr/pppp1ppp/8/4N3/2BnP3/8/PPPP1PPP/RNBQK2R b KQkq - 0 4',line:'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5',last:'f3e5',ok:['d8g5'],done:'White’s knight and g-pawn are both hanging.',reply:'e5f7'},
 {t:'White forks queen and rook with 5.Nxf7??. Ignore it and take g2.',fen:'r1b1kbnr/pppp1Npp/8/6q1/2BnP3/8/PPPP1PPP/RNBQK2R b KQkq - 0 5',line:'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7',last:'e5f7',ok:['g5g2'],done:'The h1 rook must run.',reply:'h1f1'},
 {t:'Take the e4 pawn with check.',fen:'r1b1kbnr/pppp1Npp/8/8/2BnP3/8/PPPP1PqP/RNBQKR2 b Qkq - 1 6',line:'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1',last:'h1f1',ok:['g2e4'],done:'White must put a piece in the way.',reply:'c4e2'},
 {t:'Now finish: checkmate in one.',fen:'r1b1kbnr/pppp1Npp/8/8/3nq3/8/PPPPBP1P/RNBQKR2 b Qkq - 1 7',line:'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2',last:'c4e2',goal:'mate',done:'A **smothered mate**: the white king is shut in by its own pieces.'},
 {t:'Now you are White. Don’t take on e5. Deal with the knight on d4, or simply castle.',fen:'r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',line:'e4 e5 Nf3 Nc6 Bc4 Nd4',last:'c6d4',ok:['f3d4','c2c3','e1g1'],no:{f3e5:'That is the trap: Black answers Qg5.'},done:'White is better: the bait is refused.'}
]},
{id:'englund',m:'flat',group:'traps',title:'The Englund Gambit trap',steps:[
 {t:'1.d4 e5 is the **Englund Gambit**. You are Black: give a check that also attacks b2.',fen:'r1b1kbnr/ppppqppp/2n5/4P3/5B2/5N2/PPP1PPPP/RN1QKB1R b KQkq - 4 4',line:'d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4',last:'c1f4',ok:['e7b4'],done:'White has to block the check.',reply:'f4d2'},
 {t:'Take the pawn on b2. It is a risk: it pays off only if White goes wrong.',fen:'r1b1kbnr/pppp1ppp/2n5/4P3/1q6/5N2/PPPBPPPP/RN1QKB1R b KQkq - 6 5',line:'d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2',last:'f4d2',ok:['b4b2'],done:'The rook on a1 is attacked. The natural 6.Bc3 is a mistake.',reply:'d2c3'},
 {t:'White attacks your queen with 6.Bc3??. Pin that bishop.',fen:'r1b1kbnr/pppp1ppp/2n5/4P3/8/2B2N2/PqP1PPPP/RN1QKB1R b KQkq - 1 6',line:'d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 Bc3',last:'d2c3',ok:['f8b4'],done:'The bishop cannot move and your queen is safe.',reply:'d1d2'},
 {t:'Trade on c3 to keep the attack.',fen:'r1b1k1nr/pppp1ppp/2n5/4P3/1b6/2B2N2/PqPQPPPP/RN2KB1R b KQkq - 3 7',line:'d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 Bc3 Bb4 Qd2',last:'d1d2',ok:['b4c3'],done:'White takes back with the queen.',reply:'d2c3'},
 {t:'Checkmate in one.',fen:'r1b1k1nr/pppp1ppp/2n5/4P3/8/2Q2N2/PqP1PPPP/RN2KB1R b KQkq - 0 8',line:'d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 Bc3 Bb4 Qd2 Bxc3 Qxc3',last:'d2c3',goal:'mate',done:'The back rank was never defended.'},
 {t:'Now you are White. Block the attack on the a1 rook the right way.',fen:'r1b1kbnr/pppp1ppp/2n5/4P3/8/5N2/PqPBPPPP/RN1QKB1R w KQkq - 0 6',line:'d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2',last:'b4b2',ok:['b1c3'],no:{d2c3:'That is the trap: Black pins with Bb4.'},done:'**6.Nc3** defends, and White keeps the better game.'}
]},
{id:'noah',m:'flat',group:'traps',title:'The Noah’s Ark trap',steps:[
 {t:'A **Ruy Lopez**. You are Black, and White took back with the queen, 8.Qxd4??. Your pawns can trap the b3 bishop. Start by hitting the queen.',fen:'r1bqkbnr/2p2ppp/p2p4/1p6/3QP3/1B6/PPP2PPP/RNB1K2R b KQkq - 0 8',line:'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4',last:'d1d4',ok:['c7c5'],done:'The queen has to move.',reply:'d4d5'},
 {t:'Block the check and keep attacking the queen.',fen:'r2qkbnr/5ppp/p1Qpb3/1pp5/4P3/1B6/PPP2PPP/RNB1K2R b KQkq - 3 10',line:'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4 c5 Qd5 Be6 Qc6+',last:'d5c6',ok:['e6d7'],done:'Again the queen must move.',reply:'c6d5'},
 {t:'Now close the trap on the bishop.',fen:'r2qkbnr/3b1ppp/p2p4/1ppQ4/4P3/1B6/PPP2PPP/RNB1K2R b KQkq - 5 11',line:'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4 c5 Qd5 Be6 Qc6+ Bd7 Qd5',last:'c6d5',ok:['c5c4'],done:'The b3 bishop has no square left: the **Noah’s Ark trap**.'},
 {t:'Now you are White. Do **not** take on d4 with the queen.',fen:'r1bqkbnr/2p2ppp/p2p4/1p6/3pP3/1B6/PPP2PPP/RNBQK2R w KQkq - 0 8',line:'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4',last:'e5d4',ok:['b3d5','c2c3'],no:{d1d4:'That is the trap: c5, and the b3 bishop gets caught.'},done:'White keeps both bishops and gets the pawn back or good play for it.'}
]},
{id:'elephant',m:'flat',group:'traps',title:'The Elephant trap',steps:[
 {t:'A **Queen’s Gambit**. You are Black. White grabbed d5, trusting that your f6 knight is pinned to the queen. Take the knight anyway.',fen:'r1bqkb1r/pppn1ppp/5n2/3N2B1/3P4/8/PP2PPPP/R2QKBNR b KQkq - 0 6',line:'d4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5',last:'c3d5',ok:['f6d5'],done:'White takes your queen, but not for long.',reply:'g5d8'},
 {t:'Win the queen back: give a check.',fen:'r1bBkb1r/pppn1ppp/8/3n4/3P4/8/PP2PPPP/R2QKBNR b KQkq - 0 7',line:'d4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5 Nxd5 Bxd8',last:'g5d8',ok:['f8b4'],done:'White has only the queen to block with.',reply:'d1d2'},
 {t:'Take the queen, with check.',fen:'r1bBk2r/pppn1ppp/8/3n4/1b1P4/8/PP1QPPPP/R3KBNR b KQkq - 2 8',line:'d4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5 Nxd5 Bxd8 Bb4+ Qd2',last:'d1d2',ok:['b4d2'],no:{e8d8:'That is good too, but first take the queen with check.'},done:'Now one more capture.',reply:'e1d2'},
 {t:'Take the last white bishop.',fen:'r1bBk2r/pppn1ppp/8/3n4/3P4/8/PP1KPPPP/R4BNR b kq - 0 9',line:'d4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5 Nxd5 Bxd8 Bb4+ Qd2 Bxd2+ Kxd2',last:'e1d2',ok:['e8d8'],done:'You are a piece for a pawn ahead: the **Elephant trap**.'}
]},
{id:'lasker',m:'flat',group:'traps',title:'The Lasker trap',steps:[
 {t:'The **Albin Countergambit**. You are Black, and White played the natural 4.e3?. Give a check.',fen:'rnbqkbnr/ppp2ppp/8/4P3/2Pp4/4P3/PP3PPP/RNBQKBNR b KQkq - 0 4',line:'d4 d5 c4 e5 dxe5 d4 e3',last:'e2e3',ok:['f8b4'],done:'White blocks with the bishop.',reply:'c1d2'},
 {t:'Leave your bishop where it is and take on e3.',fen:'rnbqk1nr/ppp2ppp/8/4P3/1bPp4/4P3/PP1B1PPP/RN1QKBNR b KQkq - 2 5',line:'d4 d5 c4 e5 dxe5 d4 e3 Bb4+ Bd2',last:'c1d2',ok:['d4e3'],done:'If White takes your bishop, watch the pawn.',reply:'d2b4'},
 {t:'Push into f2 with check.',fen:'rnbqk1nr/ppp2ppp/8/4P3/1BP5/4p3/PP3PPP/RN1QKBNR b KQkq - 0 6',line:'d4 d5 c4 e5 dxe5 d4 e3 Bb4+ Bd2 dxe3 Bxb4',last:'d2b4',ok:['e3f2'],done:'The king cannot take: your queen would take White’s.',reply:'e1e2'},
 {t:'Take the g1 knight, and choose your new piece with care: it must give check.',fen:'rnbqk1nr/ppp2ppp/8/4P3/1BP5/8/PP2KpPP/RN1Q1BNR b kq - 1 7',line:'d4 d5 c4 e5 dxe5 d4 e3 Bb4+ Bd2 dxe3 Bxb4 exf2+ Ke2',last:'e1e2',ok:['f2g1n'],no:{'f2g1q':'A queen gives no check, so White has time. Promote to a knight.'},done:'An **underpromotion**: a new knight, with check. Black is winning.'}
]},
{id:'siberian',m:'flat',group:'traps',title:'The Siberian trap',steps:[
 {t:'The **Smith-Morra Gambit**. You are Black with an extra pawn. Set the trap: bring the f6 knight forward, aiming at h2.',fen:'r1b1kb1r/ppqp1ppp/2n1pn2/8/2B1P3/2N2N2/PP2QPPP/R1B2RK1 b kq - 5 8',line:'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Qc7 O-O Nf6 Qe2',last:'d1e2',ok:['f6g4'],done:'White often chases it with 9.h3??.',reply:'h2h3'},
 {t:'Don’t retreat. Attack the f3 knight, which guards h2, and the queen with it.',fen:'r1b1kb1r/ppqp1ppp/2n1p3/8/2B1P1n1/2N2N1P/PP2QPP1/R1B2RK1 b kq - 0 9',line:'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Qc7 O-O Nf6 Qe2 Ng4 h3',last:'h2h3',ok:['c6d4'],done:'If White takes on d4, you mate on h2. If White takes your g4 knight, you win the queen.',reply:'f3d4'},
 {t:'Checkmate in one.',fen:'r1b1kb1r/ppqp1ppp/4p3/8/2BNP1n1/2N4P/PP2QPP1/R1B2RK1 b kq - 0 10',line:'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Qc7 O-O Nf6 Qe2 Ng4 h3 Nd4 Nxd4',last:'f3d4',goal:'mate',done:'The knight and queen together mate on h2.'}
]},
{id:'carosmother',m:'flat',group:'traps',title:'A smothered mate in the Caro-Kann',steps:[
 {t:'A **Caro-Kann**. Set the trap: put your queen in front of your own king, on the e-file.',fen:'r1bqkbnr/pp1npppp/2p5/8/3PN3/8/PPP2PPP/R1BQKBNR w KQkq - 1 5',line:'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7',last:'b8d7',ok:['d1e2'],done:'Black’s e7 pawn may soon be pinned. The natural 5…Ngf6?? loses at once.',reply:'g8f6'},
 {t:'Checkmate in one.',fen:'r1bqkb1r/pp1npppp/2p2n2/8/3PN3/8/PPP1QPPP/R1B1KBNR w KQkq - 3 6',line:'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2 Ngf6',last:'g8f6',goal:'mate',done:'A **smothered mate**: the e7 pawn is pinned by your queen, and Black’s own pieces surround the king.'},
 {t:'Now you are Black. Develop without allowing the mate on d6.',fen:'r1bqkbnr/pp1npppp/2p5/8/3PN3/8/PPP1QPPP/R1B1KBNR b KQkq - 2 5',line:'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2',last:'d1e2',ok:['d7f6','e7e6','d7b6'],no:{g8f6:'That allows Nd6, checkmate.'},done:'No mate: the d6 square is no longer a problem.'}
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
