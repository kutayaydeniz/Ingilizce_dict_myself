#!/usr/bin/env python3
"""Wordroom: merge entries written by parallel word-writer agents.

Usage:  python3 -I tools/merge.py            (merge every tools/.cache/new/*.json)
        python3 -I tools/merge.py --replace  (also overwrite words that already exist)

Each file holds {"word": {...entry...}} (one or more words). New words are appended to
data/entries.json and data/words.txt in file-name order; merged files are deleted.
"""
import glob, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', 'data')
NEW = os.path.join(HERE, '.cache', 'new')
ENTRIES, WORDS = os.path.join(DATA, 'entries.json'), os.path.join(DATA, 'words.txt')

replace = '--replace' in sys.argv
d = json.load(open(ENTRIES, encoding='utf-8'))
words = [w.strip() for w in open(WORDS, encoding='utf-8') if w.strip()]
files = sorted(glob.glob(os.path.join(NEW, '*.json')))
if not files:
    sys.exit('nothing to merge in tools/.cache/new/')
added, replaced, skipped = [], [], []
for f in files:
    for w, e in json.load(open(f, encoding='utf-8')).items():
        w = w.strip().lower()
        if w in d and not replace:
            skipped.append(w); continue
        (replaced if w in d else added).append(w)
        d[w] = e
        if w not in words: words.append(w)
open(ENTRIES, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=2))
open(WORDS, 'w', encoding='utf-8').write('\n'.join(words) + '\n')
for f in files: os.remove(f)
print('added:', ' '.join(added) or '-')
if replaced: print('replaced:', ' '.join(replaced))
if skipped: print('SKIPPED (already in entries.json, use --replace):', ' '.join(skipped))
