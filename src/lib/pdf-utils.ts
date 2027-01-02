/**
 * Utility client-side per:
 * 1. Contare automaticamente le pagine di un PDF caricato (senza librerie pesanti).
 * 2. Generare e scaricare direttamente file .pdf ad alto contrasto su carta bianca
 *    (100% immuni dalla Dark Mode e senza aprire la finestra di stampa del browser):
 *    - Riassunto Completo e Verifica Scritta stampabile (A4 verticale multi-pagina,
 *      impaginazione a contenitori separati: zero righe/formule tagliate a metà)
 *    - Mappa Mentale a raggiera vettoriale SVG (A4 orizzontale)
 *    - Infografica Illustrata poster 16:9 (A4 orizzontale)
 *    - Infografica Strutturata multi-colonna di fallback (A4 verticale a pagine pulite)
 */

import type { MindMapData } from '@/components/MindMapRenderer';
import type { InfographicData } from '@/components/InfographicRenderer';
import { buildRadialMindMapSvg } from './mindmap-svg';

export async function countPdfPages(file: File): Promise<number | null> {
  try {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const chunkSize = 1024 * 1024;
    let pageObjCount = 0;
    let maxPagesCount = 0;

    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      const start = Math.max(0, offset - (offset > 0 ? 64 : 0));
      const end = Math.min(bytes.length, offset + chunkSize);
      const slice = bytes.subarray(start, end);
      let text = '';
      for (let i = 0; i < slice.length; i += 32768) {
        text += String.fromCharCode(...slice.subarray(i, Math.min(i + 32768, slice.length)));
      }

      const pageMatches = text.match(/\/Type\s*\/Page\b(?!s)/g);
      if (pageMatches) {
        pageObjCount += pageMatches.length;
      }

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
  filenamePrefix?: string;
  authToken?: string;
}

/**
 * Converte un ArrayBuffer in Base64 in blocchi sicuri (senza stack overflow su file > 100 KB).
 */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunkSize, bytes.length)));
  }
  return btoa(binary);
}

/**
 * Scarica il PDF in modo affidabile su Safari (macOS/iOS), Chrome, Firefox ed Edge,
 * eliminando il bug di Safari che salva i Blob URL asincroni come "Unknown" senza estensione.
 */
function savePdfReliably(
  pdf: import('jspdf').jsPDF,
  filename: string,
  authToken?: string
): void {
  const arrayBuffer = pdf.output('arraybuffer');

  // Via prioritaria: POST di un form nascosto verso /api/pdf/download (Content-Disposition: attachment)
  // su un iframe target nascosto così non ricarica MAI la pagina chat e garantisce il nome esatto .pdf
  // anche su Safari macOS/iOS dopo attese asincrone (<= 3.0 MB -> ~4.0 MB multipart < 4.5 MB limite Vercel).
  if (authToken && arrayBuffer.byteLength > 0 && arrayBuffer.byteLength <= 3_000_000) {
    try {
      const base64 = arrayBufferToBase64(arrayBuffer);
      const targetName = `socrate_pdf_dl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const targetFrame = document.createElement('iframe');
      targetFrame.name = targetName;
      targetFrame.setAttribute('aria-hidden', 'true');
      targetFrame.style.display = 'none';
      document.body.appendChild(targetFrame);

      const form = document.createElement('form');
      form.method = 'POST';
      form.action = '/api/pdf/download';
      form.enctype = 'multipart/form-data';
      form.target = targetName;
      form.style.display = 'none';

      const fields: Array<[string, string]> = [
        ['token', authToken],
        ['filename', filename],
        ['pdfBase64', base64],
      ];
      for (const [k, v] of fields) {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = k;
        input.value = v;
        form.appendChild(input);
      }

      document.body.appendChild(form);
      form.submit();
      setTimeout(() => {
        if (form.parentNode) form.parentNode.removeChild(form);
        if (targetFrame.parentNode) targetFrame.parentNode.removeChild(targetFrame);
      }, 60_000);
      return;
    } catch (err) {
      console.warn('Form PDF download fallback to Blob:', err);
    }
  }

  // Fallback client-side: Blob octet-stream + <a> montato nel DOM (evita il sniffer PDF di Safari)
  const blob = new Blob([arrayBuffer], { type: 'application/octet-stream' });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
    URL.revokeObjectURL(blobUrl);
  }, 60_000);
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildPdfFilename(prefix: string, title: string): string {
  const normalizedTitle = String(title || '')
    .replace(/^(?:riassunto completo|verifica scritta|mappa mentale|infografica)\s*:\s*/i, '')
    .trim();
  const raw = normalizedTitle ? `${prefix}_${normalizedTitle}` : prefix;
  const safe = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 72);
  return `${safe || 'Socrate_Documento'}.pdf`;
}

/**
 * Rimuove emoji e simboli non supportati dal font PDF Helvetica standard nei footer vettoriali.
 */
function sanitizePdfFooterText(str: string): string {
  return String(str || '')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function absolutizeCssUrls(cssText: string, baseHref: string): string {
  return cssText.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g, (match, quote, rawUrl) => {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return match;
    }
    try {
      const abs = new URL(trimmed, baseHref).href;
      return `url(${quote || '"'}${abs}${quote || '"'})`;
    } catch {
      return match;
    }
  });
}

/**
 * Estrae SOLO gli stylesheet di KaTeX (per le formule matematiche) escludendo
 * completamente gli stili Tailwind dark-mode che rovinerebbero i colori su carta bianca.
 */
function extractKatexStylesOnly(): string {
  let katexCss = '';
  for (const sheet of Array.from(document.styleSheets)) {
    const baseHref = sheet.href || window.location.href;
    try {
      if (sheet.href && sheet.href.toLowerCase().includes('katex')) {
        katexCss += `<link rel="stylesheet" href="${sheet.href}" />\n`;
        continue;
      }
      if (sheet.cssRules) {
        const matched: string[] = [];
        for (const rule of Array.from(sheet.cssRules)) {
          const txt = rule.cssText;
          if (txt.includes('.katex') || txt.includes('KaTeX_')) {
            let fixed = absolutizeCssUrls(txt, baseHref);
            if (fixed.startsWith('@font-face') && !fixed.includes('font-display')) {
              fixed = fixed.replace(/\}\s*$/, '; font-display: swap; }');
            }
            matched.push(fixed);
          }
        }
        if (matched.length > 0) {
          katexCss += `<style>${matched.join('\n')}</style>\n`;
        }
      }
    } catch {
      if (sheet.href && sheet.href.toLowerCase().includes('katex')) {
        katexCss += `<link rel="stylesheet" href="${sheet.href}" />\n`;
      }
    }
  }
  return katexCss;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Rasterizza un SVG standalone tramite il motore SVG nativo del browser ad alta risoluzione (300 DPI)
 * così gradienti, ombre e curve risultano identici all'originale senza dipendere dal parser SVG di html2canvas.
 */
async function rasterizeSvgToPng(
  svgMarkup: string
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  try {
    const vbMatch = svgMarkup.match(/viewBox="0\s+0\s+([0-9.]+)\s+([0-9.]+)"/);
    const svgWidth = vbMatch ? parseFloat(vbMatch[1]) : 1100;
    const svgHeight = vbMatch ? parseFloat(vbMatch[2]) : 680;
    if (!Number.isFinite(svgWidth) || !Number.isFinite(svgHeight) || svgWidth <= 0 || svgHeight <= 0) {
      return null;
    }

    const sizedSvg = svgMarkup.replace(
      /<svg\b([^>]*)>/,
      (_m, attrs: string) => {
        const cleaned = attrs
          .replace(/\bwidth="[^"]*"/g, '')
          .replace(/\bheight="[^"]*"/g, '');
        return `<svg${cleaned} width="${svgWidth}" height="${svgHeight}">`;
      }
    );

    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sizedSvg)}`;
    const img = await loadImageElement(svgDataUrl);

    const scale = Math.min(3, Math.max(2, 2600 / svgWidth));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(svgWidth * scale);
    canvas.height = Math.round(svgHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, svgWidth, svgHeight);

    return {
      dataUrl: canvas.toDataURL('image/png'),
      width: svgWidth,
      height: svgHeight,
    };
  } catch (err) {
    console.warn('Native SVG rasterization fallback:', err);
    return null;
  }
}

async function mountOffscreenIframe(
  htmlDoc: string,
  widthPx: number,
  initialHeightPx: number
): Promise<{ iframe: HTMLIFrameElement; doc: Document; root: HTMLElement }> {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  iframe.style.width = `${widthPx}px`;
  iframe.style.height = `${initialHeightPx}px`;
  iframe.style.border = '0';
  iframe.style.opacity = '1';
  iframe.style.pointerEvents = 'none';
  iframe.style.zIndex = '-1';
  iframe.style.background = '#ffffff';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    throw new Error('Impossibile inizializzare il documento di esportazione PDF.');
  }

  doc.open();
  doc.write(htmlDoc);
  doc.close();

  const fontsReady =
    doc.fonts && typeof doc.fonts.ready?.then === 'function'
      ? doc.fonts.ready
      : Promise.resolve();

  const imgs = Array.from(doc.querySelectorAll('img'));
  const imagesReady = Promise.all(
    imgs.map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          })
    )
  );

  await Promise.race([
    Promise.all([fontsReady, imagesReady]).then(() => new Promise((r) => setTimeout(r, 150))),
    new Promise((r) => setTimeout(r, 2000)),
  ]);

  const root = (doc.getElementById('pdf-root') || doc.body) as HTMLElement;
  return { iframe, doc, root };
}

