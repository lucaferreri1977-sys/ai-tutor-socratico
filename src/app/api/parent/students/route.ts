import { NextRequest } from 'next/server';
import { getFirestoreDb, TUTOR_FAMILIES_COLLECTION } from '@/lib/firebase-admin';
import { verifyAuthorizedSession, sessionReplacedResponse } from '@/lib/auth-check';
import { getFamilyById } from '@/lib/families';
import { HighSchoolTrackId, SchoolLevel, buildStudentProfileFromRecord } from '@/lib/types';

export const runtime = 'nodejs';

// Permette al genitore di personalizzare le materie (e l'indirizzo) dei propri figli
export async function PATCH(req: NextRequest) {
  const { user, replaced } = await verifyAuthorizedSession(req);
  if (replaced) return sessionReplacedResponse();
  if (!user || !user.isParent) {
    return new Response(JSON.stringify({ error: 'Accesso riservato ai genitori.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await req.json()) as {
      studentId?: string;
      subjects?: string[];
      schoolLevel?: SchoolLevel;
      highSchoolTrack?: HighSchoolTrackId;
      gradeLabel?: string;
    };

    if (!body.studentId || !Array.isArray(body.subjects) || body.subjects.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Seleziona almeno una materia per lo studente.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const family = await getFamilyById(user.familyId);
    if (!family) {
      return new Response(JSON.stringify({ error: 'Famiglia non trovata.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const idx = (family.students || []).findIndex((s) => s.id === body.studentId);
    if (idx === -1) {
      return new Response(JSON.stringify({ error: 'Studente non trovato in questa famiglia.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const cleanedSubjects = Array.from(
      new Set(body.subjects.map((s) => s.trim()).filter(Boolean))
    );

    const prev = family.students[idx];
    const nextLevel: SchoolLevel =
      body.schoolLevel === 'superiore' || body.schoolLevel === 'media'
        ? body.schoolLevel
        : prev.schoolLevel;

    family.students[idx] = {
      ...prev,
      schoolLevel: nextLevel,
      highSchoolTrack: nextLevel === 'superiore' ? body.highSchoolTrack || prev.highSchoolTrack : undefined,
      gradeLabel: typeof body.gradeLabel === 'string' && body.gradeLabel.trim() ? body.gradeLabel.trim() : prev.gradeLabel,
      subjects: cleanedSubjects,
    };
    family.updatedAt = new Date().toISOString();

    const db = getFirestoreDb();
    await db.collection(TUTOR_FAMILIES_COLLECTION).doc(family.id).set(family);

    return new Response(
      JSON.stringify({
        success: true,
        students: family.students.map(buildStudentProfileFromRecord),
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Parent PATCH student subjects error:', error);
    return new Response(JSON.stringify({ error: 'Errore nel salvataggio delle materie.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
