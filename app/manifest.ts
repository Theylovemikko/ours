import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'OURS',
    short_name: 'OURS',
    description: 'Приватний простір для двох.',
    start_url: '/',
    display: 'standalone',
    background_color: '#080D1C',
    theme_color: '#080D1C',
    lang: 'uk',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
