
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const isPwa = mode === 'web';
  const base = isPwa ? '/rowan-vales-web/' : './';

  return {
    base,

    plugins: [
      react(),

      ...(isPwa
        ? [
            VitePWA({
              registerType: 'autoUpdate',
              manifest: {
                name: 'Vale para bastidores | Rowan',
                short_name: 'Vale Rowan',
                description: 'Gestión de vales para bastidores Rowan Networks.',
                theme_color: '#ffffff',
                background_color: '#ffffff',
                display: 'standalone',
                start_url: base,
                scope: base,
                icons: [
                  {
                    src: `${base}pwa-192x192.png`,
                    sizes: '192x192',
                    type: 'image/png'
                  },
                  {
                    src: `${base}pwa-512x512.png`,
                    sizes: '512x512',
                    type: 'image/png'
                  },
                  {
                    src: `${base}apple-touch-icon.png`,
                    sizes: '180x180',
                    type: 'image/png'
                  }
                ]
              }
            })
          ]
        : []),

      {
        name: 'csp',
        apply: 'build',
        transformIndexHtml: () => [
          {
            tag: 'meta',
            injectTo: 'head-prepend',
            attrs: {
              'http-equiv': 'Content-Security-Policy',
              content:
                "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; frame-src blob:; object-src 'self' blob:"
            }
          }
        ]
      }
    ],

    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true
    }
  };
});
