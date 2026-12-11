import { getFirestoreDb, TUTOR_SESSIONS_COLLECTION } from '@/lib/firebase-admin';
import { verifyAuthorizedSession, sessionReplacedResponse } from '@/lib/auth-check';
import { getFamilyById, getFamilyStudentsForDisplay } from '@/lib/families';
import { countSessionDocs, TRIAL_DOC_LIMITS } from '@/lib/trial-limits';
import { buildPayPalTrackedUrl } from '@/lib/billing-email';
import { DEFAULT_FAMILY_ID, resolveStudentSubscription } from '@/lib/types';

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

    const [family, students, snapshot] = await Promise.all([
      getFamilyById(targetFamilyId),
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
        totalSummaries: number;
        totalInfographics: number;
        totalMindMaps: number;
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
        totalSummaries: 0,
        totalInfographics: 0,
        totalMindMaps: 0,
        subjects: {},
      };
    }

    let familySummaries = 0;
    let familyInfographics = 0;
    let familyMindMaps = 0;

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
          totalSummaries: 0,
          totalInfographics: 0,
          totalMindMaps: 0,
          subjects: {},
        };
      }

      const docCounts = countSessionDocs(data.messages);

      byStudent[sid].totalSessions += 1;
      byStudent[sid].totalMessages += msgCount;
      byStudent[sid].totalSummaries += docCounts.summaries;
      byStudent[sid].totalInfographics += docCounts.infographics;
      byStudent[sid].totalMindMaps += docCounts.mindMaps;
      byStudent[sid].subjects[subj] = (byStudent[sid].subjects[subj] || 0) + 1;

      familySummaries += docCounts.summaries;
      familyInfographics += docCounts.infographics;
      familyMindMaps += docCounts.mindMaps;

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

    const studentSubscriptions: Record<
      string,
      {
        plan: 'trial' | 'active' | 'founder';
        status: 'active' | 'suspended';
        expiresAt: string | null;
        daysLeft: number | null;
        isExpired: boolean;
        paypalUrl: string;
        usage: {
          summaries: number;
          infographics: number;
          mindMaps: number;
        };
        trialLimits: typeof TRIAL_DOC_LIMITS;
      }
    > = {};

    if (family) {
      for (const s of family.students || []) {
        const sub = resolveStudentSubscription(family, s);
        const expMs = sub.expiresAt ? new Date(sub.expiresAt).getTime() : null;
        const isExpired = expMs !== null && !Number.isNaN(expMs) && Date.now() > expMs;
        const daysLeft =
          expMs !== null && !Number.isNaN(expMs)
            ? Math.max(0, Math.ceil((expMs - Date.now()) / (24 * 60 * 60 * 1000)))
            : null;
        studentSubscriptions[s.id] = {
          plan: sub.plan,
          status: sub.status,
          expiresAt: sub.expiresAt,
          daysLeft,
          isExpired,
          paypalUrl: buildPayPalTrackedUrl(family.id, s.id, s.name),
          usage: {
            summaries: byStudent[s.id]?.totalSummaries || 0,
            infographics: byStudent[s.id]?.totalInfographics || 0,
            mindMaps: byStudent[s.id]?.totalMindMaps || 0,
          },
          trialLimits: TRIAL_DOC_LIMITS,
        };
      }
    }

    const stats = {
      students,
      byStudent,
      studentSubscriptions,
      familyPlan: family
        ? {
            familyName: family.name,
            familyEmail: family.email || '',
            plan: family.plan,
            status: family.status,
            expiresAt: family.expiresAt,
            paypalUrl: buildPayPalTrackedUrl(family.id),
            newChildPaypalUrl: buildPayPalTrackedUrl(family.id, 'new-child', 'Nuovo profilo studente'),
            canCreateFreeTrialChild: !family.trialUsed && (family.students || []).length === 0,
            trialLimits: TRIAL_DOC_LIMITS,
            usage: {
              summaries: familySummaries,
              infographics: familyInfographics,
              mindMaps: familyMindMaps,
            },
          }
        : null,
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
