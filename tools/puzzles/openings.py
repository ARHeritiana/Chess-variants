#!/usr/bin/env python3
"""Candidate positions for the opening pages from the Lichess puzzle database (database.lichess.org, released under CC0).

  python3 tools/puzzles/openings.py lichess_db_puzzle.csv.zst pool.json     (needs: pip install zstandard)
  node tools/puzzles/openings.js pool.json                                  (writes www/js/openings-games.js)

Keeps well-liked, much-played puzzles from the first 14 moves that carry an opening tag, the most played 80 per tag.
The pool is a working file; only the positions openings.js picks go into the repository."""
import collections, csv, io, json, sys
import zstandard

tags = collections.defaultdict(list)
with open(sys.argv[1], 'rb') as f:
    rows = csv.DictReader(io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(f), encoding='utf-8'))
    for r in rows:
        if not r['OpeningTags']:
            continue
        if int(r['Popularity']) < 90 or int(r['NbPlays']) < 500 or int(r['RatingDeviation']) > 90:
            continue
        if len(r['Moves'].split()) > 8 or int(r['FEN'].split()[5]) > 14:
            continue
        row = (int(r['NbPlays']), r['PuzzleId'], r['FEN'], r['Moves'], int(r['Rating']))
        for t in r['OpeningTags'].split():
            tags[t].append(row)
with open(sys.argv[2], 'w', encoding='utf-8') as f:
    json.dump({t: sorted(v, reverse=True)[:80] for t, v in sorted(tags.items())}, f)
print(len(tags), 'opening tags')
