/**
 * Generatore SVG vettoriale per Mappe Mentali a raggiera (sinistra/destra dal nodo centrale)
 * stile XMind / NotebookLM, con calcolo matematico automatico delle altezze e word-wrap
 * per garantire zero sovrapposizioni e nitidezza perfetta in stampa A4 orizzontale.
 */

import type { MindMapData } from '@/components/MindMapRenderer';

interface BranchPalette {
  main: string;
  light: string;
  border: string;
  text: string;
}

const SVG_PALETTES: BranchPalette[] = [
  { main: '#0284c7', light: '#f0f9ff', border: '#7dd3fc', text: '#0c4a6e' }, // Sky
  { main: '#059669', light: '#ecfdf5', border: '#6ee7b7', text: '#064e3b' }, // Emerald
  { main: '#d97706', light: '#fffbeb', border: '#fcd34d', text: '#78350f' }, // Amber
  { main: '#7c3aed', light: '#f5f3ff', border: '#c4b5fd', text: '#4c1d95' }, // Violet
  { main: '#e11d48', light: '#fff1f2', border: '#fda4af', text: '#881337' }, // Rose
  { main: '#4f46e5', light: '#eef2ff', border: '#a5b4fc', text: '#312e81' }, // Indigo
  { main: '#0d9488', light: '#f0fdfa', border: '#5eead4', text: '#134e4a' }, // Teal
  { main: '#ea580c', light: '#fff7ed', border: '#fdba74', text: '#7c2d12' }, // Orange
];

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

interface LayoutLeaf {
  labelLines: string[];
  detailLines: string[];
  height: number;
}

interface LayoutBranch {
  titleLines: string[];
  pages?: string;
  icon: string;
  palette: BranchPalette;
  leaves: LayoutLeaf[];
  totalHeight: number;
  branchBoxHeight: number;
}

function measureBranch(
  branch: MindMapData['branches'][number],
  palette: BranchPalette
): LayoutBranch {
  const titleLines = wrapText(branch.title, 22);
  const branchBoxHeight = Math.max(44, 18 + titleLines.length * 16 + (branch.pages ? 14 : 0));

  const leaves: LayoutLeaf[] = (branch.children || []).map((child) => {
    const isObj = typeof child === 'object' && child !== null;
    const rawLabel = isObj ? child.label : String(child);
    const rawDetail = isObj && child.detail ? child.detail : '';
    const labelLines = wrapText(rawLabel, 34);
    const detailLines = rawDetail ? wrapText(rawDetail, 38) : [];
    const totalLines = labelLines.length + detailLines.length;
    const height = Math.max(30, 14 + totalLines * 14);
    return { labelLines, detailLines, height };
  });

  const leavesGap = 8;
  const leavesStackHeight =
    leaves.reduce((sum, l) => sum + l.height, 0) + Math.max(0, leaves.length - 1) * leavesGap;

  const totalHeight = Math.max(branchBoxHeight, leavesStackHeight);

  return {
    titleLines,
    pages: branch.pages,
    icon: branch.icon || '',
    palette,
    leaves,
    totalHeight,
    branchBoxHeight,
  };
}

/**
 * Costruisce una stringa SVG completa (100% vettoriale, ad alto contrasto su sfondo bianco)
 * con nodo centrale al centro e rami bilanciati a sinistra e destra.
 */
