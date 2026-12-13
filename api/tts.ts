// Vercel Serverless Function (Node.js runtime, Web API Request/Response)
// Serves natural Khmer (km) and English (en) TTS audio for AI speaking guidance

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const text = (url.searchParams.get('q') || '').trim();
  const langParam = (url.searchParams.get('lang') || 'km').toLowerCase();
  const lang = langParam === 'en' ? 'en' : 'km';

  if (!text) {
    return new Response('Missing q parameter', { status: 400 });
  }

  // Keep TTS requests concise and safe
  const safeText = text.slice(0, 200);
  const upstreamUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(
    lang
  )}&client=tw-ob&q=${encodeURIComponent(safeText)}`;

  try {
    const upstream = await fetch(upstreamUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Referer: 'https://translate.google.com/',
      },
    });

    if (!upstream.ok) {
      return new Response('Upstream TTS unavailable', { status: 502 });
    }

    const audioBuffer = await upstream.arrayBuffer();
    return new Response(audioBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
      },
    });
  } catch {
    return new Response('Failed to synthesize speech', { status: 502 });
  }
}
