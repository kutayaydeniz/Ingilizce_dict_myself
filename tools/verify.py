#!/usr/bin/env python3
"""Wordroom: sanity-check data files before pushing.

Usage:  python3 -I tools/verify.py [word ...]           (no words = check everything)
        python3 -I tools/verify.py --online w1 w2 ...    (also check lyrics and Webster examples online)

* entries.json / words.txt agree
* every entry has the core fields
* every Gutenberg literature quote appears verbatim in the cached book text
  (quote may be split by '…'; each piece must be found). Run gather.py first so books are cached.
* --online: every lyric line appears in the LRCLIB lyrics of the song named in its source, and
  every example sourced to Merriam-Webster appears in Webster's Learner's or Thesaurus entry.
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', 'data')
CACHE = os.path.join(HERE, '.cache', 'gut')
CORE = ['kind', 'unit', 'ipa', 'translation', 'definition', 'synonymGroups', 'collocations', 'examples', 'sourceNote']

d = json.load(open(os.path.join(DATA, 'entries.json'), encoding='utf-8'))
words = [w.strip() for w in open(os.path.join(DATA, 'words.txt'), encoding='utf-8') if w.strip()]
online = '--online' in sys.argv
targets = [a.lower() for a in sys.argv[1:] if not a.startswith('--')] or list(d)
bad = 0
for w in set(words) ^ set(d):
    print('MISMATCH words.txt vs entries.json:', w); bad += 1
cache = {}
loose = lambda s: re.sub(r'[^a-z0-9]+', ' ', s.lower().replace('’', "'").replace("'", '')).strip()


def check_online(w, e):
    import urllib.parse
    from gather import get, clean
    n = 0
    for l in e.get('lyrics', []) if isinstance(e.get('lyrics'), list) else []:
        parts = [x.strip() for x in l.get('source', '').split('·')]
        if len(parts) < 2: print(w, 'LYRIC source not "Artist · Title":', l.get('source')); n += 1; continue
        if 'LRCLIB' not in l.get('source', ''):
            print(w, 'lyric not from LRCLIB, check by hand:', l['source'][:60]); continue
        title = re.sub(r'\s*\(.*?\)', '', parts[1])
        try:
            res = get('https://lrclib.net/api/search?' + urllib.parse.urlencode({'track_name': title, 'artist_name': parts[0]}))
            res += get('https://lrclib.net/api/search?' + urllib.parse.urlencode({'q': title}))
        except Exception as x:
            print(w, 'LYRIC check failed (network):', x); continue
        text = ' '.join(loose(r.get('plainLyrics') or '') for r in res)
        if loose(l['quote']) not in text: print(w, 'LYRIC NOT FOUND in LRCLIB:', parts[0], '-', parts[1], ':', l['quote'][:70]); n += 1
    mw = {}
    def webster(word):
        if word not in mw:
            try:
                raw = json.dumps([get(f'https://www.dictionaryapi.com/api/v3/references/{ref}/json/{urllib.parse.quote(word)}?key={os.environ[env]}')
                                  for ref, env in (('learners', 'MW_LEARNERS_KEY'), ('thesaurus', 'MW_THESAURUS_KEY'))], ensure_ascii=False)
                mw[word] = loose(clean(raw.replace('{it}', '').replace('{/it}', '')))
            except Exception as x:
                print(w, 'WEBSTER check failed:', x); mw[word] = None
        return mw[word]
    items = [(w, x) for x in e.get('examples', [])] + [(f.get('word', w), f.get('example') or {}) for f in e.get('forms', [])]
    for word, x in items:
        if not re.search(r"Learner|Thesaurus", x.get('source', '')): continue
        found = [t for t in {word, w} if webster(t) is not None and loose(x['quote']) in webster(t)]
        if not found and any(webster(t) is not None for t in {word, w}):
            print(w, 'WEBSTER EXAMPLE NOT FOUND:', x['quote'][:70]); n += 1
    return n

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
        if not os.path.exists(p):
            from gather import get
            try: open(p, 'wb').write(get(f'https://gutenberg.pglaf.org/cache/epub/{m.group(1)}/pg{m.group(1)}.txt', raw=True))
            except Exception as x: print(w, 'BOOK NOT AVAILABLE', m.group(1), x); bad += 1; continue
        if p not in cache: cache[p] = norm(open(p, encoding='utf-8', errors='ignore').read())
        for part in [x.strip(' “”‘’"') for x in l['quote'].split('…')]:
            if part and norm(part) not in cache[p]:
                print(w, 'QUOTE NOT FOUND in', m.group(1), ':', part[:80]); bad += 1
    if online: bad += check_online(w, e)
    print(w, 'ok' if not miss else '', f"lit={len(lit)} lyrics={len(e.get('lyrics', []) if isinstance(e.get('lyrics'), list) else [1])}")
print('PROBLEMS:', bad)
sys.exit(1 if bad else 0)