/**
 * Controllo cross-realm sicuro (funziona anche sui nodi dentro un <iframe>,
 * dove `node instanceof HTMLElement` del window principale restituisce false).
 */
function isElementNode(node: Node | null | undefined): node is HTMLElement {
  return !!node && node.nodeType === 1;
}

function isHeadingEl(el: HTMLElement): boolean {
  if (/^H[1-4]$/.test(el.tagName)) return true;
  if (el.dataset.pdfKeepWithNext === 'true') return true;
  return false;
}

/**
 * Scompone una lista UL/OL in singole unità atomiche così elenchi lunghi o elenchi
 * annidati (es. voce principale + 5 sotto-punti) non vengono MAI tagliati a metà tra due pagine.
 */
function decomposeListIntoUnits(doc: Document, listEl: HTMLElement): HTMLElement[] {
  const isOrdered = listEl.tagName === 'OL';
  const startBase = isOrdered ? parseInt(listEl.getAttribute('start') || '1', 10) || 1 : 1;
  const items = Array.from(listEl.children).filter((c): c is HTMLElement => c.tagName === 'LI');
  const units: HTMLElement[] = [];

  items.forEach((li, idx) => {
    const nestedLists = Array.from(li.children).filter(
      (c): c is HTMLElement => c.tagName === 'UL' || c.tagName === 'OL'
    );

    if (nestedLists.length === 0) {
      const wrap = doc.createElement(isOrdered ? 'ol' : 'ul');
      wrap.className = 'pdf-list-unit';
      if (isOrdered) wrap.setAttribute('start', String(startBase + idx));
      wrap.appendChild(li.cloneNode(true));
      units.push(wrap);
      return;
    }

    // Voce principale con sotto-elenco: tiene insieme intestazione + 1° sotto-punto,
    // poi spezza pulitamente ogni sotto-punto successivo se necessario.
    const liClone = li.cloneNode(true) as HTMLElement;
    const clonedNested = Array.from(liClone.children).filter(
      (c): c is HTMLElement => c.tagName === 'UL' || c.tagName === 'OL'
    );
    const subEntries: Array<{ isSubOrdered: boolean; subIdx: number; subLi: HTMLElement }> = [];
    for (const nl of clonedNested) {
      const isSubOrdered = nl.tagName === 'OL';
      const subItems = Array.from(nl.children).filter((c): c is HTMLElement => c.tagName === 'LI');
      subItems.forEach((subLi, sIdx) => {
        subEntries.push({ isSubOrdered, subIdx: sIdx + 1, subLi: subLi.cloneNode(true) as HTMLElement });
      });
      nl.remove();
    }

    // Prima unità: voce principale + primo sotto-punto (evita titoli elenco orfani)
    const firstWrap = doc.createElement(isOrdered ? 'ol' : 'ul');
    firstWrap.className = 'pdf-list-unit';
    if (isOrdered) firstWrap.setAttribute('start', String(startBase + idx));
    if (subEntries.length > 0) {
      const firstSub = subEntries[0];
      const subList = doc.createElement(firstSub.isSubOrdered ? 'ol' : 'ul');
      subList.className = 'pdf-sublist';
      if (firstSub.isSubOrdered) subList.setAttribute('start', '1');
      subList.appendChild(firstSub.subLi);
      liClone.appendChild(subList);
    }
    firstWrap.appendChild(liClone);
    units.push(firstWrap);

    // Sotto-punti rimanenti: ciascuno come unità atomica indentata
    for (let s = 1; s < subEntries.length; s++) {
      const entry = subEntries[s];
      const subWrap = doc.createElement(entry.isSubOrdered ? 'ol' : 'ul');
      subWrap.className = 'pdf-sublist-unit';
      if (entry.isSubOrdered) subWrap.setAttribute('start', String(entry.subIdx));
      subWrap.appendChild(entry.subLi);
      units.push(subWrap);
    }
  });

  return units;
}

