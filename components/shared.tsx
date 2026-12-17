'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/lib/app-state';
import { enablePush, pushStatus, type PushStatus } from '@/lib/push-client';
import { Icon } from './Icon';

const urlCache = new Map<string, { url: string; at: number }>();

/** Signed URL for a private photo, cached for 50 minutes. */
export function usePhotoUrl(path: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(() => (path ? urlCache.get(path)?.url ?? null : null));
  useEffect(() => {
    if (!path) { setUrl(null); return; }
    const hit = urlCache.get(path);
    if (hit && Date.now() - hit.at < 50 * 60_000) { setUrl(hit.url); return; }
    let alive = true;
    supabase().storage.from('moments').createSignedUrl(path, 3600).then(({ data }) => {
      if (!alive || !data) return;
      urlCache.set(path, { url: data.signedUrl, at: Date.now() });
      setUrl(data.signedUrl);
    });
    return () => { alive = false; };
  }, [path]);
  return url;
}

export function InviteCard() {
  const { couple } = useApp();
  const [copied, setCopied] = useState(false);
  if (!couple) return null;
  const text = `Приєднуйся до нашого простору в OURS. Код: ${couple.invite_code}\n${typeof location !== 'undefined' ? location.origin : ''}`;
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: 'OURS', text });
      else { await navigator.clipboard.writeText(text); setCopied(true); }
    } catch { /* cancelled */ }
  }
  return (
    <section className="card special" aria-label="Запросити партнера">
      <span className="label">Запросіть свою половинку</span>
      <p className="muted" style={{ margin: 0 }}>Партнер встановлює OURS, обирає «У мене є код» і вводить:</p>
      <span className="serif" style={{ fontSize: 44, letterSpacing: '0.2em' }}>{couple.invite_code}</span>
      <button className="btn wine block" onClick={share}>
        <Icon name="share" size={20} />{copied ? 'Скопійовано' : 'Надіслати код'}
      </button>
    </section>
  );
}

export function PushCard({ compact = false }: { compact?: boolean }) {
  const { session } = useApp();
  const [status, setStatus] = useState<PushStatus | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { pushStatus().then(setStatus).catch(() => setStatus('unsupported')); }, []);
  if (!status || status === 'on' || (compact && status === 'unsupported')) return null;

  if (status === 'install-first') {
    return (
      <section className="card" aria-label="Встановити OURS">
        <span className="label">Щоб отримувати дотики</span>
        <p style={{ margin: 0 }}>Додайте OURS на початковий екран: у Safari натисніть <strong>Поділитися</strong>, потім <strong>«На початковий екран»</strong>. Відкрийте OURS з іконки й увімкніть сповіщення.</p>
      </section>
    );
  }
  if (status === 'denied') {
    return (
      <section className="card" aria-label="Сповіщення вимкнені">
        <span className="label">Сповіщення вимкнені</span>
        <p className="muted" style={{ margin: 0 }}>Увімкніть їх для OURS у Параметрах телефона → Сповіщення. Дотики партнера все одно з’являтимуться тут.</p>
      </section>
    );
  }
  if (status === 'unsupported') {
    return (
      <section className="card"><p className="muted" style={{ margin: 0 }}>Цей браузер не підтримує сповіщення. Дотики партнера з’являтимуться тут.</p></section>
    );
  }
  return (
    <section className="card" aria-label="Увімкнути сповіщення">
      <div className="row">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontWeight: 600 }}>Увімкніть сповіщення</span>
          <span className="muted small">Щоб відчувати дотики партнера одразу.</span>
        </div>
        <button className="btn wine sm" disabled={busy} onClick={async () => {
          if (!session) return;
          setBusy(true);
          setStatus(await enablePush(session.user.id).catch(() => 'off' as PushStatus));
          setBusy(false);
        }}>Увімкнути</button>
      </div>
    </section>
  );
}

export function PageHeader({ label, title, right }: { label?: string; title: string; right?: React.ReactNode }) {
  return (
    <header className="row" style={{ padding: '4px 4px 8px', alignItems: 'flex-end' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        {label && <span className="small muted">{label}</span>}
        <h1 className="h1">{title}</h1>
      </div>
      {right}
    </header>
  );
}
