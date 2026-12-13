import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function localTtsDevPlugin(): Plugin {
  return {
    name: 'local-tts-dev-proxy',
    configureServer(server) {
      server.middlewares.use('/api/tts', async (req, res) => {
        try {
          const parsed = new URL(req.url || '/', 'http://localhost');
          const text = (parsed.searchParams.get('q') || '').trim().slice(0, 200);
          const langParam = (parsed.searchParams.get('lang') || 'km').toLowerCase();
          const lang = langParam === 'en' ? 'en' : 'km';

          if (!text) {
            res.statusCode = 400;
            res.end('Missing q parameter');
            return;
          }

          const upstreamUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(
            lang
          )}&client=tw-ob&q=${encodeURIComponent(text)}`;

          const upstream = await fetch(upstreamUrl, {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
              Referer: 'https://translate.google.com/',
            },
          });

          if (!upstream.ok) {
            res.statusCode = 502;
            res.end('Upstream TTS unavailable');
            return;
          }

          const buf = Buffer.from(await upstream.arrayBuffer());
          res.statusCode = 200;
          res.setHeader('Content-Type', 'audio/mpeg');
          res.setHeader('Cache-Control', 'public, max-age=86400');
          res.end(buf);
        } catch {
          res.statusCode = 502;
          res.end('Failed to synthesize speech');
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localTtsDevPlugin()],
  server: {
    port: 5173,
    host: true,
  },
});
