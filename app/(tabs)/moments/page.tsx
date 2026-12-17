'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, friendlyError } from '@/lib/supabase';
import { useApp } from '@/lib/app-state';
import { Icon } from '@/components/Icon';
import { compressPhoto } from '@/lib/photo';
import { useToast } from '@/components/Toast';
import { PageHeader, usePhotoUrl } from '@/components/shared';

type Moment = { id: string; author: string; path: string; caption: string; taken_on: string };

export default function MomentsPage() {
  const { couple, session, partner } = useApp();
  const uid = session!.user.id;
  const [items, setItems] = useState<Moment[]>([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<Moment | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const load = useCallback(async () => {
    const { data } = await supabase().from('moments').select('id,author,path,caption,taken_on').order('taken_on', { ascending: false }).order('created_at', { ascending: false });
    setItems((data ?? []) as Moment[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function onFiles(files: FileList | null) {
    if (!files?.length || !couple) return;
    setBusy(true);
    let failed = 0;
    for (const file of Array.from(files).slice(0, 10)) {
      try {
        const blob = await compressPhoto(file);
        const path = `${couple.id}/${crypto.randomUUID()}.jpg`;
        const up = await supabase().storage.from('moments').upload(path, blob, { contentType: 'image/jpeg' });
        if (up.error) throw up.error;
        const taken = file.lastModified ? new Date(file.lastModified).toISOString().slice(0, 10) : undefined;
        const ins = await supabase().from('moments').insert({ couple_id: couple.id, author: uid, path, ...(taken ? { taken_on: taken } : {}) });
        if (ins.error) throw ins.error;
      } catch {
        failed += 1;
      }
    }
    setBusy(false);
    if (input.current) input.current.value = '';
    if (failed) toast.show(failed === 1 ? 'Одне фото не вдалося додати. Спробуйте JPEG або PNG.' : `Не вдалося додати фото: ${failed}`);
    load();
  }

  const groups = items.reduce<Record<string, Moment[]>>((acc, m) => {
    const key = new Intl.DateTimeFormat('uk-UA', { month: 'long', year: 'numeric' }).format(new Date(m.taken_on));
    (acc[key] ??= []).push(m);
    return acc;
  }, {});

  return (
    <main className="screen">
      <div className="glow" aria-hidden="true" />
      {toast.node}
      <PageHeader label="Ваша історія" title="Моменти" right={
        <button className="iconbtn" aria-label="Додати фото" onClick={() => input.current?.click()} disabled={busy}><Icon name="plus" size={22} /></button>
      } />
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
      {busy && <div className="card flat"><span className="muted">Додаємо фото…</span></div>}

      {items.length === 0 && !busy ? (
        <section className="card special">
          <span className="h2">Тут житимуть ваші спогади</span>
          <span className="muted">Фото з побачень, зустрічей і звичайних днів. Бачите їх лише ви{partner ? ` і ${partner.name}` : ' удвох'}.</span>
          <button className="btn wine block" onClick={() => input.current?.click()}><Icon name="camera" size={20} />Додати перше фото</button>
        </section>
      ) : (
        Object.entries(groups).map(([month, list]) => (
          <section key={month} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span className="label" style={{ padding: '0 4px' }}>{month}</span>
            <div className="grid2">
              {list.map((m) => <Tile key={m.id} m={m} onOpen={() => setOpen(m)} />)}
            </div>
          </section>
        ))
      )}

      {open && <MomentSheet m={open} mine={open.author === uid} onClose={() => setOpen(null)} onChanged={() => { setOpen(null); load(); }} />}
    </main>
  );
}

function Tile({ m, onOpen }: { m: Moment; onOpen: () => void }) {
  const url = usePhotoUrl(m.path);
  return (
    <button onClick={onOpen} aria-label={m.caption || 'Відкрити фото'} style={{ position: 'relative', aspectRatio: '3 / 4', borderRadius: 20, overflow: 'hidden', border: '1px solid var(--line)', background: 'var(--surface)', padding: 0 }}>
      {url && <img src={url} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
      {m.caption && (
        <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '24px 12px 10px', textAlign: 'left', fontSize: 13, background: 'linear-gradient(180deg, rgba(8,13,28,0), rgba(8,13,28,0.85))' }}>{m.caption}</span>
      )}
    </button>
  );
}

function MomentSheet({ m, mine, onClose, onChanged }: { m: Moment; mine: boolean; onClose: () => void; onChanged: () => void }) {
  const url = usePhotoUrl(m.path);
  const [caption, setCaption] = useState(m.caption);
  const [date, setDate] = useState(m.taken_on);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);

  async function save() {
    const { error } = await supabase().from('moments').update({ caption: caption.slice(0, 300), taken_on: date }).eq('id', m.id);
    if (error) setError(friendlyError(error.message)); else onChanged();
  }
  async function remove() {
    await supabase().storage.from('moments').remove([m.path]);
    const { error } = await supabase().from('moments').delete().eq('id', m.id);
    if (error) setError(friendlyError(error.message)); else onChanged();
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Момент" onClick={(e) => e.stopPropagation()}>
        <div className="row"><span className="label">Момент</span><button className="iconbtn" aria-label="Закрити" onClick={onClose}><Icon name="close" size={20} /></button></div>
        {url && <img src={url} alt={caption || 'Фото'} style={{ width: '100%', borderRadius: 20, maxHeight: '50dvh', objectFit: 'contain', background: '#000' }} />}
        <label className="field"><span>Підпис</span><input className="input" maxLength={300} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Що це був за день?" /></label>
        <label className="field"><span>Дата</span><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn wine block" onClick={save}>Зберегти</button>
        {mine && (confirm ? (
          <button className="btn danger block" onClick={remove}>Так, видалити назавжди</button>
        ) : (
          <button className="btn danger block" onClick={() => setConfirm(true)}><Icon name="trash" size={18} />Видалити фото</button>
        ))}
      </div>
    </div>
  );
}
