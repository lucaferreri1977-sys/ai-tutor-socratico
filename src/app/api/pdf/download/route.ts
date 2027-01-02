import { verifyAuthToken } from '@/lib/auth-token';

export const runtime = 'nodejs';
export const maxDuration = 15;

const MAX_PDF_BYTES = 4 * 1024 * 1024; // 4 MB max

function sanitizePdfFilename(raw: string): string {
  const base = String(raw || 'Socrate_Documento.pdf')
    .replace(/\.pdf$/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, 80);
  return `${base || 'Socrate_Documento'}.pdf`;
}

/**
 * POST /api/pdf/download
 * Endpoint stateless autenticato per servire il PDF generato client-side con header HTTP
 * standard `Content-Disposition: attachment; filename="....pdf"`, evitando il bug di Safari
 * (macOS/iOS) che rinomina in "Unknown" i download Blob attivati dopo operazioni asincrone.
 */
export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const token = String(formData.get('token') || '').trim();
    const filenameRaw = String(formData.get('filename') || 'Socrate_Documento.pdf');
    const pdfBase64 = String(formData.get('pdfBase64') || '').trim();

    if (!token || !token.startsWith('v1.') || !verifyAuthToken(token)) {
      return new Response('Non autorizzato', { status: 401 });
    }

    if (!pdfBase64 || pdfBase64.length > Math.ceil((MAX_PDF_BYTES * 4) / 3) + 128) {
      return new Response('File PDF non valido o troppo grande.', { status: 400 });
    }

    const pdfBuffer = Buffer.from(pdfBase64, 'base64');
    if (pdfBuffer.byteLength < 64 || pdfBuffer.byteLength > MAX_PDF_BYTES) {
      return new Response('Dimensione PDF non valida.', { status: 400 });
    }

    // Verifica magic bytes "%PDF-" per impedire qualsiasi abuso con file arbitrari
    if (pdfBuffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      return new Response('Formato PDF non valido.', { status: 400 });
    }

    const filename = sanitizePdfFilename(filenameRaw);

    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        'Content-Length': String(pdfBuffer.byteLength),
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    });
  } catch (err) {
    console.error('PDF download relay error:', err);
    return new Response('Errore durante il download del PDF.', { status: 500 });
  }
}
