// Semplice rate-limiter in memoria per proteggere endpoint pubblici da spam e bot

interface Bucket {
  count: number;
  resetAt: number;
}

const stores = new Map<string, Map<string, Bucket>>();

export function getRequestClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

export function checkPublicRateLimit(
  req: Request,
  bucketName: string,
  maxRequests: number,
  windowMs = 10 * 60 * 1000
): { allowed: boolean; retryAfterSec: number } {
  let store = stores.get(bucketName);
  if (!store) {
    store = new Map<string, Bucket>();
    stores.set(bucketName, store);
  }

  const now = Date.now();
  const key = getRequestClientIp(req);
  const entry = store.get(key);

  if (!entry || now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    if (store.size > 2000) {
      for (const [k, v] of store.entries()) {
        if (now > v.resetAt) store.delete(k);
      }
    }
    return { allowed: true, retryAfterSec: 0 };
  }

  if (entry.count >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function rateLimitExceededResponse(retryAfterSec: number): Response {
  return new Response(
    JSON.stringify({
      error: 'Troppe richieste inviate in pochi minuti. Attendi qualche istante e riprova.',
    }),
    {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'Retry-After': String(retryAfterSec),
      },
    }
  );
}
