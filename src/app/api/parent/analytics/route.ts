import { getFirestoreDb, TUTOR_SESSIONS_COLLECTION } from '@/lib/firebase-admin';
import { verifyAuthorizedSession, sessionReplacedResponse } from '@/lib/auth-check';
import { getFamilyStudentsForDisplay } from '@/lib/families';
import { DEFAULT_FAMILY_ID } from '@/lib/types';

export const runtime = 'nodejs';

function belongsToFamily(docFamilyId: unknown, targetFamilyId: string): boolean {
  if (targetFamilyId === DEFAULT_FAMILY_ID) {
    return !docFamilyId || docFamilyId === DEFAULT_FAMILY_ID;
  }
  return docFamilyId === targetFamilyId;
}

export async function GET(req: Request) {
  const { user, replaced } = await verifyAuthorizedSession(req);
  if (replaced) return sessionReplacedResponse();
  if (!user || (!user.isParent && !user.isAdmin)) {
    return new Response(
      JSON.stringify({ error: 'Accesso riservato ai genitori autorizzati.' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const targetFamilyId = user.isAdmin ? DEFAULT_FAMILY_ID : user.familyId;
    const db = getFirestoreDb();

    const [students, snapshot] = await Promise.all([
      getFamilyStudentsForDisplay(targetFamilyId),
      targetFamilyId === DEFAULT_FAMILY_ID
        ? db.collection(TUTOR_SESSIONS_COLLECTION).get()
        : db.collection(TUTOR_SESSIONS_COLLECTION).where('familyId', '==', targetFamilyId).get(),
    ]);

    const byStudent: Record<
      string,
      {
        studentId: string;
        studentName: string;
        avatar: string;
        grade: string;
        schoolLevel: string;
        totalSessions: number;
        totalMessages: number;
        subjects: Record<string, number>;
      }
    > = {};

    for (const s of students) {
      byStudent[s.id] = {
        studentId: s.id,
        studentName: s.name,
        avatar: s.avatar,
        grade: s.grade,
        schoolLevel: s.schoolLevel,
        totalSessions: 0,
        totalMessages: 0,
        subjects: {},
      };
    }

    const allSessions: Array<{
      id: string;
      studentId: string;
      studentName: string;
      subject: string;
      title: string;
      updatedAt: string;
      createdAt: string;
      messageCount: number;
    }> = [];

    snapshot.docs.forEach((doc) => {
      const data = doc.data();
      if (!belongsToFamily(data.familyId, targetFamilyId)) return;

      const sid = String(data.studentId || 'unknown');
      const sName = data.studentName || byStudent[sid]?.studentName || sid;
      const msgCount = Array.isArray(data.messages) ? data.messages.length : 0;
      const subj = data.subject || 'matematica';

      if (!byStudent[sid]) {
        byStudent[sid] = {
          studentId: sid,
          studentName: sName,
          avatar: '🎓',
          grade: '',
          schoolLevel: 'media',
          totalSessions: 0,
          totalMessages: 0,
          subjects: {},
        };
      }

      byStudent[sid].totalSessions += 1;
      byStudent[sid].totalMessages += msgCount;
      byStudent[sid].subjects[subj] = (byStudent[sid].subjects[subj] || 0) + 1;

      allSessions.push({
        id: doc.id,
        studentId: sid,
        studentName: sName,
        subject: subj,
        title: data.title || 'Sessione di studio',
        updatedAt: data.updatedAt,
        createdAt: data.createdAt,
        messageCount: msgCount,
      });
    });

    allSessions.sort((a, b) => {
      const tA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      const tB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      return tB - tA;
    });

    const stats = {
      students,
      byStudent,
      // Campi legacy per retrocompatibilità
      alessio: byStudent['alessio'] || { totalSessions: 0, totalMessages: 0, subjects: {} },
      mattia: byStudent['mattia'] || { totalSessions: 0, totalMessages: 0, subjects: {} },
      allSessions,
    };

    return new Response(JSON.stringify({ stats }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error: unknown) {
    console.error('Error computing analytics:', error);
    return new Response(JSON.stringify({ error: 'Errore nel calcolo delle statistiche' }), { status: 500 });
  }
}
