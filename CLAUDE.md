# Alfabet

Svelte 5 + TypeScript + Vite. See README.md for the layout, the checks and hosting.

- Run `npm run check` before every push, and `npm run build && npm run test:e2e -- --project=chromium` when the behaviour changes. CI also runs the tests in WebKit.
- Pushing to `main` publishes the app, once all checks pass.
- `src/rules` holds the rules and content, and imports nothing from the other folders.
- The app is mostly used on an iPad: avoid browser features that need a very recent version, and only open the keyboard inside a tap (`openKeyboard` in `src/ui/typing.ts`).
- Text on the screen is in Dutch. New or changed phrases in `src/rules/phrases.ts` need a recording, see "Stem" in README.md. Never put the key in the repository.
- No comments in the code, in any language; `npm run lint` fails on them. Say it in a name, a test or a commit message. Never leave a shortcut behind with an excuse: fix it properly.
- Fix what a check finds rather than switching the rule off. When a rule really doesn't fit, give the reason in the commit message.

## Easy to break

- WebKit hangs when a `filter` fades while the same element pops (`.write-stars`), so only fade the opacity.
- iPads allow only a few 3D canvases at a time: the panel and the finale share one (`src/bricks/viewer.ts`).
- Older iPads don't have `toSorted()`: use `sort()` on a copy in `src`.
- Input fields need a font of at least 16px, or Safari zooms in. Safari also ignores `user-scalable=no`, so `src/main.ts` stops its pinch event.
- A word question only comes after a letter or a sum, because the tap on that answer is what may open the keyboard.
- Renaming a localStorage key loses his stars and progress.

## Adding content

- Letters (`src/rules/strokes.ts`): strokes in pen order in a 100 x 120 box. Capitals run from y=10 to 90, the x-height is 40, the baseline 90, descenders reach 115. Angles are in degrees, 0 is right and 90 is down.
- Drawings (`src/rules/drawings.ts`): steps in a 100 x 100 box. Later parts lie on top of earlier ones. Each step's line needs a recording. "één" is the number, "een" is the article.
- Builds (`src/rules/models.ts`): cubes with one letter per colour. x runs right, y runs down, z comes towards you with 0 in the middle. Ranges are `[first, last]`, inclusive. `rows` is pixel art, `box` a block, `disc` a round slice; later shapes replace earlier ones and `box: '.'` cuts a hole. `mirror` repeats a shape at -z, `scene` stays put when the model moves, `parts` gives the point each moving part turns around, and `yaw` is the side you see first. The finale goes in `src/bricks/finales.ts`.
