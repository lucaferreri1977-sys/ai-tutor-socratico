'use client';

import React, { useRef } from 'react';
import { jsonrepair } from 'jsonrepair';
import { Download, LayoutGrid, CheckCircle2, ArrowRight, Sparkles, Clock } from 'lucide-react';
import { exportElementToPdf } from '@/lib/pdf-utils';

export interface InfographicHighlight {
  label: string;
  value: string;
  icon?: string;
}

export interface InfographicSection {
  title: string;
  icon?: string;
  pages?: string;
  color?: string;
  points: string[];
}

export interface InfographicTimelineItem {
  when: string;
  event: string;
}

export interface InfographicCauseEffect {
  cause: string;
  effect: string;
}

export interface InfographicData {
  title: string;
  subtitle?: string;
  pagesCovered?: string;
  highlights?: InfographicHighlight[];
  sections: InfographicSection[];
  timeline?: InfographicTimelineItem[];
  causeEffect?: InfographicCauseEffect[];
  examTips?: string[];
}

const CARD_THEMES = [
  {
    border: 'border-sky-200 dark:border-sky-800',
    bg: 'bg-sky-50/70 dark:bg-sky-950/30',
    title: 'text-sky-900 dark:text-sky-200',
    badge: 'bg-sky-600 text-white',
    bullet: 'bg-sky-500',
  },
  {
    border: 'border-emerald-200 dark:border-emerald-800',
    bg: 'bg-emerald-50/70 dark:bg-emerald-950/30',
    title: 'text-emerald-900 dark:text-emerald-200',
    badge: 'bg-emerald-600 text-white',
    bullet: 'bg-emerald-500',
  },
  {
    border: 'border-violet-200 dark:border-violet-800',
    bg: 'bg-violet-50/70 dark:bg-violet-950/30',
    title: 'text-violet-900 dark:text-violet-200',
    badge: 'bg-violet-600 text-white',
    bullet: 'bg-violet-500',
  },
  {
    border: 'border-amber-200 dark:border-amber-800',
    bg: 'bg-amber-50/70 dark:bg-amber-950/30',
    title: 'text-amber-900 dark:text-amber-200',
    badge: 'bg-amber-600 text-white',
    bullet: 'bg-amber-500',
  },
  {
    border: 'border-rose-200 dark:border-rose-800',
    bg: 'bg-rose-50/70 dark:bg-rose-950/30',
    title: 'text-rose-900 dark:text-rose-200',
    badge: 'bg-rose-600 text-white',
    bullet: 'bg-rose-500',
  },
  {
    border: 'border-indigo-200 dark:border-indigo-800',
    bg: 'bg-indigo-50/70 dark:bg-indigo-950/30',
    title: 'text-indigo-900 dark:text-indigo-200',
    badge: 'bg-indigo-600 text-white',
    bullet: 'bg-indigo-500',
  },
];

export function tryParseInfographic(rawJson: string): InfographicData | null {
  try {
    const cleaned = rawJson.trim();
    if (!cleaned) return null;
    const repaired = jsonrepair(cleaned);
    const parsed = JSON.parse(repaired);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.title || !Array.isArray(parsed.sections) || parsed.sections.length === 0) {
      return null;
    }
    return parsed as InfographicData;
  } catch {
    return null;
  }
}

interface InfographicRendererProps {
  data: InfographicData;
  subjectLabel?: string;
}

