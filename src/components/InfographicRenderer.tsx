'use client';

import React, { useState } from 'react';
import { jsonrepair } from 'jsonrepair';
import { Download, LayoutGrid, CheckCircle2, ArrowRight, Sparkles, Clock, Loader2 } from 'lucide-react';
import { exportInfographicToPdf } from '@/lib/pdf-utils';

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

const LIGHT_CARD_THEMES = [
  { border: '#7dd3fc', bg: '#f0f9ff', title: '#0369a1', badge: '#0284c7' },
  { border: '#6ee7b7', bg: '#ecfdf5', title: '#047857', badge: '#059669' },
  { border: '#c4b5fd', bg: '#f5f3ff', title: '#6d28d9', badge: '#7c3aed' },
  { border: '#fcd34d', bg: '#fffbeb', title: '#b45309', badge: '#d97706' },
  { border: '#fda4af', bg: '#fff1f2', title: '#be123c', badge: '#e11d48' },
  { border: '#a5b4fc', bg: '#eef2ff', title: '#3730a3', badge: '#4f46e5' },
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
  hideToolbar?: boolean;
}

export function InfographicRenderer({
  data,
  subjectLabel,
  hideToolbar = false,
}: InfographicRendererProps) {
  const [isExporting, setIsExporting] = useState(false);

  const handleDownload = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      await exportInfographicToPdf(data, { subjectLabel });
    } catch (err) {
      console.error('Errore download PDF Infografica:', err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-xs overflow-hidden">
      {!hideToolbar && (
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-sky-50 border-b border-sky-200">
          <div className="flex items-center gap-2 text-xs font-bold text-sky-900">
            <LayoutGrid className="w-4 h-4" />
            <span>Infografica Strutturata di Studio</span>
          </div>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            {isExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{isExporting ? 'Preparazione PDF...' : "Scarica PDF dell'Infografica"}</span>
          </button>
        </div>
      )}

      {/* Anteprima ad alto contrasto (identica al PDF, sempre chiara e leggibile) */}
      <div className="p-4 sm:p-5 space-y-4 bg-white text-slate-900">
        {/* Hero Banner */}
        <div
          className="rounded-2xl p-5 text-white shadow-sm"
          style={{ background: 'linear-gradient(135deg, #0284c7 0%, #4338ca 60%, #6d28d9 100%)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[10px] font-extrabold uppercase tracking-wider">
              {subjectLabel || 'Infografica di Studio'}
            </span>
            {data.pagesCovered && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {data.pagesCovered}
              </span>
            )}
          </div>
          <h3 className="text-lg sm:text-xl font-black leading-tight text-white">{data.title}</h3>
          {data.subtitle && (
            <p className="text-xs sm:text-sm text-sky-100 mt-1">{data.subtitle}</p>
          )}
        </div>

        {/* Highlights Strip */}
        {data.highlights && data.highlights.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {data.highlights.slice(0, 4).map((hl, idx) => {
              const t = LIGHT_CARD_THEMES[idx % LIGHT_CARD_THEMES.length];
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                  style={{ borderTopWidth: 3, borderTopColor: t.badge }}
                >
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 truncate">
                    {hl.icon || '⚡'} {hl.label}
                  </div>
                  <div className="mt-1 text-xs sm:text-sm font-black text-slate-900 leading-snug">
                    {hl.value}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 2-Column Topic Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.sections.map((section, idx) => {
            const t = LIGHT_CARD_THEMES[idx % LIGHT_CARD_THEMES.length];
            return (
              <div
                key={idx}
                className="rounded-2xl p-4 space-y-2"
                style={{ backgroundColor: t.bg, border: `1.5px solid ${t.border}` }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-6 h-6 rounded-lg text-white flex items-center justify-center text-xs font-extrabold flex-shrink-0"
                      style={{ backgroundColor: t.badge }}
                    >
                      {section.icon || idx + 1}
                    </span>
                    <h4 className="font-extrabold text-sm leading-snug" style={{ color: t.title }}>
                      {section.title}
                    </h4>
                  </div>
                  {section.pages && (
                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-300 text-slate-700 text-[10px] font-bold flex-shrink-0">
                      {section.pages}
                    </span>
                  )}
                </div>
                <ul className="space-y-1.5">
                  {(section.points || []).map((pt, pIdx) => (
                    <li key={pIdx} className="flex items-start gap-2 text-xs sm:text-sm text-slate-900 leading-snug">
                      <span
                        className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
                        style={{ backgroundColor: t.badge }}
                      />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Timeline */}
        {data.timeline && data.timeline.length > 0 && (
          <div className="rounded-2xl p-4 space-y-2.5" style={{ backgroundColor: '#eef2ff', border: '1.5px solid #a5b4fc' }}>
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-indigo-900">
              <Clock className="w-4 h-4" />
              <span>Linea del Tempo &amp; Sequenza Fasi</span>
            </div>
            <div className="space-y-2">
              {data.timeline.map((item, idx) => (
                <div key={idx} className="flex items-start gap-3 text-xs sm:text-sm">
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-700 text-white font-bold text-[11px] flex-shrink-0 min-w-[90px] text-center">
                    {item.when}
                  </span>
                  <span className="text-slate-900 leading-snug pt-0.5">{item.event}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Cause -> Effect */}
        {data.causeEffect && data.causeEffect.length > 0 && (
          <div className="rounded-2xl p-4 space-y-2.5" style={{ backgroundColor: '#ecfdf5', border: '1.5px solid #6ee7b7' }}>
            <div className="text-xs font-black uppercase tracking-wider text-emerald-900">
              🔗 Nessi Causa → Conseguenza
            </div>
            <div className="space-y-2">
              {data.causeEffect.map((pair, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2 p-2.5 rounded-xl bg-white border border-emerald-200 text-xs sm:text-sm"
                >
                  <div className="font-bold text-slate-900">{pair.cause}</div>
                  <div className="flex justify-center text-emerald-700">
                    <ArrowRight className="w-4 h-4 rotate-90 sm:rotate-0" />
                  </div>
                  <div className="text-slate-800">{pair.effect}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Exam Tips */}
        {data.examTips && data.examTips.length > 0 && (
          <div className="rounded-2xl p-4 space-y-2" style={{ backgroundColor: '#fffbeb', border: '1.5px solid #f59e0b' }}>
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-900">
              <Sparkles className="w-4 h-4" />
              <span>🎯 Punti Caldi per l&apos;Interrogazione</span>
            </div>
            <ul className="space-y-1.5">
              {data.examTips.map((tip, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-slate-900 leading-snug">
                  <span className="font-black text-amber-700">•</span>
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
