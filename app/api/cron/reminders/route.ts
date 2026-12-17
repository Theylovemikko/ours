import { NextResponse } from 'next/server';
import { anonClient } from '@/lib/supabase-server';
import { sendPush } from '@/lib/push-server';

type Row = { endpoint: string; p256dh: string; auth: string; title: string; starts_at: string; kind: string };

const kindText: Record<string, string> = {
  meeting: 'Завтра зустріч',
  anniversary: 'Завтра ваша річниця',
  birthday: 'Завтра день народження',
  date: 'Завтра побачення',
  other: 'Завтра подія',
};

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const db = anonClient();
  const { data, error } = await db.rpc('due_reminders', { p_secret: secret });
  if (error) return NextResponse.json({ error: 'query_failed' }, { status: 500 });
  let sent = 0;
  for (const r of (data ?? []) as Row[]) {
    sent += await sendPush(
      [r],
      { title: kindText[r.kind] ?? 'OURS', body: r.kind === 'anniversary' ? 'Ще один рік разом.' : r.title, url: '/calendar', tag: `remind-${r.kind}` },
      async (endpoint) => { await db.rpc('drop_push_by_secret', { p_secret: secret, p_endpoint: endpoint }); }
    );
  }
  return NextResponse.json({ ok: true, sent });
}
