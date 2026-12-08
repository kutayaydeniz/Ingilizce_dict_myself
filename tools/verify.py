#!/usr/bin/env python3
"""Wordroom: sanity-check data files before pushing.

Usage:  python3 -I tools/verify.py [word ...]     (no words = check everything)

* entries.json / words.txt agree
* every entry has the core fields
* every Gutenberg literature quote appears verbatim in the cached book text
  (quote may be split by '…'; each piece must be found). Run gather.py first so books are cached.
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', 'data')
CACHE = os.path.join(HERE, '.cache', 'gut')
CORE = ['kind', 'unit', 'ipa', 'translation', 'definition', 'synonymGroups', 'collocations', 'examples', 'sourceNote']

d = json.load(open(os.path.join(DATA, 'entries.json')))
words = [w.strip() for w in open(os.path.join(DATA, 'words.txt')) if w.strip()]
targets = [a.lower() for a in sys.argv[1:]] or list(d)
bad = 0
for w in set(words) ^ set(d):
    print('MISMATCH words.txt vs entries.json:', w); bad += 1
cache = {}
norm = lambda s: re.sub(r'\s+', ' ', s.replace('‘', '“').replace('’', '”').replace("'", '”'))
for w in targets:
    e = d.get(w)
    if not e: print('MISSING entry', w); bad += 1; continue
    miss = [k for k in CORE if not e.get(k)]
    if miss: print(w, 'missing fields:', miss); bad += 1
    lit = e.get('literature', [])
    lit = [lit] if isinstance(lit, dict) else lit
    for l in lit:
        m = re.search(r'/ebooks/(\d+)', l.get('url', ''))
        if not m: continue
        p = os.path.join(CACHE, m.group(1) + '.txt')
        if not os.path.exists(p): print(w, 'book not cached', m.group(1)); continue
        if p not in cache: cache[p] = norm(open(p, encoding='utf-8', errors='ignore').read())
        for part in [x.strip(' “”‘’"') for x in l['quote'].split('…')]:
            if part and norm(part) not in cache[p]:
                print(w, 'QUOTE NOT FOUND in', m.group(1), ':', part[:80]); bad += 1
    print(w, 'ok' if not miss else '', f"lit={len(lit)} lyrics={len(e.get('lyrics', []) if isinstance(e.get('lyrics'), list) else [1])}")
print('PROBLEMS:', bad)
sys.exit(1 if bad else 0)
