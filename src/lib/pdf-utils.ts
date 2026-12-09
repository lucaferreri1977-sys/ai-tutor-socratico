/**
 * Utility client-side per:
 * 1. Contare automaticamente le pagine di un PDF caricato (senza librerie pesanti).
 * 2. Generare 3 tipi di PDF vettoriali ad alto contrasto su carta bianca (100% immuni dalla Dark Mode):
 *    - Riassunto editoriale completo (A4 verticale, con formule KaTeX nitide)
 *    - Mappa Mentale a raggiera vettoriale SVG (A4 orizzontale)
 *    - Infografica Strutturata multi-colonna (A4 verticale)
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
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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
 * completamente gli stili Tailwind dark-mode che rovinerebbero i colori di stampa.
 * Risolve gli URL relativi dei font KaTeX in URL assoluti per funzionare nell'iframe di stampa.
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
            // Riscrive gli URL relativi dei @font-face in URL assoluti e forza font-display: swap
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

function openPrintIframe(htmlDoc: string, landscape = false): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-9999px';
  iframe.style.top = '0';
  // Viewport reale A4 (orizzontale o verticale) così Chrome/Safari su macOS rispettano @page landscape
  iframe.style.width = landscape ? '1122px' : '794px';
  iframe.style.height = landscape ? '794px' : '1122px';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentWindow?.document;
  if (!iframeDoc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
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
      }, 2500);
    }
  };

  // Attende il caricamento completo dei font (inclusi i font KaTeX) con timeout di sicurezza
  const fontsReady =
    iframeDoc.fonts && typeof iframeDoc.fonts.ready?.then === 'function'
      ? iframeDoc.fonts.ready
      : Promise.resolve();

  Promise.race([
    fontsReady.then(() => new Promise((r) => setTimeout(r, 150))),
    new Promise((r) => setTimeout(r, 1200)),
  ]).then(triggerPrint);
}

/**
 * 1. PDF RIASSUNTO — Dispensa editoriale completa ad alto contrasto su carta bianca (A4 verticale)
 */