export function InfographicRenderer({ data, subjectLabel }: InfographicRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleDownloadPdf = () => {
    if (!containerRef.current) return;
    exportElementToPdf(containerRef.current, {
      title: `Infografica — ${data.title}`,
      subtitle: data.subtitle || 'Infografica strutturata di studio',
      subjectLabel,
      landscape: false,
    });
  };

  return (
    <div className="my-4 rounded-2xl border-2 border-sky-200 dark:border-sky-800/70 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
      {/* Toolbar */}
      <div
        data-no-print="true"
        className="flex items-center justify-between gap-2 px-4 py-2.5 bg-sky-50/80 dark:bg-sky-950/40 border-b border-sky-200/70 dark:border-sky-800/60"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-sky-800 dark:text-sky-300">
          <LayoutGrid className="w-4 h-4" />
          <span>Infografica Strutturata di Studio</span>
        </div>
        <button
          type="button"
          onClick={handleDownloadPdf}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Scarica Infografica PDF</span>
        </button>
      </div>

      {/* Printable Infographic Body */}
      <div ref={containerRef} className="p-4 sm:p-6 space-y-5">
        {/* Hero Banner */}
        <div
          data-pdf-card="true"
          className="rounded-2xl bg-gradient-to-br from-sky-600 via-indigo-600 to-violet-700 p-5 text-white shadow-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[10px] font-bold uppercase tracking-wider">
              {subjectLabel || 'Scheda Visiva di Studio'}
            </span>
            {data.pagesCovered && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-400/25 border border-emerald-200/40 text-[11px] font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {data.pagesCovered}
              </span>
            )}
          </div>
          <h3 className="text-lg sm:text-xl font-black leading-tight">{data.title}</h3>
          {data.subtitle && (
            <p className="text-xs sm:text-sm text-sky-100 mt-1.5 leading-relaxed">
              {data.subtitle}
            </p>
          )}
        </div>

        {/* Highlights / Quick Facts Strip */}
        {data.highlights && data.highlights.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {data.highlights.map((hl, idx) => (
              <div
                key={idx}
                data-pdf-card="true"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-3 flex flex-col justify-between"
              >
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <span>{hl.icon || '⚡'}</span>
                  <span className="truncate">{hl.label}</span>
                </div>
                <div className="mt-1 text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
                  {hl.value}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Main Topic Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {data.sections.map((section, idx) => {
            const theme = CARD_THEMES[idx % CARD_THEMES.length];
            return (
              <div
                key={idx}
                data-pdf-card="true"
                className={`rounded-2xl border ${theme.border} ${theme.bg} p-4 space-y-2.5`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`w-7 h-7 rounded-xl ${theme.badge} flex items-center justify-center text-sm flex-shrink-0`}>
                      {section.icon || `${idx + 1}`}
                    </span>
                    <h4 className={`font-extrabold text-sm leading-snug ${theme.title}`}>
                      {section.title}
                    </h4>
                  </div>
                  {section.pages && (
                    <span className="px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 text-[10px] font-bold border border-slate-200/70 dark:border-slate-700 flex-shrink-0">
                      {section.pages}
                    </span>
                  )}
                </div>

                <ul className="space-y-1.5 pt-0.5">
                  {(section.points || []).map((pt, pIdx) => (
                    <li
                      key={pIdx}
                      className="flex items-start gap-2 text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-snug"
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${theme.bullet} mt-1.5 flex-shrink-0`} />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Timeline Section (optional) */}
        {data.timeline && data.timeline.length > 0 && (
          <div
            data-pdf-card="true"
            className="rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/25 p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
              <Clock className="w-4 h-4" />
              <span>Linea del Tempo / Sequenza Fasi</span>
            </div>
            <div className="space-y-2">
              {data.timeline.map((item, idx) => (
                <div key={idx} className="flex items-start gap-3 text-xs sm:text-sm">
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-600 text-white font-bold text-[11px] flex-shrink-0 min-w-[72px] text-center">
                    {item.when}
                  </span>
                  <span className="text-slate-800 dark:text-slate-200 leading-snug pt-0.5">
                    {item.event}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Cause -> Effect Section (optional) */}
        {data.causeEffect && data.causeEffect.length > 0 && (
          <div
            data-pdf-card="true"
            className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/25 p-4 space-y-2.5"
          >
            <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
              🔗 Nessi Causa → Conseguenza
            </div>
            <div className="space-y-2">
              {data.causeEffect.map((pair, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2 p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-emerald-200/70 dark:border-emerald-800/50 text-xs sm:text-sm"
                >
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {pair.cause}
                  </div>
                  <div className="flex justify-center text-emerald-600 dark:text-emerald-400">
                    <ArrowRight className="w-4 h-4 rotate-90 sm:rotate-0" />
                  </div>
                  <div className="text-slate-700 dark:text-slate-300">
                    {pair.effect}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Exam Tips / Punti Caldi */}
        {data.examTips && data.examTips.length > 0 && (
          <div
            data-pdf-card="true"
            className="rounded-2xl border-2 border-amber-300 dark:border-amber-700 bg-amber-50/80 dark:bg-amber-950/30 p-4 space-y-2"
          >
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              <Sparkles className="w-4 h-4" />
              <span>🎯 Punti Caldi da Ricordare per l&apos;Interrogazione</span>
            </div>
            <ul className="space-y-1.5">
              {data.examTips.map((tip, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs sm:text-sm text-amber-950 dark:text-amber-100 leading-snug"
                >
                  <span className="font-black text-amber-600">•</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
