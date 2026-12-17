'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/lib/app-state';
import { daysTogether, countdownParts, localTime, coupleDayIndex, pad2, type Countdown } from '@/lib/time';
import { haversineKm } from '@/lib/geo';
import { getWeather } from '@/lib/places';
import { moods, nudgeCopy, greeting, timeAgo, dayIn, plural, type NudgeKind } from '@/lib/copy';
import { dailyQuestions } from '@/content/daily-questions';
import { Icon } from '@/components/Icon';
import { useToast, haptic } from '@/components/Toast';
import { InviteCard, PushCard, usePhotoUrl } from '@/components/shared';

type Nudge = { id: number; from_user: string; kind: NudgeKind; created_at: string };
type Meeting = { title: string; starts_at: string; place: string };

export default function Home() {
  const { me, partner, couple, session } = useApp();
  const uid = session!.user.id;
  const [now, setNow] = useState(() => new Date());
  const [weather, setWeather] = useState<{ temp: number; label: string } | null>(null);
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [myMood, setMyMood] = useState<string | null>(null);
  const [partnerMood, setPartnerMood] = useState<string | null>(null);
  const [last, setLast] = useState<Nudge | null>(null);
  const [hugs, setHugs] = useState(0);
  const [daily, setDaily] = useState<{ mine: boolean; theirs: boolean }>({ mine: false, theirs: false });
  const [popped, setPopped] = useState<NudgeKind | null>(null);
  const toast = useToast();
  const showToast = toast.show;
  const photo = usePhotoUrl(couple?.photo_path);

  const dayIndex = couple ? coupleDayIndex(couple.created_at, now) : 0;
  const myDay = dayIn(me?.tz, now);
  const partnerDay = dayIn(partner?.tz, now);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (partner?.lat != null && partner?.lon != null) getWeather(partner.lat, partner.lon).then(setWeather);
  }, [partner?.lat, partner?.lon]);

  const load = useCallback(async () => {
    if (!couple) return;
    const db = supabase();
    const [ev, md, nd, hc, mine, theirs] = await Promise.all([
      db.from('events').select('title,starts_at,place').eq('kind', 'meeting').gt('starts_at', new Date().toISOString()).order('starts_at').limit(1),
      db.from('moods').select('user_id,day,mood').in('day', [myDay, partnerDay]),
      partner ? db.from('nudges').select('id,from_user,kind,created_at').eq('from_user', partner.id).order('created_at', { ascending: false }).limit(1) : Promise.resolve({ data: [] }),
      partner ? db.from('nudges').select('id', { count: 'exact', head: true }).eq('kind', 'hug') : Promise.resolve({ count: 0 }),
      db.from('daily_answers').select('day_index').eq('user_id', uid).eq('day_index', dayIndex),
      db.rpc('partner_answered_daily', { p_day: dayIndex }),
    ]);
    setMeeting(((ev.data ?? [])[0] as Meeting) ?? null);
    const rows = (md.data ?? []) as Array<{ user_id: string; day: string; mood: string }>;
    setMyMood(rows.find((r) => r.user_id === uid && r.day === myDay)?.mood ?? null);
    setPartnerMood(rows.find((r) => r.user_id !== uid && r.day === partnerDay)?.mood ?? null);
    setLast(((nd.data ?? [])[0] as Nudge) ?? null);
    setHugs(('count' in hc ? hc.count : 0) ?? 0);
    setDaily({ mine: (mine.data ?? []).length > 0, theirs: !!theirs.data });
  }, [couple, partner, uid, myDay, partnerDay, dayIndex]);

  useEffect(() => { load(); }, [load]);

  // live touches and moods from the partner
  useEffect(() => {
    if (!couple || !partner) return;
    const db = supabase();
    const ch = db
      .channel(`couple-${couple.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'nudges', filter: `couple_id=eq.${couple.id}` }, (p) => {
        const n = p.new as Nudge;
        if (n.from_user !== uid) { showToast(nudgeCopy[n.kind].got(partner.name)); haptic(30); }
        load();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'moods', filter: `couple_id=eq.${couple.id}` }, () => load())
      .subscribe();
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => { db.removeChannel(ch); window.removeEventListener('focus', onFocus); };
  }, [couple, partner, uid, load, showToast]);

  const countdown: Countdown | null = useMemo(
    () => (meeting ? countdownParts(new Date(meeting.starts_at), now) : null),
    [meeting, now]
  );

  if (!couple || !me) return null;
  const days = couple.started_on ? daysTogether(couple.started_on, now) : 0;
  const km = partner?.lat != null && me.lat != null ? haversineKm({ lat: me.lat, lon: me.lon! }, { lat: partner.lat, lon: partner.lon! }) : null;
  const partnerName = partner?.name ?? '';

  async function sendNudge(kind: NudgeKind) {
    if (!partner) return;
    haptic(15);
    setPopped(kind);
    setTimeout(() => setPopped(null), 500);
    const { data } = await supabase().auth.getSession();
    const res = await fetch('/api/nudge', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token}` },
      body: JSON.stringify({ kind }),
    }).catch(() => null);
    if (res?.ok) toast.show(nudgeCopy[kind].sent(partnerName));
    else toast.show('Не вдалося надіслати. Перевірте інтернет.');
  }

  async function pickMood(id: string) {
    haptic(8);
    setMyMood(id);
    await supabase().from('moods').upsert({ couple_id: couple!.id, user_id: uid, day: myDay, mood: id, updated_at: new Date().toISOString() });
  }

  const question = dailyQuestions[dayIndex % dailyQuestions.length];
  const partnerMoodText = moods.find((m) => m.id === partnerMood)?.about;
  const dateLabel = new Intl.DateTimeFormat('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' }).format(now);

  return (
    <main className="screen">
      <div className="glow" aria-hidden="true" />
      {toast.node}

      <header className="row" style={{ padding: '4px 4px 8px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span className="small muted">{dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1)}</span>
          <h1 className="h1">{greeting(now)}, {me.name}</h1>
        </div>
      </header>

      <section className="photo-hero" aria-label="Ваша пара">
        {photo ? <img src={photo} alt="Фото пари" /> : (
          <Link href="/profile" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 8, paddingBottom: 120 }}>
            <Icon name="camera" size={28} color="#B99AA5" />
            <span className="small">Додати фото пари</span>
          </Link>
        )}
        <div className="shade" aria-hidden="true" />
        <div className="over">
          <span className="label">Разом</span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span className="serif" style={{ fontSize: 76, lineHeight: 0.9 }}>{days}</span>
            <span style={{ fontSize: 17 }}>{plural(days, 'день', 'дні', 'днів')}</span>
          </div>
          <span className="serif" style={{ fontStyle: 'italic', fontSize: 24 }}>
            {me.name}{partner ? ` & ${partner.name}` : ''}
          </span>
        </div>
      </section>

      {!partner ? (
        <InviteCard />
      ) : (
        <>
          <div className="grid3">
            <div className="stat"><span className="k">Відстань</span><span className="v">{km != null ? km.toLocaleString('uk-UA') : '—'}<small> км</small></span></div>
            <div className="stat"><span className="k">Час · {partner.name}</span><span className="v">{partner.tz ? localTime(partner.tz, now) : '—'}</span></div>
            <div className="stat"><span className="k">{partner.city || 'Погода'}</span><span className="v">{weather ? `${weather.temp}°` : '—'}<small> {weather?.label ?? ''}</small></span></div>
          </div>

          <Link href="/calendar" className="card special" style={{ color: 'inherit' }}>
            <div className="row">
              <span className="label">До зустрічі</span>
              {meeting && <span className="small">{[meeting.place, new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long' }).format(new Date(meeting.starts_at))].filter(Boolean).join(' · ')}</span>}
            </div>
            {countdown ? (
              <div style={{ display: 'flex', gap: 18, alignItems: 'flex-end' }}>
                {[[countdown.days, plural(countdown.days, 'день', 'дні', 'днів')], [pad2(countdown.hours), 'год'], [pad2(countdown.minutes), 'хв']].map(([v, l]) => (
                  <div key={String(l)} style={{ display: 'flex', flexDirection: 'column' }}>
                    <span className="serif" style={{ fontSize: 52, lineHeight: 1 }}>{v}</span>
                    <span className="small muted">{l}</span>
                  </div>
                ))}
              </div>
            ) : (
              <span className="serif" style={{ fontSize: 24 }}>Заплануйте наступну зустріч →</span>
            )}
          </Link>

          <div className="grid3">
            {(['miss', 'hug', 'think'] as NudgeKind[]).map((k) => (
              <button key={k} className={`nudge${k === 'hug' ? ' main' : ''}`} onClick={() => sendNudge(k)}>
                <Icon name={k === 'miss' ? 'heart' : k === 'hug' ? 'hug' : 'spark'} size={26} color={k === 'hug' ? '#E9E3E1' : '#B99AA5'} className={popped === k ? 'pop' : k === 'miss' ? 'beat' : undefined} />
                {nudgeCopy[k].button}
              </button>
            ))}
          </div>

          <section className="card" aria-label="Настрій">
            <div className="row">
              <span className="label">Настрій сьогодні</span>
              <span className="small">
                {partner.name}: {partnerMoodText ? <span className="serif" style={{ fontStyle: 'italic', fontSize: 17 }}>{partnerMoodText}</span> : <span className="muted">ще не обрано</span>}
              </span>
            </div>
            <div className="chips">
              {moods.map((m) => (
                <button key={m.id} className="chip" aria-pressed={myMood === m.id} onClick={() => pickMood(m.id)}>{m.label}</button>
              ))}
            </div>
          </section>

          <Link href="/question" className="card" style={{ color: 'inherit' }}>
            <span className="label">Питання дня</span>
            <p className="h2" style={{ margin: 0 }}>{question}</p>
            <div className="row">
              <span className="small muted">
                {daily.mine && daily.theirs ? 'Ви обоє відповіли — подивіться!' : daily.theirs ? `${partner.name} вже відповідає` : daily.mine ? `Чекаємо на ${partner.name}` : 'Відповідь відкриється, коли відповісте обоє'}
              </span>
              <span className="btn light sm">{daily.mine ? 'Відкрити' : 'Відповісти'}</span>
            </div>
          </Link>

          {last && (
            <div className="card flat" style={{ flexDirection: 'row', alignItems: 'center', padding: '16px 18px' }}>
              <div style={{ width: 40, height: 40, borderRadius: 20, background: '#300B1B', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon name={last.kind === 'hug' ? 'hug' : last.kind === 'miss' ? 'heart' : 'spark'} size={18} color="#B99AA5" />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span>{nudgeCopy[last.kind].got(partner.name)}</span>
                <span className="small muted">{timeAgo(last.created_at, now)} · обіймів разом: {hugs}</span>
              </div>
            </div>
          )}

          <PushCard compact />
        </>
      )}
    </main>
  );
}
