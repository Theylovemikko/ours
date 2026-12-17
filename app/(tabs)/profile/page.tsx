'use client';
import { useEffect, useRef, useState } from 'react';
import { supabase, friendlyError } from '@/lib/supabase';
import { useApp } from '@/lib/app-state';
import { compressPhoto } from '@/lib/photo';
import { pushStatus, disablePush, type PushStatus } from '@/lib/push-client';
import { CityPicker } from '@/components/CityPicker';
import { Icon } from '@/components/Icon';
import { useToast } from '@/components/Toast';
import { InviteCard, PageHeader, PushCard, usePhotoUrl } from '@/components/shared';
import type { Place } from '@/lib/places';

export default function ProfilePage() {
  const app = useApp();
  const { me, couple, partner, session } = app;
  const [name, setName] = useState(me?.name ?? '');
  const [place, setPlace] = useState<Place | null>(null);
  const [started, setStarted] = useState(couple?.started_on ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [push, setPush] = useState<PushStatus | null>(null);
  const [leave, setLeave] = useState<0 | 1 | 2>(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const photo = usePhotoUrl(couple?.photo_path);
  const toast = useToast();

  useEffect(() => { pushStatus().then(setPush).catch(() => setPush('unsupported')); }, []);
  if (!me || !couple) return null;

  async function save() {
    setError('');
    if (!name.trim()) { setError('Ім’я не може бути порожнім.'); return; }
    setBusy(true);
    const db = supabase();
    const p = await db.from('profiles').update({
      name: name.trim().slice(0, 40),
      ...(place ? { city: place.name, lat: place.lat, lon: place.lon, tz: place.tz } : {}),
    }).eq('id', me!.id);
    const c = started && started !== couple!.started_on ? await db.from('couples').update({ started_on: started }).eq('id', couple!.id) : { error: null };
    setBusy(false);
    if (p.error || c.error) { setError(friendlyError((p.error ?? c.error)?.message)); return; }
    await app.refresh();
    toast.show('Збережено');
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const blob = await compressPhoto(file);
      const path = `${couple!.id}/couple-${crypto.randomUUID()}.jpg`;
      const up = await supabase().storage.from('moments').upload(path, blob, { contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      const old = couple!.photo_path;
      const { error } = await supabase().from('couples').update({ photo_path: path }).eq('id', couple!.id);
      if (error) throw error;
      if (old) await supabase().storage.from('moments').remove([old]);
      await app.refresh();
      toast.show('Фото пари оновлено');
    } catch {
      toast.show('Не вдалося додати фото. Спробуйте JPEG або PNG.');
    }
    setBusy(false);
  }

  async function unlink() {
    setBusy(true);
    const db = supabase();
    // remove every photo of this couple, page by page
    for (;;) {
      const { data } = await db.storage.from('moments').list(couple!.id, { limit: 100 });
      if (!data?.length) break;
      const { error } = await db.storage.from('moments').remove(data.map((f) => `${couple!.id}/${f.name}`));
      if (error) break;
    }
    const { error } = await db.rpc('leave_couple');
    setBusy(false);
    if (error) { setError(friendlyError(error.message)); return; }
    await app.refresh();
  }

  return (
    <main className="screen">
      <div className="glow" aria-hidden="true" />
      {toast.node}
      <PageHeader label="Налаштування" title="Профіль" />

      <section className="card">
        <span className="label">Фото пари</span>
        <button onClick={() => fileRef.current?.click()} disabled={busy} aria-label="Змінити фото пари"
          style={{ height: 200, borderRadius: 20, overflow: 'hidden', border: '1px solid var(--line-2)', background: 'var(--navy)', padding: 0, position: 'relative' }}>
          {photo ? <img src={photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (
            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}><Icon name="camera" size={28} color="#B99AA5" /><span className="small">Обрати фото</span></span>
          )}
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
      </section>

      <section className="card">
        <span className="label">Про вас</span>
        <label className="field"><span>Ім’я</span><input className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <CityPicker value={me.city} onPick={setPlace} />
        <label className="field"><span>Ми разом з</span><input className="input" type="date" value={started} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setStarted(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn wine block" onClick={save} disabled={busy}>Зберегти</button>
      </section>

      {!partner && <InviteCard />}
      {partner && (
        <div className="card flat">
          <span className="label">Ваша пара</span>
          <span>{me.name} & {partner.name} · {partner.city}</span>
        </div>
      )}

      <PushCard />
      {push === 'on' && (
        <section className="card">
          <div className="row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span style={{ fontWeight: 600 }}>Сповіщення увімкнені</span><span className="small muted">На цьому пристрої</span></div>
            <button className="btn ghost sm" onClick={async () => { await disablePush(); setPush('off'); toast.show('Сповіщення вимкнено'); }}>Вимкнути</button>
          </div>
        </section>
      )}

      <section className="card">
        <span className="label">Обліковий запис</span>
        <span className="small muted">Ваш нік: @{session?.user.email?.split('@')[0]}</span>
        <button className="btn ghost block" onClick={() => supabase().auth.signOut()}><Icon name="logout" size={18} />Вийти</button>
        {leave === 0 && <button className="btn danger block" onClick={() => setLeave(1)}>Роз’єднати пару</button>}
        {leave >= 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p className="error" style={{ margin: 0 }}>Буде видалено назавжди: усі фото, відповіді, події, настрої та дотики вашої пари — для вас обох. Скасувати це неможливо.</p>
            <button className="btn danger block" disabled={busy} onClick={() => (leave === 1 ? setLeave(2) : unlink())}>{leave === 1 ? 'Я розумію, продовжити' : 'Видалити все й роз’єднати'}</button>
            <button className="btn ghost block" onClick={() => setLeave(0)}>Скасувати</button>
          </div>
        )}
      </section>
      <p className="small muted" style={{ textAlign: 'center', margin: 0 }}>OURS · версія 1</p>
    </main>
  );
}
