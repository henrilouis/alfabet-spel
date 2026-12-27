import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

// Gives the service worker the list of files to save for offline use, and a
// version that changes whenever one of them does. Recordings are left out: there
// are too many to download at once, so they are saved when they are first played.
function offlineFiles(): Plugin {
  return {
    name: 'offline-files',
    apply: 'build',
    generateBundle(_, bundle) {
      const worker = bundle['sw.js'];
      if (worker?.type !== 'chunk') throw new Error('sw.js is missing');
      const publicFiles = readdirSync('public', { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && !/\.(mp3|txt)$/.test(f.name))
        .map((f) => `${f.parentPath}/${f.name}`.replace(/^public\//, ''));
      const built = Object.keys(bundle).filter((f) => f !== 'sw.js');
      const files = ['./', ...new Set(['index.html', ...built, ...publicFiles])].toSorted();

      const hash = createHash('sha256').update(worker.code).update(readFileSync('index.html'));
      for (const f of files) hash.update(f); // built files have a hash in their name
      for (const f of publicFiles) hash.update(readFileSync(`public/${f}`));
      const version = hash.digest('hex').slice(0, 12);
      worker.code = `const APP_FILES=${JSON.stringify(files)},APP_VERSION=${JSON.stringify(version)};\n${worker.code}`;
    },
  };
}

export default defineConfig({
  base: './', // the app lives in a folder on GitHub Pages
  plugins: [svelte({ configFile: false }), offlineFiles()],
  build: {
    chunkSizeWarningLimit: 800, // half of it is three.js
    rolldownOptions: {
      input: { index: 'index.html', sw: 'src/offline/sw.ts' },
      output: { entryFileNames: (chunk) => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js') },
    },
  },
  preview: { port: 4173, strictPort: true },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
