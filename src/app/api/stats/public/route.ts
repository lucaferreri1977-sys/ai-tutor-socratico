import {
  getFirestoreDb,
  TUTOR_SESSIONS_COLLECTION,
  TUTOR_QUIZZES_COLLECTION,
} from '@/lib/firebase-admin';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const db = getFirestoreDb();
    const [sessionsSnap, quizzesSnap] = await Promise.all([
      db.collection(TUTOR_SESSIONS_COLLECTION).select('messages').get(),
      db.collection(TUTOR_QUIZZES_COLLECTION).select('studentId').get(),
    ]);

    let totalMessages = 0;
    let totalSummaries = 0;
    let totalInfographics = 0;
    let totalMindMaps = 0;

    sessionsSnap.docs.forEach((doc) => {
      const data = doc.data();
      const msgs = Array.isArray(data.messages) ? data.messages : [];
      totalMessages += msgs.length;

      let hasDocInChat = false;
      let lastUserText = '';

      for (const m of msgs) {
        if (!m || typeof m !== 'object') continue;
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
            totalMindMaps += 1;
          } else if (isInfographic) {
            totalInfographics += 1;
          } else if (
            hasSummaryMarker ||
            (hasDocInChat && askedForSummary) ||
            (askedForSummary && content.length > 600)
          ) {
            totalSummaries += 1;
          }
        }
      }
    });

    return new Response(
      JSON.stringify({
        totalSessions: sessionsSnap.size,
        totalMessages,
        totalQuizzes: quizzesSnap.size,
        totalSummaries,
        totalInfographics,
        totalMindMaps,
        updatedAt: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      }
    );
  } catch (err) {
    console.error('Public stats GET error:', err);
    return new Response(
      JSON.stringify({
        totalSessions: 103,
        totalMessages: 600,
        totalQuizzes: 83,
        totalSummaries: 25,
        totalInfographics: 4,
        totalMindMaps: 6,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
