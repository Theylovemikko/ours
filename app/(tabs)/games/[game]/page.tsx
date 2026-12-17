'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { supabase, friendlyError } from '@/lib/supabase';
import { useApp } from '@/lib/app-state';
import { games, gameMeta, type GameId, type Question } from '@/content/games';
import { scoreMatches, scoreGuesses, packKnows, unpackKnows, type Answers } from '@/lib/games';
import { Icon } from '@/components/Icon';
import { haptic } from '@/components/Toast';

export default function GamePage() {
  const { game } = useParams<{ game: string }>();
  const id = (['knows', 'who', 'choice'].includes(game) ? game : 'who') as GameId;
  const { partner, couple, session, me } = useApp();
  const uid = session!.user.id;
  const list = games[id];
  const [mine, setMine] = useState<Answers>({});
  const [theirs, setTheirs] = useState<Answers>({});
  const [step, setStep] = useState<{ self?: string }>({});
  const [reveal, setReveal] = useState<number | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase().from('game_answers').select('user_id,question_id,answer').eq('game', id);
    const m: Answers = {}, t: Answers = {};
    for (const r of data ?? []) (r.user_id === uid ? m : t)[r.question_id] = r.answer;
    setMine(m); setTheirs(t);
  }, [id, uid]);
  useEffect(() => { load(); }, [load]);

  const current: Question | undefined = useMemo(() => list.find((q) => !(q.id in mine)), [list, mine]);
  const score = id === 'knows' ? scoreGuesses(mine, theirs) : scoreMatches(id, mine, theirs);
  const theirScore = id === 'knows' ? scoreGuesses(theirs, mine) : null;
  const pName = partner?.name ?? 'Партнер';

  function label(q: Question, value: string, fromPartner: boolean): string {
    if (id !== 'who') return value;
    if (value === 'me') return fromPartner ? pName : 'Я';
    return fromPartner ? (me?.name ?? 'Я') : pName;
  }

  async function answer(value: string) {
    if (!current || !couple) return;
    setError('');
    haptic(8);
    if (id === 'knows' && step.self === undefined) { setStep({ self: value }); return; }
    const stored = id === 'knows' ? packKnows(step.self!, value) : value;
    const qid = current.id;
    const { error } = await supabase().from('game_answers').insert({ couple_id: couple.id, user_id: uid, game: id, question_id: qid, answer: stored });
    if (error) { setError(friendlyError(error.message)); return; }
    setStep({});
    await load();
    setReveal(qid);
  }

  const revealed = reveal != null ? list.find((q) => q.id === reveal) : undefined;

  return (
    <main className="screen">
      <div className="glow" aria-hidden="true" />
      <div className="row">
        <Link href="/games" className="iconbtn" aria-label="До ігор"><Icon name="back" size={20} /></Link>
        <span className="small muted">{Object.keys(mine).length}/{list.length}</span>
      </div>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '0 4px' }}>
        <h1 className="h1">{gameMeta[id].title}</h1>
        <p className="muted" style={{ margin: 0 }}>{gameMeta[id].how}</p>
      </header>

      {score.total > 0 && (
        <section className="card special" aria-label="Рахунок">
          <span className="label">{id === 'knows' ? 'Влучання' : 'Збіги'}</span>
          {id === 'knows' ? (
            <span className="serif" style={{ fontSize: 26 }}>Ви вгадали {score.matched} з {score.total} · {pName}: {theirScore!.matched} з {theirScore!.total}</span>
          ) : (
            <span className="serif" style={{ fontSize: 26 }}>{score.matched} з {score.total} відповідей збіглися</span>
          )}
        </section>
      )}

      {revealed && (
        <section className="card" aria-live="polite">
          <span className="label">Попереднє питання</span>
          <span className="serif" style={{ fontSize: 20 }}>{id === 'choice' ? revealed.options.join(' чи ') : revealed.text}</span>
          {revealed.id in theirs ? (
            id === 'knows' ? (
              <span>{pName} про себе: <strong>{unpackKnows(theirs[revealed.id]).self}</strong>. Ваша здогадка: {unpackKnows(mine[revealed.id]).guess} {unpackKnows(mine[revealed.id]).guess === unpackKnows(theirs[revealed.id]).self ? '— влучно!' : ''}</span>
            ) : (
              <span>Ви: <strong>{label(revealed, mine[revealed.id], false)}</strong> · {pName}: <strong>{label(revealed, theirs[revealed.id], true)}</strong></span>
            )
          ) : (
            <span className="muted">{pName} ще не відповідає на це питання. Відповідь з’явиться тут і в рахунку.</span>
          )}
        </section>
      )}

      {current ? (
        <section className="card" aria-label="Питання">
          <span className="label">{id === 'knows' ? (step.self === undefined ? 'Про себе' : `Як відповість ${pName}?`) : `Питання ${current.id}`}</span>
          <p className="h2" style={{ margin: 0 }}>{current.text}</p>
          <div style={{ display: 'grid', gap: 10, gridTemplateColumns: current.options.length === 2 ? 'repeat(2, minmax(0,1fr))' : '1fr' }}>
            {current.options.map((o) => (
              <button key={o} className="btn ghost" style={{ minHeight: 56, whiteSpace: 'normal', lineHeight: 1.25 }} onClick={() => answer(o)}>
                {id === 'who' ? (o === 'me' ? 'Я' : pName) : o}
              </button>
            ))}
          </div>
          {error && <p className="error" role="alert">{error}</p>}
        </section>
      ) : (
        <section className="card"><span className="h2">Усі питання пройдено</span><span className="muted">Нові набори з’являться в наступних версіях OURS.</span></section>
      )}
    </main>
  );
}
