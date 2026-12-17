'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, friendlyError } from '@/lib/supabase';
import { useApp, destination } from '@/lib/app-state';
import { CityPicker } from '@/components/CityPicker';
import type { Place } from '@/lib/places';

export default function Onboarding() {
  const app = useApp();
  const router = useRouter();
  const [name, setName] = useState('');
  const [place, setPlace] = useState<Place | null>(null);
  const [mode, setMode] = useState<'choose' | 'create' | 'join'>('choose');
  const [started, setStarted] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!app.ready) return;
    const d = destination(app);
    if (d === '/login') router.replace('/login');
    else if (d === null) router.replace('/');
    if (app.me?.name) setName((n) => n || app.me!.name);
  }, [app, router]);

  if (!app.ready || !app.session) return null;
  const needProfile = !app.me?.name || !app.me?.city;

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!name.trim()) { setError('Як вас звати?'); return; }
    if (!place) { setError('Оберіть місто зі списку.'); return; }
    setBusy(true);
    const { error } = await supabase().from('profiles').update({
      name: name.trim().slice(0, 40), city: place.name, lat: place.lat, lon: place.lon, tz: place.tz,
    }).eq('id', app.session!.user.id);
    setBusy(false);
    if (error) { setError(friendlyError(error.message)); return; }
    await app.refresh();
  }

  async function createCouple(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!started) { setError('Вкажіть дату, коли ви разом.'); return; }
    if (new Date(started) > new Date()) { setError('Дата не може бути в майбутньому.'); return; }
    setBusy(true);
    const { error } = await supabase().rpc('create_couple', { p_started_on: started });
    setBusy(false);
    if (error) { setError(friendlyError(error.message)); return; }
    await app.refresh();
  }

  async function joinCouple(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (code.trim().length < 6) { setError('Код має 6 символів.'); return; }
    setBusy(true);
    const { error } = await supabase().rpc('join_couple', { p_code: code });
    setBusy(false);
    if (error) { setError(friendlyError(error.message)); return; }
    await app.refresh();
  }

  return (
    <main className="screen plain">
      <div className="glow" aria-hidden="true" />
      <div style={{ marginTop: '8vh', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span className="label">{needProfile ? 'Крок 1 з 2' : 'Крок 2 з 2'}</span>
        <h1 className="h1">{needProfile ? 'Знайомство' : 'Ваша пара'}</h1>
        <p className="muted" style={{ margin: 0 }}>
          {needProfile
            ? 'Місто потрібне, щоб показувати партнеру ваш час, погоду й відстань між вами.'
            : 'Створіть простір для вас двох або приєднайтеся за кодом від партнера.'}
        </p>
      </div>

      {needProfile ? (
        <form className="card" onSubmit={saveProfile} noValidate>
          <label className="field">
            <span>Ваше ім’я</span>
            <input className="input" autoComplete="given-name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <CityPicker value={app.me?.city ?? ''} onPick={setPlace} />
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn wine block" disabled={busy}>Далі</button>
        </form>
      ) : mode === 'choose' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <button className="card special" style={{ textAlign: 'left', color: 'inherit' }} onClick={() => setMode('create')}>
            <span className="h2">Створити пару</span>
            <span className="muted">Отримаєте код-запрошення для партнера.</span>
          </button>
          <button className="card" style={{ textAlign: 'left', color: 'inherit' }} onClick={() => setMode('join')}>
            <span className="h2">У мене є код</span>
            <span className="muted">Партнер уже створив пару й надіслав вам код.</span>
          </button>
        </div>
      ) : mode === 'create' ? (
        <form className="card" onSubmit={createCouple} noValidate>
          <label className="field">
            <span>Коли ви почали стосунки?</span>
            <input className="input" type="date" value={started} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setStarted(e.target.value)} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn wine block" disabled={busy}>Створити</button>
          <button type="button" className="btn ghost block" onClick={() => { setMode('choose'); setError(''); }}>Назад</button>
        </form>
      ) : (
        <form className="card" onSubmit={joinCouple} noValidate>
          <label className="field">
            <span>Код від партнера</span>
            <input className="input" autoCapitalize="characters" autoComplete="off" maxLength={8} placeholder="ABC123"
              style={{ fontSize: 24, letterSpacing: '0.3em', textAlign: 'center', textTransform: 'uppercase' }}
              value={code} onChange={(e) => setCode(e.target.value)} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn wine block" disabled={busy}>Приєднатися</button>
          <button type="button" className="btn ghost block" onClick={() => { setMode('choose'); setError(''); }}>Назад</button>
        </form>
      )}
    </main>
  );
}
