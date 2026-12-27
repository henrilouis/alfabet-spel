# Alfabet

Svelte 5 + TypeScript + Vite. See README.md for the layout, the checks and hosting.

- Run `npm run check` before every push, and `npm run build && npm run test:e2e -- --project=chromium` when the behaviour changes. CI also runs the tests in WebKit.
- Pushing to `main` publishes the app, once all checks pass.
- `src/rules` holds the rules and content, and imports nothing from the other folders.
- The app is mostly used on an iPad: avoid browser features that need a very recent version, and only open the keyboard inside a tap (`openKeyboard` in `src/ui/typing.ts`).
- Text on the screen is in Dutch. New or changed phrases in `src/rules/phrases.ts` need a recording, see "Stem" in README.md. Never put the key in the repository.
- Fix what a check finds rather than switching the rule off. When a rule really doesn't fit, add the reason next to it.
