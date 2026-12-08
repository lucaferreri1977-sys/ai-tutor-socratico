'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Network,
  LayoutGrid,
  Download,
  Eye,
  X,
  CheckCircle2,
  Loader2,
  FileCheck2,
} from 'lucide-react';
import { MathMarkdown } from './MathMarkdown';
import { MindMapRenderer, tryParseMindMap } from './MindMapRenderer';
import { InfographicRenderer, tryParseInfographic } from './InfographicRenderer';
import {
  exportSummaryElementToPdf,
  exportMindMapToPdf,
  exportInfographicToPdf,
} from '@/lib/pdf-utils';

export type StudyDocType = 'summary' | 'mindmap' | 'infographic';

interface StudyDocumentCardProps {
  docType: StudyDocType;
  content: string;
  isGenerating: boolean;
  subjectLabel?: string;
}

function extractBlock(content: string, lang: 'mindmap' | 'infographic'): string | null {
  const regex = new RegExp('```' + lang + '\\s*\\n([\\s\\S]*?)(```|$)');
  const match = content.match(regex);
  return match ? match[1] : null;
}

function extractCoverageBadge(content: string): string | null {
  const match = content.match(/(?:Copertura verificata|Verifica di copertura)\s*:\s*([^\n*]+)/i);
  if (match) return match[1].replace(/[*_]/g, '').trim();
  return null;
}

