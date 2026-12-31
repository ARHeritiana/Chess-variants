#!/usr/bin/env python3
"""What players really set up in each opening, counted from the Lichess game database (database.lichess.org, CC0).

  node tools/openings-setups.js --pages > pages.json
  curl -s -r 0-1199999999 https://database.lichess.org/standard/lichess_db_standard_rated_YYYY-MM.pgn.zst |
      python3 tools/openings-setups.py pages.json counts.json      (needs: pip install chess zstandard)
  node tools/openings-setups.js counts.json YYYY-MM                (writes www/js/openings-setups.js)
  then tools/openings-lines.js, for the game each page's arrows play through

Takes rated blitz, rapid and classical games where both players are 2000 or above. For every opening page it counts,
at move 12: the pawn structure, where each piece stands and which way each side castled; over the first 30 moves: the
pawn breaks and the knights' routes. It also keeps positions to choose a typical one from. The download may be cut short:
the games read up to the cut are used."""
import collections, io, json, multiprocessing, random, re, sys
import chess, zstandard

AT = 24            # half-moves: the position after move 12
FAR = 60           # half-moves followed for breaks and routes
CAP = 6000         # games counted per page
KEEP = 400         # positions kept per page to pick a typical one from
MIN_ELO = 2000
TOKEN = re.compile(r'\{[^}]*\}|\$\d+|\d+\.(\.\.)?|[?!]+')

def structure(white, black):
    """The pawn structure's usual name, or a broad family. The rules, from specific to general, are adapted from
    crates/analysis/src/structure.rs of Chess Lab (github.com/tung1883/chess-lab, MIT, (c) 2026 tung1883)."""
    W, B = {chess.square_name(s) for s in white}, {chess.square_name(s) for s in black}
    w = lambda x: all(s in W for s in x.split())
    b = lambda x: all(s in B for s in x.split())
    wopen = lambda f: not any(s[0] == f for s in W)
    bopen = lambda f: not any(s[0] == f for s in B)
    if wopen('d') and bopen('c') and w('e4'):
        if w('c4'): return 'Maroczy bind'
        if b('d6 e5'): return 'Open Sicilian with ...d6 and ...e5'
        if b('d6 e6'): return 'Open Sicilian with ...d6 and ...e6'
        if b('d6 g6'): return 'Open Sicilian, Dragon type'
        if b('e6'): return 'Open Sicilian with ...e6'
        return 'Open Sicilian'
    if w('c4 e4') and wopen('d') and b('a6 b6 d6 e6'): return 'Hedgehog'
    if w('c4 e4') and wopen('d') and bopen('d'): return 'Maroczy bind'
    if w('d5 e4') and b('d6 e5'): return "King's Indian, closed centre"
    if w('d5') and b('c5 d6 e5'): return 'Czech Benoni'
    if w('d5') and b('c5 d6') and not b('e5'): return 'Benoni'
    if w('d4 e5') and b('d5 e6'): return 'French advance chain'
    if w('d4 f4 e3'): return 'Stonewall (White)'
    if b('d5 f5 e6'): return 'Stonewall / Dutch (Black)'
    if w('d4') and b('d5'):
        if wopen('c') and bopen('e') and b('c6'): return 'Carlsbad'
        if wopen('e') and bopen('c') and b('e6'): return 'Carlsbad, colours reversed'
        if b('c6 e6'): return 'Semi-Slav triangle'
        if b('c6'): return 'Slav'
        if w('c4') and b('e6'): return "Queen's Gambit Declined centre"
        if w('e3') and b('e6'): return 'Symmetrical d4 and d5'
    for own, other, side, d, c in ((W, B, 'White', 'd4', 'c4'), (B, W, 'Black', 'd5', 'c5')):
        opened = lambda f: not any(s[0] == f for s in own)
        if d in own and opened('c') and opened('e'): return "Isolated queen's pawn (%s)" % side
        if d in own and c in own and opened('b') and opened('e') and not any(s[0] == 'c' for s in other):
            return 'Hanging pawns (%s)' % side
    if w('d4 e4') and b('d6 g6') and not bopen('c') and not b('e5'): return 'Pirc / KID centre'
    if w('d4 e4') and b('d6 e5'): return 'Big centre against ...d6 and ...e5'
    if w('d4 e4') and bopen('d') and b('g6'): return 'Gruenfeld centre'
    if w('d4 e4') and b('c6 e6'): return 'Caro-Kann / French exchange type'
    if w('e4') and b('e5'):
        return 'e4 and e5 with d4: central tension' if w('d4') else 'Closed e4 and e5 (d3)' if w('d3') else 'Open e4 and e5'
    if w('e4') and b('d5 e6'): return 'French centre'
    if w('c4') and b('e5') and not w('d4'): return 'Reversed Sicilian (c4 against e5)'
    if w('c4') and b('c5') and not w('d4'): return 'Symmetrical English'
    if w('d4 c4') and b('d6 g6'): return "King's Indian, centre not yet fixed"
    if w('d4 c4') and b('b6 e6'): return "Queen's Indian / Nimzo centre"
    if w('d4 e4'): return "White's big d4 and e4 centre"
    if w('d4'):
        if b('d5'): return 'd4 against d5'
        if b('d6'): return 'd4 against ...d6'
        if b('e6'): return 'd4 against ...e6'
        if b('e5'): return 'd4 against ...e5'
        return "d4, with Black's centre pawns traded or held back"
    if w('e4'):
        if b('e6'): return 'e4 against ...e6'
        if b('d6'): return 'e4 against ...d6'
        if b('d5'): return 'e4 against ...d5'
        return "e4, with Black's centre pawns traded or held back"
    if w('d5') or w('e5'): return "White's centre pawn advanced"
    if wopen('d') or wopen('e'): return "White's centre pawns traded"
    return 'Restrained centre (d3 or e3)'

