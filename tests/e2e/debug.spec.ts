import { strokesFor } from '../../src/rules/strokes.ts';
import { DRAWINGS } from '../../src/rules/drawings.ts';
import { test, open, button, drawLine } from './app.ts';
const probe = `(() => {
  window.P = { raf: 0, timers: [], ev: [] };
  const tick = () => { window.P.raf++; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  const st = window.setTimeout;
  window.setTimeout = (f, ms, ...a) => { const t0 = performance.now(); const e = { ms, at: Math.round(t0) }; if (ms > 300) window.P.timers.push(e); return st(() => { e.fired = Math.round(performance.now() - t0); f(...a); }, ms); };
  for (const t of ['pointerdown','pointerup','pointercancel','lostpointercapture']) document.addEventListener(t, (e) => window.P.ev.push(t + '@' + Math.round(performance.now())), true);
})()`;
for (const what of ['L', 'zon', 'L-noconfetti']) {
  test('debug ' + what, async ({ page, app: _ }) => {
    page.on('console', (m) => console.log('CONSOLE', m.text()));
    page.on('crash', () => console.log('CRASH'));
    await page.addInitScript(probe);
    if (what === 'L-noconfetti') await page.addInitScript(() => { Element.prototype.animate = () => ({}) as Animation; });
    await page.goto('./');
    const state = async (tag: string) => console.log(tag, await page.evaluate(() => { const w = window as any; const r = JSON.stringify({ now: Math.round(performance.now()), raf: w.P.raf, stars: document.querySelectorAll('.write-stars .on').length, ex: !!document.querySelector('.draw-example'), vis: document.visibilityState, timers: w.P.timers, ev: w.P.ev, said: w.said.map((s: any) => s.text + (s.finished ? '' : '…')) }); w.P.ev = []; return r; }));
    if (what === 'zon') {
      await open(page, 'Tekenen'); await button(page, 'zon').click();
      for (const p of DRAWINGS.find((d) => d.name === 'de zon')!.steps.flatMap((s) => s.parts)) { await drawLine(page, p.points); await state('part'); }
    } else {
      await open(page, 'Schrijven'); await button(page, 'L').click();
      await drawLine(page, strokesFor('L')[0]!.points);
    }
    for (let i = 0; i < 10; i++) { await state('t' + i); await page.waitForTimeout(400); }
    await drawLine(page, strokesFor('L')[0]!.points);
    await state('after');
  });
}
