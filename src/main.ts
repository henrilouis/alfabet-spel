import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { preload } from './media/speech.ts';
import { PRAISE, RETRY } from './rules/data.ts';

const target = document.querySelector('#app');
if (target) mount(App, { target });

// Said after almost every answer, so have them ready.
void preload([...PRAISE, ...RETRY]);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {
    // The app works without it, only not offline.
  });
}
