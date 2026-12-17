import { NextResponse } from 'next/server';
import { bearer, userClient } from '@/lib/supabase-server';
import { sendPush, type Target } from '@/lib/push-server';
import { nudgeCopy, type NudgeKind } from '@/lib/copy';

const kinds: NudgeKind[] = ['miss', 'hug', 'think'];

export async function POST(req: Request) {
  const token = bearer(req);
  if (!token) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const kind = body.kind as NudgeKind;
  if (!kinds.includes(kind)) return NextResponse.json({ error: 'bad_kind' }, { status: 400 });

  const db = userClient(token);
  const { data: auth } = await db.auth.getUser(token);
  const uid = auth.user?.id;
  if (!uid) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data: coupleId } = await db.rpc('my_couple_id');
  if (!coupleId) return NextResponse.json({ error: 'no_couple' }, { status: 409 });

  const { error } = await db.from('nudges').insert({ couple_id: coupleId, from_user: uid, kind });
  if (error) return NextResponse.json({ error: 'insert_failed' }, { status: 500 });

  const [{ data: me }, { data: targets }] = await Promise.all([
    db.from('profiles').select('name').eq('id', uid).single(),
    db.rpc('partner_push_targets'),
  ]);
  const sent = await sendPush(
    (targets ?? []) as Target[],
    { title: 'OURS', body: nudgeCopy[kind].push(me?.name || 'Ваша половинка'), url: '/', tag: `nudge-${kind}` },
    async (endpoint) => { await db.rpc('drop_couple_push', { p_endpoint: endpoint }); }
  );
  return NextResponse.json({ ok: true, pushed: sent });
}
