import { UserRole } from '@/lib/types';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const { role, username, password, pin } = (await req.json()) as {
      role?: UserRole;
      username?: string;
      password?: string;
      pin?: string;
    };

    const providedPassword = (password || pin || '').trim();
    const normalizedUser = (username || '').trim().toLowerCase();

    const expectedAlessio = (process.env.PASSWORD_ALESSIO || 'Alessio07!').trim();
    const expectedMattia = (process.env.PASSWORD_MATTIA || 'Mattia06!').trim();
    const expectedParent = (process.env.PARENT_PIN || '1488').trim();

    let resolvedRole: UserRole | undefined = role;
    if (!resolvedRole && normalizedUser) {
      if (normalizedUser === 'alessio') {
        resolvedRole = 'alessio';
      } else if (normalizedUser === 'mattia') {
        resolvedRole = 'mattia';
      } else if (['genitori', 'genitore', 'parent', 'admin', 'luca'].includes(normalizedUser)) {
        resolvedRole = 'parent';
      } else {
        // Non rivelare mai se uno username esiste o no
        return new Response(
          JSON.stringify({ success: false, error: 'Credenziali non valide. Controlla i dati inseriti.' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    // Support direct role verification (messaggio generico per non esporre nomi)
    if (resolvedRole === 'alessio') {
      if (providedPassword !== expectedAlessio) {
        return new Response(
          JSON.stringify({ success: false, error: 'Credenziali non valide. Controlla i dati inseriti.' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          success: true,
          user: { role: 'alessio', name: 'Alessio', avatar: '👦', token: `token-alessio-${Date.now()}` },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (resolvedRole === 'mattia') {
      if (providedPassword !== expectedMattia) {
        return new Response(
          JSON.stringify({ success: false, error: 'Credenziali non valide. Controlla i dati inseriti.' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          success: true,
          user: { role: 'mattia', name: 'Mattia', avatar: '🧒', token: `token-mattia-${Date.now()}` },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (resolvedRole === 'parent') {
      if (providedPassword !== expectedParent) {
        return new Response(
          JSON.stringify({ success: false, error: 'Credenziali non valide. Controlla i dati inseriti.' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          success: true,
          user: { role: 'parent', name: 'Genitori', avatar: '👨‍👩‍👦', token: `token-parent-${Date.now()}` },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Auto-detect by password if role not explicitly given
    if (providedPassword === expectedAlessio) {
      return new Response(
        JSON.stringify({
          success: true,
          user: { role: 'alessio', name: 'Alessio', avatar: '👦', token: `token-alessio-${Date.now()}` },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (providedPassword === expectedMattia) {
      return new Response(
        JSON.stringify({
          success: true,
          user: { role: 'mattia', name: 'Mattia', avatar: '🧒', token: `token-mattia-${Date.now()}` },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (providedPassword === expectedParent) {
      return new Response(
        JSON.stringify({
          success: true,
          user: { role: 'parent', name: 'Genitori', avatar: '👨‍👩‍👦', token: `token-parent-${Date.now()}` },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: false, error: 'Credenziali non valide.' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: 'Errore durante la verifica.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