/**
 * Estrae unità atomiche non divisibili per costruire pagine DOM fisicamente separate.
 */
function extractAtomicUnits(
  doc: Document,
  root: HTMLElement,
  mode: 'summary' | 'infographic'
): HTMLElement[] {
  const units: HTMLElement[] = [];

  if (mode === 'infographic') {
    for (const child of Array.from(root.children)) {
      if (isElementNode(child)) {
        units.push(child.cloneNode(true) as HTMLElement);
      }
    }
    return units;
  }

  for (const child of Array.from(root.children)) {
    if (!isElementNode(child)) continue;
    if (!child.classList.contains('summary-body')) {
      units.push(child.cloneNode(true) as HTMLElement);
      continue;
    }

    const collectFromContainer = (container: HTMLElement) => {
      for (const node of Array.from(container.children)) {
        if (!isElementNode(node)) continue;
        const tag = node.tagName;
        if (tag === 'DIV' && !node.querySelector('table') && !node.classList.contains('katex-display')) {
          collectFromContainer(node);
        } else if (tag === 'UL' || tag === 'OL') {
          units.push(...decomposeListIntoUnits(doc, node));
        } else {
          units.push(node.cloneNode(true) as HTMLElement);
        }
      }
    };
    collectFromContainer(child);
  }

  return units;
}

/**
 * Spezza una tabella molto alta in più tabelle con <thead> ripetuto se supera l'altezza pagina.
 */
function splitTableUnitIfOversized(
  doc: Document,
  unit: HTMLElement,
  measureHost: HTMLElement,
  maxH: number
): HTMLElement[] {
  const table = unit.tagName === 'TABLE' ? (unit as HTMLTableElement) : unit.querySelector('table');
  if (!table || !table.tBodies[0] || table.tBodies[0].rows.length <= 1) {
    return [unit];
  }

  measureHost.innerHTML = '';
  measureHost.appendChild(unit);
  if (measureHost.getBoundingClientRect().height <= maxH) {
    measureHost.innerHTML = '';
    return [unit];
  }
  measureHost.innerHTML = '';

  const rows = Array.from(table.tBodies[0].rows);
  const headHtml = table.tHead ? table.tHead.outerHTML : '';
  const tableClass = table.className;
  const result: HTMLElement[] = [];

  let chunkRows: HTMLTableRowElement[] = [];
  const makeChunkEl = (rList: HTMLTableRowElement[]) => {
    const t = doc.createElement('table');
    t.className = tableClass;
    if (headHtml) t.insertAdjacentHTML('beforeend', headHtml);
    const tb = doc.createElement('tbody');
    rList.forEach((r) => tb.appendChild(r.cloneNode(true)));
    t.appendChild(tb);
    return t;
  };

  for (const row of rows) {
    const trial = makeChunkEl([...chunkRows, row]);
    measureHost.innerHTML = '';
    measureHost.appendChild(trial);
    const h = measureHost.getBoundingClientRect().height;
    measureHost.innerHTML = '';

    if (chunkRows.length > 0 && h > maxH) {
      result.push(makeChunkEl(chunkRows));
      chunkRows = [row];
    } else {
      chunkRows.push(row);
    }
  }
  if (chunkRows.length > 0) {
    result.push(makeChunkEl(chunkRows));
  }

  return result;
}

/**
 * Impaginazione a PAGINE FISICHE SEPARATE (<div class="pdf-page">):
 * ogni pagina viene assemblata con margine di sicurezza (~9% di margine per differenze di
 * wrapping tra DOM e Canvas) e renderizzata separatamente, rendendo MATEMATICAMENTE IMPOSSIBILE
 * qualsiasi riga, box, elenco o formula tagliata a metà tra due pagine.
 */
