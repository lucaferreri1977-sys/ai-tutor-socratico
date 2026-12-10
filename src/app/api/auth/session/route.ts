import { verifyAuthorizedSession, sessionReplacedResponse } from '@/lib/auth-check';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const { user, replaced } = await verifyAuthorizedSession(req);
  if (replaced) {
    return sessionReplacedResponse();
  }
  if (!user) {
    return new Response(JSON.stringify({ valid: false, error: 'Non autenticato' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return new Response(JSON.stringify({ valid: true, userId: user.userId, role: user.role }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}
