/**
 * Utility condivisa per la gestione degli allegati (immagini e PDF fino a 50 MB)
 * con supporto sia a Data URL inline (file leggeri) sia a Google Gemini Files API
 * tramite upload a blocchi (chunked) per file fino a 50 MB su Vercel Serverless.
 */

export const MAX_FILE_SIZE_MB = 50;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024; // 50 MB
export const INLINE_PDF_THRESHOLD_BYTES = 1.5 * 1024 * 1024; // PDF > 1.5 MB -> Gemini Files API
export const MAX_TOTAL_INLINE_BASE64_CHARS = 3.2 * 1024 * 1024; // Margine sicuro sotto il limite Vercel 4.5 MB
export const UPLOAD_CHUNK_SIZE = 2 * 1024 * 1024; // 2 MiB (4 chunk = 8 MiB esatti per Gemini)

const GEMINI_FILE_PREFIX = 'gemini-file:';

export interface ParsedAttachment {
  kind: 'gemini-file' | 'data-url' | 'url';
  mimeType: string;
  uri: string;
  isPdf: boolean;
  isImage: boolean;
}

export function encodeGeminiFileRef(mimeType: string, uri: string): string {
  return `${GEMINI_FILE_PREFIX}${mimeType}|${uri}`;
}

export function isGeminiFileRef(raw: string): boolean {
  return typeof raw === 'string' && raw.startsWith(GEMINI_FILE_PREFIX);
}

export function parseAttachment(raw: string): ParsedAttachment {
  if (raw.startsWith(GEMINI_FILE_PREFIX)) {
    const rest = raw.slice(GEMINI_FILE_PREFIX.length);
    const sepIdx = rest.indexOf('|');
    const mimeType = sepIdx !== -1 ? rest.slice(0, sepIdx) : 'application/pdf';
    const uri = sepIdx !== -1 ? rest.slice(sepIdx + 1) : rest;
    return {
      kind: 'gemini-file',
      mimeType,
      uri,
      isPdf: mimeType === 'application/pdf',
      isImage: mimeType.startsWith('image/'),
    };
  }

  if (raw.startsWith('data:')) {
    const mimeMatch = raw.match(/^data:([^;]+);/);
    const mimeType = mimeMatch?.[1] || 'application/octet-stream';
    return {
      kind: 'data-url',
      mimeType,
      uri: raw,
      isPdf: mimeType === 'application/pdf',
      isImage: mimeType.startsWith('image/'),
    };
  }

  const lower = raw.toLowerCase();
  const isPdf = lower.endsWith('.pdf');
  return {
    kind: 'url',
    mimeType: isPdf ? 'application/pdf' : 'image/jpeg',
    uri: raw,
    isPdf,
    isImage: !isPdf,
  };
}

