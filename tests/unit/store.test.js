import './storage.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { progress, settings } from '../../js/store.js';

beforeEach(() => localStorage.clear());

test('settings keep what was set and fill in the rest', () => {
  settings.set({ childName: 'Max' });
  settings.set({ uppercase: false });
  assert.deepEqual(settings.get(), { childName: 'Max', uppercase: false, numberRounds: true, minus: true });
});

test('broken saved data does not break the app', () => {
  localStorage.setItem('alfabet-spel:instellingen', '{oops');
  localStorage.setItem('alfabet-spel:voortgang', '{oops');
  assert.equal(settings.get().uppercase, true);
  assert.deepEqual(progress.get(), {});
});

test('progress counts right and wrong, and can be cleared', () => {
  progress.record('letter:a', true);
  progress.record('letter:a', false);
  progress.record('letter:a', true);
  progress.addStar();
  assert.deepEqual(progress.get(), { 'letter:a': { goed: 2, fout: 1 } });
  assert.equal(progress.stars(), 1);
  progress.reset();
  assert.deepEqual(progress.get(), {});
  assert.equal(progress.stars(), 0);
});
