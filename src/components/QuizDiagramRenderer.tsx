'use client';

import React, { useEffect, useState } from 'react';
import type { QuizDiagram } from '@/lib/types';

interface QuizDiagramRendererProps {
  diagram?: QuizDiagram | null;
  authToken?: string;
}

const clientWikiCache = new Map<string, string | null>();

function cleanLabel(val?: string | number | null): string {
  if (val === null || val === undefined) return '';
  return String(val).trim().slice(0, 80);
}

function WikiArtworkBox({
  query,
  caption,
  authToken,
}: {
  query: string;
  caption?: string;
  authToken?: string;
}) {
  const normalizedKey = query.trim().toLowerCase();
  const [imageUrl, setImageUrl] = useState<string | null>(() =>
    clientWikiCache.has(normalizedKey) ? (clientWikiCache.get(normalizedKey) ?? null) : null
  );
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty'>(() => {
    if (!normalizedKey || !authToken) return 'empty';
    if (clientWikiCache.has(normalizedKey)) {
      return clientWikiCache.get(normalizedKey) ? 'ready' : 'empty';
    }
    return 'loading';
  });

  useEffect(() => {
    if (!normalizedKey || !authToken) {
      setStatus('empty');
      return;
    }
    if (clientWikiCache.has(normalizedKey)) {
      const cached = clientWikiCache.get(normalizedKey) ?? null;
      setImageUrl(cached);
      setStatus(cached ? 'ready' : 'empty');
      return;
    }

    let cancelled = false;
    setStatus('loading');

    fetch(`/api/quiz/wiki-image?q=${encodeURIComponent(query.trim())}`, {
      headers: {
        'x-user-auth': authToken,
        'x-family-pin': authToken,
      },
    })
      .then((res) => (res.ok ? res.json() : { ok: false }))
      .then((data: { ok?: boolean; imageUrl?: string }) => {
        if (cancelled) return;
        const resolved = data?.ok && data.imageUrl ? data.imageUrl : null;
        clientWikiCache.set(normalizedKey, resolved);
        setImageUrl(resolved);
        setStatus(resolved ? 'ready' : 'empty');
      })
      .catch(() => {
        if (cancelled) return;
        clientWikiCache.set(normalizedKey, null);
        setStatus('empty');
      });

    return () => {
      cancelled = true;
    };
  }, [normalizedKey, query, authToken]);

  if (status === 'empty') return null;

  if (status === 'loading') {
    return (
      <div className="my-3 p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-950/70 border border-slate-200/90 dark:border-slate-800 flex items-center justify-center h-36">
        <span className="text-xs font-medium text-slate-400 animate-pulse">
          Caricamento immagine storica di riferimento...
        </span>
      </div>
    );
  }

  if (!imageUrl) return null;

  return (
    <div className="my-3 p-3 sm:p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-950/70 border border-slate-200/90 dark:border-slate-800 space-y-2">
      <div className="flex justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={cleanLabel(caption) || 'Immagine storica di riferimento'}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => {
            clientWikiCache.set(normalizedKey, null);
            setStatus('empty');
          }}
          className="max-h-60 w-auto max-w-full rounded-xl object-contain shadow-sm bg-white dark:bg-slate-900"
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 px-1">
        <span className="font-medium">{cleanLabel(caption) || 'Immagine di riferimento'}</span>
        <span className="text-[10px] opacity-80">Fonte: Wikimedia Commons</span>
      </div>
    </div>
  );
}