export function buildRadialMindMapSvg(data: MindMapData): string {
  const branches = data.branches || [];
  const half = Math.ceil(branches.length / 2);
  const rightRaw = branches.slice(0, half);
  const leftRaw = branches.slice(half);

  const rightBranches = rightRaw.map((b, i) =>
    measureBranch(b, SVG_PALETTES[i % SVG_PALETTES.length])
  );
  const leftBranches = leftRaw.map((b, i) =>
    measureBranch(b, SVG_PALETTES[(i + half) % SVG_PALETTES.length])
  );

  const BRANCH_GAP = 18;
  const PAD_Y = 18;
  const PAD_X = 14;

  const rightTotalH =
    rightBranches.reduce((s, b) => s + b.totalHeight, 0) +
    Math.max(0, rightBranches.length - 1) * BRANCH_GAP;
  const leftTotalH =
    leftBranches.reduce((s, b) => s + b.totalHeight, 0) +
    Math.max(0, leftBranches.length - 1) * BRANCH_GAP;

  const contentHeight = Math.max(rightTotalH, leftTotalH, 320);
  const svgHeight = contentHeight + PAD_Y * 2;

  const LEAF_W = 240;
  const LEAF_GAP_X = 28;
  const BRANCH_W = 168;
  const CENTER_GAP_X = 36;
  const CENTER_W = 196;

  const hasLeft = leftBranches.length > 0;
  const leftSpan = hasLeft ? PAD_X + LEAF_W + LEAF_GAP_X + BRANCH_W + CENTER_GAP_X : PAD_X;
  const rightSpan = CENTER_GAP_X + BRANCH_W + LEAF_GAP_X + LEAF_W + PAD_X;
  const svgWidth = leftSpan + CENTER_W + rightSpan;

  const centerX = leftSpan;
  const centerMidX = centerX + CENTER_W / 2;
  const centerMidY = svgHeight / 2;

  const centralLines = wrapText(data.centralTopic, 18);
  const centerH = Math.max(76, 36 + centralLines.length * 20);
  const centerY = centerMidY - centerH / 2;

  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgWidth} ${svgHeight}" width="100%" style="display:block;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#ffffff;">`
  );
  parts.push(`
    <defs>
      <linearGradient id="centralGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0284c7" />
        <stop offset="55%" stop-color="#4f46e5" />
        <stop offset="100%" stop-color="#6d28d9" />
      </linearGradient>
      <filter id="softShadow" x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#0f172a" flood-opacity="0.12" />
      </filter>
    </defs>
  `);

  const renderSide = (sideBranches: LayoutBranch[], side: 'left' | 'right') => {
    const sideTotalH =
      sideBranches.reduce((s, b) => s + b.totalHeight, 0) +
      Math.max(0, sideBranches.length - 1) * BRANCH_GAP;
    let curY = (svgHeight - sideTotalH) / 2;

    for (const b of sideBranches) {
      const branchMidY = curY + b.totalHeight / 2;
      const branchX =
        side === 'right'
          ? centerX + CENTER_W + CENTER_GAP_X
          : centerX - CENTER_GAP_X - BRANCH_W;
      const branchY = branchMidY - b.branchBoxHeight / 2;

      // Curva dal nodo centrale al ramo principale
      const startX = side === 'right' ? centerX + CENTER_W : centerX;
      const endX = side === 'right' ? branchX : branchX + BRANCH_W;
      const ctrl1X = side === 'right' ? startX + CENTER_GAP_X * 0.55 : startX - CENTER_GAP_X * 0.55;
      const ctrl2X = side === 'right' ? endX - CENTER_GAP_X * 0.45 : endX + CENTER_GAP_X * 0.45;

      parts.push(
        `<path d="M ${startX} ${centerMidY} C ${ctrl1X} ${centerMidY}, ${ctrl2X} ${branchMidY}, ${endX} ${branchMidY}" fill="none" stroke="${b.palette.main}" stroke-width="3.2" stroke-linecap="round" />`
      );

      // Foglie del ramo
      const leavesGap = 8;
      const leavesStackH =
        b.leaves.reduce((s, l) => s + l.height, 0) + Math.max(0, b.leaves.length - 1) * leavesGap;
      let leafY = branchMidY - leavesStackH / 2;

      const leafX =
        side === 'right'
          ? branchX + BRANCH_W + LEAF_GAP_X
          : branchX - LEAF_GAP_X - LEAF_W;

      for (const leaf of b.leaves) {
        const leafMidY = leafY + leaf.height / 2;
        const lStartX = side === 'right' ? branchX + BRANCH_W : branchX;
        const lEndX = side === 'right' ? leafX : leafX + LEAF_W;
        const lCtrl1X = side === 'right' ? lStartX + LEAF_GAP_X * 0.55 : lStartX - LEAF_GAP_X * 0.55;
        const lCtrl2X = side === 'right' ? lEndX - LEAF_GAP_X * 0.45 : lEndX + LEAF_GAP_X * 0.45;

        parts.push(
          `<path d="M ${lStartX} ${branchMidY} C ${lCtrl1X} ${branchMidY}, ${lCtrl2X} ${leafMidY}, ${lEndX} ${leafMidY}" fill="none" stroke="${b.palette.border}" stroke-width="2" stroke-linecap="round" />`
        );

        // Box foglia (fondo chiarissimo + bordo colorato + testo scuro ad alto contrasto)
        parts.push(
          `<rect x="${leafX}" y="${leafY}" width="${LEAF_W}" height="${leaf.height}" rx="9" ry="9" fill="${b.palette.light}" stroke="${b.palette.border}" stroke-width="1.4" />`
        );

        // Pallino laterale colorato
        const dotX = side === 'right' ? leafX + 10 : leafX + LEAF_W - 10;
        parts.push(`<circle cx="${dotX}" cy="${leafY + 14}" r="3.2" fill="${b.palette.main}" />`);

        const textX = side === 'right' ? leafX + 20 : leafX + 12;
        let lineY = leafY + 17;

        for (const lLine of leaf.labelLines) {
          parts.push(
            `<text x="${textX}" y="${lineY}" font-size="11.5" font-weight="700" fill="${b.palette.text}">${escapeXml(lLine)}</text>`
          );
          lineY += 14;
        }
        for (const dLine of leaf.detailLines) {
          parts.push(
            `<text x="${textX}" y="${lineY}" font-size="10.5" font-weight="400" fill="#334155">${escapeXml(dLine)}</text>`
          );
          lineY += 13.5;
        }

        leafY += leaf.height + leavesGap;
      }

      // Box ramo principale (sopra le linee)
      parts.push(
        `<rect x="${branchX}" y="${branchY}" width="${BRANCH_W}" height="${b.branchBoxHeight}" rx="12" ry="12" fill="${b.palette.main}" filter="url(#softShadow)" />`
      );

      let bTextY = branchY + 20;
      const bTextCenterX = branchX + BRANCH_W / 2;
      for (const tLine of b.titleLines) {
        parts.push(
          `<text x="${bTextCenterX}" y="${bTextY}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#ffffff">${escapeXml(tLine)}</text>`
        );
        bTextY += 16;
      }
      if (b.pages) {
        parts.push(
          `<text x="${bTextCenterX}" y="${bTextY + 1}" text-anchor="middle" font-size="10" font-weight="600" fill="#e0f2fe">${escapeXml(b.pages)}</text>`
        );
      }

      curY += b.totalHeight + BRANCH_GAP;
    }
  };

  renderSide(rightBranches, 'right');
  if (hasLeft) {
    renderSide(leftBranches, 'left');
  }

  // Nodo centrale (disegnato per ultimo così resta sempre in primo piano)
  parts.push(
    `<rect x="${centerX}" y="${centerY}" width="${CENTER_W}" height="${centerH}" rx="18" ry="18" fill="url(#centralGrad)" filter="url(#softShadow)" />`
  );
  parts.push(
    `<text x="${centerMidX}" y="${centerY + 20}" text-anchor="middle" font-size="9.5" font-weight="700" letter-spacing="1.2" fill="#bae6fd">CONCETTO CENTRALE</text>`
  );
  let cLineY = centerY + 42;
  for (const cLine of centralLines) {
    parts.push(
      `<text x="${centerMidX}" y="${cLineY}" text-anchor="middle" font-size="15.5" font-weight="900" fill="#ffffff">${escapeXml(cLine)}</text>`
    );
    cLineY += 20;
  }

  parts.push(`</svg>`);
  return parts.join('\n');
}
