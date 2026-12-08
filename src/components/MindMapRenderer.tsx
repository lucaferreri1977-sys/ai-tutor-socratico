'use client';

import React, { useRef } from 'react';
import { jsonrepair } from 'jsonrepair';
import { Download, Network, CheckCircle2 } from 'lucide-react';
import { exportElementToPdf } from '@/lib/pdf-utils';

export interface MindMapChild {
  label: string;
  detail?: string;
}

export interface MindMapBranch {
  title: string;
  icon?: string;
  pages?: string;
  children: Array<string | MindMapChild>;
}

export interface MindMapData {
  centralTopic: string;
  subtitle?: string;
  pagesCovered?: string;
  branches: MindMapBranch[];
}

const BRANCH_PALETTES = [
  {
    border: 'border-sky-400 dark:border-sky-600',
    headerBg: 'bg-sky-600 text-white',
    cardBg: 'bg-sky-50/80 dark:bg-sky-950/30',
    dot: 'bg-sky-500',
    badge: 'bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-200',
  },
  {
    border: 'border-emerald-400 dark:border-emerald-600',
    headerBg: 'bg-emerald-600 text-white',
    cardBg: 'bg-emerald-50/80 dark:bg-emerald-950/30',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200',
  },
  {
    border: 'border-amber-400 dark:border-amber-600',
    headerBg: 'bg-amber-600 text-white',
    cardBg: 'bg-amber-50/80 dark:bg-amber-950/30',
    dot: 'bg-amber-500',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200',
  },
  {
    border: 'border-violet-400 dark:border-violet-600',
    headerBg: 'bg-violet-600 text-white',
    cardBg: 'bg-violet-50/80 dark:bg-violet-950/30',
    dot: 'bg-violet-500',
    badge: 'bg-violet-100 text-violet-800 dark:bg-violet-900/60 dark:text-violet-200',
  },
  {
    border: 'border-rose-400 dark:border-rose-600',
    headerBg: 'bg-rose-600 text-white',
    cardBg: 'bg-rose-50/80 dark:bg-rose-950/30',
    dot: 'bg-rose-500',
    badge: 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200',
  },
  {
    border: 'border-indigo-400 dark:border-indigo-600',
    headerBg: 'bg-indigo-600 text-white',
    cardBg: 'bg-indigo-50/80 dark:bg-indigo-950/30',
    dot: 'bg-indigo-500',
    badge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200',
  },
];

export function tryParseMindMap(rawJson: string): MindMapData | null {
  try {
    const cleaned = rawJson.trim();
    if (!cleaned) return null;
    const repaired = jsonrepair(cleaned);
    const parsed = JSON.parse(repaired);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.centralTopic || !Array.isArray(parsed.branches) || parsed.branches.length === 0) {
      return null;
    }
    return parsed as MindMapData;
  } catch {
    return null;
  }
}

interface MindMapRendererProps {
  data: MindMapData;
  subjectLabel?: string;
}

export function MindMapRenderer({ data, subjectLabel }: MindMapRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleDownloadPdf = () => {
    if (!containerRef.current) return;
    exportElementToPdf(containerRef.current, {
      title: `Mappa Mentale — ${data.centralTopic}`,
      subtitle: data.subtitle || 'Mappa concettuale di studio',
      subjectLabel,
      landscape: true,
    });
  };

  return (
    <div className="my-4 rounded-2xl border-2 border-indigo-200 dark:border-indigo-800/70 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
      {/* Toolbar */}
      <div
        data-no-print="true"
        className="flex items-center justify-between gap-2 px-4 py-2.5 bg-indigo-50/80 dark:bg-indigo-950/40 border-b border-indigo-200/70 dark:border-indigo-800/60"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-indigo-800 dark:text-indigo-300">
          <Network className="w-4 h-4" />
          <span>Mappa Mentale Interattiva</span>
        </div>
        <button
          type="button"
          onClick={handleDownloadPdf}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Scarica Mappa PDF</span>
        </button>
      </div>

      {/* Printable Mind Map Canvas */}
      <div ref={containerRef} className="p-4 sm:p-6 space-y-5">
        {/* Central Node */}
        <div className="flex flex-col items-center text-center">
          <div
            data-pdf-card="true"
            className="inline-flex flex-col items-center px-6 py-3.5 rounded-2xl bg-gradient-to-r from-sky-600 via-indigo-600 to-violet-600 text-white shadow-md max-w-2xl"
          >
            <span className="text-[10px] uppercase tracking-widest font-bold opacity-85 mb-0.5">
              Concetto Centrale
            </span>
            <h3 className="text-base sm:text-lg font-extrabold leading-snug">
              {data.centralTopic}
            </h3>
            {data.subtitle && (
              <p className="text-xs opacity-90 mt-1">{data.subtitle}</p>
            )}
          </div>

          {data.pagesCovered && (
            <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Copertura: {data.pagesCovered}</span>
            </div>
          )}

          {/* Vertical connector stem */}
          <div className="w-0.5 h-5 bg-slate-300 dark:bg-slate-700" />
          <div className="w-3/4 h-0.5 bg-slate-300 dark:bg-slate-700 rounded-full" />
        </div>

        {/* Branches Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.branches.map((branch, idx) => {
            const palette = BRANCH_PALETTES[idx % BRANCH_PALETTES.length];
            return (
              <div
                key={idx}
                data-pdf-card="true"
                className={`rounded-2xl border-2 ${palette.border} ${palette.cardBg} overflow-hidden shadow-2xs flex flex-col`}
              >
                {/* Branch Header */}
                <div className={`px-3.5 py-2.5 ${palette.headerBg} flex items-center justify-between gap-2`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base flex-shrink-0">{branch.icon || '📌'}</span>
                    <h4 className="font-bold text-xs sm:text-sm leading-tight truncate">
                      {idx + 1}. {branch.title}
                    </h4>
                  </div>
                  {branch.pages && (
                    <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold flex-shrink-0">
                      {branch.pages}
                    </span>
                  )}
                </div>

                {/* Branch Children */}
                <ul className="p-3.5 space-y-2 flex-1">
                  {(branch.children || []).map((child, cIdx) => {
                    const isObj = typeof child === 'object' && child !== null;
                    const label = isObj ? child.label : String(child);
                    const detail = isObj ? child.detail : undefined;
                    return (
                      <li key={cIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200">
                        <span className={`w-2 h-2 rounded-full ${palette.dot} mt-1.5 flex-shrink-0`} />
                        <div className="leading-snug">
                          <span className="font-semibold">{label}</span>
                          {detail && (
                            <span className="text-slate-600 dark:text-slate-400"> — {detail}</span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
