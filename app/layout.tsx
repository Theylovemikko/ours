import type { Metadata, Viewport } from 'next';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import './globals.css';
import { AppProvider } from '@/lib/app-state';
import { RegisterSW } from '@/components/RegisterSW';

export const metadata: Metadata = {
  title: 'OURS',
  description: 'Приватний простір для двох.',
  appleWebApp: { capable: true, title: 'OURS', statusBarStyle: 'black-translucent' },
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  themeColor: '#080D1C',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk">
      <body>
        <AppProvider>{children}</AppProvider>
        <RegisterSW />
      </body>
    </html>
  );
}
