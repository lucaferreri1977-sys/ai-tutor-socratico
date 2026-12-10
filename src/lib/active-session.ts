import crypto from 'crypto';
import { getFirestoreDb, TUTOR_ACTIVE_SESSIONS_COLLECTION } from './firebase-admin';

function makeSessionDocId(familyId: string, userId: string): string {
  const safeFamily = (familyId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeUser = (userId || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${safeFamily}__${safeUser}`;
}

export async function registerActiveSession(params: {
  familyId: string;
  userId: string;
  username: string;
  role: string;
}): Promise<string> {
  const sid = crypto.randomUUID();
  const docId = makeSessionDocId(params.familyId, params.userId);
  const db = getFirestoreDb();

  await db.collection(TUTOR_ACTIVE_SESSIONS_COLLECTION).doc(docId).set({
    activeSessionId: sid,
    familyId: params.familyId,
    userId: params.userId,
    username: params.username,
    role: params.role,
    updatedAt: new Date().toISOString(),
  });

  return sid;
}

export async function isActiveSessionValid(
  familyId: string,
  userId: string,
  sid?: string
): Promise<boolean> {
  const docId = makeSessionDocId(familyId, userId);
  try {
    const db = getFirestoreDb();
    const snap = await db.collection(TUTOR_ACTIVE_SESSIONS_COLLECTION).doc(docId).get();
    if (!snap.exists) {
      // Nessuna sessione registrata ancora (es. primo accesso prima dell'introduzione del sid)
      return true;
    }
    const storedSid = snap.data()?.activeSessionId as string | undefined;
    if (!storedSid) return true;
    // Se esiste un activeSessionId registrato, il token DEVE avere esattamente quello stesso sid
    return !!sid && storedSid === sid;
  } catch (err) {
    console.error('Active session check error:', err);
    // In caso di errore temporaneo di rete Firestore, non bloccare falsamente l'utente
    return true;
  }
}
