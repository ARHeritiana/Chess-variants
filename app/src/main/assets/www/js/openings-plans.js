/* What each side usually aims for in the main openings, for the opening pages (openpages.js). Written for this app.
   Keys are opening names as in openings-data.js; w is White's plan, b is Black's. A variation without its own entry
   shows its family's. These are the usual ideas, not the only ones; tools/app-tests/openpages.js checks every key names
   an opening in the book. */
const OPEN_PLANS={
/* ───── 1.e4 e5 ───── */
'Italian Game':{
 w:'Castle early, support d4 with c3 (or play the slow d3), and bring the queen’s knight round by d2 and f1 to the kingside.',
 b:'Develop naturally with ...Bc5 or ...Nf6, keep e5 firm with ...d6, and answer d4 by striking at e4. Often ...a6 keeps the c5 bishop safe.'},
'Italian Game: Two Knights Defense':{
 w:'Either play the quiet d3, or attack f7 with Ng5 at once and be ready to defend the extra pawn that follows.',
 b:'After Ng5 play ...d5 and usually ...Na5: a pawn is the price for open lines and quick development.'},
'Italian Game: Evans Gambit':{
 w:'Use the tempo won on the bishop to build c3 and d4, open lines, and aim the bishops and queen at f7.',
 b:'Give the pawn back when it is right: ...d6 and ...Bb6 finish development and blunt the attack.'},
'Ruy Lopez':{
 w:'Keep the pressure on e5, build the centre with c3 and d4, and reroute the knight by d2 and f1 to g3 or e3.',
 b:'Push the bishop back with ...a6 and ...b5, hold e5 with ...d6, then gain queenside space with ...Na5 and ...c5.'},
'Ruy Lopez: Berlin Defense':{
 w:'Avoid the early queen trade with d3 for a manoeuvring game, or take it and use the kingside pawn majority.',
 b:'Trade pieces soon: in the queenless ending the bishop pair and a solid king make up for the doubled pawns.'},
'Ruy Lopez: Exchange Variation':{
 w:'Exchange pieces and head for an ending: with d4 the healthy kingside majority can make a passed pawn.',
 b:'Keep pieces on and use the two bishops and open lines before the ending arrives.'},
'Ruy Lopez: Marshall Attack':{
 w:'Take the pawn, then finish developing with care (d4, Re1, Be3) and give material back if the attack grows.',
 b:'Aim the queen, both bishops and a rook at the white king: ...Bd6, ...Qh4 and pressure on f2 and h2.'},
'Scotch Game':{
 w:'Use the open centre and the space the e4 pawn gives; often trade on c6 and push e5.',
 b:'Hit e4 quickly with ...Nf6 or ...Bc5, and break with ...d5 to free the game.'},
'Four Knights Game':{
 w:'Play Bb5 for quiet pressure, or d4 to open the centre.',
 b:'Copy while it is safe, then break the symmetry with ...Nd4 or ...d5.'},
'Petrov\'s Defense':{
 w:'Gain time on the advanced black knight with d4, Bd3, castling and c4.',
 b:'Keep the knight on e4 supported with ...d5, develop fast, and trade into equality. After 3.Nxe5 play ...d6 before taking e4.'},
'Philidor Defense':{
 w:'Take space with d4, develop freely and keep the tension while Black is cramped.',
 b:'Hold e5 with ...Nf6, ...Be7 and ...0-0, then expand with ...c6 and ...b5.'},
'Vienna Game':{
 w:'Keep f4 in hand: after Nc3, prepare it or play Bc4 and d3, then attack on the kingside.',
 b:'Answer f4 with ...d5 at once, and use the pressure on e4.'},
'Bishop\'s Opening':{
 w:'Aim at f7, keep the f-pawn free to move and often steer into Italian or Vienna positions.',
 b:'Develop with ...Nf6 and ...Nc6 and strike with ...c6 and ...d5.'},
'King\'s Gambit':{
 w:'Build a big centre with d4 and attack f7 along the opened f-file.',
 b:'Either keep the pawn and be careful with the king, or give it back with ...d5 for free development.'},
'King\'s Gambit Accepted':{
 w:'Play Nf3 to stop ...Qh4+, then d4 and Bc4; win back f4 and attack f7.',
 b:'Hold f4 with ...g5 if it is safe, or return it with ...d5 to open lines for your own pieces.'},
'King\'s Gambit Declined':{
 w:'Find a way to castle despite the bishop on c5, often with c3 and d4, or by trading it.',
 b:'Keep the bishop on c5 aimed at g1, support e5 with ...d6, or counter in the centre with ...d5 (the Falkbeer).'},
/* ───── 1.e4, other answers ───── */
'Sicilian Defense':{
 w:'Usually open the game with d4, develop quickly and attack on the kingside, often with long castling and a pawn storm.',
 b:'Trade the c-pawn for White’s d-pawn, then press down the half-open c-file and expand with ...a6 and ...b5.'},
'Sicilian Defense: Najdorf Variation':{
 w:'Choose a set-up against ...a6: Bg5 or Be3 with long castling and g4, or the calm Be2 and a4.',
 b:'Play ...e5 or ...e6, expand with ...b5, and use the c-file, often with an exchange sacrifice on c3.'},
'Sicilian Defense: Dragon Variation':{
 w:'The Yugoslav Attack: Be3, f3, Qd2, long castling, then h4-h5 and Bh6 to trade off the g7 bishop.',
 b:'Attack on the queenside with ...Rc8, ...Nc4 and ...b5; the g7 bishop and the c-file do the work.'},
'Sicilian Defense: Scheveningen Variation':{
 w:'Gain kingside space with f4 or g4 (the Keres Attack) and prepare e5 or f5.',
 b:'Keep the small centre solid, develop behind it, and break with ...d5 when the pieces are ready.'},
'Sicilian Defense: Lasker-Pelikan Variation':{
 w:'Occupy d5 and use the weak d6 pawn; bring the a3 knight back to c2 and e3.',
 b:'Chase the knights, use the bishop pair and the ...f5 break, and keep the initiative: waiting loses.'},
'Sicilian Defense: Taimanov Variation':{
 w:'Develop with Nc3, Be3 and Qd2 or Be2, and restrain ...d5.',
 b:'Keep the dark-squared bishop flexible, play ...Qc7, ...a6 and ...b5, and look for ...d5.'},
'Sicilian Defense: Alapin Variation':{
 w:'Build a pawn centre with d4; accept an isolated pawn if it gives free pieces.',
 b:'Attack the centre at once with ...d5 or ...Nf6 before White settles.'},
'Sicilian Defense: Closed':{
 w:'Play g3, Bg2, d3, Be3 and f4, then push f5 or g4 at the black king.',
 b:'Fianchetto, grip d4, and race on the queenside with ...Rb8 and ...b5.'},
'Sicilian Defense: Smith-Morra Gambit':{
 w:'Trade the pawn for speed: Bc4, Qe2 and rooks to c1 and d1, with e5 and Nd5 ideas.',
 b:'Set up ...e6 and ...a6 (or ...d6), watch d5, and keep the extra pawn once development is complete.'},
'French Defense':{
 w:'Use the space on the kingside: keep the centre supported and aim pieces at h7.',
 b:'Attack the centre with ...c5 and ...f6, and find work for the light-squared bishop.'},
'French Defense: Advance Variation':{
 w:'Hold d4 with c3 and Nf3; if the chain holds, play on the kingside.',
 b:'Pile on d4 with ...c5, ...Nc6, ...Qb6 and ...Nge7-f5.'},
'French Defense: Winawer Variation':{
 w:'Accept the doubled pawns and use the bishop pair and kingside space, often with Qg4.',
 b:'Attack the weakened queenside with ...c5, ...Qa5 and the c-file.'},
'French Defense: Tarrasch Variation':{
 w:'Avoid the pin, keep a sound structure and aim at the isolated or backward black pawn.',
 b:'Break with ...c5 at once and get active pieces.'},
'Caro-Kann Defense':{
 w:'Use the space advantage: develop quickly and keep a grip on e5.',
 b:'Get the light-squared bishop out before ...e6, then break with ...c5; the endings are comfortable.'},
'Caro-Kann Defense: Advance Variation':{
 w:'Keep the space with Nf3 and Be2, or chase the f5 bishop with g4 and h4.',
 b:'Play ...e6 and ...c5 to undermine d4.'},
'Caro-Kann Defense: Classical Variation':{
 w:'Push h4-h5 to fix the g6 bishop, trade light-squared bishops and often castle long.',
 b:'Develop with ...Nd7, ...Ngf6 and ...e6, then break with ...c5.'},
'Scandinavian Defense':{
 w:'Gain time on the queen with Nc3 and develop with d4, Nf3 and Bc4.',
 b:'Settle the queen (on a5 or d6), play ...c6 and ...Bf5, and aim for a solid Caro-Kann structure.'},
'Pirc Defense':{
 w:'Hold the centre with e4 and d4; Be3, Qd2 and Bh6 attack the fianchetto.',
 b:'Strike at the centre with ...e5 or ...c5 once castled.'},
'Modern Defense':{
 w:'Take the centre and develop without overreaching.',
 b:'Delay ...Nf6, keep the g7 bishop working and hit d4 with ...d6 and ...e5 or ...c5.'},
'Alekhine Defense':{
 w:'Gain space by chasing the knight, but support each pawn that goes forward.',
 b:'Attack the advanced pawns with ...d6, ...Nc6 and ...Bg4.'},
/* ───── 1.d4 ───── */
'Queen\'s Gambit Declined':{
 w:'Develop with Nc3, Nf3 and Bg5 or Bf4, use the c-file, and after an exchange on d5 run the minority attack.',
 b:'Hold d5, castle, then free the game with ...c5 or ...dxc4 followed by ...e5.'},
'Queen\'s Gambit Declined: Exchange Variation':{
 w:'Advance b4-b5 against the queenside (the minority attack), or f3 and e4 in the centre.',
 b:'Use the half-open e-file, put a knight on e4 and attack on the kingside.'},
'Queen\'s Gambit Accepted':{
 w:'Win c4 back with the bishop, then push e4 or d5.',
 b:'Hit the centre with ...c5 and develop the queenside with ...a6 and ...b5.'},
'Slav Defense':{
 w:'Play for e4 or a queenside bind with c5; a4 stops ...b5.',
 b:'Develop the bishop to f5 or g4, keep d5 solid and break with ...c5 or ...e5.'},
'Semi-Slav Defense':{
 w:'Choose between the sharp Bg5 lines and the quiet e3 with Bd3, aiming for e4.',
 b:'Take on c4 and expand with ...b5, then free the bishop with ...c5.'},
'Tarrasch Defense':{
 w:'Give Black an isolated d-pawn, blockade it on d4 and press it with g3 and Bg2.',
 b:'Use the free pieces and the d-pawn’s space before the ending.'},
'Catalan Opening':{
 w:'Press the long diagonal, win back c4 and open the queenside.',
 b:'Either hold the extra c-pawn with ...b5 and ...a6, or return it and finish developing with ...c5.'},
'London System':{
 w:'Put a knight on e5 and attack with Bd3, f4 or Qf3; e4 is the other break.',
 b:'Challenge with ...c5 and ...Qb6, or trade the f4 bishop with ...Bd6. After ...g6, prepare ...e5.'},
'Nimzo-Indian Defense':{
 w:'Use the bishop pair: prepare e4 with Qc2 or f3, or develop quietly with e3.',
 b:'Control e4; double the c-pawns with ...Bxc3, then fix and attack them.'},
'Queen\'s Indian Defense':{
 w:'Contest the long diagonal with g3 and Bg2, and get e4 or d5 in.',
 b:'Keep the grip on e4 with ...Bb7 or ...Ba6, then break with ...d5 or ...c5.'},
'Bogo-Indian Defense':{
 w:'Block the check, keep the bishop pair if offered and build the centre.',
 b:'Trade dark-squared bishops if it helps, then strike with ...d5, or set pawns on d6 and e5.'},
'King\'s Indian Defense':{
 w:'Use the centre: after ...e5 close with d5 and break on the queenside with c5.',
 b:'With the centre closed, attack the king with ...f5, ...g5 and pieces brought across.'},
'Grünfeld Defense':{
 w:'Build the centre with e4 and support d4; a passed d-pawn can decide.',
 b:'Attack d4 with ...c5, ...Nc6 and ...Bg4; the queenside majority is good for the ending.'},
'Benoni Defense':{
 w:'Use the central majority: prepare e5.',
 b:'Play ...a6 and ...b5 on the queenside, with the g7 bishop and the e-file.'},
'Benko Gambit':{
 w:'Develop safely, return nothing for free, and use the centre with e4 and e5.',
 b:'Press down the a- and b-files with rooks, queen and the g7 bishop, even into the ending.'},
'Dutch Defense':{
 w:'Fianchetto on g2, expand on the queenside and aim at the weakened e6 and king.',
 b:'Control e4 and attack on the kingside with ...Qe8-h5 and ...f4.'},
'Englund Gambit':{
 w:'Return nothing for free: develop with Nf3 and Bf4, and meet ...Qb4+ with care (Nc3, not Bc3).',
 b:'Regain the pawn or find tricks on b2; if White stays calm, finish development quickly.'},
/* ───── other first moves ───── */
'English Opening':{
 w:'Fianchetto on g2 and grip d5, then expand on the queenside with b4 or open the centre with d4.',
 b:'Claim the centre with ...e5 or ...d5, or copy with ...c5 and break first.'},
'Réti Opening':{
 w:'Attack Black’s centre from the side with c4, g3 and b3 before moving the central pawns.',
 b:'Hold d5 with ...c6 or ...e6, or push ...d4 to gain space.'},
'Bird Opening':{
 w:'Control e5 with b3 and Bb2, then attack on the kingside.',
 b:'Fianchetto and prepare ...e5, or take the gambit with 1...e5.'},
'King\'s Indian Attack':{
 w:'Push e5 and bring the pieces to the kingside (Nf1, h4, Bf4).',
 b:'Advance on the queenside with ...c5 and ...b5, faster than White’s attack.'},
};
