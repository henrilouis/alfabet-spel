import { webkit, chromium, devices } from '@playwright/test';
import { DRAWINGS } from '../src/rules/drawings.ts';
import { strokesFor } from '../src/rules/strokes.ts';
const engine = process.env.ENGINE === 'chromium' ? chromium : webkit;
const b = await engine.launch();
for (const plain of [false, true]) {
  const ctx = await b.newContext({ ...devices['iPad (gen 7)'], baseURL: 'http://localhost:4173' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERR', e.message));
  await page.addInitScript((noCoalesced) => {
    if (noCoalesced) delete (PointerEvent.prototype as any).getCoalescedEvents;
    const log: any[] = ((window as any).log = []);
    for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'])
      document.addEventListener(t, (e: any) => {
        const c = e.getCoalescedEvents?.() ?? [];
        log.push([t.replace('pointer', ''), e.target.tagName, Math.round(e.clientX), Math.round(e.clientY), e.pointerType, e.pointerId,
          c.map((x: any) => [Math.round(x.clientX), Math.round(x.clientY)].join()).join(' '), Math.round(performance.now())].join('|'));
      }, true);
  }, plain);
  const line = async (points: [number, number][]) => {
    const t = Date.now();
    const o = await page.locator('canvas.write-canvas').evaluate((c) => {
      const r = c.getBoundingClientRect();
      (window as any).log.length = 0;
      return { x: r.left + c.clientLeft, y: r.top + c.clientTop, unit: c.clientWidth / 100, sy: scrollY };
    });
    const sent: string[] = [];
    const go = async (p: [number, number]) => { const q = [o.x + p[0] * o.unit, o.y + p[1] * o.unit] as const; sent.push(q.map(Math.round).join()); await page.mouse.move(...q); };
    await go(points[0]!);
    await page.mouse.down();
    for (const p of points.slice(1).filter((_, i, all) => i % 3 === 0 || i === all.length - 1)) await go(p);
    await page.mouse.up();
    const r = await page.evaluate(() => ({ log: (window as any).log.slice(), stars: document.querySelectorAll('.write-stars .on').length, h: innerHeight, sh: document.documentElement.scrollHeight }));
    console.log(`line ${Date.now() - t}ms stars=${r.stars} scrollY=${o.sy} inner=${r.h} doc=${r.sh} box=${JSON.stringify(o)}\n sent ${sent.join(' ')}\n got ${r.log.join('\n     ')}`);
  };
  console.log('=== noCoalesced', plain);
  await page.goto('/');
  await page.locator('.home').getByRole('button', { name: /Schrijven$/ }).click();
  await page.getByRole('button', { name: 'L', exact: true }).click();
  for (const s of strokesFor('L')) await line(s.points as any);
  await page.waitForTimeout(3000);
  console.log('--- memory');
  for (const s of strokesFor('L')) await line(s.points as any);
  await page.goto('/');
  await page.locator('.home').getByRole('button', { name: /Tekenen$/ }).click();
  await page.getByRole('button', { name: 'zon', exact: true }).click();
  console.log('--- sun');
  for (const p of DRAWINGS.find((d) => d.name === 'de zon')!.steps.flatMap((s) => s.parts)) await line(p.points as any);
  await ctx.close();
}
await b.close();