export function exportSummaryElementToPdf(element: HTMLElement, options: PdfExportOptions): void {
  const { title, subtitle, subjectLabel } = options;
  const katexStyles = extractKatexStylesOnly();
  const cloned = element.cloneNode(true) as HTMLElement;
  cloned.querySelectorAll('[data-no-print="true"]').forEach((el) => el.remove());

  const safeTitle = escapeHtml(title.trim() || 'Riassunto di Studio — Socrate');
  const dateStr = new Date().toLocaleDateString('it-IT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const htmlDoc = `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8" />
  <base href="${escapeHtml(window.location.origin)}/" />
  <title>${safeTitle}</title>
  ${katexStyles}
  <style>
    @page { size: A4 portrait; margin: 14mm 15mm; }
    * { box-sizing: border-box; }
    html, body {
      background: #ffffff !important;
      color: #0f172a !important;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      margin: 0;
      padding: 0;
    }
    .doc-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2.5px solid #0284c7;
      padding-bottom: 10px;
      margin-bottom: 18px;
    }
    .doc-brand { display: flex; align-items: center; gap: 10px; }
    .doc-logo {
      width: 34px; height: 34px; border-radius: 10px;
      background: linear-gradient(135deg, #0284c7, #4f46e5);
      display: flex; align-items: center; justify-content: center;
      font-size: 18px; color: #ffffff;
    }
    .doc-title { font-size: 16px; font-weight: 800; color: #0f172a; margin: 0; }
    .doc-sub { font-size: 11px; color: #475569; margin: 2px 0 0 0; }
    .doc-meta { text-align: right; font-size: 11px; color: #475569; }
    .doc-meta-subj { font-weight: 800; color: #0284c7; font-size: 12px; }

    .summary-body { font-size: 12.5px; line-height: 1.72; color: #1e293b; }
    .summary-body h1, .summary-body h2 {
      font-size: 15px; font-weight: 800; color: #0c4a6e;
      margin: 18px 0 8px 0; padding-bottom: 4px;
      border-bottom: 1.5px solid #bae6fd;
      break-after: avoid;
    }
    .summary-body h3, .summary-body h4 {
      font-size: 13.5px; font-weight: 800; color: #1e3a8a;
      margin: 14px 0 6px 0;
      break-after: avoid;
    }
    .summary-body p { margin: 0 0 9px 0; color: #1e293b; }
    .summary-body ul, .summary-body ol { margin: 4px 0 10px 0; padding-left: 20px; }
    .summary-body li { margin-bottom: 5px; color: #1e293b; }
    .summary-body strong { font-weight: 700; color: #0369a1; }
    .summary-body em { font-style: italic; color: #334155; }
    .summary-body hr { border: 0; border-top: 1px solid #cbd5e1; margin: 14px 0; }
    .summary-body blockquote {
      margin: 12px 0 16px 0;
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
    .summary-body .katex-mathml {
      position: absolute !important;
      clip: rect(1px, 1px, 1px, 1px) !important;
      width: 1px !important;
      height: 1px !important;
      overflow: hidden !important;
      padding: 0 !important;
      border: 0 !important;
    }
    .summary-body .katex-display { display: block; margin: 10px 0; text-align: center; }
    .summary-body .katex .mfrac { margin: 0 2px; vertical-align: middle; }

    .summary-body table {
      width: 100%;
      border-collapse: collapse;
      margin: 12px 0 16px 0;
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
    .summary-body tr {
      break-inside: avoid;
    }

    .doc-footer {
      margin-top: 22px; padding-top: 8px; border-top: 1px solid #e2e8f0;
      font-size: 10px; color: #64748b; display: flex; justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="doc-header">
    <div class="doc-brand">
      <div class="doc-logo">🦉</div>
      <div>
        <h1 class="doc-title">${safeTitle}</h1>
        <p class="doc-sub">${escapeHtml(subtitle || 'Dispensa di studio generata con Socrate')}</p>
      </div>
    </div>
    <div class="doc-meta">
      ${subjectLabel ? `<div class="doc-meta-subj">${escapeHtml(subjectLabel)}</div>` : ''}
      <div>${dateStr}</div>
    </div>
  </div>
  <div class="summary-body">${cloned.innerHTML}</div>
  <div class="doc-footer">
    <span>Socrate — AI Tutor Socratico</span>
    <span>Generato il ${dateStr}</span>
  </div>
</body>
</html>`;

  openPrintIframe(htmlDoc);
}

/**
 * 2. PDF MAPPA MENTALE — Diagramma radiale vettoriale SVG in A4 Orizzontale (Landscape)
 */
export function exportMindMapToPdf(data: MindMapData, options: { subjectLabel?: string }): void {
  const svgMarkup = buildRadialMindMapSvg(data);
  const safeTitle = escapeHtml(`Mappa Mentale — ${data.centralTopic}`);
  const dateStr = new Date().toLocaleDateString('it-IT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const htmlDoc = `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    @page { size: 297mm 210mm; margin: 6mm 8mm; }
    * { box-sizing: border-box; }
    html, body {
      background: #ffffff !important;
      color: #0f172a !important;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      margin: 0;
      padding: 0;
      width: 100%;
    }
    .page-wrap {
      display: flex;
      flex-direction: column;
      width: 100%;
    }
    .mm-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2px solid #4f46e5;
      padding-bottom: 6px;
      margin-bottom: 8px;
    }
    .mm-brand { display: flex; align-items: center; gap: 8px; }
    .mm-logo {
      width: 28px; height: 28px; border-radius: 8px;
      background: linear-gradient(135deg, #0284c7, #4f46e5);
      display: flex; align-items: center; justify-content: center; font-size: 15px;
    }
    .mm-title { font-size: 14px; font-weight: 800; color: #0f172a; margin: 0; }
    .mm-sub { font-size: 10px; color: #475569; margin: 1px 0 0 0; }
    .mm-badges { display: flex; align-items: center; gap: 8px; }
    .mm-cov {
      padding: 3px 9px; border-radius: 999px;
      background: #ecfdf5; border: 1px solid #6ee7b7;
      color: #065f46; font-size: 10px; font-weight: 700;
    }
    .mm-subj {
      padding: 3px 9px; border-radius: 999px;
      background: #eef2ff; border: 1px solid #c7d2fe;
      color: #3730a3; font-size: 10px; font-weight: 800;
    }
    .svg-stage {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0;
    }
    .svg-stage svg {
      width: 100%;
      height: auto;
      max-height: 162mm;
      display: block;
    }
    .mm-footer {
      margin-top: 4px; padding-top: 4px; border-top: 1px solid #e2e8f0;
      font-size: 9px; color: #64748b; display: flex; justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="page-wrap">
    <div class="mm-header">
      <div class="mm-brand">
        <div class="mm-logo">🦉</div>
        <div>
          <h1 class="mm-title">${safeTitle}</h1>
          <p class="mm-sub">${escapeHtml(data.subtitle || 'Mappa Mentale di studio — Socrate')}</p>
        </div>
      </div>
      <div class="mm-badges">
        ${data.pagesCovered ? `<span class="mm-cov">✓ ${escapeHtml(data.pagesCovered)}</span>` : ''}
        ${options.subjectLabel ? `<span class="mm-subj">${escapeHtml(options.subjectLabel)}</span>` : ''}
      </div>
    </div>
    <div class="svg-stage">${svgMarkup}</div>
    <div class="mm-footer">
      <span>Socrate — Mappa Mentale Vettoriale</span>
      <span>Generata il ${dateStr}</span>
    </div>
  </div>
</body>
</html>`;

  openPrintIframe(htmlDoc, true);
}

/**
 * 3. PDF INFOGRAFICA STRUTTURATA — Scheda editoriale multi-colonna ad alto contrasto (A4 verticale)
 */
const INFO_PALETTES = [
  { bg: '#f0f9ff', border: '#7dd3fc', head: '#0369a1', badge: '#0284c7' },
  { bg: '#ecfdf5', border: '#6ee7b7', head: '#047857', badge: '#059669' },
  { bg: '#f5f3ff', border: '#c4b5fd', head: '#6d28d9', badge: '#7c3aed' },
  { bg: '#fffbeb', border: '#fcd34d', head: '#b45309', badge: '#d97706' },
  { bg: '#fff1f2', border: '#fda4af', head: '#be123c', badge: '#e11d48' },
  { bg: '#eef2ff', border: '#a5b4fc', head: '#3730a3', badge: '#4f46e5' },
];

export function exportInfographicToPdf(
  data: InfographicData,
  options: { subjectLabel?: string }
): void {
  const safeTitle = escapeHtml(`Infografica — ${data.title}`);
  const dateStr = new Date().toLocaleDateString('it-IT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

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

  const sectionsHtml = `<div class="sec-grid">${(data.sections || [])
    .map((sec, idx) => {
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
    .join('')}</div>`;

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
    @page { size: A4 portrait; margin: 11mm 12mm; }
    * { box-sizing: border-box; }
    html, body {
      background: #ffffff !important;
      color: #0f172a !important;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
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
      break-inside: avoid;
    }
    .kpi-label { font-size: 8.5px; font-weight: 800; color: #475569; text-transform: uppercase; letter-spacing: 0.4px; }
    .kpi-value { font-size: 12.5px; font-weight: 900; color: #0f172a; margin-top: 3px; line-height: 1.25; }

    .sec-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-bottom: 12px;
    }
    .sec-card {
      border-width: 1.5px;
      border-style: solid;
      border-radius: 12px;
      padding: 11px 12px;
      break-inside: avoid;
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
      break-inside: avoid;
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

    .doc-footer {
      margin-top: 8px; padding-top: 6px; border-top: 1px solid #e2e8f0;
      font-size: 9.5px; color: #64748b; display: flex; justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="hero">
    <div class="hero-top">
      <span class="hero-pill">🦉 ${escapeHtml(options.subjectLabel || 'Infografica di Studio')}</span>
      ${data.pagesCovered ? `<span class="hero-cov">✓ ${escapeHtml(data.pagesCovered)}</span>` : ''}
    </div>
    <h1 class="hero-title">${escapeHtml(data.title)}</h1>
    ${data.subtitle ? `<p class="hero-sub">${escapeHtml(data.subtitle)}</p>` : ''}
  </div>
  ${highlightsHtml}
  ${sectionsHtml}
  ${timelineHtml}
  ${causeEffectHtml}
  ${examTipsHtml}
  <div class="doc-footer">
    <span>Socrate — Infografica Strutturata di Studio</span>
    <span>Generata il ${dateStr}</span>
  </div>
</body>
</html>`;

  openPrintIframe(htmlDoc);
}

/**
 * 4. PDF INFOGRAFICA ILLUSTRATA (Poster 16:9 generato da Gemini Image -> A4 Orizzontale ad alta risoluzione)
 */
export function exportPosterImageToPdf(
  imageDataUrl: string,
  options: { title: string; subjectLabel?: string; pagesCovered?: string }
): void {
  const safeTitle = escapeHtml(`Infografica — ${options.title}`);
  const dateStr = new Date().toLocaleDateString('it-IT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const htmlDoc = `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    @page { size: 297mm 210mm; margin: 6mm; }
    * { box-sizing: border-box; }
    html, body {
      background: #ffffff !important;
      color: #0f172a !important;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      margin: 0;
      padding: 0;
      width: 100%;
    }
    .poster-page {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      min-height: 100%;
    }
    .poster-img-wrap {
      flex: 1;
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .poster-img {
      width: 100%;
      height: auto;
      max-height: 186mm;
      object-fit: contain;
      border-radius: 8px;
      display: block;
    }
    .poster-footer {
      width: 100%;
      margin-top: 4px;
      padding-top: 4px;
      border-top: 1px solid #e2e8f0;
      font-size: 9px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="poster-page">
    <div class="poster-img-wrap">
      <img src="${imageDataUrl}" alt="${safeTitle}" class="poster-img" />
    </div>
    <div class="poster-footer">
      <span>🦉 Socrate — Infografica Illustrata${options.subjectLabel ? ` (${escapeHtml(options.subjectLabel)})` : ''}${options.pagesCovered ? ` • ${escapeHtml(options.pagesCovered)}` : ''}</span>
      <span>Generata il ${dateStr}</span>
    </div>
  </div>
</body>
</html>`;

  openPrintIframe(htmlDoc, true);
}
