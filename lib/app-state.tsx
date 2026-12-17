'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, type Couple, type Profile } from './supabase';

type AppState = {
  ready: boolean;
  session: Session | null;
  me: Profile | null;
  couple: Couple | null;
  partner: Profile | null;
  refresh: () => Promise<void>;
};

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<Profile | null>(null);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [partner, setPartner] = useState<Profile | null>(null);

  const load = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) {
      setMe(null); setCouple(null); setPartner(null); setReady(true);
      return;
    }
    const db = supabase();
    const uid = s.user.id;
    const [{ data: profiles }, { data: couples }] = await Promise.all([
      db.from('profiles').select('id,name,city,lat,lon,tz'),
      db.from('couples').select('id,created_at,started_on,photo_path,invite_code').limit(1),
    ]);
    const list = (profiles ?? []) as Profile[];
    setMe(list.find((p) => p.id === uid) ?? null);
    setPartner(list.find((p) => p.id !== uid) ?? null);
    setCouple(((couples ?? [])[0] as Couple) ?? null);
    setReady(true);
  }, []);

  useEffect(() => {
    const db = supabase();
    db.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = db.auth.onAuthStateChange((event, s) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') load(s);
      else setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const refresh = useCallback(async () => {
    const { data } = await supabase().auth.getSession();
    await load(data.session);
  }, [load]);

  const value = useMemo(
    () => ({ ready, session, me, couple, partner, refresh }),
    [ready, session, me, couple, partner, refresh]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside AppProvider');
  return v;
}

/** Where a user belongs right now. */
export function destination(s: AppState): '/login' | '/onboarding' | null {
  if (!s.session) return '/login';
  if (!s.me?.name || !s.me?.city || !s.couple) return '/onboarding';
  return null;
}
