export type GameKind = 'who' | 'choice' | 'knows';

/** "knows" answers are stored as "<own answer>|<guess of partner's answer>". */
export function packKnows(self: string, guess: string): string {
  return `${self}|${guess}`;
}
export function unpackKnows(value: string): { self: string; guess: string } {
  const i = value.indexOf('|');
  return i < 0 ? { self: value, guess: '' } : { self: value.slice(0, i), guess: value.slice(i + 1) };
}

/** For "knows": how many of my guesses hit the partner's own answers, on questions both answered. */
export function scoreGuesses(mine: Answers, theirs: Answers) {
  let matched = 0;
  let total = 0;
  for (const key of Object.keys(mine)) {
    const id = Number(key);
    if (!(id in theirs)) continue;
    total += 1;
    if (unpackKnows(mine[id]).guess === unpackKnows(theirs[id]).self) matched += 1;
  }
  return { matched, total };
}
export type Answers = Record<number, string>;

function mirror(answer: string): string {
  if (answer === 'me') return 'partner';
  if (answer === 'partner') return 'me';
  return answer;
}

/** Compares answers on questions both partners answered. For "who of us", "me" from one side equals "partner" from the other. */
export function scoreMatches(kind: GameKind, mine: Answers, theirs: Answers) {
  let matched = 0;
  let total = 0;
  for (const key of Object.keys(mine)) {
    const id = Number(key);
    if (!(id in theirs)) continue;
    total += 1;
    const expected = kind === 'who' ? mirror(mine[id]) : mine[id];
    if (theirs[id] === expected) matched += 1;
  }
  return { matched, total };
}
