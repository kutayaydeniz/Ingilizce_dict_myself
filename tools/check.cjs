// Wordroom: text-only render check of word pages (no screenshots).
// Usage: (python3 -m http.server 3111 &) ; node tools/check.cjs relentless spurn
const { chromium } = require('playwright');
(async () => {
  const words = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 420, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  for (const w of words) {
    await p.goto('http://127.0.0.1:3111/'); await p.click('.start');
    await p.locator('.tile').first().click();
    const link = p.getByText(w, { exact: true }).first();
    if (!(await link.count())) { console.log(w, 'NOT IN LIST'); continue; }
    await link.click(); await p.waitForTimeout(300);
    const t = await p.locator('body').innerText();
    console.log(w, '| chars', t.length, '| literature', /Edebî/.test(t), '| lyrics', /LRCLIB/.test(t), '| doubled quotes', /““|””/.test(t));
  }
  console.log('page errors', errs); await b.close();
})();
