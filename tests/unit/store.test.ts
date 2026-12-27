import './storage.ts';
import { beforeEach, expect, test } from 'vitest';
import { progress, settings } from '../../src/rules/store.ts';

beforeEach(() => {
  localStorage.clear();
});

test('settings keep what was set and fill in the rest', () => {
  settings.set({ childName: 'Max' });
  settings.set({ uppercase: false });
  expect(settings.get()).toEqual({ childName: 'Max', uppercase: false, numberRounds: true, minus: true });
});

test('broken saved data does not break the app', () => {
  localStorage.setItem('alfabet-spel:instellingen', '{oops');
  localStorage.setItem('alfabet-spel:voortgang', '{oops');
  expect(settings.get().uppercase).toBe(true);
  expect(progress.get()).toEqual({});
});

// His stars and progress are saved on the iPad under these names. Changing one
// means he loses them.
test('progress is still read from where earlier versions saved it', () => {
  localStorage.setItem('alfabet-spel:sterren', '12');
  localStorage.setItem('alfabet-spel:voortgang', '{"letter:a":{"goed":2,"fout":1}}');
  expect(progress.stars()).toBe(12);
  expect(progress.get()).toEqual({ 'letter:a': { goed: 2, fout: 1 } });
});

test('progress counts right and wrong, and can be cleared', () => {
  progress.record('letter:a', true);
  progress.record('letter:a', false);
  progress.record('letter:a', true);
  progress.addStar();
  expect(progress.get()).toEqual({ 'letter:a': { goed: 2, fout: 1 } });
  expect(progress.stars()).toBe(1);
  progress.reset();
  expect(progress.get()).toEqual({});
  expect(progress.stars()).toBe(0);
});
