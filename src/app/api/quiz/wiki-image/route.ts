import { verifyAuthorizedSession, sessionReplacedResponse } from '@/lib/auth-check';

export const runtime = 'nodejs';

const WIKI_USER_AGENT = 'SocrateTutor/1.0 (https://www.socratetutor.it; educational quiz support)';
const imageCache = new Map<string, { url: string | null; expiresAt: number }>();
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 ora

function isSafeWikimediaImageUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname !== 'upload.wikimedia.org') return false;
    // Evita piccole icone SVG o simboli generici
    const lower = parsed.pathname.toLowerCase();
    if (lower.endsWith('.svg') || lower.includes('commons-logo') || lower.includes('flag_of_')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function fetchSummaryThumbnail(pageTitle: string): Promise<string | null> {
  const cleanTitle = pageTitle.trim().replace(/\s+/g, '_');
  if (!cleanTitle) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(
      `https://it.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanTitle)}`,
      {
        headers: {
          'User-Agent': WIKI_USER_AGENT,
          Accept: 'application/json',
        },
        signal: controller.signal,
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      type?: string;
      thumbnail?: { source?: string; width?: number; height?: number };
    };
    if (data.type === 'disambiguation') return null;
    const src = data.thumbnail?.source;
    const width = Number(data.thumbnail?.width || 0);
    if (!isSafeWikimediaImageUrl(src) || (width > 0 && width < 140)) {
      return null;
    }
    // Richiede una risoluzione nitida (max ~640px) se è un URL thumb standard di Wikimedia
    const upscaled = src.replace(/\/(\d{2,3})px-/, '/640px-');
    return isSafeWikimediaImageUrl(upscaled) ? upscaled : src;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function searchItalianWikipediaTitle(query: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const url = `https://it.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      query
    )}&srlimit=1&format=json&utf8=1`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': WIKI_USER_AGENT,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      query?: { search?: Array<{ title?: string }> };
    };
    return data.query?.search?.[0]?.title?.trim() || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(req: Request) {
  const { user, replaced } = await verifyAuthorizedSession(req);
  if (replaced) return sessionReplacedResponse();
  if (!user) {
    return new Response(JSON.stringify({ ok: false, error: 'Non autorizzato' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { searchParams } = new URL(req.url);
  const rawQuery = (searchParams.get('q') || '').trim().slice(0, 120);
  if (!rawQuery || rawQuery.length < 2) {
    return new Response(JSON.stringify({ ok: false }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const cacheKey = rawQuery.toLowerCase();
  const cached = imageCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return new Response(
      JSON.stringify(
        cached.url
          ? { ok: true, imageUrl: cached.url, attribution: 'Fonte: Wikimedia Commons / Wikipedia' }
          : { ok: false }
      ),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=3600' },
      }
    );
  }

  // 1. Lookup diretto sulla pagina Wikipedia italiana
  let imageUrl = await fetchSummaryThumbnail(rawQuery);

  // 2. Fallback: ricerca del titolo canonico su Wikipedia Italia
  if (!imageUrl) {
    const resolvedTitle = await searchItalianWikipediaTitle(rawQuery);
    if (resolvedTitle && resolvedTitle.toLowerCase() !== cacheKey) {
      imageUrl = await fetchSummaryThumbnail(resolvedTitle);
    }
  }

  imageCache.set(cacheKey, { url: imageUrl, expiresAt: Date.now() + CACHE_TTL_MS });
  if (imageCache.size > 500) {
    const now = Date.now();
    for (const [k, v] of imageCache.entries()) {
      if (now > v.expiresAt) imageCache.delete(k);
    }
  }

  return new Response(
    JSON.stringify(
      imageUrl
        ? { ok: true, imageUrl, attribution: 'Fonte: Wikimedia Commons / Wikipedia' }
        : { ok: false }
    ),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=3600' },
    }
  );
}
