'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useApp, destination } from '@/lib/app-state';
import { TabBar } from '@/components/TabBar';

export default function TabsLayout({ children }: { children: React.ReactNode }) {
  const app = useApp();
  const router = useRouter();
  const go = app.ready ? destination(app) : null;

  useEffect(() => {
    if (go) router.replace(go);
  }, [go, router]);

  if (!app.ready) {
    return (
      <main className="screen plain" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <span className="serif beat" style={{ fontSize: 40, letterSpacing: '0.06em' }}>OURS</span>
      </main>
    );
  }
  if (go) return null;
  return (
    <>
      {children}
      <TabBar />
    </>
  );
}