async function renderMultiPageHtmlToPdf(params: {
  htmlDoc: string;
  filename: string;
  viewportWidthPx: number;
  marginXMm: number;
  marginTopMm: number;
  marginBottomMm: number;
  footerLeft: string;
  dateStr: string;
  paginationMode: 'summary' | 'infographic';
  authToken?: string;
}): Promise<void> {
  const {
    htmlDoc,
    filename,
    viewportWidthPx,
    marginXMm,
    marginTopMm,
    marginBottomMm,
    footerLeft,
    dateStr,
    paginationMode,
    authToken,
  } = params;

  const pageWidthMm = 210;
  const pageHeightMm = 297;
  const contentWidthMm = pageWidthMm - marginXMm * 2;
  const contentHeightMm = pageHeightMm - marginTopMm - marginBottomMm;
  const pageHeightPx = Math.floor(viewportWidthPx * (contentHeightMm / contentWidthMm));
  // 9% di margine di sicurezza per eventuali differenze di wrapping del motore Canvas
  const safePageHeightPx = Math.floor(pageHeightPx * 0.91);

  const [{ jsPDF }, html2canvasModule] = await Promise.all([
    import('jspdf'),
    import('html2canvas-pro'),
  ]);
  const html2canvas = html2canvasModule.default;

  const { iframe, doc, root } = await mountOffscreenIframe(htmlDoc, viewportWidthPx, pageHeightPx * 2);

  try {
    const rawUnits = extractAtomicUnits(doc, root, paginationMode);

    // Prepara un host di misura esatto (stessa classe di stile del contenuto, zero scrollbar)
    const measureHost = doc.createElement('div');
    measureHost.className = paginationMode === 'summary' ? 'pdf-page summary-body' : 'pdf-page';
    measureHost.style.width = `${viewportWidthPx}px`;
    measureHost.style.overflow = 'hidden';

    // Sostituisce #pdf-root con le pagine fisiche separate
    root.innerHTML = '';
    root.appendChild(measureHost);

    // Eventuale split di tabelle più alte di una singola pagina
    const atomicUnits: HTMLElement[] = [];
    for (const u of rawUnits) {
      if (u.tagName === 'TABLE' || (u.tagName === 'DIV' && u.querySelector('table'))) {
        atomicUnits.push(...splitTableUnitIfOversized(doc, u, measureHost, safePageHeightPx));
      } else {
        atomicUnits.push(u);
      }
    }
    measureHost.remove();

    // Costruisce i contenitori .pdf-page uno alla volta misurando l'altezza reale cumulativa
    const pages: HTMLElement[] = [];
    const createPageEl = () => {
      const p = doc.createElement('div');
      p.className = paginationMode === 'summary' ? 'pdf-page summary-body' : 'pdf-page';
      p.style.width = `${viewportWidthPx}px`;
      p.style.background = '#ffffff';
      p.style.overflow = 'hidden';
      p.style.paddingBottom = '4px';
      root.appendChild(p);
      pages.push(p);
      return p;
    };

    let currentPage = createPageEl();

    for (const unit of atomicUnits) {
      currentPage.appendChild(unit);
      const h = currentPage.getBoundingClientRect().height;

      if (currentPage.children.length > 1 && h > safePageHeightPx) {
        currentPage.removeChild(unit);

        // Evita titoli orfani in fondo alla pagina: porta il titolo nella pagina nuova con il suo contenuto
        const carryOver: HTMLElement[] = [];
        while (
          currentPage.children.length > 1 &&
          isElementNode(currentPage.lastElementChild) &&
          isHeadingEl(currentPage.lastElementChild)
        ) {
          const hEl = currentPage.lastElementChild;
          currentPage.removeChild(hEl);
          carryOver.unshift(hEl);
        }

        currentPage = createPageEl();
        for (const c of carryOver) currentPage.appendChild(c);
        currentPage.appendChild(unit);
      }
    }

    // Rimuove eventuali pagine vuote residue
    const nonEmptyPages = pages.filter((p) => p.children.length > 0);
    const totalPages = nonEmptyPages.length || 1;

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const cleanFooterLeft = sanitizePdfFooterText(footerLeft);
    const cleanDate = sanitizePdfFooterText(dateStr);

    // Nasconde tutte le pagine e le renderizza una alla volta così l'iframe ha sempre altezza esatta
    nonEmptyPages.forEach((p) => {
      p.style.display = 'none';
    });

    for (let pageIdx = 0; pageIdx < nonEmptyPages.length; pageIdx++) {
      if (pageIdx > 0) pdf.addPage();
      const pageEl = nonEmptyPages[pageIdx];
      pageEl.style.display = 'block';

      const actualH = Math.max(20, Math.ceil(pageEl.scrollHeight));
      iframe.style.height = `${actualH + 80}px`;

      const canvas = await html2canvas(pageEl, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
        width: viewportWidthPx,
        height: actualH,
        windowWidth: viewportWidthPx,
        windowHeight: actualH + 80,
        scrollX: 0,
        scrollY: 0,
        logging: false,
      });

      pageEl.style.display = 'none';

      // JPEG 0.95 a 2x (~200 DPI): 10x più veloce in jsPDF e file 5x più leggero mantenendo nitidezza perfetta
      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      let drawW = contentWidthMm;
      let drawH = (canvas.height / canvas.width) * contentWidthMm;

      // Rete di sicurezza: se il canvas sfora leggermente, scala in proporzione senza MAI tagliare nulla
      if (drawH > contentHeightMm) {
        const ratio = contentHeightMm / drawH;
        drawH = contentHeightMm;
        drawW = contentWidthMm * ratio;
      }
      const offsetX = marginXMm + (contentWidthMm - drawW) / 2;
      pdf.addImage(imgData, 'JPEG', offsetX, marginTopMm, drawW, drawH, undefined, 'FAST');

      // Footer vettoriale pulito su ogni pagina
      const footerLineY = pageHeightMm - 11;
      const footerTextY = pageHeightMm - 7;
      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.25);
      pdf.line(marginXMm, footerLineY, pageWidthMm - marginXMm, footerLineY);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(100, 116, 139);
      pdf.text(cleanFooterLeft, marginXMm, footerTextY);
      pdf.text(
        `Generato il ${cleanDate}  |  Pag. ${pageIdx + 1} di ${totalPages}`,
        pageWidthMm - marginXMm,
        footerTextY,
        { align: 'right' }
      );
    }

    savePdfReliably(pdf, filename, authToken);
  } finally {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  }
}

/**
 * 1. PDF RIASSUNTO COMPLETO / VERIFICA SCRITTA STAMPABILE (A4 verticale multi-pagina, download diretto)
 */
