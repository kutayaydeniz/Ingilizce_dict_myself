#!/usr/bin/env python3
"""Wordroom: collect raw material for new words in one go.

Usage:  python3 -I tools/gather.py relentless spurn divest
        python3 -I tools/gather.py --no-songs thrift      (skip Genius/LRCLIB)
        python3 -I tools/gather.py --warm                 (only download the Gutenberg cache, run once
                                                           before parallel word-writer agents)

For each word it prints a compact summary:
  * Merriam-Webster Learner's (pos, IPA, senses, examples, derived forms)
  * Merriam-Webster Thesaurus (syn/rel/near/ant lists + example)
  * Datamuse collocations
  * Project Gutenberg candidate sentences (local cache, mirror gutenberg.pglaf.org)
  * Song lines (Genius search -> LRCLIB lyrics)
Needs MW_LEARNERS_KEY / MW_THESAURUS_KEY env vars; Genius token is proxy-injected.
"""
import json, os, re, sys, urllib.request, urllib.parse, concurrent.futures as cf

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, '.cache', 'gut')
UA = {'User-Agent': 'wordroom-vocab/0.2'}
# Classic novels used for literature quotes (Gutenberg ebook ids).
BOOKS = [1342, 1260, 1400, 1661, 174, 768, 145, 219, 345, 43, 2701, 158, 161, 98, 766, 1023, 110, 543,
         4300, 2814, 84, 2554, 36, 514, 105, 121, 141, 27, 308, 3207, 2600, 1952, 2097, 1184, 135, 1399]


def get(url, hdr=None, raw=False):
    req = urllib.request.Request(url, headers={**UA, **(hdr or {})})
    with urllib.request.urlopen(req, timeout=40) as r:
        b = r.read()
    return b if raw else json.loads(b)


clean = lambda t: re.sub(r'\{/?(it|phrase|bc|wi|b|ldquo|rdquo|gloss|qword|sc|inf|sup)\}', '', t).replace('{bc}', '').strip()


# ---------- Merriam-Webster ----------
def walk(dt, ind, out):
    for kind, val in dt:
        if kind == 'text':
            t = clean(val)
            if t: out.append(ind + t)
        elif kind == 'vis':
            out += [ind + '  ex: ' + clean(v['t']) for v in val[:5]]
        elif kind == 'uns':
            for u in val: walk(u, ind + '  ', out)


def senses(defs, ind, out):
    for x in defs:
        for s in x.get('sseq', []):
            for k, sn in s:
                if not isinstance(sn, dict): continue
                if k == 'bs': sn = sn.get('sense', {})
                head = ' '.join(str(v) for v in (sn.get('sn'), sn.get('sgram'), ' '.join(sn.get('sls', []))) if v)
                if head: out.append(ind + '[' + head + ']')
                if 'dt' in sn: walk(sn['dt'], ind + ' ', out)


def mw(word):
    out = []
    try:
        L = get(f'https://www.dictionaryapi.com/api/v3/references/learners/json/{urllib.parse.quote(word)}?key={os.environ["MW_LEARNERS_KEY"]}')
    except Exception as e:
        return [f'MW learners error: {e}']
    if L and not isinstance(L[0], dict):
        return ['MW suggestions: ' + ', '.join(L[:8])]
    for e in L:
        hid = e['meta']['id'].split(':')[0]
        if hid.lower() != word.lower() and word.lower() not in [s.lower() for s in e['meta'].get('stems', [])]:
            continue
        ipa = [p.get('ipa') for p in e.get('hwi', {}).get('prs', []) if p.get('ipa')]
        out.append(f"== L {e['meta']['id']} · {e.get('fl')} · {ipa} · {e.get('gram', '')} {' '.join(e.get('lbs', []))}")
        senses(e.get('def', []), '  ', out)
        for u in e.get('uros', []):
            out.append(f"  FORM {u['ure'].replace('*', '')} · {u['fl']} · {[p.get('ipa') for p in u.get('prs', [])]} {u.get('gram', '')}")
            for x in u.get('utxt', []): walk([x], '    ', out)
        for d in e.get('dros', []):
            out.append('  PHRASE ' + clean(d['drp']))
            senses(d.get('def', []), '    ', out)
    try:
        T = get(f'https://www.dictionaryapi.com/api/v3/references/thesaurus/json/{urllib.parse.quote(word)}?key={os.environ["MW_THESAURUS_KEY"]}')
    except Exception as e:
        return out + [f'MW thesaurus error: {e}']
    for e in T:
        if not isinstance(e, dict) or e['meta']['id'].split(':')[0].lower() != word.lower(): continue
        out.append(f"== T {e['meta']['id']} · {e.get('fl')}")
        for s in e['def'][0]['sseq']:
            d = s[0][1]
            txt = clean(' '.join(v for k, v in d['dt'] if k == 'text'))
            vis = [clean(v['t']) for k, vv in d['dt'] if k == 'vis' for v in vv]
            out.append(f'  SENSE {txt}  {vis}')
            for k in ('syn_list', 'rel_list', 'near_list', 'ant_list'):
                g = [x['wd'] for grp in d.get(k, []) for x in grp]
                if g: out.append(f'    {k[:-5]}: {", ".join(g[:24])}')
    return out


