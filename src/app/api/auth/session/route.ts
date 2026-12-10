import { verifyAuthorizedSession, sessionReplacedResponse } from '@/lib/auth-check';
import { getFamilyById } from '@/lib/families';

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

  let subjects: string[] | undefined;
  let schoolLevel: 'media' | 'superiore' | undefined;
  let gradeLabel: string | undefined;

  // Se è uno studente, restituisce le materie aggiornate dal profilo Firestore (così le modifiche del genitore appaiono subito)
  if (user.isStudent && user.studentId) {
    try {
      const fam = await getFamilyById(user.familyId);
      const stu = fam?.students?.find((s) => s.id === user.studentId);
      if (stu) {
        subjects = stu.subjects;
        schoolLevel = stu.schoolLevel;
        gradeLabel = stu.gradeLabel;
      }
    } catch {
      // ignore non-critical sync error
    }
  }

  return new Response(
    JSON.stringify({
      valid: true,
      userId: user.userId,
      role: user.role,
      subjects,
      schoolLevel,
      gradeLabel,
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }
  );
}