export async function exportSummaryElementToPdf(
  element: HTMLElement,
  options: PdfExportOptions
): Promise<void> {
  const { title, subtitle, subjectLabel, filenamePrefix, authToken } = options;
  const katexStyles = extractKatexStylesOnly();
  const cloned = element.cloneNode(true) as HTMLElement;
  cloned.querySelectorAll('[data-no-print="true"]').forEach((el) => el.remove());
  // Rimuove MathML nascosto per evitare duplicazioni di testo nei canvas delle formule KaTeX
  cloned.querySelectorAll('.katex-mathml').forEach((el) => el.remove());

  const cleanTitle = title.trim() || 'Riassunto di Studio';
  const safeTitle = escapeHtml(cleanTitle);

  // Evita la duplicazione del titolo principale (già mostrato in .doc-header)
  const firstHeading = cloned.querySelector('h1, h2');
  if (firstHeading) {
    const normHeading = (firstHeading.textContent || '')
      .replace(/[*_`🌌📚🎯✅]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    const normTitle = cleanTitle.replace(/\s+/g, ' ').trim().toLowerCase();
    if (normHeading === normTitle) {
      firstHeading.remove();
    }
  }

  const dateStr = new Date().toLocaleDateString('it-IT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const prefix =
    filenamePrefix ||
    (/verifica/i.test(cleanTitle) ? 'Verifica' : 'Riassunto');
  const filename = buildPdfFilename(prefix, cleanTitle);

  const htmlDoc = `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8" />
  <base href="${escapeHtml(window.location.origin)}/" />
  <title>${safeTitle}</title>
  ${katexStyles}
  <style>
    * { box-sizing: border-box; }
    html, body {
      background: #ffffff !important;
      color: #0f172a !important;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      margin: 0;
      padding: 0;
      width: 680px;
      overflow: hidden;
    }
    #pdf-root {
      width: 680px;
      background: #ffffff;
      padding: 0;
      margin: 0;
    }
    .doc-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2.5px solid #0284c7;
      padding-bottom: 10px;
      margin-bottom: 16px;
    }
    .doc-brand { display: flex; align-items: center; gap: 10px; }
    .doc-logo {
      width: 34px; height: 34px; border-radius: 10px;
      background: linear-gradient(135deg, #0284c7, #4f46e5);
      display: flex; align-items: center; justify-content: center;
      font-size: 18px; color: #ffffff; flex-shrink: 0;
    }
    .doc-title { font-size: 16px; font-weight: 800; color: #0f172a; margin: 0; }
    .doc-sub { font-size: 11px; color: #475569; margin: 2px 0 0 0; }
    .doc-meta { text-align: right; font-size: 11px; color: #475569; flex-shrink: 0; margin-left: 12px; }
    .doc-meta-subj { font-weight: 800; color: #0284c7; font-size: 12px; }

    .summary-body { font-size: 12.5px; line-height: 1.72; color: #1e293b; }
    .summary-body h1, .summary-body h2 {
      font-size: 15px; font-weight: 800; color: #0c4a6e;
      margin: 16px 0 8px 0; padding-bottom: 4px;
      border-bottom: 1.5px solid #bae6fd;
    }
    .summary-body h3, .summary-body h4 {
      font-size: 13.5px; font-weight: 800; color: #1e3a8a;
      margin: 14px 0 6px 0;
    }
    .summary-body p { margin: 0 0 9px 0; color: #1e293b; }
    .summary-body ul, .summary-body ol { margin: 3px 0 8px 0; padding-left: 20px; }
    .summary-body .pdf-list-unit { margin: 0 0 6px 0; padding-left: 20px; }
    .summary-body .pdf-sublist { margin: 4px 0 2px 0; padding-left: 18px; list-style-type: circle; }
    .summary-body .pdf-sublist-unit { margin: 0 0 5px 0; padding-left: 38px; list-style-type: circle; }
    .summary-body li { margin-bottom: 4px; color: #1e293b; }
    .summary-body li:last-child { margin-bottom: 0; }
    .summary-body strong { font-weight: 700; color: #0369a1; }
    .summary-body em { font-style: italic; color: #334155; }
    .summary-body hr { border: 0; border-top: 1px solid #cbd5e1; margin: 14px 0; }
    .summary-body blockquote {
      margin: 10px 0 14px 0;
      padding: 12px 14px;
      background: #ecfdf5 !important;
      border-left: 4px solid #10b981;
      border-radius: 0 10px 10px 0;
      color: #064e3b !important;
    }
    .summary-body blockquote strong { color: #065f46 !important; }
    .summary-body blockquote li, .summary-body blockquote p { color: #064e3b !important; }
    .summary-body code {
      background: #f1f5f9; color: #be185d;
      padding: 1px 5px; border-radius: 4px; font-size: 11.5px;
    }
    .summary-body .katex {
      font-size: 1.02em; line-height: 1.4; display: inline-block;
      vertical-align: baseline; padding: 1px 1px; color: #0f172a !important;
      font-family: KaTeX_Main, "Times New Roman", Georgia, serif;
    }
    .summary-body .katex * { color: #0f172a !important; }
    .summary-body .katex .frac-line { border-bottom-width: 1px !important; }
    .summary-body .katex-mathml { display: none !important; }
    .summary-body .katex-display { display: block; margin: 10px 0; text-align: center; }
    .summary-body .katex .mfrac { margin: 0 2px; vertical-align: middle; }

    .summary-body table {
      width: 100%;
      border-collapse: collapse;
      margin: 10px 0 14px 0;
      font-size: 11.5px;
      line-height: 1.45;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      overflow: hidden;
    }
    .summary-body thead {
      background: #e0f2fe !important;
      color: #0c4a6e !important;
    }
    .summary-body th {
      text-align: left;
      font-weight: 800;
      color: #0c4a6e !important;
      padding: 8px 10px;
      border: 1px solid #bae6fd;
    }
    .summary-body td {
      padding: 7px 10px;
      border: 1px solid #e2e8f0;
      color: #1e293b !important;
      vertical-align: top;
    }
    .summary-body tbody tr:nth-child(even) {
      background: #f8fafc !important;
    }
  </style>
</head>
<body>
  <div id="pdf-root">
    <div class="doc-header">
      <div class="doc-brand">
        <div class="doc-logo">🦉</div>
        <div>
          <div class="doc-title">${safeTitle}</div>
          <div class="doc-sub">${escapeHtml(subtitle || 'Riassunto di studio generato con Socrate')}</div>
        </div>
      </div>
      <div class="doc-meta">
        ${subjectLabel ? `<div class="doc-meta-subj">${escapeHtml(subjectLabel)}</div>` : ''}
        <div>${dateStr}</div>
      </div>
    </div>
    <div class="summary-body">${cloned.innerHTML}</div>
  </div>
</body>
</html>`;

  await renderMultiPageHtmlToPdf({
    htmlDoc,
    filename,
    viewportWidthPx: 680,
    marginXMm: 15,
    marginTopMm: 14,
    marginBottomMm: 16,
    footerLeft: subjectLabel ? `Socrate | ${subjectLabel}` : 'Socrate | AI Tutor Socratico',
    dateStr,
    paginationMode: 'summary',
    authToken,
  });
}

/**
 * 2. PDF MAPPA MENTALE: Diagramma radiale vettoriale SVG in A4 Orizzontale (download diretto)
 */
export async function exportMindMapToPdf(
  data: MindMapData,
  options: { subjectLabel?: string; authToken?: string }
): Promise<void> {
  const svgMarkup = buildRadialMindMapSvg(data);
  const safeTitle = escapeHtml(`Mappa Mentale: ${data.centralTopic}`);
  const dateStr = new Date().toLocaleDateString('it-IT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const filename = buildPdfFilename('Mappa_Mentale', data.centralTopic);

  const rasterized = await rasterizeSvgToPng(svgMarkup);
  const stageInner = rasterized
    ? `<img src="${rasterized.dataUrl}" alt="${safeTitle}" style="max-width:100%;max-height:645px;width:auto;height:auto;object-fit:contain;display:block;" />`
    : svgMarkup;

  const viewportW = 1122;
  const viewportH = 794;

  const htmlDoc = `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      background: #ffffff !important;
      color: #0f172a !important;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      margin: 0;
      padding: 0;
      width: ${viewportW}px;
      height: ${viewportH}px;
      overflow: hidden;
    }
    #pdf-root {
      display: flex;
      flex-direction: column;
      width: ${viewportW}px;
      height: ${viewportH}px;
      padding: 22px 28px 18px 28px;
      background: #ffffff;
    }
    .mm-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2px solid #4f46e5;
      padding-bottom: 8px;
      margin-bottom: 10px;
      flex-shrink: 0;
    }
    .mm-brand { display: flex; align-items: center; gap: 10px; }
    .mm-logo {
      width: 32px; height: 32px; border-radius: 9px;
      background: linear-gradient(135deg, #0284c7, #4f46e5);
      display: flex; align-items: center; justify-content: center; font-size: 17px;
      flex-shrink: 0;
    }
    .mm-title { font-size: 16px; font-weight: 800; color: #0f172a; margin: 0; }
    .mm-sub { font-size: 11px; color: #475569; margin: 2px 0 0 0; }
    .mm-badges { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .mm-cov {
      padding: 4px 10px; border-radius: 999px;
      background: #ecfdf5; border: 1px solid #6ee7b7;
      color: #065f46; font-size: 11px; font-weight: 700;
    }
    .mm-subj {
      padding: 4px 10px; border-radius: 999px;
      background: #eef2ff; border: 1px solid #c7d2fe;
      color: #3730a3; font-size: 11px; font-weight: 800;
    }
    .svg-stage {
      flex: 1;
      width: 100%;
      min-height: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .svg-stage svg {
      max-width: 100%;
      max-height: 645px;
      width: auto;
      height: auto;
      display: block;
    }
    .mm-footer {
      margin-top: 8px; padding-top: 6px; border-top: 1px solid #e2e8f0;
      font-size: 10px; color: #64748b; display: flex; justify-content: space-between;
      flex-shrink: 0;
    }
  </style>
</head>
<body>
  <div id="pdf-root">
    <div class="mm-header">
      <div class="mm-brand">
        <div class="mm-logo">🦉</div>
        <div>
          <h1 class="mm-title">${safeTitle}</h1>
          <p class="mm-sub">${escapeHtml(data.subtitle || 'Mappa Mentale di studio | Socrate')}</p>
        </div>
      </div>
      <div class="mm-badges">
        ${data.pagesCovered ? `<span class="mm-cov">✓ ${escapeHtml(data.pagesCovered)}</span>` : ''}
        ${options.subjectLabel ? `<span class="mm-subj">${escapeHtml(options.subjectLabel)}</span>` : ''}
      </div>
    </div>
    <div class="svg-stage">${stageInner}</div>
    <div class="mm-footer">
      <span>Socrate | Mappa Mentale Vettoriale</span>
      <span>Generata il ${dateStr}</span>
    </div>
  </div>
</body>
</html>`;

  const [{ jsPDF }, html2canvasModule] = await Promise.all([
    import('jspdf'),
    import('html2canvas-pro'),
  ]);
  const html2canvas = html2canvasModule.default;

  const { iframe, root } = await mountOffscreenIframe(htmlDoc, viewportW, viewportH);

  try {
    const canvas = await html2canvas(root, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      width: viewportW,
      height: viewportH,
      windowWidth: viewportW,
      windowHeight: viewportH,
      scrollX: 0,
      scrollY: 0,
      logging: false,
    });

    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    pdf.addImage(imgData, 'JPEG', 0, 0, 297, 210, undefined, 'FAST');
    savePdfReliably(pdf, filename, options.authToken);
  } finally {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  }
}

/**
 * 3. PDF INFOGRAFICA STRUTTURATA: Scheda editoriale multi-colonna (A4 verticale, download diretto)
 */
const INFO_PALETTES = [
  { bg: '#f0f9ff', border: '#7dd3fc', head: '#0369a1', badge: '#0284c7' },
  { bg: '#ecfdf5', border: '#6ee7b7', head: '#047857', badge: '#059669' },
  { bg: '#f5f3ff', border: '#c4b5fd', head: '#6d28d9', badge: '#7c3aed' },
  { bg: '#fffbeb', border: '#fcd34d', head: '#b45309', badge: '#d97706' },
  { bg: '#fff1f2', border: '#fda4af', head: '#be123c', badge: '#e11d48' },
  { bg: '#eef2ff', border: '#a5b4fc', head: '#3730a3', badge: '#4f46e5' },
];

export async function exportInfographicToPdf(
  data: InfographicData,
  options: { subjectLabel?: string; authToken?: string }
): Promise<void> {
  const safeTitle = escapeHtml(`Infografica: ${data.title}`);
  const dateStr = new Date().toLocaleDateString('it-IT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const filename = buildPdfFilename('Infografica', data.title);

  const highlightsHtml =
    data.highlights && data.highlights.length > 0
      ? `<div class="kpi-grid">${data.highlights
          .slice(0, 4)
          .map(
            (hl, idx) => `
          <div class="kpi-card" style="border-top-color:${INFO_PALETTES[idx % INFO_PALETTES.length].badge};">
            <div class="kpi-label">${escapeHtml(hl.icon || '⚡')} ${escapeHtml(hl.label)}</div>
            <div class="kpi-value">${escapeHtml(hl.value)}</div>
          </div>`
          )
          .join('')}</div>`
      : '';

  const allSections = data.sections || [];
  const sectionRowsHtml: string[] = [];
  for (let i = 0; i < allSections.length; i += 2) {
    const pair = allSections.slice(i, i + 2);
    const colsClass = pair.length === 1 ? 'sec-row sec-row-single' : 'sec-row';
    const cardsHtml = pair
      .map((sec, offset) => {
        const idx = i + offset;
        const p = INFO_PALETTES[idx % INFO_PALETTES.length];
        return `
        <div class="sec-card" style="background:${p.bg};border-color:${p.border};">
          <div class="sec-head">
            <div class="sec-head-left">
              <span class="sec-icon" style="background:${p.badge};">${escapeHtml(sec.icon || String(idx + 1))}</span>
              <h3 class="sec-title" style="color:${p.head};">${escapeHtml(sec.title)}</h3>
            </div>
            ${sec.pages ? `<span class="sec-pages">${escapeHtml(sec.pages)}</span>` : ''}
          </div>
          <ul class="sec-list">
            ${(sec.points || [])
              .map(
                (pt) => `<li><span class="sec-dot" style="background:${p.badge};"></span><span>${escapeHtml(pt)}</span></li>`
              )
              .join('')}
          </ul>
        </div>`;
      })
      .join('');
    sectionRowsHtml.push(`<div class="${colsClass}">${cardsHtml}</div>`);
  }

  const timelineHtml =
    data.timeline && data.timeline.length > 0
      ? `
      <div class="block-box timeline-box">
        <div class="block-title" style="color:#3730a3;">⏱️ LINEA DEL TEMPO &amp; SEQUENZA FASI</div>
        <div class="tl-list">
          ${data.timeline
            .map(
              (item) => `
            <div class="tl-row">
              <div class="tl-when">${escapeHtml(item.when)}</div>
              <div class="tl-dot-col"><span class="tl-dot"></span></div>
              <div class="tl-event">${escapeHtml(item.event)}</div>
            </div>`
            )
            .join('')}
        </div>
      </div>`
      : '';

  const causeEffectHtml =
    data.causeEffect && data.causeEffect.length > 0
      ? `
      <div class="block-box ce-box">
        <div class="block-title" style="color:#065f46;">🔗 NESSI CAUSA → CONSEGUENZA</div>
        <div class="ce-list">
          ${data.causeEffect
            .map(
              (pair) => `
            <div class="ce-row">
              <div class="ce-cause">${escapeHtml(pair.cause)}</div>
              <div class="ce-arrow">➔</div>
              <div class="ce-effect">${escapeHtml(pair.effect)}</div>
            </div>`
            )
            .join('')}
        </div>
      </div>`
      : '';

  const examTipsHtml =
    data.examTips && data.examTips.length > 0
      ? `
      <div class="block-box tips-box">
        <div class="block-title" style="color:#92400e;">🎯 PUNTI CALDI PER L'INTERROGAZIONE</div>
        <ul class="tips-list">
          ${data.examTips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join('')}
        </ul>
      </div>`
      : '';

  const htmlDoc = `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      background: #ffffff !important;
      color: #0f172a !important;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      margin: 0;
      padding: 0;
      width: 704px;
      overflow: hidden;
    }
    #pdf-root {
      width: 704px;
      background: #ffffff;
      margin: 0;
      padding: 0;
    }
    .hero {
      border-radius: 14px;
      background: linear-gradient(135deg, #0284c7 0%, #4338ca 60%, #6d28d9 100%);
      color: #ffffff;
      padding: 16px 20px;
      margin-bottom: 12px;
    }
    .hero-top {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 6px;
    }
    .hero-pill {
      padding: 2px 9px; border-radius: 999px;
      background: rgba(255,255,255,0.22);
      font-size: 9.5px; font-weight: 800; letter-spacing: 0.7px; text-transform: uppercase;
    }
    .hero-cov {
      padding: 2px 9px; border-radius: 999px;
      background: #d1fae5; color: #065f46;
      font-size: 10px; font-weight: 800;
    }
    .hero-title { font-size: 19px; font-weight: 900; margin: 0; line-height: 1.2; color: #ffffff; }
    .hero-sub { font-size: 11.5px; color: #e0f2fe; margin: 4px 0 0 0; }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 12px;
    }
    .kpi-card {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-top-width: 3px;
      border-radius: 10px;
      padding: 8px 10px;
    }
    .kpi-label { font-size: 8.5px; font-weight: 800; color: #475569; text-transform: uppercase; letter-spacing: 0.4px; }
    .kpi-value { font-size: 12.5px; font-weight: 900; color: #0f172a; margin-top: 3px; line-height: 1.25; }

    .sec-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-bottom: 10px;
    }
    .sec-row-single {
      grid-template-columns: 1fr;
    }
    .sec-card {
      border-width: 1.5px;
      border-style: solid;
      border-radius: 12px;
      padding: 11px 12px;
    }
    .sec-head {
      display: flex; justify-content: space-between; align-items: flex-start; gap: 6px;
      margin-bottom: 7px;
    }
    .sec-head-left { display: flex; align-items: center; gap: 7px; }
    .sec-icon {
      width: 22px; height: 22px; border-radius: 7px; color: #ffffff;
      display: flex; align-items: center; justify-content: center;
      font-size: 12px; font-weight: 800; flex-shrink: 0;
    }
    .sec-title { font-size: 12px; font-weight: 800; margin: 0; line-height: 1.25; }
    .sec-pages {
      background: #ffffff; border: 1px solid #cbd5e1; color: #334155;
      padding: 1px 7px; border-radius: 999px; font-size: 9px; font-weight: 700; white-space: nowrap;
    }
    .sec-list { list-style: none; padding: 0; margin: 0; }
    .sec-list li {
      display: flex; align-items: flex-start; gap: 6px;
      font-size: 10.8px; line-height: 1.42; color: #0f172a;
      margin-bottom: 4.5px;
    }
    .sec-list li:last-child { margin-bottom: 0; }
    .sec-dot { width: 5px; height: 5px; border-radius: 999px; margin-top: 5px; flex-shrink: 0; }

    .block-box {
      border-radius: 12px;
      padding: 11px 14px;
      margin-bottom: 10px;
    }
    .block-title {
      font-size: 10.5px; font-weight: 900; letter-spacing: 0.6px;
      margin-bottom: 8px;
    }
    .timeline-box { background: #eef2ff; border: 1.5px solid #a5b4fc; }
    .tl-list { display: flex; flex-direction: column; gap: 5px; }
    .tl-row { display: grid; grid-template-columns: 115px 18px 1fr; align-items: center; gap: 6px; }
    .tl-when {
      background: #4338ca; color: #ffffff; font-size: 9.5px; font-weight: 800;
      padding: 2.5px 7px; border-radius: 6px; text-align: center;
    }
    .tl-dot-col { display: flex; justify-content: center; }
    .tl-dot { width: 7px; height: 7px; border-radius: 999px; background: #4338ca; }
    .tl-event { font-size: 10.8px; color: #0f172a; line-height: 1.35; }

    .ce-box { background: #ecfdf5; border: 1.5px solid #6ee7b7; }
    .ce-list { display: flex; flex-direction: column; gap: 6px; }
    .ce-row {
      display: grid; grid-template-columns: 1fr 24px 1fr; align-items: center; gap: 8px;
      background: #ffffff; border: 1px solid #a7f3d0; border-radius: 8px; padding: 6px 10px;
    }
    .ce-cause { font-size: 10.8px; font-weight: 700; color: #0f172a; line-height: 1.35; }
    .ce-arrow { text-align: center; font-size: 13px; font-weight: 900; color: #059669; }
    .ce-effect { font-size: 10.8px; color: #1e293b; line-height: 1.35; }

    .tips-box { background: #fffbeb; border: 1.5px solid #f59e0b; }
    .tips-list { margin: 0; padding-left: 16px; }
    .tips-list li { font-size: 11px; color: #1e293b; line-height: 1.45; margin-bottom: 4px; }
    .tips-list li:last-child { margin-bottom: 0; }
  </style>
</head>
<body>
  <div id="pdf-root">
    <div class="hero">
      <div class="hero-top">
        <span class="hero-pill">🦉 ${escapeHtml(options.subjectLabel || 'Infografica di Studio')}</span>
        ${data.pagesCovered ? `<span class="hero-cov">✓ ${escapeHtml(data.pagesCovered)}</span>` : ''}
      </div>
      <h1 class="hero-title">${escapeHtml(data.title)}</h1>
      ${data.subtitle ? `<p class="hero-sub">${escapeHtml(data.subtitle)}</p>` : ''}
    </div>
    ${highlightsHtml}
    ${sectionRowsHtml.join('')}
    ${timelineHtml}
    ${causeEffectHtml}
    ${examTipsHtml}
  </div>
</body>
</html>`;

  await renderMultiPageHtmlToPdf({
    htmlDoc,
    filename,
    viewportWidthPx: 704,
    marginXMm: 12,
    marginTopMm: 11,
    marginBottomMm: 15,
    footerLeft: options.subjectLabel
      ? `Socrate | Infografica di Studio (${options.subjectLabel})`
      : 'Socrate | Infografica Strutturata di Studio',
    dateStr,
    paginationMode: 'infographic',
    authToken: options.authToken,
  });
}

/**
 * 4. PDF INFOGRAFICA ILLUSTRATA (Poster 16:9 generato da Gemini Image -> A4 Orizzontale, download diretto)
 */
export async function exportPosterImageToPdf(
  imageDataUrl: string,
  options: { title: string; subjectLabel?: string; pagesCovered?: string; authToken?: string }
): Promise<void> {
  const dateStr = new Date().toLocaleDateString('it-IT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const filename = buildPdfFilename('Infografica', options.title);

  const [{ jsPDF }, img] = await Promise.all([
    import('jspdf'),
    loadImageElement(imageDataUrl),
  ]);

  let finalDataUrl = imageDataUrl;
  let format: 'PNG' | 'JPEG' = 'PNG';

  if (/^data:image\/jpe?g/i.test(imageDataUrl)) {
    format = 'JPEG';
  } else if (/^data:image\/png/i.test(imageDataUrl)) {
    format = 'PNG';
  } else {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 1920;
    canvas.height = img.naturalHeight || 1080;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      finalDataUrl = canvas.toDataURL('image/jpeg', 0.94);
      format = 'JPEG';
    }
  }

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 297;
  const pageH = 210;
  const marginX = 6;
  const marginTop = 6;
  const maxW = pageW - marginX * 2;
  const maxH = pageH - marginTop - 16;

  const natW = img.naturalWidth || 16;
  const natH = img.naturalHeight || 9;
  const ratio = Math.min(maxW / natW, maxH / natH);
  const drawW = natW * ratio;
  const drawH = natH * ratio;
  const offsetX = (pageW - drawW) / 2;
  const offsetY = marginTop + (maxH - drawH) / 2;

  pdf.addImage(finalDataUrl, format, offsetX, offsetY, drawW, drawH, undefined, 'FAST');

  const lineY = pageH - 11;
  const textY = pageH - 6.5;
  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.25);
  pdf.line(marginX, lineY, pageW - marginX, lineY);

  const leftParts = ['Socrate | Infografica Illustrata'];
  if (options.subjectLabel) leftParts.push(`(${options.subjectLabel})`);
  if (options.pagesCovered) leftParts.push(`- ${options.pagesCovered}`);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text(sanitizePdfFooterText(leftParts.join(' ')), marginX, textY);
  pdf.text(`Generata il ${sanitizePdfFooterText(dateStr)}`, pageW - marginX, textY, {
    align: 'right',
  });

  savePdfReliably(pdf, filename, options.authToken);
}
