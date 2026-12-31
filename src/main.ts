import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { preload } from './media/speech.ts';
import { PRAISE, RETRY } from './rules/data.ts';

const target = document.querySelector('#app');
if (target) mount(App, { target });

document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

void preload([...PRAISE, ...RETRY]);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((err: unknown) => console.warn('The app will not work offline', err));
}
