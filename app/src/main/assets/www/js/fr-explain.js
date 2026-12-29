/* The review comments in French (js/explain.js picks these tables when the app is in French). Same findings and the same
   placeholders as the English ones, plus the forms French needs for a piece: {le a} "la tour", {un a} "une tour",
   {pron a} "la" (before a verb), {il a} "elle", {e a} the feminine ending. {who} is "Vous avez", "Les Blancs ont" or
   "Les Noirs ont", so a participle follows it. */
const EXPLAIN_FR={
 /* name, feminine */
 PIECE:{pawn:['pion',false],knight:['cavalier',false],bishop:['fou',false],rook:['tour',true],queen:['dame',true],king:['roi',false]},
 WHO:{You:'Vous avez',White:'Les Blancs ont',Black:'Les Noirs ont'},
 WHAT:{'material':'du matériel','the exchange':'la qualité','two pawns':'deux pions','the queen':'la dame','a pawn':'un pion','a knight':'un cavalier','a bishop':'un fou','a rook':'une tour'},
 SAY:{
  hang:['Cela perd {le a} en {sq}.','Cela laisse {le a} en {sq} en prise.','{le a} en {sq} peut simplement être pris{e a}.','Cela place {le a} en {sq} là où on {pron a} prend pour rien.'],
  leave:['Cela laisse {le a} en {sq} en prise.','Cela oublie {le a} en {sq}.','Maintenant {le a} en {sq} est à prendre.','{le a} en {sq} est abandonné{e a}.'],
  cheap:['Cela donne {le a} en {sq} contre seulement {un b}.','Perdre {le a} en {sq} contre {un b}, c’est un mauvais échange.','Il ne revient qu’{un b} pour {le a} en {sq}.'],
  exchange:['Cela perd la qualité : {le a} en {sq} part contre {un b}.','Cela donne la qualité en {sq}, {un a} contre {un b}.'],
  pawn:['Cela perd le pion en {sq}.','Cela donne le pion en {sq} pour rien.','Le pion en {sq} est maintenant à prendre.'],
  free:['{who} manqué {un a} en {sq} : {mv}.','Il y avait {un a} à prendre en {sq} : {mv}.','{le a} en {sq} était offert{e a} : {mv}.','{un a} était à ramasser : {mv}.'],
  recapture:['{who} manqué la reprise en {sq} : {mv}.','Il fallait reprendre en {sq} : {mv}.','La pièce en {sq} devait être reprise : {mv}.'],
  winning:['{who} manqué l’occasion de gagner du matériel : {mv} prend {le a}.','Il y avait du matériel à gagner : {mv} prend {le a}.','{mv} aurait gagné du matériel en prenant {le a}.'],
  allow:{
   mate:['Cela permet le mat : {mv}.','Cela permet un mat en un coup : {mv}.','C’est maintenant mat au coup suivant : {mv}.'],
   backmate:['Cela oublie le couloir : {mv} fait mat.','La dernière rangée est grande ouverte : {mv} fait échec et mat.'],
   mateN:['Cela permet un mat en {n}, en commençant par {mv}.','Il y a maintenant un mat forcé en {n} : {mv} le lance.'],
   fork:['Cela tombe dans une fourchette : {mv} attaque {le a} et {le b}.','Maintenant {mv} fait une fourchette sur {le a} et {le b}.','Cela prépare une fourchette contre {le a} et {le b} : {mv}.'],
   pin:['Cela tombe dans un clouage : {mv} cloue {le a} sur {le b}.','Maintenant {mv} cloue {le a} devant {le b}.'],
   skewer:['Cela tombe dans une enfilade : {mv} gagne {le b} derrière {le a}.','Maintenant {mv} enfile {le a} et ramasse {le b}.'],
   discovered:['Cela permet une attaque à la découverte : {mv} démasque une attaque sur {le a}.','Maintenant {mv} s’écarte et {le a} est attaqué{e a}.'],
   discheck:['Cela permet un échec à la découverte : {mv}.','Maintenant {mv} vient avec échec à la découverte.'],
   trap:['Cela enferme {le a} : après {mv}, {il a} n’a plus de case.','{le a} ne peut plus sortir une fois {mv} joué.'],
   promo:['Cela laisse un pion aller à dame : {mv}.','Maintenant un pion arrive au bout : {mv}.'],
   material:['Cela perd {what} : {mv}.','Cela coûte {what} après {mv}.','Au bout du compte, on y laisse {what} : {mv}.']},
  miss:{
   mate:['{who} manqué le mat : {mv}.','Il y avait mat sur l’échiquier : {mv}.','{mv} finissait la partie sur-le-champ.'],
   backmate:['{who} manqué le mat du couloir : {mv}.','La dernière rangée était ouverte : {mv} faisait mat.'],
   mateN:['{who} manqué un mat en {n}, en commençant par {mv}.','Il y avait un mat forcé en {n}, à partir de {mv}.'],
   fork:['{who} manqué une fourchette : {mv} attaque {le a} et {le b}.','{mv} aurait fait une fourchette sur {le a} et {le b}.','Il y avait une fourchette contre {le a} et {le b} : {mv}.'],
   pin:['{who} manqué un clouage : {mv} cloue {le a} sur {le b}.','{mv} aurait cloué {le a} devant {le b}.'],
   skewer:['{who} manqué une enfilade : {mv} gagne {le b} derrière {le a}.','{mv} aurait enfilé {le a} et ramassé {le b}.'],
   discovered:['{who} manqué une attaque à la découverte : {mv} démasque une attaque sur {le a}.','{mv} aurait ouvert une attaque sur {le a}.'],
   discheck:['{who} manqué un échec à la découverte : {mv}.','{mv} aurait donné un échec à la découverte.'],
   trap:['{who} manqué l’occasion d’enfermer {le a} : {mv}.','{le a} pouvait être enfermé{e a} avec {mv}.'],
   promo:['{who} manqué une promotion : {mv}.','Un pion pouvait passer : {mv}.'],
   material:['{who} manqué l’occasion de gagner {what} : {mv}.','Cela manque {mv}, qui gagne {what}.','{mv} aurait gagné {what}.']},
  stalemate:['C’est pat : la partie n’est que nulle.','Pat ! La victoire s’est envolée.']
 },
 MATE_UNSEEN:{miss:'{who} manqué un mat en {n}.',allow:'Cela permet un mat en {n}.'},
 END:{takes:'{mv} {pron a} prend.',does:'{mv} s’en charge.'},
 SHAPE:{
  miss:{one:['{who} manqué {p} : {mv}.','Il y avait {p} sur l’échiquier : {mv}.','{mv}, c’était {p}.'],
   more:['{who} manqué {p} en {n}, en commençant par {mv}.','Il y avait {p} en {n}, à partir de {mv}.']},
  allow:{one:['Cela permet {p} : {mv}.','Cela ouvre la voie à {p} : {mv}.'],
   more:['Cela permet {p} en {n}, en commençant par {mv}.','Il y a maintenant {p} en {n} : {mv} le lance.']}
 },
 NAMED:{scholar:'le coup du berger',fool:'le mat du lion',smothered:'un mat à l’étouffée',arabian:'un mat arabe',hook:'un mat du crochet',
  anastasia:'le mat d’Anastasie',epaulette:'un mat des épaulettes',swallow:'un mat en queue d’hirondelle',dovetail:'le mat de Cozio',
  boden:'le mat de Boden',bishops:'un mat des deux fous',ladder:'un mat de l’escalier',back:'un mat du couloir',double:'un mat par échec double'},
 SAC:{greek:'le sacrifice du cadeau grec',f7:'un sacrifice du fou en f7',liver:'l’attaque Fegatello',queen:'un sacrifice de dame',exchange:'un sacrifice de qualité'},
 NAMES:{is:'C’est {s}.',fails:'C’est {s}, mais ici cela ne marche pas.',was:'{mv}, c’était {s}.',allows:'Cela permet {s} : {mv}.'},
 /* the verdict on a move by its grade: {alt} is the engine's move */
 VERDICT:[['Le meilleur coup.','Pile.','C’est le coup à jouer.','Tout à fait juste.','Bien trouvé.'],
  {alt:['Excellent, {alt} était à peine meilleur.','Très bien. {alt} était un rien plus fort.','Un coup fort, proche de {alt}.'],plain:['Excellent.','Très bien.','Un coup fort.']},
  {alt:['Un coup correct, mais {alt} était plus fort.','C’est jouable, mais {alt} était un peu mieux.','Raisonnable. {alt} offrait davantage.'],plain:['Un coup correct.','C’est jouable.','Raisonnable.']},
  ['Un peu imprécis.','Pas tout à fait juste.','C’est légèrement à côté.','Un petit écart.'],
  ['C’est une erreur.','C’est une vraie erreur.','Voilà une erreur.','Celle-là fait mal.'],
  ['C’est une gaffe.','Gaffe !','Aïe, une gaffe.','C’est une grosse gaffe.']],
 BETTER:{bad:['Il fallait jouer {alt}.','{alt} était bien meilleur.','{alt} était la bonne voie.','La position réclamait {alt}.'],mild:['{alt} était meilleur.','{alt} était plus précis.','{alt} gardait davantage.']}
};
