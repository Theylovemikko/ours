export type GameKind = 'who' | 'choice';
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