def games(stream):
    head = {}
    try:
        for line in stream:
            if line.startswith('['):
                k, _, v = line[1:].partition(' "')
                head[k] = v.rsplit('"', 1)[0]
            elif line.startswith('1.'):
                yield head, line
                head = {}
    except (zstandard.ZstdError, UnicodeDecodeError):
        return   # the end of a download that was cut short

def wanted(head, pages):
    ev = head.get('Event', '')
    if not any(k in ev for k in ('Blitz', 'Rapid', 'Classical')) or head.get('Termination') == 'Abandoned':
        return None
    try:
        if int(head['WhiteElo']) < MIN_ELO or int(head['BlackElo']) < MIN_ELO:
            return None
    except (KeyError, ValueError):
        return None
    name = head.get('Opening', '')
    fam = name.split(':')[0]
    var = name.split(', ')[0] if ':' in name else None
    return [p for p in (fam, var) if p and p in pages]

def replay(args):
    """One game -> what the counts need, or None when it ends before move 12."""
    keys, site, text = args
    sans = TOKEN.sub(' ', text).split()
    b = chess.Board()
    origin = {s: s for s in chess.SQUARES if b.piece_at(s)}   # square now -> square the piece started on
    routes, breaks, castle, snap = {}, [], ['', ''], None
    for ply, san in enumerate(sans[:FAR]):
        if san in ('1-0', '0-1', '1/2-1/2', '*'):
            break
        try:
            m = b.parse_san(san)
        except ValueError:
            return None
        color, piece = b.turn, b.piece_type_at(m.from_square)
        side = 0 if color else 1
        is_capture, is_castle = b.is_capture(m), b.is_castling(m)
        start = origin.pop(m.from_square, m.from_square)
        if b.is_en_passant(m):
            origin.pop(m.to_square + (-8 if color else 8), None)
        b.push(m)
        origin[m.to_square] = start
        if is_castle:
            castle[side] = 'short' if chess.square_file(m.to_square) == 6 else 'long'
            rf, rt = (7, 5) if castle[side] == 'short' else (0, 3)
            r = chess.rank_name(chess.square_rank(m.to_square))
            src = chess.parse_square('abcdefgh'[rf] + r)
            origin[chess.parse_square('abcdefgh'[rt] + r)] = origin.pop(src, src)
        if piece == chess.KNIGHT:
            routes.setdefault((side, start), [start]).append(m.to_square)
        # a pawn break: a pawn that moves forward so that it attacks an enemy pawn
        if piece == chess.PAWN and not is_capture and any(
                b.piece_at(t) == chess.Piece(chess.PAWN, not color) for t in b.attacks(m.to_square)):
            breaks.append((ply, side, m.to_square))
        if ply == AT - 1:
            white = [s for s in b.pieces(chess.PAWN, chess.WHITE)]
            black = [s for s in b.pieces(chess.PAWN, chess.BLACK)]
            even = all(len(b.pieces(t, True)) == len(b.pieces(t, False)) for t in range(1, 6))
            snap = (b.fen(), [(p.symbol(), s) for s, p in b.piece_map().items()], white, black,
                    castle[:], (not b.is_check(), even), structure(white, black))
    if snap is None:
        return None
    paths = []
    for (side, start), p in routes.items():
        path = p[:4]
        # drop there-and-back-again tails
        for i in range(2, len(path)):
            if path[i] == path[i - 2]:
                path = path[:i - 1]
                break
        paths.append((side, tuple(path)))
    return keys, site, snap, breaks, paths

