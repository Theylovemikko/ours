'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, friendlyError } from '@/lib/supabase';
import { useApp, destination } from '@/lib/app-state';

export default function LoginPage() {
  const app = useApp();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (app.ready && app.session) router.replace(destination(app) ?? '/');
  }, [app, router]);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const value = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(value)) { setError('Введіть правильну пошту.'); return; }
    setBusy(true);
    const { error } = await supabase().auth.signInWithOtp({ email: value, options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) { setError(friendlyError(error.message)); return; }
    setEmail(value);
    setStep('code');
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const token = code.replace(/\D/g, '');
    if (token.length < 6) { setError('Код має 6 цифр.'); return; }
    setBusy(true);
    const { error } = await supabase().auth.verifyOtp({ email, token, type: 'email' });
    setBusy(false);
    if (error) setError(friendlyError(error.message));
  }

  return (
    <main className="screen plain" style={{ justifyContent: 'space-between' }}>
      <div className="glow" aria-hidden="true" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: '14vh' }}>
        <span className="label">Приватний простір для двох</span>
        <h1 className="serif" style={{ margin: 0, fontSize: 72, letterSpacing: '0.04em', lineHeight: 1 }}>OURS</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 320 }}>Відстань — це лише кілометри. Тут ви завжди поруч.</p>
      </div>

      {step === 'email' ? (
        <form onSubmit={sendCode} className="card" noValidate>
          <label className="field">
            <span>Ваша пошта</span>
            <input className="input" type="email" inputMode="email" autoComplete="email" placeholder="name@gmail.com"
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn wine block" disabled={busy}>{busy ? 'Надсилаємо…' : 'Отримати код'}</button>
          <p className="muted small" style={{ margin: 0 }}>Ми надішлемо 6-значний код. Паролі не потрібні.</p>
          <button type="button" className="btn ghost block" onClick={() => {
            const value = email.trim().toLowerCase();
            if (!/^\S+@\S+\.\S+$/.test(value)) { setError('Спершу введіть пошту.'); return; }
            setEmail(value); setError(''); setStep('code');
          }}>У мене вже є код</button>
        </form>
      ) : (
        <form onSubmit={verify} className="card" noValidate>
          <label className="field">
            <span>Код із листа на {email}</span>
            <input className="input" inputMode="numeric" autoComplete="one-time-code" placeholder="000000" maxLength={10}
              style={{ fontSize: 24, letterSpacing: '0.3em', textAlign: 'center' }}
              value={code} onChange={(e) => setCode(e.target.value)} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn wine block" disabled={busy}>{busy ? 'Перевіряємо…' : 'Увійти'}</button>
          <button type="button" className="btn ghost block" onClick={() => { setStep('email'); setCode(''); setError(''); }}>
            Інша пошта
          </button>
          <p className="muted small" style={{ margin: 0 }}>Лист не прийшов? Перевірте «Спам» або спробуйте ще раз за хвилину.</p>
        </form>
      )}
    </main>
  );
}
