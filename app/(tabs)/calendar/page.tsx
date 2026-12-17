'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase, friendlyError } from '@/lib/supabase';
import { useApp } from '@/lib/app-state';
import { countdownParts } from '@/lib/time';
import { plural } from '@/lib/copy';
import { Icon } from '@/components/Icon';
import { PageHeader } from '@/components/shared';

type Kind = 'meeting' | 'anniversary' | 'birthday' | 'date' | 'other';
type Ev = { id: string; title: string; kind: Kind; starts_at: string; place: string; remind: boolean };

const kinds: Array<{ id: Kind; label: string }> = [
  { id: 'meeting', label: 'Зустріч' },
  { id: 'date', label: 'Онлайн-побачення' },
  { id: 'birthday', label: 'День народження' },
  { id: 'anniversary', label: 'Річниця' },
  { id: 'other', label: 'Інше' },
];
const kindLabel = (k: Kind) => kinds.find((x) => x.id === k)?.label ?? '';

function nextAnniversary(startedOn: string, now: Date): Date {
  const [y, m, d] = startedOn.split('-').map(Number);
  let next = new Date(now.getFullYear(), m - 1, d);
  if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) next = new Date(now.getFullYear() + 1, m - 1, d);
  void y;
  return next;
}

export default function CalendarPage() {
  const { couple, session } = useApp();
  const [events, setEvents] = useState<Ev[]>([]);
  const [edit, setEdit] = useState<Ev | 'new' | null>(null);
  const [showPast, setShowPast] = useState(false);
  const now = new Date();

  const load = useCallback(async () => {
    const { data } = await supabase().from('events').select('id,title,kind,starts_at,place,remind').order('starts_at');
    setEvents((data ?? []) as Ev[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  if (!couple) return null;
  const upcoming = events.filter((e) => new Date(e.starts_at) >= new Date(now.getTime() - 3 * 3600_000));
  const past = events.filter((e) => !upcoming.includes(e)).reverse();
  const anniv = couple.started_on ? nextAnniversary(couple.started_on, now) : null;
  const years = anniv && couple.started_on ? anniv.getFullYear() - Number(couple.started_on.slice(0, 4)) : 0;
  const nextMeeting = upcoming.find((e) => e.kind === 'meeting');
  const cd = nextMeeting ? countdownParts(new Date(nextMeeting.starts_at), now) : null;

  return (
    <main className="screen">
      <div className="glow" aria-hidden="true" />
      <PageHeader label="Ваші дати" title="Календар" right={
        <button className="iconbtn" aria-label="Додати подію" onClick={() => setEdit('new')}><Icon name="plus" size={22} /></button>
      } />

      <section className="card special">
        <span className="label">Наступна зустріч</span>
        {nextMeeting && cd ? (
          <>
            <span className="serif" style={{ fontSize: 44, lineHeight: 1 }}>{cd.days} {plural(cd.days, 'день', 'дні', 'днів')}</span>
            <span className="muted">{nextMeeting.title}{nextMeeting.place ? ` · ${nextMeeting.place}` : ''} · {fmt(nextMeeting.starts_at)}</span>
          </>
        ) : (
          <>
            <span className="serif" style={{ fontSize: 26 }}>Ще не запланована</span>
            <button className="btn wine block" onClick={() => setEdit({ id: '', title: 'Зустріч', kind: 'meeting', starts_at: '', place: '', remind: true })}>Запланувати зустріч</button>
          </>
        )}
      </section>

      {anniv && years > 0 && (
        <div className="card">
          <div className="row"><span className="label">Річниця</span><span className="small muted">{fmtDay(anniv)}</span></div>
          <span className="serif" style={{ fontSize: 22 }}>{years} {plural(years, 'рік', 'роки', 'років')} разом</span>
        </div>
      )}

      {upcoming.length > 0 && <span className="label" style={{ padding: '0 4px' }}>Попереду</span>}
      {upcoming.map((e) => <EventRow key={e.id} e={e} onOpen={() => setEdit(e)} />)}
      {upcoming.length === 0 && (
        <div className="card flat"><span className="muted">Додайте дні народження, побачення й важливі дати. За день до події OURS нагадає вам обом.</span></div>
      )}

      {past.length > 0 && (
        <>
          <button className="btn ghost" onClick={() => setShowPast((v) => !v)}>{showPast ? 'Сховати минулі' : `Минулі події (${past.length})`}</button>
          {showPast && past.map((e) => <EventRow key={e.id} e={e} onOpen={() => setEdit(e)} />)}
        </>
      )}

      {edit && <EventSheet ev={edit === 'new' ? null : edit} coupleId={couple.id} uid={session!.user.id} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </main>
  );
}

function fmt(iso: string) {
  return new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}
function fmtDay(d: Date) {
  return new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long' }).format(d);
}

function EventRow({ e, onOpen }: { e: Ev; onOpen: () => void }) {
  const d = new Date(e.starts_at);
  return (
    <button className="card" onClick={onOpen} style={{ flexDirection: 'row', alignItems: 'center', textAlign: 'left', color: 'inherit', padding: 16 }}>
      <div style={{ width: 56, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '6px 0', borderRadius: 16, background: e.kind === 'meeting' ? 'var(--wine)' : 'rgba(8,13,28,0.6)', border: '1px solid var(--line-2)' }}>
        <span className="serif" style={{ fontSize: 26, lineHeight: 1 }}>{d.getDate()}</span>
        <span className="small muted" style={{ color: e.kind === 'meeting' ? 'var(--white)' : undefined }}>{new Intl.DateTimeFormat('uk-UA', { month: 'short' }).format(d)}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ fontWeight: 600 }}>{e.title}</span>
        <span className="small muted">{kindLabel(e.kind)} · {new Intl.DateTimeFormat('uk-UA', { hour: '2-digit', minute: '2-digit' }).format(d)}{e.place ? ` · ${e.place}` : ''}</span>
      </div>
    </button>
  );
}

function toLocalInput(iso: string): { date: string; time: string } {
  if (!iso) return { date: '', time: '12:00' };
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, time: `${p(d.getHours())}:${p(d.getMinutes())}` };
}

function EventSheet({ ev, coupleId, uid, onClose, onSaved }: { ev: Ev | null; coupleId: string; uid: string; onClose: () => void; onSaved: () => void }) {
  const init = toLocalInput(ev?.starts_at ?? '');
  const [title, setTitle] = useState(ev?.title ?? '');
  const [kind, setKind] = useState<Kind>(ev?.kind ?? 'date');
  const [date, setDate] = useState(init.date);
  const [time, setTime] = useState(init.time);
  const [place, setPlace] = useState(ev?.place ?? '');
  const [remind, setRemind] = useState(ev?.remind ?? true);
  const [error, setError] = useState('');
  const existing = ev && ev.id;

  async function save() {
    setError('');
    if (!title.trim()) { setError('Як назвемо подію?'); return; }
    if (!date) { setError('Оберіть дату.'); return; }
    const starts = new Date(`${date}T${time || '12:00'}`);
    if (isNaN(starts.getTime())) { setError('Перевірте дату й час.'); return; }
    const row = { title: title.trim().slice(0, 80), kind, starts_at: starts.toISOString(), place: place.trim().slice(0, 80), remind };
    const db = supabase();
    const { error } = existing
      ? await db.from('events').update(row).eq('id', ev!.id)
      : await db.from('events').insert({ ...row, couple_id: coupleId, created_by: uid });
    if (error) setError(friendlyError(error.message)); else onSaved();
  }
  async function remove() {
    const { error } = await supabase().from('events').delete().eq('id', ev!.id);
    if (error) setError(friendlyError(error.message)); else onSaved();
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Подія" onClick={(e) => e.stopPropagation()}>
        <div className="row"><span className="h2">{existing ? 'Подія' : 'Нова подія'}</span><button className="iconbtn" aria-label="Закрити" onClick={onClose}><Icon name="close" size={20} /></button></div>
        <div className="chips" role="group" aria-label="Тип">
          {kinds.map((k) => <button key={k.id} className="chip" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</button>)}
        </div>
        <label className="field"><span>Назва</span><input className="input" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Напр. Вечеря по відеозв’язку" /></label>
        <div className="grid2">
          <label className="field"><span>Дата</span><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="field"><span>Час (ваш)</span><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        </div>
        <label className="field"><span>Місце</span><input className="input" maxLength={80} value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Необов’язково" /></label>
        <label className="row" style={{ minHeight: 44 }}>
          <span>Нагадати за день</span>
          <input type="checkbox" checked={remind} onChange={(e) => setRemind(e.target.checked)} style={{ width: 24, height: 24, accentColor: '#651C35' }} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn wine block" onClick={save}>Зберегти</button>
        {existing && <button className="btn danger block" onClick={remove}><Icon name="trash" size={18} />Видалити</button>}
      </div>
    </div>
  );
}