def main():
    pages = json.load(open(sys.argv[1], encoding='utf-8'))
    text = io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(sys.stdin.buffer, read_across_frames=True), encoding='utf-8')
    seen, queued = collections.Counter(), collections.Counter()

    def feed():
        for head, moves in games(text):
            seen['all'] += 1
            keys = wanted(head, pages)
            if not keys:
                continue
            keys = [k for k in keys if queued[k] < CAP]
            if not keys:
                continue
            for k in keys:
                queued[k] += 1
            seen['used'] += 1
            yield keys, head.get('Site', '').rsplit('/', 1)[-1], moves

    out = {}
    rnd = random.Random(1)
    with multiprocessing.Pool(3) as pool:
        for r in pool.imap(replay, feed(), chunksize=64):
            if r is None:
                continue
            keys, site, (fen, pieces, white, black, castle, quiet, shape), breaks, paths = r
            for k in keys:
                o = out.get(k)
                if o is None:
                    o = out[k] = {'n': 0, 'shape': collections.Counter(), 'sq': collections.Counter(),
                                  'castle': [collections.Counter(), collections.Counter()], 'breaks': collections.Counter(),
                                  'when': collections.defaultdict(list), 'routes': collections.Counter(), 'keep': []}
                o['n'] += 1
                o['shape'][shape] += 1
                for sym, s in pieces:
                    o['sq'][sym + chess.square_name(s)] += 1
                for side in (0, 1):
                    o['castle'][side][castle[side] or 'none'] += 1
                first = set()
                for ply, side, to in breaks:
                    if ply < pages[k]:
                        continue    # part of the opening's own moves
                    key = 'wb'[side] + chess.square_name(to)
                    if key not in first:
                        first.add(key)
                        o['breaks'][key] += 1
                        o['when'][key].append(ply // 2 + 1)
                for side, path in paths:
                    for n in range(3, len(path) + 1):
                        o['routes']['wb'[side] + '-'.join(chess.square_name(s) for s in path[:n])] += 1
                if quiet[0]:
                    item = [fen, site, shape, quiet[1]]   # with equal material or not (gambits)
                    if len(o['keep']) < KEEP:
                        o['keep'].append(item)
                    elif rnd.random() < KEEP / o['n']:
                        o['keep'][rnd.randrange(KEEP)] = item
    for o in out.values():
        o['when'] = {k: sorted(v)[len(v) // 2] for k, v in o['when'].items()}
        o['shape'] = dict(o['shape'].most_common(8))
        o['routes'] = dict(o['routes'].most_common(30))
    json.dump({'seen': dict(seen), 'pages': out}, open(sys.argv[2], 'w', encoding='utf-8'))
    print(dict(seen), len(out), 'pages')

if __name__ == '__main__':
    main()
