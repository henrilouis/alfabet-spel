import { strokesFor } from '../../src/rules/strokes.ts';
import { test, open, button, drawLine } from './app.ts';
const variants: Record<string, string> = {
  asis: '',
  noFilterTransition: '.write-stars span{transition:opacity .3s !important}',
  noFilter: '.write-stars span{filter:none !important}',
  noTransition: '.write-stars span{transition:none !important}',
  noPop: '.write-stars span{animation:none !important}',
  noCanvas: '.write-canvas{opacity:0}',
  noShadow: '.write-canvas{box-shadow:none !important;border-radius:0 !important}',
  noConfetti: '.confetti{display:none !important}',
  noConfettiFall: '.confetti span{animation:none !important}',
  noStars: '.write-stars{visibility:hidden}',
};
for (const [name, css] of Object.entries(variants)) {
  test('variant ' + name, async ({ app }) => {
    let crashed = false;
    app.on('crash', () => (crashed = true));
    if (css) await app.addStyleTag({ content: css });
    await open(app, 'Schrijven');
    await button(app, 'L').click();
    await drawLine(app, strokesFor('L')[0]!.points);
    await new Promise((r) => setTimeout(r, 1000));
    const raf = await Promise.race([
      app.evaluate(() => new Promise<string>((r) => requestAnimationFrame(() => setTimeout(() => r(`alive stars=${document.querySelectorAll('.write-stars .on').length}`), 1000)))).catch((e: Error) => 'ERR ' + e.message.slice(0, 80)),
      new Promise((r) => setTimeout(() => r('HUNG'), 6000)),
    ]);
    console.log(`VARIANT ${name}: ${raf} ${crashed ? 'CRASH' : ''}`);
  });
}
