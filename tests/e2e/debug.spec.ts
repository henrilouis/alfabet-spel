import { strokesFor } from '../../src/rules/strokes.ts';
import { test, open, button, drawLine } from './app.ts';
const variants: Record<string, string> = {
  asis: '',
  noFilterTransition: '.write-stars span{transition:opacity .3s !important}',
  noFilter: '.write-stars span{filter:none !important}',
  noTransition: '.write-stars span{transition:none !important}',
  noPop: '.write-stars span{animation:none !important}',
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
    await new Promise((r) => setTimeout(r, 3000));
    console.log(`VARIANT ${name}: ${crashed ? 'CRASH' : 'ok'}`);
  });
}
