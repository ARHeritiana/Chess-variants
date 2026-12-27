#!/usr/bin/env python3
"""Picks the Classical-board puzzles from the Lichess puzzle database (database.lichess.org, released under CC0).

  python3 tools/puzzles/lichess.py lichess_db_puzzle.csv.zst     (needs: pip install zstandard)
  node tools/puzzles/build.js                                    (rebuilds puzzles-data.js)

Writes tools/puzzles/lichess-flat.jsonl, which holds only the picked positions (the database itself stays outside the
repository). The pick is repeatable for the same database file: well-liked, much-played puzzles, the same number from
each 200-point rating band, taking turns between themes."""
import csv, hashlib, io, json, os, sys
import zstandard

PER_BAND = 35
BANDS = range(2, 14)  # ratings 400 to 2799
THEMES = ['mateIn1', 'hangingPiece', 'fork', 'mateIn2', 'pin', 'skewer', 'discoveredAttack', 'backRankMate',
          'deflection', 'attraction', 'endgame', 'promotion', 'trappedPiece', 'sacrifice', 'mateIn3', 'defensiveMove',
          'quietMove']

pool = {b: [] for b in BANDS}
with open(sys.argv[1], 'rb') as f:
    rows = csv.reader(io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(f), encoding='utf-8'))
    next(rows)
    for row in rows:
        pid, fen, moves, rating, deviation, popularity, plays, themes = row[:8]
        rating = int(rating)
        if int(popularity) < 90 or int(plays) < 1000 or int(deviation) > 80 or len(moves.split()) > 8:
            continue
        if rating // 200 in pool:
            order = hashlib.sha1(pid.encode()).hexdigest()
            pool[rating // 200].append((order, pid, fen, moves, rating, set(themes.split())))

picked = []
for band in BANDS:
    rows = sorted(pool[band], key=lambda r: r[0])
    queues = [iter([r for r in rows if t in r[5]]) for t in THEMES]
    taken = set()
    while len(taken) < PER_BAND and queues:
        for q in list(queues):
            row = next((r for r in q if r[1] not in taken), None)
            if row is None:
                queues.remove(q)
            elif len(taken) < PER_BAND:
                taken.add(row[1])
                picked.append(row)

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lichess-flat.jsonl')
with open(out, 'w', encoding='utf-8') as f:
    for _, pid, fen, moves, rating, _themes in sorted(picked, key=lambda r: (r[4], r[1])):
        f.write(json.dumps({'id': pid, 'fen': fen, 'moves': moves, 'rating': rating}, separators=(',', ':')) + '\n')
print(len(picked), 'puzzles written to', out)
