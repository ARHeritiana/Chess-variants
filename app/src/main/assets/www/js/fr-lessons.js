/* French text of the lessons and drills (js/learn-data.js), keyed by the English sentence (js/i18n.js). */
I18N.add({
'How the pieces move':
 'Comment se déplacent les pièces',
'The **rook** moves any number of squares along a rank or a file, until something is in the way. The dots show where it can go.':
 'La **tour** avance d’autant de cases qu’elle veut le long d’une rangée ou d’une colonne, jusqu’à ce qu’une pièce la bloque. Les points montrent où elle peut aller.',
'Capture the black bishop with the rook.':
 'Prenez le fou noir avec la tour.',
'The **bishop** moves any distance diagonally. So it always stays on squares of one colour.':
 'Le **fou** se déplace en diagonale, aussi loin qu’il veut. Il reste donc toujours sur les cases d’une même couleur.',
'Capture the knight with the bishop.':
 'Prenez le cavalier avec le fou.',
'A piece **captures** by moving onto the enemy piece’s square.':
 'Une pièce **prend** en allant sur la case de la pièce adverse.',
'The **queen** combines the rook and the bishop: any distance along ranks, files and diagonals. It is the **strongest piece**.':
 'La **dame** réunit la tour et le fou : elle va aussi loin qu’elle veut sur les rangées, les colonnes et les diagonales. C’est la **pièce la plus forte**.',
'Capture the rook with the queen.':
 'Prenez la tour avec la dame.',
'The **knight** jumps in an L: two squares one way, then one to the side. It is the only piece that can **jump over others**.':
 'Le **cavalier** saute en L : deux cases dans un sens, puis une sur le côté. C’est la seule pièce qui peut **sauter par-dessus les autres**.',
'The knight has pieces all around it, but it can still jump out. Capture the pawn on f5.':
 'Le cavalier est entouré de pièces, mais il peut quand même sortir en sautant. Prenez le pion en f5.',
'That is the pawn on h5. Capture the one on f5.':
 'C’est le pion en h5. Prenez celui en f5.',
'The **king** moves one square in any direction. It may **never** step onto a square that an enemy piece attacks.':
 'Le **roi** avance d’une case dans n’importe quelle direction. Il ne doit **jamais** aller sur une case attaquée par une pièce adverse.',
'The black rook has no defender. Capture it with the king.':
 'La tour noire n’est pas défendue. Prenez-la avec le roi.',
'A **pawn** moves straight forward one square, or two from its starting square. It cannot move backwards. This one can also capture, as the next step shows.':
 'Un **pion** avance tout droit d’une case, ou de deux depuis sa case de départ. Il ne peut pas reculer. Celui-ci peut aussi prendre, comme le montre l’étape suivante.',
'Pawns capture differently: **one square diagonally forward**. Capture the knight with a pawn.':
 'Les pions prennent autrement : **d’une case en diagonale vers l’avant**. Prenez le cavalier avec un pion.',
'That moves straight ahead. A pawn captures diagonally.':
 'Ce coup avance tout droit. Un pion prend en diagonale.',
'Check and checkmate':
 'Échec et mat',
'A king that is attacked is **in check**. You must answer at once, in one of three ways:\n- **move** the king,\n- **block** the check,\n- or **capture** the piece that gives it.':
 'Un roi attaqué est **en échec**. Il faut répondre aussitôt, de l’une de ces trois façons :\n- **déplacer** le roi,\n- **parer** l’échec en s’interposant,\n- ou **prendre** la pièce qui donne échec.',
'The rook checks your king. Block the check with the bishop.':
 'La tour met votre roi en échec. Parez l’échec en interposant le fou.',
'That gets out of check too, but this time block it with the bishop.':
 'Cela sort aussi de l’échec, mais cette fois parez-le en interposant le fou.',
'Now the black queen gives check. Capture the piece that checks your king.':
 'Maintenant, la dame noire donne échec. Prenez la pièce qui attaque votre roi.',
'That answers the check, but capture the queen instead.':
 'Cela répond à l’échec, mais prenez plutôt la dame.',
'When a king is in check and none of the three answers works, it is **checkmate** and the game is over.\nHere Black is mated: the rook checks along the back rank and the pawns block the king’s escape.':
 'Quand un roi est en échec et qu’aucune des trois réponses ne marche, c’est **échec et mat** : la partie est finie.\nIci les Noirs sont mats : la tour donne échec sur la dernière rangée et les pions ferment la fuite du roi.',
'Your turn. Checkmate in one move.':
 'À vous. Faites mat en un coup.',
'The king can help. Checkmate in one move with the queen.':
 'Le roi peut aider. Faites mat en un coup avec la dame.',
'King and rook work together. Checkmate in one move.':
 'Le roi et la tour travaillent ensemble. Faites mat en un coup.',
'Castling':
 'Le roque',
'**Castling** moves the king two squares toward a rook. The rook jumps to the square the king crossed. It tucks the king away and brings the rook into play.':
 'Le **roque** déplace le roi de deux cases vers une tour. La tour saute sur la case que le roi a traversée. Il met le roi à l’abri et fait entrer la tour en jeu.',
'Castle **short (kingside)**: move the king two squares to the right.':
 'Faites le **petit roque (côté roi)** : déplacez le roi de deux cases vers la droite.',
'That is the long side. Castle on the short side, toward the h-file rook.':
 'C’est le grand roque. Faites le petit roque, du côté de la tour en h.',
'You may castle only if:\n- the king and that rook **have not moved**,\n- the squares between them are **empty**,\n- the king is **not in check**, and does not cross or land on an attacked square.':
 'Vous ne pouvez roquer que si :\n- le roi et cette tour **n’ont pas encore bougé**,\n- les cases entre eux sont **vides**,\n- le roi n’est **pas en échec**, et ne traverse ni n’atteint une case attaquée.',
'The black queen attacks f1, so the king may not castle short. Castle on the long side.':
 'La dame noire attaque f1 : le petit roque est donc interdit. Faites le grand roque.',
'En passant':
 'La prise en passant',
'Black’s pawn has just moved two squares, from g7 to g5, and landed beside your pawn.\nYou may capture it as if it had moved only one square: your pawn goes to g6 and the g5 pawn is removed. This is called **en passant**.':
 'Le pion noir vient d’avancer de deux cases, de g7 à g5, et se retrouve à côté de votre pion.\nVous pouvez le prendre comme s’il n’avait avancé que d’une case : votre pion va en g6 et le pion g5 est retiré. C’est la **prise en passant**.',
'Capture en passant. It is allowed **only on the very next move**.':
 'Prenez en passant. Ce n’est permis **qu’au coup qui suit immédiatement**.',
'Promotion':
 'La promotion',
'A pawn that reaches the last rank **must be promoted** to a queen, rook, bishop or knight. Push the pawn and make a queen.':
 'Un pion qui atteint la dernière rangée **doit être promu** en dame, tour, fou ou cavalier. Avancez le pion et faites une dame.',
'A rook is legal, but a queen is stronger here.':
 'Une tour est permise, mais ici une dame est plus forte.',
'A bishop is legal, but a queen is stronger here.':
 'Un fou est permis, mais ici une dame est plus forte.',
'A knight is legal, but a queen is stronger here.':
 'Un cavalier est permis, mais ici une dame est plus forte.',
'Sometimes a knight is better. Promote to a knight: it **gives check and attacks the queen** at the same time.':
 'Parfois un cavalier vaut mieux. Promouvez en cavalier : il **donne échec et attaque la dame** en même temps.',
'The knight checks the king on e7 and attacks the queen on h6. After the king moves, you take the queen.':
 'Le cavalier met en échec le roi en e7 et attaque la dame en h6. Une fois le roi déplacé, vous prenez la dame.',
'A new queen would not give check, and Black’s queen would stay on the board. Try a knight.':
 'Une nouvelle dame ne donnerait pas échec, et la dame noire resterait sur l’échiquier. Essayez un cavalier.',
'Simple tactics':
 'Tactiques simples',
'A **fork** attacks two pieces at once. Jump the knight to a square where it checks the king and attacks the rook.':
 'Une **fourchette** attaque deux pièces à la fois. Sautez avec le cavalier sur une case d’où il donne échec au roi et attaque la tour.',
'The king must move, and then the knight takes the rook.':
 'Le roi doit bouger, puis le cavalier prend la tour.',
'A **pin** holds a piece in front of a more valuable one. Pin the knight to the black king with your bishop.':
 'Un **clouage** retient une pièce devant une pièce de plus grande valeur. Clouez le cavalier au roi noir avec votre fou.',
'The knight cannot move now, because that would expose its own king.':
 'Le cavalier ne peut plus bouger, car il découvrirait son propre roi.',
'A **skewer** is the opposite: attack the valuable piece first, so it must move away and uncover the piece behind it.\nCheck the king so that the queen behind it is left hanging.':
 'L’**enfilade** est l’inverse : on attaque d’abord la pièce de valeur, qui doit s’écarter et découvre la pièce située derrière.\nDonnez échec au roi pour que la dame derrière lui se retrouve sans protection.',
'The king has to step off the b-file, and the rook takes the queen.':
 'Le roi doit quitter la colonne b, et la tour prend la dame.',
'Finish it: take the queen.':
 'Concluez : prenez la dame.',
'How a game is drawn':
 'Comment une partie est nulle',
'**Stalemate:** the side to move is not in check but has no legal move. The game is a draw at once. Here Black has no move.':
 '**Pat :** le camp au trait n’est pas en échec mais n’a aucun coup légal. La partie est aussitôt nulle. Ici les Noirs n’ont aucun coup.',
'A win can turn into a stalemate by accident. Checkmate in one move, and **be careful not to stalemate**.':
 'Une partie gagnée peut finir en pat par accident. Faites mat en un coup, et **prenez garde au pat**.',
'Other draws:\n- **Repetition:** the same position three times (you may claim it). Five times ends the game.\n- **Fifty moves** each with no capture and no pawn move (you may claim it). 75 ends the game.\n- **Insufficient material** to checkmate, such as king against king, or king and one bishop or knight against king.':
 'Autres nulles :\n- **Répétition :** la même position trois fois (vous pouvez la réclamer). Cinq fois met fin à la partie.\n- **Cinquante coups** chacun sans prise ni coup de pion (vous pouvez réclamer). 75 coups mettent fin à la partie.\n- **Matériel insuffisant** pour mater, par exemple roi contre roi, ou roi et un fou ou un cavalier contre roi.',
'Scholar’s mate, and how to stop it':
 'Le coup du berger, et comment le parer',
'**Scholar’s mate** is a four-move attack on **f7**, the square only the king defends.\nAfter 1.e4 e5 2.Bc4 Nc6, bring your queen out so that it aims at f7 too.':
 'Le **coup du berger** est une attaque en quatre coups contre **f7**, la case que seul le roi défend.\nAprès 1.e4 e5 2.Fc4 Cc6, sortez la dame pour qu’elle vise aussi f7.',
'Queen and bishop now both point at f7. It only works if Black misses the threat.':
 'La dame et le fou visent maintenant tous deux f7. Cela ne marche que si les Noirs ne voient pas la menace.',
'Black played 3…Nf6??, attacking your queen but forgetting about f7. Checkmate.':
 'Les Noirs ont joué 3…Cf6??, qui attaque votre dame mais oublie f7. Faites mat.',
'**Scholar’s mate**: the queen takes f7, and the bishop protects her.':
 '**Coup du berger** : la dame prend en f7, protégée par le fou.',
'Now you are Black. White threatens Qxf7 mate. Stop it **and** chase the queen.':
 'Vous avez maintenant les Noirs. Les Blancs menacent Dxf7 mat. Parez la menace **et** chassez la dame.',
'The queen has to move again.':
 'La dame doit encore bouger.',
'That allows Qxf7, checkmate.':
 'Cela permet Dxf7, échec et mat.',
'That defends f7. There is a move that also attacks the queen.':
 'Cela défend f7. Il existe un coup qui attaque en plus la dame.',
'The queen went to f3 and threatens f7 again. Block her path and develop a piece.':
 'La dame est allée en f3 et menace de nouveau f7. Barrez-lui la route en développant une pièce.',
'The attack is over. White has moved the queen twice while you developed.':
 'L’attaque est terminée. Les Blancs ont déplacé deux fois leur dame pendant que vous vous développiez.',
'That holds too, but develop the knight: it stands in the queen’s way.':
 'Cela tient aussi, mais développez le cavalier : ici, il gênerait la dame.',
'The Fried Liver Attack':
 'L’attaque Fegatello (foie frit)',
'This is the **Two Knights Defence**. Your bishop already looks at f7. Attack it a second time.':
 'C’est la **défense des deux cavaliers**. Votre fou vise déjà f7. Attaquez cette case une seconde fois.',
'Two pieces on f7. Black’s best answer is 4…d5.':
 'Deux pièces sur f7. La meilleure réponse des Noirs est 4…d5.',
'Black recaptured with 5…Nxd5?, the move the **Fried Liver** punishes. Sacrifice the knight on f7.':
 'Les Noirs ont repris par 5…Cxd5?, le coup que punit l’**attaque Fegatello**. Sacrifiez le cavalier en f7.',
'The knight forks queen and rook, so the king has to take it.':
 'Le cavalier fait une fourchette sur la dame et la tour : le roi doit donc le prendre.',
'Give a check that also attacks the knight on d5 again.':
 'Donnez un échec qui attaque en même temps de nouveau le cavalier en d5.',
'To keep the knight, the king has to walk into the middle of the board.':
 'Pour garder le cavalier, le roi doit s’avancer au milieu de l’échiquier.',
'The d5 knight is pinned by your bishop. Bring one more piece to attack it.':
 'Le cavalier d5 est cloué par votre fou. Ajoutez une pièce de plus à l’attaque.',
'You are a piece down, but the black king is stuck in the middle and the attack is very strong.':
 'Vous avez une pièce de moins, mais le roi noir est bloqué au centre et l’attaque est très forte.',
'Now you are Black. Do **not** recapture on d5. Hit the bishop instead.':
 'Vous avez maintenant les Noirs. Ne reprenez **pas** en d5. Attaquez plutôt le fou.',
'**5…Na5** is the usual answer. Black gives a pawn and gets quick development.':
 '**5…Ca5** est la réponse habituelle. Les Noirs donnent un pion et se développent rapidement.',
'That runs into the Fried Liver: White sacrifices on f7.':
 'Cela mène à l’attaque Fegatello : les Blancs sacrifient en f7.',
'Fool’s mate':
 'Le mat du lion',
'The shortest possible game. White has moved the f- and g-pawns and opened the way to the king. Checkmate.':
 'La partie la plus courte possible. Les Blancs ont avancé les pions f et g et ouvert le chemin vers leur roi. Faites mat.',
'**Fool’s mate**: mate on move two. Moving the f-pawn early is risky.':
 '**Mat du lion** : mat au deuxième coup. Avancer tôt le pion f est risqué.',
'The same idea works for White. Black weakened the king in the same way. Checkmate.':
 'La même idée marche avec les Blancs. Les Noirs ont affaibli leur roi de la même façon. Faites mat.',
'The queen uses the open diagonal to the king.':
 'La dame profite de la diagonale ouverte vers le roi.',
'Légal’s trap':
 'Le piège de Légal',
'Black’s bishop pins your f3 knight against your queen. Here the pin is not real: take the e5 pawn and leave the queen.':
 'Le fou noir cloue votre cavalier f3 sur la dame. Ici le clouage n’est qu’apparent : prenez le pion e5 et laissez la dame.',
'If Black takes the queen, you mate. Black should take the knight instead.':
 'Si les Noirs prennent la dame, vous faites mat. Ils devraient plutôt prendre le cavalier.',
'Black took the queen. Your three small pieces now mate. Start with a check.':
 'Les Noirs ont pris la dame. Vos trois petites pièces font maintenant mat. Commencez par un échec.',
'The king has only one square.':
 'Le roi n’a qu’une seule case.',
'Finish the job.':
 'Terminez le travail.',
'**Légal’s mate**: two knights and a bishop, with no queen.':
 '**Mat de Légal** : deux cavaliers et un fou, sans dame.',
'Now you are Black. The pinned knight has jumped. Don’t take the queen: take the knight.':
 'Vous avez maintenant les Noirs. Le cavalier cloué a sauté. Ne prenez pas la dame : prenez le cavalier.',
'White wins a pawn back with Qxg4, but you are still in the game.':
 'Les Blancs regagnent un pion par Dxg4, mais vous restez dans la partie.',
'That takes the queen and gets mated: Bxf7+ and then Nd5.':
 'Cela prend la dame mais se fait mater : Fxf7+ puis Cd5.',
'The Blackburne Shilling trap':
 'Le piège Blackburne Shilling',
'You are Black. Set the bait of the **Blackburne Shilling** gambit: move the knight to d4 and leave e5 unprotected.':
 'Vous avez les Noirs. Tendez l’appât du gambit **Blackburne Shilling** : jouez le cavalier en d4 et laissez e5 sans protection.',
'It is a trick, not a good move: White does well by not taking e5.':
 'C’est une ruse, pas un bon coup : les Blancs sont bien s’ils ne prennent pas e5.',
'White grabbed the pawn with 4.Nxe5?. Attack the knight and the g2 pawn at once.':
 'Les Blancs ont saisi le pion par 4.Cxe5?. Attaquez à la fois le cavalier et le pion g2.',
'White’s knight and g-pawn are both hanging.':
 'Le cavalier et le pion g des Blancs sont tous deux attaqués.',
'White forks queen and rook with 5.Nxf7??. Ignore it and take g2.':
 'Les Blancs font une fourchette sur dame et tour par 5.Cxf7??. Ignorez-la et prenez en g2.',
'The h1 rook must run.':
 'La tour h1 doit fuir.',
'Take the e4 pawn with check.':
 'Prenez le pion e4 avec échec.',
'White must put a piece in the way.':
 'Les Blancs doivent interposer une pièce.',
'Now finish: checkmate in one.':
 'Concluez : mat en un coup.',
'A **smothered mate**: the white king is shut in by its own pieces.':
 '**Mat à l’étouffée** : le roi blanc est enfermé par ses propres pièces.',
'Now you are White. Don’t take on e5. Deal with the knight on d4, or simply castle.':
 'Vous avez maintenant les Blancs. Ne prenez pas en e5. Occupez-vous du cavalier d4, ou roquez simplement.',
'White is better: the bait is refused.':
 'Les Blancs sont mieux : l’appât est refusé.',
'That is the trap: Black answers Qg5.':
 'C’est le piège : les Noirs répondent Dg5.',
'The Englund Gambit trap':
 'Le piège du gambit Englund',
'1.d4 e5 is the **Englund Gambit**. You are Black: give a check that also attacks b2.':
 '1.d4 e5 est le **gambit Englund**. Vous avez les Noirs : donnez un échec qui attaque aussi b2.',
'White has to block the check.':
 'Les Blancs doivent parer l’échec.',
'Take the pawn on b2. It is a risk: it pays off only if White goes wrong.':
 'Prenez le pion b2. C’est un risque : il ne paie que si les Blancs se trompent.',
'The rook on a1 is attacked. The natural 6.Bc3 is a mistake.':
 'La tour a1 est attaquée. Le coup naturel 6.Fc3 est une erreur.',
'White attacks your queen with 6.Bc3??. Pin that bishop.':
 'Les Blancs attaquent votre dame par 6.Fc3??. Clouez ce fou.',
'The bishop cannot move and your queen is safe.':
 'Le fou ne peut pas bouger et votre dame est en sécurité.',
'Trade on c3 to keep the attack.':
 'Échangez en c3 pour garder l’attaque.',
'White recaptures with the queen.':
 'Les Blancs reprennent avec la dame.',
'Checkmate in one.':
 'Faites mat en un coup.',
'The back rank was never defended.':
 'La dernière rangée n’a jamais été défendue.',
'Now you are White. Block the attack on the a1 rook the right way.':
 'Vous avez maintenant les Blancs. Parez comme il faut l’attaque contre la tour a1.',
'**6.Nc3** defends, and White keeps the better game.':
 '**6.Cc3** défend, et les Blancs gardent le meilleur jeu.',
'That is the trap: Black pins with Bb4.':
 'C’est le piège : les Noirs clouent par Fb4.',
'The Noah’s Ark trap':
 'Le piège de l’arche de Noé',
'A **Ruy Lopez**. You are Black, and White recaptured with the queen, 8.Qxd4??. Your pawns can trap the b3 bishop. Start by hitting the queen.':
 'Une **partie espagnole**. Vous avez les Noirs, et les Blancs ont repris avec la dame, 8.Dxd4??. Vos pions peuvent enfermer le fou b3. Commencez par attaquer la dame.',
'The queen has to move.':
 'La dame doit bouger.',
'Block the check and keep attacking the queen.':
 'Parez l’échec en continuant d’attaquer la dame.',
'Again the queen must move.':
 'La dame doit bouger de nouveau.',
'Now close the trap on the bishop.':
 'Refermez maintenant le piège sur le fou.',
'The b3 bishop has no square left: the **Noah’s Ark trap**.':
 'Le fou b3 n’a plus aucune case : c’est le **piège de l’arche de Noé**.',
'Now you are White. Do **not** take on d4 with the queen.':
 'Vous avez maintenant les Blancs. Ne prenez **pas** en d4 avec la dame.',
'White keeps both bishops and gets the pawn back or good play for it.':
 'Les Blancs gardent leurs deux fous et récupèrent le pion, ou obtiennent un bon jeu en échange.',
'That is the trap: c5, and the b3 bishop gets caught.':
 'C’est le piège : c5, et le fou b3 est pris.',
'The Elephant trap':
 'Le piège de l’éléphant',
'A **Queen’s Gambit**. You are Black. White grabbed d5, trusting that your f6 knight is pinned to the queen. Take the knight anyway.':
 'Un **gambit dame**. Vous avez les Noirs. Les Blancs ont saisi le pion d5 en comptant sur le clouage de votre cavalier f6. Prenez quand même le cavalier.',
'White takes your queen, but not for long.':
 'Les Blancs prennent votre dame, mais pas pour longtemps.',
'Win the queen back: give a check.':
 'Regagnez la dame : donnez un échec.',
'White has only the queen to block with.':
 'Les Blancs n’ont que la dame pour parer.',
'Take the queen, with check.':
 'Prenez la dame, avec échec.',
'Now one more capture.':
 'Encore une prise.',
'That is good too, but first take the queen with check.':
 'C’est bon aussi, mais prenez d’abord la dame avec échec.',
'Take the last white bishop.':
 'Prenez le dernier fou blanc.',
'You are a piece for a pawn ahead: the **Elephant trap**.':
 'Vous avez une pièce contre un pion : c’est le **piège de l’éléphant**.',
'The Lasker trap':
 'Le piège de Lasker',
'The **Albin Countergambit**. You are Black, and White played the natural 4.e3?. Give a check.':
 'Le **contre-gambit Albin**. Vous avez les Noirs, et les Blancs ont joué le coup naturel 4.e3?. Donnez échec.',
'White blocks with the bishop.':
 'Les Blancs parent avec le fou.',
'Leave your bishop where it is and take on e3.':
 'Laissez votre fou en place et prenez en e3.',
'If White takes your bishop, watch the pawn.':
 'Si les Blancs prennent votre fou, surveillez le pion.',
'Push into f2 with check.':
 'Poussez en f2 avec échec.',
'The king cannot take: your queen would take White’s.':
 'Le roi ne peut pas prendre : votre dame prendrait la dame blanche.',
'Take the g1 knight, and choose your new piece with care: it must give check.':
 'Prenez le cavalier g1 et choisissez bien la nouvelle pièce : elle doit donner échec.',
'An **underpromotion**: a new knight, with check. Black is winning.':
 'Une **sous-promotion** : un nouveau cavalier, avec échec. Les Noirs gagnent.',
'A queen gives no check, so White has time. Promote to a knight.':
 'Une dame ne donne pas échec : les Blancs ont le temps. Promouvez en cavalier.',
'The Siberian trap':
 'Le piège sibérien',
'The **Smith-Morra Gambit**. You are Black with an extra pawn. Set the trap: bring the f6 knight forward, aiming at h2.':
 'Le **gambit Smith-Morra**. Vous avez les Noirs et un pion de plus. Tendez le piège : avancez le cavalier f6 pour viser h2.',
'White often chases it with 9.h3??.':
 'Les Blancs le chassent souvent par 9.h3??.',
'Don’t retreat. Attack the f3 knight, which guards h2, and the queen with it.':
 'Ne reculez pas. Attaquez le cavalier f3, qui garde h2, et avec lui la dame.',
'If White takes on d4, you mate on h2. If White takes your g4 knight, you win the queen.':
 'Si les Blancs prennent en d4, vous matez en h2. S’ils prennent votre cavalier g4, vous gagnez la dame.',
'The knight and queen together mate on h2.':
 'Le cavalier et la dame matent ensemble en h2.',
'A smothered mate in the Caro-Kann':
 'Un mat à l’étouffée dans la Caro-Kann',
'A **Caro-Kann**. Set the trap: put your queen in front of your own king, on the e-file.':
 'Une **défense Caro-Kann**. Tendez le piège : placez la dame devant votre roi, sur la colonne e.',
'Black’s e7 pawn may soon be pinned. The natural 5…Ngf6?? loses at once.':
 'Le pion e7 des Noirs sera peut-être bientôt cloué. Le coup naturel 5…Cgf6?? perd sur-le-champ.',
'A **smothered mate**: the e7 pawn is pinned by your queen, and Black’s own pieces surround the king.':
 '**Mat à l’étouffée** : le pion e7 est cloué par votre dame, et les pièces noires entourent leur propre roi.',
'Now you are Black. Develop without allowing the mate on d6.':
 'Vous avez maintenant les Noirs. Développez-vous sans permettre le mat en d6.',
'No mate: the d6 square is no longer a problem.':
 'Pas de mat : la case d6 n’est plus un problème.',
'That allows Nd6, checkmate.':
 'Cela permet Cd6, échec et mat.',
'King and queen against king':
 'Roi et dame contre roi',
'Checkmate the bare king.':
 'Matez le roi seul.',
'Use the queen to **box the king in**, a knight’s jump away from it, then bring your king up to help. Watch out for **stalemate**.':
 'Avec la dame, **enfermez le roi** en restant à un saut de cavalier de lui, puis amenez votre roi en renfort. Attention au **pat**.',
'King and rook against king':
 'Roi et tour contre roi',
'**Cut the king off** with the rook, then walk your king toward it. Check when the kings face each other.':
 '**Coupez la route au roi** avec la tour, puis approchez votre roi. Donnez échec quand les rois se font face.',
'Two bishops against king':
 'Deux fous contre roi',
'Checkmate the bare king with king and two bishops.':
 'Matez le roi seul avec le roi et deux fous.',
'Side by side, the bishops make a wall the king cannot cross. Push it toward a corner.':
 'Côte à côte, les fous forment un mur que le roi ne peut pas franchir. Poussez-le vers un coin.',
'King and pawn: win':
 'Roi et pion : gagner',
'Make a queen and keep it.':
 'Faites une dame et gardez-la.',
'**Lead with your king**, not the pawn. Take the **opposition**: stand facing the other king with one square between you.':
 '**Avancez d’abord le roi**, pas le pion. Prenez l’**opposition** : placez-vous face à l’autre roi, avec une case entre les deux.',
'King and pawn: hold the draw':
 'Roi et pion : tenir la nulle',
'You are Black. Stop the pawn from queening.':
 'Vous avez les Noirs. Empêchez le pion d’aller à dame.',
'**Keep the opposition**: when the white king moves, face it again with one square between you.':
 '**Gardez l’opposition** : quand le roi blanc bouge, replacez-vous face à lui, avec une case entre les deux.',
'Rook ending: build a bridge':
 'Finale de tours : construire un pont',
'Make a queen and keep it (the Lucena position).':
 'Faites une dame et gardez-la (position de Lucena).',
'**Rook to the fourth rank** first. Then walk the king out, and block the checks with the rook.':
 'D’abord la **tour sur la quatrième rangée**. Puis sortez le roi et parez les échecs avec la tour.',
'Rook ending: hold the draw':
 'Finale de tours : tenir la nulle',
'You are Black. Hold the draw (the Philidor defence).':
 'Vous avez les Noirs. Tenez la nulle (défense de Philidor).',
'Keep your rook on **your third rank** (the 6th) until the pawn moves to it, then check the king from behind.':
 'Gardez votre tour sur **votre troisième rangée** (la 6e) jusqu’à ce que le pion y arrive, puis donnez échec au roi par-derrière.'
});
