import { getFirestoreDb, TUTOR_SESSIONS_COLLECTION } from '@/lib/firebase-admin';
import { DEFAULT_FAMILY_ID, StudentId, SubjectId } from '@/lib/types';
import { NextRequest } from 'next/server';
import { verifyAuthorizedSession, sessionReplacedResponse } from '@/lib/auth-check';

export const runtime = 'nodejs';

function belongsToFamily(docFamilyId: unknown, targetFamilyId: string): boolean {
  if (targetFamilyId === DEFAULT_FAMILY_ID) {
    return !docFamilyId || docFamilyId === DEFAULT_FAMILY_ID;
  }
  return docFamilyId === targetFamilyId;
}

export async function GET(req: NextRequest) {
  const { user, replaced } = await verifyAuthorizedSession(req);
  if (replaced) return sessionReplacedResponse();
  if (!user) {
    return new Response(JSON.stringify({ error: 'Non autorizzato' }), { status: 401 });
  }

  try {
    const requestedStudentId = req.nextUrl.searchParams.get('studentId') as StudentId | null;
    const db = getFirestoreDb();

    // Uno studente può vedere SOLO le proprie sessioni
    const effectiveStudentId = user.isStudent ? user.studentId : requestedStudentId;

    let query: FirebaseFirestore.Query = db.collection(TUTOR_SESSIONS_COLLECTION);
    if (effectiveStudentId) {
      query = query.where('studentId', '==', effectiveStudentId);
    } else if (!user.isAdmin && user.familyId !== DEFAULT_FAMILY_ID) {
      query = query.where('familyId', '==', user.familyId);
    }

    const snapshot = await query.get();

    const sessions = snapshot.docs
      .filter((doc) => {
        if (user.isAdmin) return true;
        const data = doc.data();
        if (!belongsToFamily(data.familyId, user.familyId)) return false;
        if (user.isStudent && data.studentId !== user.studentId) return false;
        return true;
      })
      .map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          familyId: data.familyId || DEFAULT_FAMILY_ID,
          studentId: data.studentId,
          studentName: data.studentName,
          subject: data.subject,
          title: data.title || 'Conversazione con Socrate',
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
          messageCount: Array.isArray(data.messages) ? data.messages.length : 0,
        };
      })
      .sort((a, b) => {
        const timeA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const timeB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        return timeB - timeA;
      })
      .slice(0, 50);

    return new Response(JSON.stringify({ sessions }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error: unknown) {
    console.error('Error fetching sessions:', error);
    return new Response(JSON.stringify({ sessions: [] }), { status: 200 });
  }
}

export async function POST(req: Request) {
  const { user, replaced } = await verifyAuthorizedSession(req);
  if (replaced) return sessionReplacedResponse();
  if (!user) {
    return new Response(JSON.stringify({ error: 'Non autorizzato' }), { status: 401 });
  }

  try {
    const body = await req.json();
    const { id, studentId, studentName, subject, title, messages } = body as {
      id?: string;
      studentId: StudentId;
      studentName: string;
      subject: SubjectId;
      title?: string;
      messages: Array<{ role?: string; content?: string; [key: string]: any }>;
    };

    const effectiveStudentId = user.isStudent ? user.studentId! : studentId;
    const effectiveStudentName = user.isStudent ? user.name : studentName || effectiveStudentId;

    const db = getFirestoreDb();
    const now = new Date().toISOString();
    const sessionId = id || `session-${Date.now()}-${Math.random().toString(36).substring(7)}`;

    const sessionRef = db.collection(TUTOR_SESSIONS_COLLECTION).doc(sessionId);

    // Se sta aggiornando una sessione esistente, verifica che appartenga alla stessa famiglia
    if (id) {
      const existingSnap = await sessionRef.get();
      if (existingSnap.exists && !user.isAdmin) {
        const existingData = existingSnap.data();
        if (!belongsToFamily(existingData?.familyId, user.familyId)) {
          return new Response(JSON.stringify({ error: 'Accesso negato alla sessione.' }), { status: 403 });
        }
      }
    }

    // Derive a meaningful title if not provided
    let derivedTitle = title;
    if (!derivedTitle && Array.isArray(messages) && messages.length > 0) {
      const firstUserMsg = messages.find((m) => m?.role === 'user');
      if (firstUserMsg && firstUserMsg.content) {
        derivedTitle = firstUserMsg.content.slice(0, 45) + (firstUserMsg.content.length > 45 ? '...' : '');
      }
    }

    const sessionData: Record<string, any> = {
      familyId: user.familyId,
      studentId: effectiveStudentId,
      studentName: effectiveStudentName,
      subject: subject || 'matematica',
      title: derivedTitle || 'Conversazione con Socrate',
      messages: messages || [],
      updatedAt: now,
    };
    if (!id) {
      sessionData.createdAt = now;
    }

    // Protezione limite 1MB di Firebase Firestore per documento
    try {
      const estimatedSize = JSON.stringify(sessionData).length;
      if (estimatedSize > 750000) {
        sessionData.messages = (messages || []).map((m: any) => {
          const hasAttachments = m.imageUrl || (m.imageUrls && m.imageUrls.length > 0);
          if (hasAttachments) {
            return {
              ...m,
              imageUrl: undefined,
              imageUrls: undefined,
              hasAttachments: true,
              attachmentCount: m.imageUrls?.length || (m.imageUrl ? 1 : 0),
              fileNames: m.fileNames,
            };
          }
          return m;
        });
      }
    } catch {
      // Ignora errori di calcolo dimensione
    }

    await sessionRef.set(sessionData, { merge: true });

    return new Response(JSON.stringify({ success: true, id: sessionId }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error: unknown) {
    console.error('Error saving session:', error);
    const msg = error instanceof Error ? error.message : 'Errore nel salvataggio della sessione';
    return new Response(JSON.stringify({ error: msg }), { status: 500 });
  }
}