export function isValidGeminiFileUri(uri: string): boolean {
  try {
    const parsed = new URL(uri);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'generativelanguage.googleapis.com' &&
      parsed.pathname.startsWith('/v1beta/files/')
    );
  } catch {
    return false;
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function inferMimeType(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.heic') || lower.endsWith('.heif')) return 'image/heic';
  return 'image/jpeg';
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Carica un file (fino a 50 MB) su Google Gemini Files API tramite il proxy a blocchi `/api/upload/gemini`.
 * Restituisce una stringa compatibile `gemini-file:<mimeType>|<uri>` pronta per `/api/chat` e `/api/quiz/generate`.
 */
export async function uploadFileToGemini(
  file: File,
  authToken: string,
  onProgress?: (percent: number) => void
): Promise<string> {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(
      `Il file "${file.name}" (${formatFileSize(file.size)}) supera il limite massimo consentito di ${MAX_FILE_SIZE_MB} MB.`
    );
  }

  const mimeType = inferMimeType(file);
  onProgress?.(2);

  // 1. Inizializza sessione resumable lato server
  const initRes = await fetch('/api/upload/gemini', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-user-auth': authToken,
      'x-family-pin': authToken,
    },
    body: JSON.stringify({
      fileName: file.name,
      mimeType,
      fileSize: file.size,
    }),
  });

  if (!initRes.ok) {
    let errMsg = `Errore avvio caricamento (${initRes.status})`;
    try {
      const data = await initRes.json();
      if (data?.error) errMsg = data.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  const { uploadId, uploadUrl } = (await initRes.json()) as {
    uploadId: string;
    uploadUrl: string;
  };

  if (!uploadId || !uploadUrl) {
    throw new Error('Risposta di inizializzazione upload non valida.');
  }

  // 2. Carica il file in blocchi binari da 2 MiB
  let offset = 0;
  let uploadedFile: { name?: string; uri?: string; mimeType?: string; state?: string } | null = null;

  while (offset < file.size) {
    const end = Math.min(offset + UPLOAD_CHUNK_SIZE, file.size);
    const chunk = file.slice(offset, end);
    const isFinal = end >= file.size;

    let attempt = 0;
    let chunkOk = false;
    let lastError = 'Errore durante il caricamento di un blocco del file.';

    while (attempt < 3 && !chunkOk) {
      try {
        const chunkRes = await fetch('/api/upload/gemini', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/octet-stream',
            'x-user-auth': authToken,
            'x-family-pin': authToken,
            'x-upload-id': uploadId,
            'x-upload-url': uploadUrl,
            'x-chunk-offset': String(offset),
            'x-is-final': isFinal ? 'true' : 'false',
          },
          body: chunk,
        });

        if (chunkRes.ok) {
          const chunkData = await chunkRes.json();
          if (isFinal && chunkData?.file) {
            uploadedFile = chunkData.file;
          }
          chunkOk = true;
        } else {
          let serverErr = `Errore server (${chunkRes.status})`;
          try {
            const parsed = await chunkRes.json();
            if (parsed?.error) serverErr = parsed.error;
          } catch {
            // ignore
          }
          lastError = serverErr;
          if (chunkRes.status >= 400 && chunkRes.status < 500 && chunkRes.status !== 429) {
            break; // Non ritentare errori client definitivi
          }
        }
      } catch (netErr) {
        lastError = netErr instanceof Error ? netErr.message : 'Errore di rete durante il caricamento.';
      }

      if (!chunkOk) {
        attempt++;
        if (attempt < 3) {
          await sleep(1000 * attempt);
        }
      }
    }

    if (!chunkOk) {
      throw new Error(lastError);
    }

    offset = end;
    const pct = Math.min(95, Math.round((offset / file.size) * 95));
    onProgress?.(pct);
  }

  if (!uploadedFile?.uri) {
    throw new Error('Caricamento completato ma Google Gemini non ha restituito il riferimento del file.');
  }

  // 3. Se il file è ancora in stato PROCESSING su Google, attendi brevemente che diventi ACTIVE
  let finalUri = uploadedFile.uri;
  let finalMimeType = uploadedFile.mimeType || mimeType;
  const geminiFileName = uploadedFile.name;

  if (uploadedFile.state === 'PROCESSING' && geminiFileName) {
    for (let poll = 0; poll < 15; poll++) {
      await sleep(1500);
      try {
        const pollRes: Response = await fetch(
          `/api/upload/gemini?name=${encodeURIComponent(geminiFileName)}`,
          {
            headers: {
              'x-user-auth': authToken,
              'x-family-pin': authToken,
            },
          }
        );
        if (pollRes.ok) {
          const pollData = (await pollRes.json()) as {
            file?: { uri?: string; mimeType?: string; state?: string };
          };
          const state = pollData?.file?.state;
          if (state === 'ACTIVE') {
            if (pollData.file?.uri) finalUri = pollData.file.uri;
            if (pollData.file?.mimeType) finalMimeType = pollData.file.mimeType;
            break;
          }
          if (state === 'FAILED') {
            throw new Error('Google Gemini non è riuscito ad elaborare questo file.');
          }
        }
      } catch (pollErr) {
        if (pollErr instanceof Error && pollErr.message.includes('Google Gemini')) {
          throw pollErr;
        }
      }
    }
  }

  onProgress?.(100);
  return encodeGeminiFileRef(finalMimeType, finalUri);
}
