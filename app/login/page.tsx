'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, friendlyError } from '@/lib/supabase';
import { useApp, destination } from '@/lib/app-state';

function normalizeNick(value: string): string {
  return value.trim().toLowerCase().replace(/^@/, '');
}

export default function LoginPage() {
  const app = useApp();
  const router = useRouter();
  const [nick, setNick] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (app.ready && app.session) router.replace(destination(app) ?? '/');
  }, [app, router]);

  async function enter(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const n = normalizeNick(nick);
    if (!/^[a-z0-9_.]{3,20}$/.test(n)) {
      setError('Нік: 3–20 символів — латинські літери, цифри, «_» або «.»');
      return;
    }
    setBusy(true);
    const db = supabase();
    const { data: email, error: e1 } = await db.rpc('ensure_nick_user', { p_nick: n });
    if (e1 || !email) { setBusy(false); setError(friendlyError(e1?.message)); return; }
    const { error: e2 } = await db.auth.signInWithPassword({ email: email as string, password: `ours-nick:${n}` });
    setBusy(false);
    if (e2) setError(friendlyError(e2.message));
  }

  return (
    <main className="screen plain" style={{ justifyContent: 'space-between' }}>
      <div className="glow" aria-hidden="true" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: '14vh' }}>
        <span className="label">Приватний простір для двох</span>
        <h1 className="serif" style={{ margin: 0, fontSize: 72, letterSpacing: '0.04em', lineHeight: 1 }}>OURS</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 320 }}>Відстань — це лише кілометри. Тут ви завжди поруч.</p>
      </div>

      <form onSubmit={enter} className="card" noValidate>
        <label className="field">
          <span>Ваш нік</span>
          <input className="input" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username"
            placeholder="наприклад, marko_love" maxLength={21} value={nick} onChange={(e) => setNick(e.target.value)} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn wine block" disabled={busy}>{busy ? 'Входимо…' : 'Увійти'}</button>
        <p className="muted small" style={{ margin: 0 }}>Новий нік створює акаунт, наявний — відкриває ваші дані. Пароль не потрібен.</p>
      </form>
    </main>
  );
}