# ---------- Datamuse ----------
def datamuse(word):
    out = []
    for label, q in (('nouns after it', 'rel_jja'), ('adjectives before it', 'rel_jjb')):
        try:
            r = [x['word'] for x in get(f'https://api.datamuse.com/words?{q}={urllib.parse.quote(word)}&max=15')]
        except Exception as e:
            r = [f'error {e}']
        if r: out.append(f'  {label}: {", ".join(r)}')
    for label, q in (('words after', 'lc'), ('words before', 'rc')):
        try:
            r = [x['word'] for x in get(f'https://api.datamuse.com/words?{q}={urllib.parse.quote(word)}&sp=*&max=20')]
            r = [w for w in r if len(w) > 2 and w not in ('the', 'and', 'that', 'his', 'her', 'their', 'its', 'with')]
        except Exception as e:
            r = [f'error {e}']
        if r: out.append(f'  {label}: {", ".join(r[:14])}')
    return out


# ---------- Gutenberg ----------
def ensure_books():
    os.makedirs(CACHE, exist_ok=True)
    def dl(i):
        p = os.path.join(CACHE, f'{i}.txt')
        if os.path.exists(p) and os.path.getsize(p) > 1000: return
        for url in (f'https://gutenberg.pglaf.org/cache/epub/{i}/pg{i}.txt', f'https://www.gutenberg.org/cache/epub/{i}/pg{i}.txt'):
            try:
                open(p, 'wb').write(get(url, raw=True)); return
            except Exception:
                pass
    with cf.ThreadPoolExecutor(8) as ex: list(ex.map(dl, BOOKS))


_books = None
def books():
    global _books
    if _books is None:
        _books = []
        for i in BOOKS:
            p = os.path.join(CACHE, f'{i}.txt')
            if not os.path.exists(p): continue
            t = open(p, encoding='utf-8', errors='ignore').read().replace('\r', '')
            title = (re.search(r'^Title: (.*)', t, re.M) or [None, '?'])[1]
            author = (re.search(r'^Author: (.*)', t, re.M) or [None, '?'])[1]
            s = t.find('*** START'); e = t.find('*** END')
            body = re.sub(r'\s+', ' ', t[s if s > 0 else 0:e if e > 0 else None])
            sents = re.split(r'(?<=[.!?”’])\s+(?=[A-Z“‘"_])', body)
            _books.append((i, f'{author} · {title}', sents))
    return _books


def forms_regex(word):
    w = re.escape(word.lower())
    stem = w[:-1] if word.endswith('e') else w
    return re.compile(rf'\b({w}|{w}s|{w}es|{stem}ed|{stem}ing|{w}d|{stem}ly|{w}ly|{w}ness)\b', re.I)


def gutenberg(word, per_book=2, total=14):
    pat = forms_regex(word); out = []
    for i, src, sents in books():
        hits = [x.strip() for x in sents if pat.search(x) and 6 <= len(x.split()) <= 40]
        for h in hits[:per_book]:
            out.append(f'  [{i}] {src} | {h}')
        if len(out) >= total: break
    return out or ['  (no hits in the cached books)']


# ---------- Songs ----------
def songs(word, limit=8):
    cands = {}
    for page in (1, 2):
        try:
            d = get('https://api.genius.com/search?' + urllib.parse.urlencode({'q': word, 'per_page': 20, 'page': page}),
                    {'Authorization': 'Bearer proxy-injected'})
        except Exception as e:
            return [f'  genius error: {e}']
        for h in d['response']['hits']:
            r = h['result']; k = (r['title'], r['primary_artist']['name'])
            if 'Translation' in k[1] or 'Genius' in k[1]: continue
            cands.setdefault(k, r.get('stats', {}).get('pageviews') or 0)
    pat = forms_regex(word); out = []
    def look(item):
        (t, a), pv = item
        try:
            res = get('https://lrclib.net/api/search?' + urllib.parse.urlencode({'track_name': t, 'artist_name': a}))
        except Exception:
            return None
        for r in res[:3]:
            lines = (r.get('plainLyrics') or '').splitlines()
            for n, l in enumerate(lines):
                if pat.search(l):
                    ctx = ' / '.join(x for x in lines[max(0, n - 1):n + 2] if x.strip())
                    return pv, f"  {pv:>8} | {r['artistName']} — {r['trackName']} | {l.strip()}   ‹{ctx}›"
        return None
    with cf.ThreadPoolExecutor(8) as ex:
        res = [x for x in ex.map(look, sorted(cands.items(), key=lambda x: -x[1])) if x]
    return [line for _, line in sorted(res, key=lambda x: -x[0])[:limit]] or ['  (no song lines found)']


def main():
    args = sys.argv[1:]
    want_songs = '--no-songs' not in args
    words = [a.strip(',').lower() for a in args if not a.startswith('--')]
    if '--warm' in args:
        ensure_books(); print('books cached:', len(os.listdir(CACHE))); return
    if not words:
        print(__doc__); return
    ensure_books()
    with cf.ThreadPoolExecutor(6) as ex:
        jobs = {w: (ex.submit(mw, w), ex.submit(datamuse, w), ex.submit(songs, w) if want_songs else None) for w in words}
        for w in words:
            m, d, s = jobs[w]
            print(f'\n################ {w.upper()} ################')
            print('\n'.join(m.result()))
            print('-- Datamuse'); print('\n'.join(d.result()))
            print('-- Gutenberg candidates'); print('\n'.join(gutenberg(w)))
            if s: print('-- Songs (pageviews | artist — track | line ‹context›)'); print('\n'.join(s.result()))


if __name__ == '__main__':
    main()
