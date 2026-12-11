#!/usr/bin/env python3
"""Wordroom: example sentences for the Eş anlamlılar (synonyms) section.

Usage:  python3 -I tools/syn.py beautiful pretty gorgeous ...
Prints, per English word, its Merriam-Webster Learner's part of speech, short definitions
and up to 3 example sentences (N=8 env for more), so one can be picked for data/synonyms.json.
"""
import os, sys, urllib.parse, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gather import get, clean


def examples(word):
    out = [f'## {word}']
    try:
        L = get(f'https://www.dictionaryapi.com/api/v3/references/learners/json/{urllib.parse.quote(word)}?key={os.environ["MW_LEARNERS_KEY"]}')
    except Exception as e:
        return out + [f'  MW error: {e}']
    if not L or not isinstance(L[0], dict):
        return out + ['  not in MW Learner\'s; suggestions: ' + ', '.join(L[:6])]
    for e in L[:2]:
        if e['meta']['id'].split(':')[0].lower() != word.lower(): continue
        out.append(f"  {e.get('fl')} · {' / '.join(e.get('shortdef', [])[:2])[:160]}")
        vis = []
        def collect(x):
            if isinstance(x, list):
                if len(x) == 2 and x[0] == 'vis': vis.extend(clean(v['t']) for v in x[1])
                else:
                    for y in x: collect(y)
            elif isinstance(x, dict):
                for y in x.values(): collect(y)
        collect(e.get('def', []))
        out += ["    ex: " + v for v in vis[:N]]
    return out


N = int(os.environ.get("N", 3))
with cf.ThreadPoolExecutor(8) as ex:
    for lines in ex.map(examples, sys.argv[1:]):
        print('\n'.join(lines))
