import { getFirestoreDb, TUTOR_SESSIONS_COLLECTION } from './firebase-admin';
import { getFamilyById } from './families';
import { DEFAULT_FAMILY_ID, resolveStudentSubscription } from './types';

export type StudyDocKind = 'summary' | 'mindmap' | 'infographic';

export const TRIAL_DOC_LIMITS: Record<StudyDocKind, number> = {
  summary: 5,
  mindmap: 5,
  infographic: 5,
};

export interface FamilyDocUsage {
  summaries: number;
  mindMaps: number;
  infographics: number;
}

export function detectRequestedDocType(userText: string): StudyDocKind | null {
  const txt = String(userText || '');
  if (!txt.trim()) return null;
  if (/\b(mappa\s+mentale|mappa\s+concettuale)\b/i.test(txt)) {
    return 'mindmap';
  }
  if (/\b(infografica|scheda\s+visiva)\b/i.test(txt)) {
    return 'infographic';
  }
  if (/\b(riassunt\w*|sintes\w*|riassumi\w*|dispens\w*)\b/i.test(txt)) {
    return 'summary';
  }
  return null;
}

export function countSessionDocs(messages: unknown[]): FamilyDocUsage {
  let summaries = 0;
  let mindMaps = 0;
  let infographics = 0;

  if (!Array.isArray(messages)) {
    return { summaries, mindMaps, infographics };
  }

  let hasDocInChat = false;
  let lastUserText = '';

  for (const raw of messages) {
    if (!raw || typeof raw !== 'object') continue;
    const m = raw as {
      role?: string;
      content?: unknown;
      imageUrl?: unknown;
      imageUrls?: unknown;
      hasAttachments?: unknown;
    };
    const content = typeof m.content === 'string' ? m.content : '';
    if (m.role === 'user') {
      lastUserText = content;
      if (m.imageUrl || (Array.isArray(m.imageUrls) && m.imageUrls.length > 0) || m.hasAttachments) {
        hasDocInChat = true;
      }
    } else if (m.role === 'assistant' && content.trim()) {
      const isMindMap =
        content.includes('```mindmap') ||
        /\b(mappa\s+mentale|mappa\s+concettuale)\b/i.test(lastUserText);
      const isInfographic =
        content.includes('```infographic') ||
        /\b(infografica|scheda\s+visiva)\b/i.test(lastUserText);
      const askedForSummary = /\b(riassunt\w*|sintes\w*|schem\w*|riassumi\w*|dispens\w*)\b/i.test(
        lastUserText
      );
      const hasSummaryMarker =
        /copertura verificata|verifica di copertura|sintesi didattica|dispensa completa/i.test(content);

      if (isMindMap) {
        mindMaps += 1;
      } else if (isInfographic) {
        infographics += 1;
      } else if (
        hasSummaryMarker ||
        (hasDocInChat && askedForSummary) ||
        (askedForSummary && content.length > 600)
      ) {
        summaries += 1;
      }
    }
  }

  return { summaries, mindMaps, infographics };
}

export async function getStudentDocUsage(
  familyId: string,
  studentId?: string
): Promise<FamilyDocUsage> {
  const db = getFirestoreDb();
  const snap =
    familyId === DEFAULT_FAMILY_ID
      ? await db.collection(TUTOR_SESSIONS_COLLECTION).select('familyId', 'studentId', 'messages').get()
      : await db
          .collection(TUTOR_SESSIONS_COLLECTION)
          .where('familyId', '==', familyId)
          .select('studentId', 'messages')
          .get();

  let summaries = 0;
  let mindMaps = 0;
  let infographics = 0;

  snap.docs.forEach((doc) => {
    const data = doc.data();
    if (familyId === DEFAULT_FAMILY_ID && data.familyId && data.familyId !== DEFAULT_FAMILY_ID) {
      return;
    }
    if (studentId && data.studentId !== studentId) {
      return;
    }
    const counts = countSessionDocs(data.messages);
    summaries += counts.summaries;
    mindMaps += counts.mindMaps;
    infographics += counts.infographics;
  });

  return { summaries, mindMaps, infographics };
}

export async function checkFamilyTrialDocLimit(
  familyId: string,
  requestedType: StudyDocKind,
  studentId?: string
): Promise<{
  allowed: boolean;
  used?: number;
  limit?: number;
  message?: string;
}> {
  if (!familyId || familyId === DEFAULT_FAMILY_ID) {
    return { allowed: true };
  }

  const family = await getFamilyById(familyId);
  if (!family) {
    return { allowed: true };
  }

  const student = studentId
    ? (family.students || []).find((s) => s.id === studentId)
    : undefined;
  const effectivePlan = student
    ? resolveStudentSubscription(family, student).plan
    : family.plan;

  if (effectivePlan !== 'trial') {
    return { allowed: true };
  }

  const usage = await getStudentDocUsage(familyId, student?.id);
  const limit = TRIAL_DOC_LIMITS[requestedType];
  const used =
    requestedType === 'summary'
      ? usage.summaries
      : requestedType === 'mindmap'
      ? usage.mindMaps
      : usage.infographics;

  if (used >= limit) {
    const labelMap: Record<StudyDocKind, string> = {
      summary: 'Riassunti PDF',
      mindmap: 'Mappe Mentali',
      infographic: 'Infografiche illustrate',
    };
    return {
      allowed: false,
      used,
      limit,
      message: `Hai già generato tutti i ${limit} ${labelMap[requestedType]} inclusi nella prova gratuita di 7 giorni. Puoi continuare a chattare con Socrate e fare verifiche, oppure chiedere a mamma o papà di attivare il piano completo (senza limiti) dall'Area Genitori!`,
    };
  }

  return { allowed: true, used, limit };
}
