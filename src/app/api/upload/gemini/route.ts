import { NextRequest } from 'next/server';
import { verifyAuthorizedSession, sessionReplacedResponse } from '@/lib/auth-check';
import { getFirestoreDb } from '@/lib/firebase-admin';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
const GEMINI_UPLOAD_ORIGIN = 'https://generativelanguage.googleapis.com/upload/v1beta/files';
const GEMINI_FILES_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const GEMINI_FLUSH_WINDOW_BYTES = 8 * 1024 * 1024; // 8 MiB exact Gemini chunk granularity
const FIRESTORE_PART_BYTES = 700 * 1024; // 700 KB binary per Firestore doc (safely under 1 MB doc limit)
const UPLOAD_STAGING_COLLECTION = 'tutor_upload_staging';

function getGeminiApiKey(): string | undefined {
  return process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
}

function isValidGeminiUploadUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'generativelanguage.googleapis.com' &&
      parsed.pathname.startsWith('/upload/v1beta/files')
    );
  } catch {
    return false;
  }
}

function isValidUploadId(uploadId: string): boolean {
  return /^[a-zA-Z0-9_-]{8,64}$/.test(uploadId);
}

async function deleteWindowDocs(
  db: FirebaseFirestore.Firestore,
  uploadId: string,
  windowIndex: number
) {
  try {
    const windowRef = db
      .collection(UPLOAD_STAGING_COLLECTION)
      .doc(uploadId)
      .collection(`w_${windowIndex}`);
    const snap = await windowRef.get();
    if (snap.empty) return;
    const batch = db.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  } catch (err) {
    console.warn('Cleanup warning for upload staging window:', err);
  }
}

/**
 * POST /api/upload/gemini
 * Inizializza una sessione di upload resumable su Google Gemini Files API (fino a 50 MB).
 */
