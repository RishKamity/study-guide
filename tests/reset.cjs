/* reset.cjs — the Stats tab's "Reset all progress" button: confirm screen, cancel/Escape keep data, yes wipes state,
   score events and the quick-check flag, keeps theme, and a stale device's data cannot merge back in.
   node tests/reset.cjs courses/<id>   (after build) */
const { chromium } = require('playwright'); const path = require('path');
const dir = process.argv[2] || 'courses/demo'; let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(dir, 'dist/index.html')); await p.waitForTimeout(800);
  await p.evaluate(() => {
    const sid = Object.keys(A.skills).find(k => A.skills[k].kind === 'gen' && A.SCORE_W[A.skills[k].topic]) || Object.keys(A.skills)[0];
    const sk = A.skills[sid], id = sk.kind === 'gen' ? 'g:' + sk.topic + ':' + sk.skill + ':5' : 'b:' + sk.topic + ':0:0';
    A.score.answer({ item: A.makeItem(id), correct: true, t: Date.now(), conf: 1, mode: 'drill' });
    A.store.mutate(s => { s.skills[sid] = { a: [[id, Date.now(), 1, 1]], seen: 1 }; s.count = 7; s.streak = { cur: 3, best: 5 }; s.misses.x = { at: Date.now() }; s.settings.theme = 'light'; });
    localStorage.setItem(A.KEY('check'), '1');
  });
  await p.evaluate(() => U.go('stats')); await p.waitForTimeout(500);
  const btn = p.getByRole('button', { name: 'Reset all progress' });
  ok(await btn.count() === 1, 'Stats has a Reset all progress button');
  ok(await p.evaluate(() => { const c = [...document.querySelectorAll('main .card')]; return c.length && c[c.length - 1].classList.contains('resetcard'); }), 'reset card is the last card on Stats');
  await btn.click(); await p.waitForTimeout(150);
  ok(await p.getByRole('alertdialog').isVisible(), 'clicking it opens an "are you sure?" dialog');
  await p.getByRole('button', { name: 'Cancel' }).click(); await p.waitForTimeout(100);
  ok(!(await p.getByRole('alertdialog').count()) && await p.evaluate(() => A.store.state.count) === 7, 'Cancel closes it and keeps progress');
  await btn.click(); await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  ok(!(await p.getByRole('alertdialog').count()) && await p.evaluate(() => A.store.state.count) === 7, 'Escape closes it and keeps progress');
  await btn.click(); await p.getByRole('button', { name: 'Yes, reset everything' }).click(); await p.waitForTimeout(1500);
  const a = await p.evaluate(() => ({ ev: A.score.events().length, count: A.store.state.count, skills: Object.keys(A.store.state.skills).length, misses: Object.keys(A.store.state.misses).length, best: A.store.state.streak.best, rAt: A.store.state.resetAt, check: localStorage.getItem(A.KEY('check')), theme: A.store.state.settings.theme }));
  ok(a.ev === 0 && a.count === 0 && a.skills === 0 && a.misses === 0 && a.best === 0, 'Yes wipes answers, score events, misses and streaks');
  ok(a.rAt > 0 && a.check === null, 'reset is stamped and the quick check is cleared');
  ok(a.theme === 'light', 'theme setting survives the reset');
  const m = await p.evaluate(() => { const old = A.newState(); old.count = 99; old.skills.zz = { a: [['x', 1, 1, 1]], seen: 1 }; old.updatedAt = Date.now() + 1e6;
    const m1 = A.mergeState(A.store.state, old), m2 = A.mergeState(old, A.store.state); return m1.count + m2.count + Object.keys(m1.skills).length + Object.keys(m2.skills).length; });
  ok(m === 0, 'a stale device cannot merge old progress back in (both directions)');
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close(); console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
})();
