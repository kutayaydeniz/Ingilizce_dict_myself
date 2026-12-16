# Wordroom

Static site (index.html, app.mjs, styles.css, data/*.json), deployed by Cloudflare Workers Builds on every push to `main`. Everything in the repo root is published except what `.assetsignore` lists, so add any new non-site file or folder there.

## Delegate to the agents in .claude/agents/
On Windows run `py -3` where these steps say `python3`. Keep the main conversation short: agents read the raw material and return a few lines.

**New words** (user just names them):
1. `python3 -I tools/gather.py --warm` (fills the Gutenberg cache once, so parallel agents don't race).
2. Split the words into groups of 5 (the last group takes the remainder; 5 or fewer words = one agent) and start one `word-writer` per group, all in parallel in one message. Pass the unit if the user named one.
3. `python3 -I tools/merge.py`, then `python3 -I tools/verify.py --online w1 w2 ...` (also checks lyrics against LRCLIB and Webster examples against the API). Fix any problem it prints (resume the agent that wrote the word, or fix it directly when small).
4. `python3 -m http.server 3111 &` then `node tools/check.cjs w1 w2 ...` (text render check; screenshots only if layout changed).

**Eş anlamlılar** (a Turkish word "eş anlamlılar için"): one `synonym-writer`.

**Benzer kelimeler** (user names look-alike words, e.g. convince, convict): add them to data/lookalikes.json (one unit = {name, words:[{word, kind, translation, example:{quote, translation, source}}]}); never to entries.json/words.txt unless asked. Per word only a short Turkish meaning and one Webster example (`N=3 python3 -I tools/syn.py w1 w2`). The user said which words go in which unit; ask if unclear. Quiz and progress are automatic.

**Grammar topic** (user names book units): `book-extractor` (pass the Drive file ids and page offsets from memory, never write them into the repo) → `grammar-writer` → `grammar-verifier` → fix its MUST FIX items → push. After pushing, tell the user which Murphy / Advanced units the topic covers.

## Finishing
Commit, then push straight to `main` (`git push origin HEAD:main`, fast-forward only), and check the "Workers Builds" check run on the commit. A zero-duration failure that appears first is usually replaced by the real run within a minute.

Copyrighted book PDFs and their text (tools/.cache/books/) never go into the repo or the site.
