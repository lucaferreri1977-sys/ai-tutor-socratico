/**
 * Utility client-side per:
 * 1. Contare automaticamente le pagine di un PDF caricato (senza librerie pesanti).
 * 2. Esportare riassunti, mappe mentali e infografiche strutturate in PDF vettoriale nitido
 *    pronto per stampa o salvataggio su PC, Mac, iPad e smartphone.
 */

/**
 * Conta il numero di pagine di un file PDF direttamente nel browser.
 * Analizza i marcatori strutturali `/Type /Page` (escludendo `/Pages`) e `/Count`.
 */
export async function countPdfPages(file: File): Promise<number | null> {
  try {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    // Decodifica Latin-1 veloce e sicura su file binari PDF
    const chunkSize = 1024 * 1024; // 1 MB per blocco per evitare stack overflow
    let pageObjCount = 0;
    let maxPagesCount = 0;

    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      // Piccola sovrapposizione di 64 byte per non spezzare un token tra blocchi
      const start = Math.max(0, offset - (offset > 0 ? 64 : 0));
      const end = Math.min(bytes.length, offset + chunkSize);
      const slice = bytes.subarray(start, end);
      let text = '';
      for (let i = 0; i < slice.length; i += 32768) {
        text += String.fromCharCode(...slice.subarray(i, Math.min(i + 32768, slice.length)));
      }

      // Conta le foglie `/Type /Page` (non `/Pages`)
      const pageMatches = text.match(/\/Type\s*\/Page\b(?!s)/g);
      if (pageMatches) {
        pageObjCount += pageMatches.length;
      }

      // Cerca il nodo radice `/Type /Pages ... /Count N`
      const pagesTreeRegex = /\/Type\s*\/Pages\b[\s\S]{0,250}?\/Count\s+(\d+)/g;
      let m: RegExpExecArray | null;
      while ((m = pagesTreeRegex.exec(text)) !== null) {
        const val = parseInt(m[1], 10);
        if (Number.isFinite(val) && val > maxPagesCount && val <= 5000) {
          maxPagesCount = val;
        }
      }
    }

    if (maxPagesCount > 0) return maxPagesCount;
    if (pageObjCount > 0) return pageObjCount;
    return null;
  } catch {
    return null;
  }
}

export interface PdfExportOptions {
  title: string;
  subtitle?: string;
  subjectLabel?: string;
  landscape?: boolean;
}

/**
 * Esporta un elemento DOM (riassunto, mappa mentale o infografica) in un PDF vettoriale
 * pulito ad alta definizione tramite finestra/iframe di stampa dedicata.
 */
export function exportElementToPdf(element: HTMLElement, options: PdfExportOptions): void {
  const { title, subtitle, subjectLabel, landscape = false } = options;

  // Raccogli tutti gli stylesheet caricati nella pagina (Tailwind, KaTeX, font)
  let stylesHtml = '';
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      if (sheet.href) {
        stylesHtml += `<link rel="stylesheet" href="${sheet.href}" />\n`;
      } else if (sheet.cssRules) {
        const rules = Array.from(sheet.cssRules)
          .map((r) => r.cssText)
          .join('\n');
        stylesHtml += `<style>${rules}</style>\n`;
      }
    } catch {
      if (sheet.href) {
        stylesHtml += `<link rel="stylesheet" href="${sheet.href}" />\n`;
      }
    }
  }

  // Clona il contenuto ed elimina eventuali pulsanti di esportazione/copia interni al nodo
  const cloned = element.cloneNode(true) as HTMLElement;
  cloned.querySelectorAll('[data-no-print="true"]').forEach((el) => el.remove());

  const safeTitle = title.replace(/[<>]/g, '').trim() || 'Scheda di Studio Socrate';
  const dateStr = new Date().toLocaleDateString('it-IT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const htmlDoc = `<!DOCTYPE html>
<html lang="it" class="light">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  ${stylesHtml}
  <style>
    @page {
      size: A4 ${landscape ? 'landscape' : 'portrait'};
      margin: 12mm;
    }
    html, body {
      background: #ffffff !important;
      color: #0f172a !important;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      margin: 0;
      padding: 0;
    }
    .pdf-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2px solid #0284c7;
      padding-bottom: 10px;
      margin-bottom: 18px;
    }
    .pdf-brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .pdf-logo {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: linear-gradient(135deg, #0ea5e9, #4f46e5);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
    }
    .pdf-title {
      font-size: 16px;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
    }
    .pdf-sub {
      font-size: 11px;
      color: #64748b;
      margin: 2px 0 0 0;
    }
    .pdf-meta {
      text-align: right;
      font-size: 11px;
      color: #475569;
    }
    .pdf-body {
      font-size: 13px;
      line-height: 1.72;
    }
    /* Spaziatura pulita per le frazioni e formule KaTeX inline affinché non tocchino mai le righe sopra/sotto */
    .pdf-body .katex {
      font-size: 1.02em;
      line-height: 1.4;
      display: inline-block;
      vertical-align: middle;
      padding: 2px 1px;
    }
    .pdf-body .katex-display {
      display: block;
      margin: 10px 0;
    }
    .pdf-body .katex .mfrac {
      margin: 0 2px;
      vertical-align: middle;
    }
    .pdf-body li {
      margin-bottom: 5px;
    }
    /* Evita interruzioni di pagina a metà di card o rami di mappe (lascia fluire i blockquote lunghi come l'indice pagine) */
    .pdf-body pre,
    .pdf-body [data-pdf-card="true"] {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .pdf-footer {
      margin-top: 22px;
      padding-top: 8px;
      border-top: 1px solid #e2e8f0;
      font-size: 10px;
      color: #94a3b8;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="pdf-header">
    <div class="pdf-brand">
      <div class="pdf-logo">🦉</div>
      <div>
        <h1 class="pdf-title">${safeTitle}</h1>
        <p class="pdf-sub">${subtitle || 'Materiale di studio generato con Socrate — Tutor Socratico'}</p>
      </div>
    </div>
    <div class="pdf-meta">
      ${subjectLabel ? `<div style="font-weight:700;color:#0284c7;">${subjectLabel}</div>` : ''}
      <div>${dateStr}</div>
    </div>
  </div>
  <div class="pdf-body">
    ${cloned.innerHTML}
  </div>
  <div class="pdf-footer">
    <span>Socrate — AI Tutor Socratico</span>
    <span>Generato il ${dateStr}</span>
  </div>
</body>
</html>`;

  // Usa un iframe nascosto per evitare blocchi popup e mantenere l'utente dentro l'app
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentWindow?.document;
  if (!iframeDoc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    // Fallback su nuova finestra
    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(htmlDoc);
      win.document.close();
      setTimeout(() => {
        win.focus();
        win.print();
      }, 400);
    }
    return;
  }

  iframeDoc.open();
  iframeDoc.write(htmlDoc);
  iframeDoc.close();

  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 2000);
    }
  };

  // Attendi brevemente che gli stylesheet/KaTeX siano pronti nell'iframe
  setTimeout(triggerPrint, 350);
}