function extractSummaryTitle(content: string, subjectLabel?: string): string {
  const heading = content.match(/^#+\s+(.+)$/m)?.[1]?.replace(/[*_`🌌📚🎯✅]/g, '').trim();
  if (heading && heading.length >= 4 && heading.length <= 90) return heading;
  return subjectLabel ? `Riassunto completo — ${subjectLabel}` : 'Riassunto completo di studio';
}

export function StudyDocumentCard({
  docType,
  content,
  isGenerating,
  subjectLabel,
}: StudyDocumentCardProps) {
  const [showPreview, setShowPreview] = useState(false);
  const hiddenSummaryRef = useRef<HTMLDivElement>(null);

  const cleanContent = useMemo(
    () => content.replace(/\u2063+/g, '').replace(/\n?<!--SOCRATE_DONE-->/g, '').trim(),
    [content]
  );

  const parsedMindMap = useMemo(() => {
    if (docType !== 'mindmap') return null;
    const raw = extractBlock(cleanContent, 'mindmap');
    return raw ? tryParseMindMap(raw) : null;
  }, [docType, cleanContent]);

  const parsedInfographic = useMemo(() => {
    if (docType !== 'infographic') return null;
    const raw = extractBlock(cleanContent, 'infographic');
    return raw ? tryParseInfographic(raw) : null;
  }, [docType, cleanContent]);

  const docMeta = useMemo(() => {
    if (docType === 'mindmap') {
      return {
        badge: 'MAPPA MENTALE',
        title: parsedMindMap?.centralTopic || (subjectLabel ? `Mappa Mentale — ${subjectLabel}` : 'Mappa Mentale'),
        subtitle: parsedMindMap?.subtitle || 'Diagramma vettoriale a raggiera in formato A4 orizzontale',
        coverage: parsedMindMap?.pagesCovered || extractCoverageBadge(cleanContent),
        buttonLabel: 'Crea PDF della Mappa Mentale',
        creatingLabel: 'Creazione della Mappa Mentale in corso...',
        creatingDetail: 'Analisi delle pagine allegate e disegno dei rami concettuali...',
        accent: 'indigo',
        icon: Network,
      };
    }
    if (docType === 'infographic') {
      return {
        badge: 'INFOGRAFICA STRUTTURATA',
        title: parsedInfographic?.title || (subjectLabel ? `Infografica — ${subjectLabel}` : 'Infografica di Studio'),
        subtitle: parsedInfographic?.subtitle || 'Scheda visiva multi-colonna con dati chiave, linea del tempo e punti caldi',
        coverage: parsedInfographic?.pagesCovered || extractCoverageBadge(cleanContent),
        buttonLabel: "Crea PDF dell'Infografica",
        creatingLabel: "Creazione dell'Infografica in corso...",
        creatingDetail: 'Estrazione dei concetti chiave, date e nessi causa-effetto...',
        accent: 'emerald',
        icon: LayoutGrid,
      };
    }
    return {
      badge: 'RIASSUNTO COMPLETO',
      title: extractSummaryTitle(cleanContent, subjectLabel),
      subtitle: 'Dispensa di studio completa e impaginata in formato A4',
      coverage: extractCoverageBadge(cleanContent),
      buttonLabel: 'Crea PDF del Riassunto',
      creatingLabel: 'Creazione del Riassunto in corso...',
      creatingDetail: 'Lettura di tutte le pagine allegate e stesura della dispensa...',
      accent: 'sky',
      icon: BookOpen,
    };
  }, [docType, parsedMindMap, parsedInfographic, cleanContent, subjectLabel]);

  const IconComp = docMeta.icon;

  const handleCreatePdf = () => {
    if (docType === 'mindmap' && parsedMindMap) {
      exportMindMapToPdf(parsedMindMap, { subjectLabel });
      return;
    }
    if (docType === 'infographic' && parsedInfographic) {
      exportInfographicToPdf(parsedInfographic, { subjectLabel });
      return;
    }
    if (hiddenSummaryRef.current) {
      exportSummaryElementToPdf(hiddenSummaryRef.current, {
        title: docMeta.title,
        subtitle: docMeta.subtitle,
        subjectLabel,
      });
    }
  };

  // Color styles per tipo documento
  const theme =
    docMeta.accent === 'indigo'
      ? {
          cardBorder: 'border-indigo-200 dark:border-indigo-800/80',
          iconBg: 'bg-indigo-600 text-white',
          badgeBg: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
          btnBg: 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/20',
          barBg: 'bg-indigo-600',
        }
      : docMeta.accent === 'emerald'
      ? {
          cardBorder: 'border-emerald-200 dark:border-emerald-800/80',
          iconBg: 'bg-emerald-600 text-white',
          badgeBg: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
          btnBg: 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20',
          barBg: 'bg-emerald-600',
        }
      : {
          cardBorder: 'border-sky-200 dark:border-sky-800/80',
          iconBg: 'bg-sky-600 text-white',
          badgeBg: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
          btnBg: 'bg-sky-600 hover:bg-sky-700 shadow-sky-500/20',
          barBg: 'bg-sky-600',
        };

  // Stato 1: Generazione in corso (stile NotebookLM, senza muri di testo in chat!)
  if (isGenerating) {
    const progressEstimate = Math.min(92, Math.max(12, Math.round(cleanContent.length / 80)));
    return (
      <div
        className={`my-1 rounded-2xl border-2 ${theme.cardBorder} bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-3 max-w-2xl`}
      >
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl ${theme.iconBg} flex items-center justify-center flex-shrink-0 shadow-xs`}>
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
          <div className="min-w-0 flex-1">
            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider ${theme.badgeBg} mb-1`}>
              {docMeta.badge}
            </span>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {docMeta.creatingLabel}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {docMeta.creatingDetail}
            </p>
          </div>
        </div>
        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full ${theme.barBg} transition-all duration-500 rounded-full`}
            style={{ width: `${progressEstimate}%` }}
          />
        </div>
      </div>
    );
  }

  // Stato 2: Documento pronto -> Card compatta con pulsante unico "Crea PDF..." + Anteprima
  return (
    <>
      <div
        className={`my-1 rounded-2xl border-2 ${theme.cardBorder} bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-4 max-w-2xl`}
      >
        <div className="flex items-start gap-3.5">
          <div className={`w-11 h-11 rounded-2xl ${theme.iconBg} flex items-center justify-center flex-shrink-0 shadow-sm`}>
            <IconComp className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider ${theme.badgeBg}`}>
                <FileCheck2 className="w-3 h-3" />
                {docMeta.badge} PRONTO
              </span>
              {docMeta.coverage && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3" />
                  {docMeta.coverage}
                </span>
              )}
            </div>
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
              {docMeta.title}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {docMeta.subtitle}
            </p>
          </div>
        </div>

        {/* Pulsante principale in fondo alla card + Anteprima opzionale */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={handleCreatePdf}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-white font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer ${theme.btnBg}`}
          >
            <Download className="w-4 h-4" />
            <span>{docMeta.buttonLabel}</span>
          </button>

          {docType !== 'infographic' && (
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>Anteprima</span>
            </button>
          )}
        </div>
      </div>

      {/* Container nascosto per esportazione KaTeX/HTML istantanea del Riassunto */}
      {docType === 'summary' && (
        <div ref={hiddenSummaryRef} className="hidden" aria-hidden="true">
          <MathMarkdown content={cleanContent} subjectLabel={subjectLabel} />
        </div>
      )}

      {/* Modale Anteprima ad alto contrasto (sfondo bianco pulito) */}
      {showPreview && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6"
          onClick={() => setShowPreview(false)}
        >
          <div
            className="relative w-full max-w-5xl max-h-[90vh] bg-white text-slate-900 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header modale */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-slate-50">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                  {docMeta.title}
                </h3>
                {docMeta.coverage && (
                  <p className="text-xs text-emerald-700 font-semibold">
                    ✓ {docMeta.coverage}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={handleCreatePdf}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-white font-bold text-xs shadow-xs cursor-pointer ${theme.btnBg}`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{docMeta.buttonLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreview(false)}
                  className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
                  title="Chiudi anteprima"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Corpo anteprima (sempre su sfondo bianco ad alto contrasto) */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-white text-slate-900">
              {docType === 'mindmap' && parsedMindMap ? (
                <MindMapRenderer data={parsedMindMap} subjectLabel={subjectLabel} hideToolbar />
              ) : docType === 'infographic' && parsedInfographic ? (
                <InfographicRenderer data={parsedInfographic} subjectLabel={subjectLabel} hideToolbar />
              ) : (
                <div className="light-preview-summary">
                  <MathMarkdown content={cleanContent} subjectLabel={subjectLabel} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
