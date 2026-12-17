import { describe, expect, it } from 'vitest';
import { countdownParts, daysTogether, localTime, coupleDayIndex } from './time';
import { haversineKm } from './geo';
import { scoreMatches, scoreGuesses, packKnows, unpackKnows } from './games';

describe('knows game', () => {
  it('scores my guesses against partner own answers', () => {
    const mine = { 1: packKnows('a', 'b'), 2: packKnows('c', 'd') };
    const theirs = { 1: packKnows('b', 'a'), 2: packKnows('x', 'c') };
    expect(scoreGuesses(mine, theirs)).toEqual({ matched: 1, total: 2 });
    expect(scoreGuesses(theirs, mine)).toEqual({ matched: 2, total: 2 });
  });
  it('round-trips answers that contain a pipe in the guess', () => {
    expect(unpackKnows(packKnows('a', 'b|c'))).toEqual({ self: 'a', guess: 'b|c' });
  });
});

describe('time', () => {
  it('counts days together', () => {
    expect(daysTogether('2024-08-24', new Date('2026-12-18T12:00:00Z'))).toBe(846);
  });
  it('days together is 0 on the start day and never negative', () => {
    expect(daysTogether('2026-12-18', new Date('2026-12-18T23:00:00Z'))).toBe(0);
    expect(daysTogether('2027-01-01', new Date('2026-12-18T12:00:00Z'))).toBe(0);
  });
  it('splits a countdown', () => {
    const now = new Date('2026-12-18T00:00:00Z');
    expect(countdownParts(new Date('2026-12-30T04:31:00Z'), now)).toEqual({ days: 12, hours: 4, minutes: 31 });
  });
  it('returns null for a past target', () => {
    expect(countdownParts(new Date('2026-12-01T00:00:00Z'), new Date('2026-12-18T00:00:00Z'))).toBeNull();
  });
  it('formats partner local time from IANA zone', () => {
    expect(localTime('Europe/Kyiv', new Date('2026-12-18T21:14:00Z'))).toBe('23:14');
  });
  it('falls back gracefully on a bad zone', () => {
    expect(localTime('Not/AZone', new Date('2026-12-18T21:14:00Z'))).toBe('—');
  });
  it('gives the same day index to partners in different zones at one instant', () => {
    const instant = new Date('2026-12-18T07:30:00Z');
    expect(coupleDayIndex('2026-12-01T10:00:00Z', instant)).toBe(17);
  });
});

describe('geo', () => {
  it('measures Kyiv–Warsaw', () => {
    const km = haversineKm({ lat: 50.45, lon: 30.52 }, { lat: 52.23, lon: 21.01 });
    expect(km).toBeGreaterThan(685);
    expect(km).toBeLessThan(695);
  });
  it('is 0 for the same point', () => {
    expect(haversineKm({ lat: 1, lon: 1 }, { lat: 1, lon: 1 })).toBe(0);
  });
});

describe('games', () => {
  it('matches who-of-us answers across perspectives', () => {
    const r = scoreMatches('who', { 1: 'me', 2: 'partner' }, { 1: 'partner', 2: 'partner' });
    expect(r).toEqual({ matched: 1, total: 2 });
  });
  it('matches plain answers by equality and ignores unanswered', () => {
    const r = scoreMatches('choice', { 1: 'a', 2: 'b', 3: 'a' }, { 1: 'a', 2: 'a' });
    expect(r).toEqual({ matched: 1, total: 2 });
  });
});

import { plural, dayIn } from './copy';
describe('copy helpers', () => {
  it('declines Ukrainian plurals', () => {
    expect(plural(1, 'день', 'дні', 'днів')).toBe('день');
    expect(plural(3, 'день', 'дні', 'днів')).toBe('дні');
    expect(plural(11, 'день', 'дні', 'днів')).toBe('днів');
    expect(plural(22, 'день', 'дні', 'днів')).toBe('дні');
    expect(plural(847, 'день', 'дні', 'днів')).toBe('днів');
  });
  it('gives the local calendar day in a zone', () => {
    const t = new Date('2026-12-18T23:30:00Z');
    expect(dayIn('Europe/Kyiv', t)).toBe('2026-12-19');
    expect(dayIn('America/New_York', t)).toBe('2026-12-18');
  });
});