export async function POST(req: Request) {
  const { user, replaced } = await verifyAuthorizedSession(req);
  if (replaced) return sessionReplacedResponse();
  if (!user) {
    return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'Chiave API Google Gemini non configurata sul server.' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body = (await req.json()) as {
      fileName?: string;
      mimeType?: string;
      fileSize?: number;
    };

    const fileName = (body.fileName || 'documento').slice(0, 200);
    const mimeType = body.mimeType || 'application/pdf';
    const fileSize = Number(body.fileSize || 0);

    if (!Number.isFinite(fileSize) || fileSize <= 0) {
      return new Response(JSON.stringify({ error: 'Dimensione file non valida.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (fileSize > MAX_FILE_SIZE_BYTES) {
      return new Response(
        JSON.stringify({ error: 'Il file supera il limite massimo consentito di 50 MB.' }),
        { status: 413, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const startRes = await fetch(GEMINI_UPLOAD_ORIGIN, {
      method: 'POST',
      headers: {
        'x-goog-api-key': apiKey,
        'X-Goog-Upload-Protocol': 'resumable',
        'X-Goog-Upload-Command': 'start',
        'X-Goog-Upload-Header-Content-Length': String(fileSize),
        'X-Goog-Upload-Header-Content-Type': mimeType,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        file: {
          display_name: fileName,
        },
      }),
    });

    if (!startRes.ok) {
      const errText = await startRes.text().catch(() => '');
      console.error('Gemini Files API start error:', startRes.status, errText);
      return new Response(
        JSON.stringify({
          error: `Impossibile avviare il caricamento su Google Gemini (${startRes.status}).`,
        }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const rawUploadUrl = startRes.headers.get('x-goog-upload-url');
    if (!rawUploadUrl || !isValidGeminiUploadUrl(rawUploadUrl)) {
      return new Response(
        JSON.stringify({ error: 'URL di caricamento non restituito da Google Gemini.' }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Rimuovi eventuale parametro "key" dall'URL restituito al client (la chiave resta solo lato server)
    const cleanUrl = new URL(rawUploadUrl);
    cleanUrl.searchParams.delete('key');

    const uploadId = `up_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    return new Response(
      JSON.stringify({
        uploadId,
        uploadUrl: cleanUrl.toString(),
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (err: unknown) {
    console.error('Upload init error:', err);
    const msg = err instanceof Error ? err.message : 'Errore inizializzazione caricamento.';
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

/**
 * PUT /api/upload/gemini
 * Riceve chunk binari da 2 MiB dal browser (sempre sotto il limite Vercel 4.5 MB),
 * li aggrega in finestre esatte da 8 MiB (x-goog-upload-chunk-granularity di Gemini)
 * e li invia a Google Gemini Files API, ripulendo subito i dati temporanei.
 */
export async function PUT(req: Request) {
  const { user, replaced } = await verifyAuthorizedSession(req);
  if (replaced) return sessionReplacedResponse();
  if (!user) {
    return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'Chiave API Google Gemini non configurata sul server.' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const uploadId = req.headers.get('x-upload-id') || '';
    const uploadUrl = req.headers.get('x-upload-url') || '';
    const chunkOffset = Number(req.headers.get('x-chunk-offset') || '-1');
    const isFinal = req.headers.get('x-is-final') === 'true';

    if (!isValidUploadId(uploadId)) {
      return new Response(JSON.stringify({ error: 'ID di caricamento non valido.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!isValidGeminiUploadUrl(uploadUrl)) {
      return new Response(JSON.stringify({ error: 'URL di destinazione non valido.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!Number.isFinite(chunkOffset) || chunkOffset < 0) {
      return new Response(JSON.stringify({ error: 'Offset del chunk non valido.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const incomingArrayBuffer = await req.arrayBuffer();
    const incomingBuffer = Buffer.from(incomingArrayBuffer);

    if (incomingBuffer.byteLength === 0) {
      return new Response(JSON.stringify({ error: 'Chunk vuoto ricevuto.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const windowIndex = Math.floor(chunkOffset / GEMINI_FLUSH_WINDOW_BYTES);
    const windowStartOffset = windowIndex * GEMINI_FLUSH_WINDOW_BYTES;
    const offsetInsideWindow = chunkOffset - windowStartOffset;
    const endInsideWindow = offsetInsideWindow + incomingBuffer.byteLength;

    // Caso veloce: singolo chunk che chiude subito il file all'inizio della finestra (es. file <= 2 MiB)
    if (isFinal && offsetInsideWindow === 0) {
      const geminiRes = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          'x-goog-api-key': apiKey,
          'Content-Length': String(incomingBuffer.byteLength),
          'X-Goog-Upload-Offset': String(windowStartOffset),
          'X-Goog-Upload-Command': 'upload, finalize',
        },
        body: incomingBuffer,
      });

      if (!geminiRes.ok) {
        const errText = await geminiRes.text().catch(() => '');
        console.error('Gemini finalize single-chunk error:', geminiRes.status, errText);
        return new Response(
          JSON.stringify({ error: `Errore caricamento su Gemini (${geminiRes.status}).` }),
          { status: 502, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const data = await geminiRes.json();
      return new Response(JSON.stringify({ status: 'final', file: data.file || data }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const db = getFirestoreDb();
    const windowCol = db
      .collection(UPLOAD_STAGING_COLLECTION)
      .doc(uploadId)
      .collection(`w_${windowIndex}`);

    const shouldFlushToGemini = isFinal || endInsideWindow >= GEMINI_FLUSH_WINDOW_BYTES;

    if (!shouldFlushToGemini) {
      // Salva il chunk da 2 MiB suddiviso in piccoli documenti binari (~700 KB) su Firestore
      const batch = db.batch();
      let partIdx = 0;
      for (let pos = 0; pos < incomingBuffer.byteLength; pos += FIRESTORE_PART_BYTES) {
        const slice = incomingBuffer.subarray(
          pos,
          Math.min(pos + FIRESTORE_PART_BYTES, incomingBuffer.byteLength)
        );
        const docId = `${String(offsetInsideWindow).padStart(9, '0')}_${String(partIdx).padStart(3, '0')}`;
        batch.set(windowCol.doc(docId), {
          offset: offsetInsideWindow + pos,
          data: slice,
        });
        partIdx++;
      }
      await batch.commit();

      return new Response(JSON.stringify({ status: 'staged' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Abbiamo raggiunto la soglia esatta di 8 MiB o l'ultimo chunk del file:
    // recuperiamo i frammenti precedenti della finestra corrente e li uniamo al chunk appena arrivato.
    const existingSnap = await windowCol.orderBy('offset', 'asc').get();
    const buffers: Buffer[] = [];
    for (const doc of existingSnap.docs) {
      const d = doc.data();
      if (d.data) {
        buffers.push(Buffer.isBuffer(d.data) ? d.data : Buffer.from(d.data));
      }
    }
    buffers.push(incomingBuffer);

    const combinedBuffer = Buffer.concat(buffers);
    const uploadCommand = isFinal ? 'upload, finalize' : 'upload';

    const geminiRes = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        'x-goog-api-key': apiKey,
        'Content-Length': String(combinedBuffer.byteLength),
        'X-Goog-Upload-Offset': String(windowStartOffset),
        'X-Goog-Upload-Command': uploadCommand,
      },
      body: combinedBuffer,
    });

    // Ripulisci subito i frammenti temporanei di questa finestra da Firestore
    await deleteWindowDocs(db, uploadId, windowIndex);

    if (!geminiRes.ok) {
      const errText = await geminiRes.text().catch(() => '');
      console.error('Gemini chunk upload error:', geminiRes.status, errText);
      return new Response(
        JSON.stringify({
          error: `Errore durante l'invio del blocco a Google Gemini (${geminiRes.status}).`,
        }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (isFinal) {
      const data = await geminiRes.json();
      return new Response(JSON.stringify({ status: 'final', file: data.file || data }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ status: 'active' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: unknown) {
    console.error('Upload chunk error:', err);
    const msg = err instanceof Error ? err.message : 'Errore durante il caricamento del file.';
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

/**
 * GET /api/upload/gemini?name=files/...
 * Verifica lo stato del file caricato su Gemini (es. PROCESSING -> ACTIVE).
 */
export async function GET(req: NextRequest) {
  const { user, replaced } = await verifyAuthorizedSession(req);
  if (replaced) return sessionReplacedResponse();
  if (!user) {
    return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'Chiave API Google Gemini non configurata sul server.' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const fileName = req.nextUrl.searchParams.get('name') || '';
  if (!/^files\/[a-zA-Z0-9_-]+$/.test(fileName)) {
    return new Response(JSON.stringify({ error: 'Nome file non valido.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const res = await fetch(`${GEMINI_FILES_API_BASE}/${fileName}`, {
      headers: {
        'x-goog-api-key': apiKey,
      },
    });

    if (!res.ok) {
      return new Response(JSON.stringify({ error: `Errore stato file (${res.status})` }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const file = await res.json();
    return new Response(JSON.stringify({ file }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Errore verifica stato file.';
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
