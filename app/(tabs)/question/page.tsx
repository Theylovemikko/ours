'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase, friendlyError } from '@/lib/supabase';
import { useApp } from '@/lib/app-state';
import { coupleDayIndex } from '@/lib/time';
import { dailyQuestions } from '@/content/daily-questions';
import { Icon } from '@/components/Icon';
import { InviteCard } from '@/components/shared';

type Answer = { user_id: string; day_index: number; answer: string };

export default function QuestionPage() {
  const { couple, partner, session } = useApp();
  const uid = session!.user.id;
  const today = couple ? coupleDayIndex(couple.created_at, new Date()) : 0;
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [theirsReady, setTheirsReady] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const db = supabase();
    const [a, t] = await Promise.all([
      db.from('daily_answers').select('user_id,day_index,answer').gte('day_index', Math.max(0, today - 14)).order('day_index', { ascending: false }),
      db.rpc('partner_answered_daily', { p_day: today }),
    ]);
    setAnswers((a.data ?? []) as Answer[]);
    setTheirsReady(!!t.data);
  }, [today]);

  useEffect(() => { load(); }, [load]);

  if (!couple) return null;
  const mineToday = answers.find((a) => a.user_id === uid && a.day_index === today);
  const theirsToday = answers.find((a) => a.user_id !== uid && a.day_index === today);
  const past = Array.from(new Set(answers.map((a) => a.day_index))).filter((d) => d !== today);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const value = text.trim();
    if (!value) { setError('Напишіть кілька слів.'); return; }
    setBusy(true);
    const { error } = await supabase().from('daily_answers').insert({ couple_id: couple!.id, user_id: uid, day_index: today, answer: value.slice(0, 1000) });
    setBusy(false);
    if (error) { setError(friendlyError(error.message)); return; }
    setText('');
    load();
  }

  return (
    <main className="screen">
      <div className="glow" aria-hidden="true" />
      <Link href="/" className="iconbtn" aria-label="Назад"><Icon name="back" size={20} /></Link>
      <section className="card special">
        <span className="label">Питання дня</span>
        <p className="h2" style={{ margin: 0, fontSize: 30 }}>{dailyQuestions[today % dailyQuestions.length]}</p>
      </section>

      {!partner && <InviteCard />}

      {!mineToday ? (
        <form className="card" onSubmit={submit} noValidate>
          <label className="field">
            <span>Ваша відповідь{theirsReady && partner ? ` · ${partner.name} вже відповідає` : ''}</span>
            <textarea className="input" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Чесно і від серця…" />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn wine block" disabled={busy}>Відповісти</button>
          <p className="muted small" style={{ margin: 0 }}>Відповідь партнера відкриється, коли відповісте ви обоє.</p>
        </form>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <AnswerBubble who="Ви" text={mineToday.answer} />
          {theirsToday ? <AnswerBubble who={partner?.name ?? 'Партнер'} text={theirsToday.answer} accent /> : (
            <div className="card flat"><span className="muted">{partner ? `Чекаємо на відповідь ${partner.name}.` : 'Чекаємо на вашу половинку.'}</span></div>
          )}
        </div>
      )}

      {past.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
          <span className="label" style={{ padding: '0 4px' }}>Попередні дні</span>
          {past.map((d) => {
            const mine = answers.find((a) => a.user_id === uid && a.day_index === d);
            const theirs = answers.find((a) => a.user_id !== uid && a.day_index === d);
            return (
              <div key={d} className="card">
                <span className="serif" style={{ fontSize: 20 }}>{dailyQuestions[d % dailyQuestions.length]}</span>
                {mine && <span><span className="muted small">Ви: </span>{mine.answer}</span>}
                {theirs ? <span><span className="muted small">{partner?.name}: </span>{theirs.answer}</span> : mine ? null : null}
              </div>
            );
          })}
        </section>
      )}
    </main>
  );
}

function AnswerBubble({ who, text, accent }: { who: string; text: string; accent?: boolean }) {
  return (
    <div className="card" style={accent ? { background: 'rgba(101,28,53,0.35)', borderColor: 'rgba(185,154,165,0.25)' } : undefined}>
      <span className="label">{who}</span>
      <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 16 }}>{text}</p>
    </div>
  );
}
