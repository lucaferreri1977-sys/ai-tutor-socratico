'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Network,
  LayoutGrid,
  ClipboardCheck,
  Download,
  CheckCircle2,
  Loader2,
  FileCheck2,
} from 'lucide-react';
import { MathMarkdown } from './MathMarkdown';
import { tryParseMindMap } from './MindMapRenderer';
import { tryParseInfographic } from './InfographicRenderer';
import {
  exportSummaryElementToPdf,
  exportMindMapToPdf,
  exportInfographicToPdf,
  exportPosterImageToPdf,
} from '@/lib/pdf-utils';

export type StudyDocType = 'summary' | 'mindmap' | 'infographic' | 'worksheet';

interface StudyDocumentCardProps {
  docType: StudyDocType;
  content: string;
  isGenerating: boolean;
  subjectLabel?: string;
  authToken?: string;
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
  return subjectLabel ? `Riassunto completo: ${subjectLabel}` : 'Riassunto completo di studio';
}

export function StudyDocumentCard({
  docType,
  content,
  isGenerating,
  subjectLabel,
  authToken,
}: StudyDocumentCardProps) {
  const hiddenSummaryRef = useRef<HTMLDivElement>(null);
  const [isDrawingPoster, setIsDrawingPoster] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [cachedPosterUrl, setCachedPosterUrl] = useState<string | null>(null);

  const cleanContent = useMemo(
    () => content.replace(/[\u2060\u2063]+/g, '').replace(/\n?<!--SOCRATE_DONE-->/g, '').trim(),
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
        readyBadge: 'MAPPA MENTALE PRONTA',
        title: parsedMindMap?.centralTopic || (subjectLabel ? `Mappa Mentale: ${subjectLabel}` : 'Mappa Mentale'),
        subtitle: parsedMindMap?.subtitle || 'Diagramma vettoriale a raggiera pronto da stampare',
        coverage: parsedMindMap?.pagesCovered || extractCoverageBadge(cleanContent),
        buttonLabel: 'Scarica PDF della Mappa Mentale',
        creatingLabel: 'Creazione della Mappa Mentale in corso...',
        creatingDetail: 'Analisi delle pagine allegate e disegno dei rami concettuali...',
        accent: 'indigo',
        icon: Network,
      };
    }
    if (docType === 'infographic') {
      return {
        badge: 'INFOGRAFICA ILLUSTRATA',
        readyBadge: 'INFOGRAFICA ILLUSTRATA PRONTA',
        title: parsedInfographic?.title || (subjectLabel ? `Infografica: ${subjectLabel}` : 'Infografica di Studio'),
        subtitle: parsedInfographic?.subtitle || 'Poster editoriale illustrato pronto da stampare',
        coverage: parsedInfographic?.pagesCovered || extractCoverageBadge(cleanContent),
        buttonLabel: "Scarica PDF dell'Infografica",
        creatingLabel: "Preparazione dell'Infografica in corso...",
        creatingDetail: 'Estrazione dei concetti chiave, illustrazioni, grafici e numeri principali...',
        accent: 'emerald',
        icon: LayoutGrid,
      };
    }
    if (docType === 'worksheet') {
      return {
        badge: 'VERIFICA SCRITTA',
        readyBadge: 'VERIFICA SCRITTA PRONTA',
        title: extractSummaryTitle(cleanContent, subjectLabel).replace(/^Riassunto completo:/i, 'Verifica scritta:'),
        subtitle: 'Stampala, svolgila su carta e poi invia a Socrate la foto del foglio svolto per la correzione guidata',
        coverage: extractCoverageBadge(cleanContent),
        buttonLabel: 'Scarica PDF della Verifica',
        creatingLabel: 'Preparazione della Verifica scritta in corso...',
        creatingDetail: 'Lettura delle pagine allegate e creazione degli esercizi da stampare...',
        accent: 'violet',
        icon: ClipboardCheck,
      };
    }
    return {
      badge: 'RIASSUNTO COMPLETO',
      readyBadge: 'RIASSUNTO COMPLETO PRONTO',
      title: extractSummaryTitle(cleanContent, subjectLabel),
      subtitle: 'Riassunto completo di studio pronto per la stampa',
      coverage: extractCoverageBadge(cleanContent),
      buttonLabel: 'Scarica PDF del Riassunto',
      creatingLabel: 'Creazione del Riassunto in corso...',
      creatingDetail: 'Lettura di tutte le pagine allegate e stesura del riassunto...',
      accent: 'sky',
      icon: BookOpen,
    };
  }, [docType, parsedMindMap, parsedInfographic, cleanContent, subjectLabel]);

  const IconComp = docMeta.icon;

  const markDownloaded = () => {
    setDownloadSuccess(true);
    setTimeout(() => setDownloadSuccess(false), 2500);
  };

  const handleCreatePdf = async () => {
    if (isDrawingPoster || isExportingPdf) return;
    setDownloadSuccess(false);
    setExportError(null);

    if (docType === 'mindmap' && parsedMindMap) {
      setIsExportingPdf(true);
      try {
        await exportMindMapToPdf(parsedMindMap, { subjectLabel, authToken });
        markDownloaded();
      } catch (err) {
        console.error('Errore download PDF Mappa Mentale:', err);
        setExportError('Non è stato possibile generare il PDF. Riprova tra un attimo.');
      } finally {
        setIsExportingPdf(false);
      }
      return;
    }

    if (docType === 'infographic' && parsedInfographic) {
      // Se abbiamo già generato il poster illustrato in questa sessione, scaricalo subito
      if (cachedPosterUrl) {
        setIsExportingPdf(true);
        try {
          await exportPosterImageToPdf(cachedPosterUrl, {
            title: parsedInfographic.title,
            subjectLabel,
            pagesCovered: parsedInfographic.pagesCovered,
            authToken,
          });
          markDownloaded();
        } catch (err) {
          console.error('Errore download PDF Infografica:', err);
          setExportError('Non è stato possibile generare il PDF. Riprova tra un attimo.');
        } finally {
          setIsExportingPdf(false);
        }
        return;
      }

      if (!authToken) {
        setIsExportingPdf(true);
        try {
          await exportInfographicToPdf(parsedInfographic, { subjectLabel, authToken });
          markDownloaded();
        } catch (err) {
          console.error('Errore download PDF Infografica:', err);
          setExportError('Non è stato possibile generare il PDF. Riprova tra un attimo.');
        } finally {
          setIsExportingPdf(false);
        }
        return;
      }

      setIsDrawingPoster(true);
      try {
        const res = await fetch('/api/infographic/generate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-auth': authToken,
            'x-family-pin': authToken,
          },
          body: JSON.stringify({
            data: parsedInfographic,
            subjectLabel,
          }),
        });

        if (res.ok) {
          const json = (await res.json()) as { imageDataUrl?: string };
          if (json.imageDataUrl) {
            setCachedPosterUrl(json.imageDataUrl);
            await exportPosterImageToPdf(json.imageDataUrl, {
              title: parsedInfographic.title,
              subjectLabel,
              pagesCovered: parsedInfographic.pagesCovered,
              authToken,
            });
            markDownloaded();
            return;
          }
        }
        // Fallback automatico alla scheda strutturata se il modello immagine non risponde
        await exportInfographicToPdf(parsedInfographic, { subjectLabel, authToken });
        markDownloaded();
      } catch (err) {
        console.warn('Poster image generation fallback to structured PDF:', err);
        try {
          await exportInfographicToPdf(parsedInfographic, { subjectLabel, authToken });
          markDownloaded();
        } catch (fallbackErr) {
          console.error('Errore download PDF Infografica (fallback):', fallbackErr);
          setExportError('Non è stato possibile generare il PDF. Riprova tra un attimo.');
        }
      } finally {
        setIsDrawingPoster(false);
      }
      return;
    }

    if (hiddenSummaryRef.current) {
      setIsExportingPdf(true);
      try {
        await exportSummaryElementToPdf(hiddenSummaryRef.current, {
          title: docMeta.title,
          subtitle: docMeta.subtitle,
          subjectLabel,
          filenamePrefix: docType === 'worksheet' ? 'Verifica' : 'Riassunto',
          authToken,
        });
        markDownloaded();
      } catch (err) {
        console.error('Errore download PDF:', err);
        setExportError('Non è stato possibile generare il PDF. Riprova tra un attimo.');
      } finally {
        setIsExportingPdf(false);
      }
    }
  };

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
      : docMeta.accent === 'violet'
      ? {
          cardBorder: 'border-violet-200 dark:border-violet-800/80',
          iconBg: 'bg-violet-600 text-white',
          badgeBg: 'bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-300',
          btnBg: 'bg-violet-600 hover:bg-violet-700 shadow-violet-500/20',
          barBg: 'bg-violet-600',
        }
      : {
          cardBorder: 'border-sky-200 dark:border-sky-800/80',
          iconBg: 'bg-sky-600 text-white',
          badgeBg: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
          btnBg: 'bg-sky-600 hover:bg-sky-700 shadow-sky-500/20',
          barBg: 'bg-sky-600',
        };

  // Stato 1: Generazione in corso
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

  // Stato 2: Documento pronto -> Card pulita con pulsante unico "Crea PDF..."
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
                {docMeta.readyBadge}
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

        {/* Unico pulsante di download diretto PDF */}
        <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            disabled={isDrawingPoster || isExportingPdf}
            onClick={handleCreatePdf}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer disabled:opacity-60 ${
              downloadSuccess ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20' : theme.btnBg
            }`}
          >
            {isDrawingPoster ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Disegno dell&apos;infografica illustrata in corso...</span>
              </>
            ) : isExportingPdf ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Preparazione del PDF in corso...</span>
              </>
            ) : downloadSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>PDF scaricato!</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>{docMeta.buttonLabel}</span>
              </>
            )}
          </button>
          {exportError && (
            <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
              {exportError}
            </p>
          )}
        </div>
      </div>

      {/* Container nascosto per esportazione KaTeX/HTML istantanea del Riassunto o Verifica Scritta */}
      {(docType === 'summary' || docType === 'worksheet') && (
        <div ref={hiddenSummaryRef} className="hidden" aria-hidden="true">
          <MathMarkdown content={cleanContent} subjectLabel={subjectLabel} />
        </div>
      )}
    </>
  );
}
