'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/lib/app-state';
import { games, gameMeta, type GameId } from '@/content/games';
import { Icon } from '@/components/Icon';
import { InviteCard, PageHeader } from '@/components/shared';

export default function GamesPage() {
  const { partner, session } = useApp();
  const [mine, setMine] = useState<Record<string, number>>({});
  const [theirs, setTheirs] = useState<Record<string, number>>({});

  useEffect(() => {
    const db = supabase();
    db.from('game_answers').select('game').eq('user_id', session!.user.id).then(({ data }) => {
      const c: Record<string, number> = {};
      for (const r of data ?? []) c[r.game] = (c[r.game] ?? 0) + 1;
      setMine(c);
    });
    db.rpc('partner_game_progress').then(({ data }) => {
      const c: Record<string, number> = {};
      for (const r of (data ?? []) as Array<{ game: string; answered: number }>) c[r.game] = r.answered;
      setTheirs(c);
    });
  }, [session]);

  return (
    <main className="screen">
      <div className="glow" aria-hidden="true" />
      <PageHeader label="Для вас двох" title="Ігри" />
      {!partner && <InviteCard />}
      {(Object.keys(gameMeta) as GameId[]).map((id, i) => {
        const total = games[id].length;
        return (
          <Link key={id} href={`/games/${id}`} className={`card${i === 0 ? ' special' : ''}`} style={{ color: 'inherit' }}>
            <div className="row">
              <span className="h2">{gameMeta[id].title}</span>
              <Icon name="chevron" size={20} color="#B99AA5" />
            </div>
            <span className="muted">{gameMeta[id].tagline}</span>
            <div style={{ display: 'flex', gap: 16 }} className="small">
              <span>Ви: {mine[id] ?? 0}/{total}</span>
              {partner && <span className="muted">{partner.name}: {theirs[id] ?? 0}/{total}</span>}
            </div>
          </Link>
        );
      })}
      <Link href="/question" className="card" style={{ color: 'inherit' }}>
        <div className="row"><span className="h2">Питання дня</span><Icon name="chevron" size={20} color="#B99AA5" /></div>
        <span className="muted">Нове питання щодня. Відповіді відкриваються, коли відповіли обоє.</span>
      </Link>
    </main>
  );
}