export function QuizDiagramRenderer({ diagram, authToken }: QuizDiagramRendererProps) {
  if (!diagram || typeof diagram !== 'object' || !diagram.type) return null;

  if (diagram.type === 'wiki_image') {
    const q = cleanLabel(diagram.wikiQuery);
    if (!q) return null;
    return <WikiArtworkBox query={q} caption={diagram.caption} authToken={authToken} />;
  }

  const renderSvg = (): React.ReactNode => {
    switch (diagram.type) {
      case 'circle': {
        const rLabel = cleanLabel(diagram.radiusLabel);
        const dLabel = cleanLabel(diagram.diameterLabel);
        return (
          <svg viewBox="0 0 320 200" className="w-full max-w-[300px] h-auto mx-auto" role="img" aria-label="Figura geometrica: cerchio">
            <circle cx="160" cy="100" r="72" className="fill-sky-100/80 dark:fill-sky-900/40 stroke-sky-600 dark:stroke-sky-400" strokeWidth="2.5" />
            <circle cx="160" cy="100" r="3.5" className="fill-slate-800 dark:fill-slate-100" />
            <text x="152" y="92" className="fill-slate-700 dark:fill-slate-200 text-[12px] font-bold">O</text>
            {dLabel ? (
              <>
                <line x1="88" y1="100" x2="232" y2="100" className="stroke-indigo-600 dark:stroke-indigo-400" strokeWidth="2.2" strokeDasharray="5 3" />
                <text x="160" y="120" textAnchor="middle" className="fill-indigo-700 dark:fill-indigo-300 text-[13px] font-extrabold">
                  {dLabel}
                </text>
              </>
            ) : null}
            {rLabel || !dLabel ? (
              dLabel ? (
                <>
                  <line x1="160" y1="100" x2="210" y2="50" className="stroke-rose-600 dark:stroke-rose-400" strokeWidth="2.4" />
                  <text x="180" y="64" textAnchor="middle" className="fill-rose-700 dark:fill-rose-300 text-[12px] font-extrabold">
                    {rLabel || 'r'}
                  </text>
                </>
              ) : (
                <>
                  <line x1="160" y1="100" x2="232" y2="100" className="stroke-rose-600 dark:stroke-rose-400" strokeWidth="2.4" />
                  <text x="196" y="91" textAnchor="middle" className="fill-rose-700 dark:fill-rose-300 text-[12.5px] font-extrabold">
                    {rLabel || 'r'}
                  </text>
                </>
              )
            ) : null}
          </svg>
        );
      }

      case 'annulus': {
        const R = cleanLabel(diagram.outerRadiusLabel) || 'R';
        const r = cleanLabel(diagram.innerRadiusLabel) || 'r';
        return (
          <svg viewBox="0 0 320 200" className="w-full max-w-[300px] h-auto mx-auto" role="img" aria-label="Figura geometrica: corona circolare">
            <circle cx="160" cy="100" r="76" className="fill-sky-200/80 dark:fill-sky-900/50 stroke-sky-600 dark:stroke-sky-400" strokeWidth="2.5" />
            <circle cx="160" cy="100" r="40" className="fill-white dark:fill-slate-900 stroke-indigo-600 dark:stroke-indigo-400" strokeWidth="2.2" />
            <circle cx="160" cy="100" r="3" className="fill-slate-800 dark:fill-slate-100" />
            <line x1="160" y1="100" x2="236" y2="100" className="stroke-sky-700 dark:stroke-sky-300" strokeWidth="2.2" />
            <text x="206" y="92" textAnchor="middle" className="fill-sky-800 dark:fill-sky-200 text-[12px] font-extrabold">{R}</text>
            <line x1="160" y1="100" x2="132" y2="72" className="stroke-rose-600 dark:stroke-rose-400" strokeWidth="2.2" />
            <text x="136" y="64" textAnchor="middle" className="fill-rose-700 dark:fill-rose-300 text-[12px] font-extrabold">{r}</text>
          </svg>
        );
      }

      case 'sector': {
        const rawDeg = Number(diagram.angleDeg);
        const deg = Number.isFinite(rawDeg) ? Math.min(330, Math.max(25, rawDeg)) : 90;
        const rad = (deg * Math.PI) / 180;
        const cx = 160;
        const cy = 104;
        const R = 72;
        const x1 = cx + R;
        const y1 = cy;
        const x2 = cx + R * Math.cos(-rad);
        const y2 = cy + R * Math.sin(-rad);
        const largeArc = deg > 180 ? 1 : 0;
        const path = `M ${cx} ${cy} L ${x1} ${y1} A ${R} ${R} 0 ${largeArc} 0 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
        const midRad = -rad / 2;
        const angleTextX = cx + 28 * Math.cos(midRad);
        const angleTextY = cy + 28 * Math.sin(midRad);
        const rLabel = cleanLabel(diagram.radiusLabel) || 'r';
        const aLabel = cleanLabel(diagram.angleLabel) || `${deg}°`;
        return (
          <svg viewBox="0 0 320 205" className="w-full max-w-[300px] h-auto mx-auto" role="img" aria-label="Figura geometrica: settore circolare">
            <circle cx={cx} cy={cy} r={R} className="fill-slate-100/70 dark:fill-slate-800/60 stroke-slate-300 dark:stroke-slate-600" strokeWidth="1.8" strokeDasharray="4 3" />
            <path d={path} className="fill-sky-200/85 dark:fill-sky-800/60 stroke-sky-600 dark:stroke-sky-400" strokeWidth="2.4" />
            <circle cx={cx} cy={cy} r="3" className="fill-slate-800 dark:fill-slate-100" />
            <text x={angleTextX} y={angleTextY + 4} textAnchor="middle" className="fill-indigo-700 dark:fill-indigo-200 text-[12px] font-extrabold">
              {aLabel}
            </text>
            <text x={cx + 38} y={cy + 16} textAnchor="middle" className="fill-rose-700 dark:fill-rose-300 text-[12px] font-extrabold">
              {rLabel}
            </text>
          </svg>
        );
      }

      case 'inscribed_circle': {
        const sLabel = cleanLabel(diagram.sideLabel);
        const rLabel = cleanLabel(diagram.radiusLabel);
        const shadeOutside = diagram.shaded === 'outside';
        return (
          <svg viewBox="0 0 320 210" className="w-full max-w-[300px] h-auto mx-auto" role="img" aria-label="Figura geometrica: cerchio inscritto in un quadrato">
            <rect
              x="92"
              y="26"
              width="136"
              height="136"
              className={
                shadeOutside
                  ? 'fill-indigo-200/80 dark:fill-indigo-900/50 stroke-slate-700 dark:stroke-slate-300'
                  : 'fill-slate-50 dark:fill-slate-800/40 stroke-slate-700 dark:stroke-slate-300'
              }
              strokeWidth="2.4"
            />
            <circle
              cx="160"
              cy="94"
              r="68"
              className={
                shadeOutside
                  ? 'fill-white dark:fill-slate-900 stroke-sky-600 dark:stroke-sky-400'
                  : 'fill-sky-200/80 dark:fill-sky-900/50 stroke-sky-600 dark:stroke-sky-400'
              }
              strokeWidth="2.4"
            />
            <circle cx="160" cy="94" r="3" className="fill-slate-800 dark:fill-slate-100" />
            {rLabel ? (
              <>
                <line x1="160" y1="94" x2="228" y2="94" className="stroke-rose-600 dark:stroke-rose-400" strokeWidth="2.2" />
                <text x="194" y="86" textAnchor="middle" className="fill-rose-700 dark:fill-rose-300 text-[12px] font-extrabold">{rLabel}</text>
              </>
            ) : null}
            {sLabel ? (
              <text x="160" y="184" textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[13px] font-extrabold">{sLabel}</text>
            ) : null}
          </svg>
        );
      }

      case 'right_triangle': {
        const a = cleanLabel(diagram.aLabel) || cleanLabel(diagram.heightLabel) || 'a';
        const b = cleanLabel(diagram.bLabel) || cleanLabel(diagram.baseLabel) || 'b';
        const c = cleanLabel(diagram.cLabel) || 'c';
        return (
          <svg viewBox="0 0 320 200" className="w-full max-w-[300px] h-auto mx-auto" role="img" aria-label="Figura geometrica: triangolo rettangolo">
            <polygon points="80,162 248,162 80,40" className="fill-sky-100/80 dark:fill-sky-900/40 stroke-sky-600 dark:stroke-sky-400" strokeWidth="2.5" strokeLinejoin="round" />
            <polyline points="80,146 96,146 96,162" fill="none" className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="1.8" />
            <text x="68" y="106" textAnchor="end" className="fill-slate-800 dark:fill-slate-200 text-[13px] font-extrabold">{a}</text>
            <text x="164" y="183" textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[13px] font-extrabold">{b}</text>
            <text x="176" y="92" textAnchor="start" className="fill-indigo-700 dark:fill-indigo-300 text-[13px] font-extrabold">{c}</text>
          </svg>
        );
      }

      case 'triangle': {
        const base = cleanLabel(diagram.baseLabel) || 'b';
        const h = cleanLabel(diagram.heightLabel);
        const left = cleanLabel(diagram.leftLabel);
        const right = cleanLabel(diagram.rightLabel);
        return (
          <svg viewBox="0 0 320 200" className="w-full max-w-[300px] h-auto mx-auto" role="img" aria-label="Figura geometrica: triangolo">
            <polygon points="64,162 256,162 160,36" className="fill-sky-100/80 dark:fill-sky-900/40 stroke-sky-600 dark:stroke-sky-400" strokeWidth="2.5" strokeLinejoin="round" />
            {h ? (
              <>
                <line x1="160" y1="36" x2="160" y2="162" className="stroke-rose-600 dark:stroke-rose-400" strokeWidth="2" strokeDasharray="5 3" />
                <text x="168" y="112" textAnchor="start" className="fill-rose-700 dark:fill-rose-300 text-[12.5px] font-extrabold">{h}</text>
              </>
            ) : null}
            <text x="160" y="184" textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[13px] font-extrabold">{base}</text>
            {left ? <text x="98" y="95" textAnchor="end" className="fill-indigo-700 dark:fill-indigo-300 text-[12.5px] font-extrabold">{left}</text> : null}
            {right ? <text x="222" y="95" textAnchor="start" className="fill-indigo-700 dark:fill-indigo-300 text-[12.5px] font-extrabold">{right}</text> : null}
          </svg>
        );
      }

      case 'rectangle':
      case 'square': {
        const isSquare = diagram.type === 'square';
        const w = cleanLabel(diagram.widthLabel || diagram.sideLabel || diagram.baseLabel) || (isSquare ? 'l' : 'b');
        const h = cleanLabel(diagram.heightLabel);
        const diag = cleanLabel(diagram.diagonalLabel);
        const x = isSquare ? 96 : 64;
        const rectW = isSquare ? 128 : 192;
        const rectH = isSquare ? 128 : 112;
        const y = isSquare ? 32 : 42;
        return (
          <svg viewBox="0 0 320 198" className="w-full max-w-[300px] h-auto mx-auto" role="img" aria-label={isSquare ? 'Figura geometrica: quadrato' : 'Figura geometrica: rettangolo'}>
            <rect x={x} y={y} width={rectW} height={rectH} className="fill-sky-100/80 dark:fill-sky-900/40 stroke-sky-600 dark:stroke-sky-400" strokeWidth="2.5" />
            {diag ? (
              <>
                <line x1={x} y1={y + rectH} x2={x + rectW} y2={y} className="stroke-rose-600 dark:stroke-rose-400" strokeWidth="2" strokeDasharray="5 3" />
                <text x={x + rectW / 2 - 8} y={y + rectH / 2 - 6} textAnchor="middle" className="fill-rose-700 dark:fill-rose-300 text-[12.5px] font-extrabold">{diag}</text>
              </>
            ) : null}
            <text x={x + rectW / 2} y={y + rectH + 22} textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[13px] font-extrabold">{w}</text>
            {!isSquare && h ? (
              <text x={x + rectW + 10} y={y + rectH / 2 + 4} textAnchor="start" className="fill-slate-800 dark:fill-slate-200 text-[13px] font-extrabold">{h}</text>
            ) : null}
          </svg>
        );
      }

      case 'trapezoid': {
        const B = cleanLabel(diagram.baseMajorLabel) || 'B';
        const b = cleanLabel(diagram.baseMinorLabel) || 'b';
        const h = cleanLabel(diagram.heightLabel) || 'h';
        const side = cleanLabel(diagram.sideLabel);
        return (
          <svg viewBox="0 0 320 200" className="w-full max-w-[300px] h-auto mx-auto" role="img" aria-label="Figura geometrica: trapezio">
            <polygon points="56,158 264,158 220,46 100,46" className="fill-sky-100/80 dark:fill-sky-900/40 stroke-sky-600 dark:stroke-sky-400" strokeWidth="2.5" strokeLinejoin="round" />
            <line x1="100" y1="46" x2="100" y2="158" className="stroke-rose-600 dark:stroke-rose-400" strokeWidth="2" strokeDasharray="5 3" />
            <text x="108" y="108" textAnchor="start" className="fill-rose-700 dark:fill-rose-300 text-[12.5px] font-extrabold">{h}</text>
            <text x="160" y="36" textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[13px] font-extrabold">{b}</text>
            <text x="160" y="180" textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[13px] font-extrabold">{B}</text>
            {side ? <text x="252" y="102" textAnchor="start" className="fill-indigo-700 dark:fill-indigo-300 text-[12.5px] font-extrabold">{side}</text> : null}
          </svg>
        );
      }

      case 'rhombus': {
        const d1 = cleanLabel(diagram.d1Label) || 'D';
        const d2 = cleanLabel(diagram.d2Label) || 'd';
        const side = cleanLabel(diagram.sideLabel);
        return (
          <svg viewBox="0 0 320 200" className="w-full max-w-[300px] h-auto mx-auto" role="img" aria-label="Figura geometrica: rombo">
            <polygon points="160,26 254,100 160,174 66,100" className="fill-sky-100/80 dark:fill-sky-900/40 stroke-sky-600 dark:stroke-sky-400" strokeWidth="2.5" strokeLinejoin="round" />
            <line x1="66" y1="100" x2="254" y2="100" className="stroke-indigo-600 dark:stroke-indigo-400" strokeWidth="1.9" strokeDasharray="5 3" />
            <line x1="160" y1="26" x2="160" y2="174" className="stroke-rose-600 dark:stroke-rose-400" strokeWidth="1.9" strokeDasharray="5 3" />
            <text x="208" y="94" textAnchor="middle" className="fill-indigo-700 dark:fill-indigo-300 text-[12px] font-extrabold">{d1}</text>
            <text x="168" y="64" textAnchor="start" className="fill-rose-700 dark:fill-rose-300 text-[12px] font-extrabold">{d2}</text>
            {side ? <text x="220" y="54" textAnchor="start" className="fill-slate-800 dark:fill-slate-200 text-[12.5px] font-extrabold">{side}</text> : null}
          </svg>
        );
      }

      case 'cartesian': {
        const pts = (Array.isArray(diagram.points) ? diagram.points : [])
          .filter((p) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)))
          .slice(0, 8);
        const maxCoord = Math.max(
          5,
          ...pts.map((p) => Math.ceil(Math.max(Math.abs(Number(p.x)), Math.abs(Number(p.y))) + 1))
        );
        const span = Math.min(10, maxCoord);
        const cx = 160;
        const cy = 110;
        const step = 84 / span;
        const toSvg = (x: number, y: number) => ({
          sx: cx + x * step,
          sy: cy - y * step,
        });
        const gridRange = Array.from({ length: span * 2 + 1 }, (_, i) => i - span);
        const polyPoints = pts.map((p) => {
          const { sx, sy } = toSvg(Number(p.x), Number(p.y));
          return `${sx.toFixed(1)},${sy.toFixed(1)}`;
        });
        return (
          <svg viewBox="0 0 320 220" className="w-full max-w-[310px] h-auto mx-auto" role="img" aria-label="Piano cartesiano">
            {gridRange.map((v) => {
              const pX = cx + v * step;
              const pY = cy - v * step;
              return (
                <React.Fragment key={v}>
                  <line x1={pX} y1={cy - 84} x2={pX} y2={cy + 84} className="stroke-slate-200 dark:stroke-slate-800" strokeWidth="1" />
                  <line x1={cx - 84} y1={pY} x2={cx + 84} y2={pY} className="stroke-slate-200 dark:stroke-slate-800" strokeWidth="1" />
                </React.Fragment>
              );
            })}
            {/* Assi */}
            <line x1={cx - 92} y1={cy} x2={cx + 96} y2={cy} className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="2" />
            <line x1={cx} y1={cy + 92} x2={cx} y2={cy - 96} className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="2" />
            <text x={cx + 102} y={cy + 4} className="fill-slate-700 dark:fill-slate-300 text-[12px] font-bold">x</text>
            <text x={cx + 6} y={cy - 90} className="fill-slate-700 dark:fill-slate-300 text-[12px] font-bold">y</text>
            <text x={cx - 10} y={cy + 13} className="fill-slate-500 dark:fill-slate-400 text-[10px]">0</text>
            {diagram.connect && polyPoints.length >= 2 ? (
              polyPoints.length >= 3 ? (
                <polygon points={polyPoints.join(' ')} className="fill-sky-200/50 dark:fill-sky-800/35 stroke-sky-600 dark:stroke-sky-400" strokeWidth="2" />
              ) : (
                <polyline points={polyPoints.join(' ')} fill="none" className="stroke-sky-600 dark:stroke-sky-400" strokeWidth="2.2" />
              )
            ) : null}
            {pts.map((p, i) => {
              const { sx, sy } = toSvg(Number(p.x), Number(p.y));
              return (
                <g key={i}>
                  <circle cx={sx} cy={sy} r="4" className="fill-rose-600 dark:fill-rose-400" />
                  <text x={sx + 7} y={sy - 6} className="fill-slate-900 dark:fill-slate-100 text-[11px] font-extrabold">
                    {cleanLabel(p.label)}({p.x};{p.y})
                  </text>
                </g>
              );
            })}
          </svg>
        );
      }

      case 'fraction_bar': {
        const denom = Math.min(12, Math.max(2, Math.round(Number(diagram.denominator) || 4)));
        const num = Math.min(denom, Math.max(0, Math.round(Number(diagram.numerator) || 1)));
        const barW = 264;
        const cellW = barW / denom;
        return (
          <svg viewBox="0 0 320 96" className="w-full max-w-[310px] h-auto mx-auto" role="img" aria-label={`Frazione visiva: ${num} su ${denom}`}>
            {Array.from({ length: denom }).map((_, idx) => (
              <rect
                key={idx}
                x={28 + idx * cellW}
                y="24"
                width={cellW}
                height="44"
                className={
                  idx < num
                    ? 'fill-sky-500/80 dark:fill-sky-500/70 stroke-slate-700 dark:stroke-slate-200'
                    : 'fill-slate-100 dark:fill-slate-800 stroke-slate-700 dark:stroke-slate-200'
                }
                strokeWidth="1.8"
              />
            ))}
          </svg>
        );
      }

      case 'bar_chart': {
        const bars = (Array.isArray(diagram.bars) ? diagram.bars : [])
          .filter((b) => b && Number.isFinite(Number(b.value)))
          .slice(0, 6);
        if (bars.length === 0) return null;
        const maxVal = Math.max(1, ...bars.map((b) => Math.abs(Number(b.value))));
        const unit = cleanLabel(diagram.unit);
        const chartW = 260;
        const slotW = chartW / bars.length;
        const barW = Math.min(36, slotW * 0.6);
        return (
          <svg viewBox="0 0 320 185" className="w-full max-w-[320px] h-auto mx-auto" role="img" aria-label="Grafico a barre">
            <line x1="34" y1="146" x2="296" y2="146" className="stroke-slate-500 dark:stroke-slate-400" strokeWidth="1.8" />
            <line x1="34" y1="24" x2="34" y2="146" className="stroke-slate-500 dark:stroke-slate-400" strokeWidth="1.8" />
            {bars.map((b, i) => {
              const val = Number(b.value);
              const h = Math.max(6, (Math.abs(val) / maxVal) * 102);
              const x = 38 + i * slotW + (slotW - barW) / 2;
              const y = 146 - h;
              return (
                <g key={i}>
                  <rect x={x} y={y} width={barW} height={h} rx="4" className="fill-sky-500/85 dark:fill-sky-400/80" />
                  <text x={x + barW / 2} y={y - 6} textAnchor="middle" className="fill-slate-800 dark:fill-slate-100 text-[11px] font-extrabold">
                    {val}{unit ? ` ${unit}` : ''}
                  </text>
                  <text x={x + barW / 2} y="164" textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[10.5px] font-semibold">
                    {cleanLabel(b.label).slice(0, 12)}
                  </text>
                </g>
              );
            })}
          </svg>
        );
      }

      case 'timeline': {
        const events = (Array.isArray(diagram.events) ? diagram.events : []).slice(0, 4);
        if (events.length < 2) return null;
        return (
          <div className="flex flex-wrap items-stretch justify-center gap-2 sm:gap-3 py-1">
            {events.map((ev, idx) => {
              const isBlank =
                cleanLabel(ev.date).includes('?') || cleanLabel(ev.label).includes('?');
              return (
                <React.Fragment key={idx}>
                  <div
                    className={`px-3 py-2 rounded-xl border text-center min-w-[92px] max-w-[140px] ${
                      isBlank
                        ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 dark:border-amber-600'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div
                      className={`text-xs font-black ${
                        isBlank
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-sky-700 dark:text-sky-400'
                      }`}
                    >
                      {cleanLabel(ev.date) || '?'}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 leading-tight mt-0.5">
                      {cleanLabel(ev.label) || '?'}
                    </div>
                  </div>
                  {idx < events.length - 1 && (
                    <div className="self-center text-slate-400 dark:text-slate-500 font-bold text-sm">→</div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        );
      }

      case 'cause_effect': {
        const steps = [
          { tag: 'CAUSA', text: cleanLabel(diagram.cause) },
          { tag: (cleanLabel(diagram.eventLabel) || 'EVENTO').toUpperCase(), text: cleanLabel(diagram.event) },
          { tag: 'CONSEGUENZA', text: cleanLabel(diagram.effect) },
        ].filter((s) => s.text.length > 0);
        if (steps.length < 2) return null;
        return (
          <div className="flex flex-col sm:flex-row items-stretch justify-center gap-2 sm:gap-2.5 py-1">
            {steps.map((step, idx) => {
              const isBlank = step.text.includes('?');
              return (
                <React.Fragment key={idx}>
                  <div
                    className={`flex-1 px-3 py-2.5 rounded-xl border text-center flex flex-col justify-center ${
                      isBlank
                        ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 dark:border-amber-600'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div
                      className={`text-[10px] font-extrabold uppercase tracking-wider ${
                        isBlank
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-sky-700 dark:text-sky-400'
                      }`}
                    >
                      {step.tag}
                    </div>
                    <div
                      className={`text-xs font-bold leading-snug mt-1 ${
                        isBlank
                          ? 'text-amber-800 dark:text-amber-200 text-base'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {step.text}
                    </div>
                  </div>
                  {idx < steps.length - 1 && (
                    <div className="self-center text-slate-400 dark:text-slate-500 font-extrabold text-sm">
                      <span className="hidden sm:inline">→</span>
                      <span className="sm:hidden">↓</span>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        );
      }

      default:
        return null;
    }
  };

  const rendered = renderSvg();
  if (!rendered) return null;

  return (
    <div className="my-3 p-3 sm:p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-950/70 border border-slate-200/90 dark:border-slate-800 space-y-2">
      {rendered}
      {diagram.caption && (
        <p className="text-[11px] text-center font-medium text-slate-500 dark:text-slate-400">
          {cleanLabel(diagram.caption)}
        </p>
      )}
    </div>
  );
}
