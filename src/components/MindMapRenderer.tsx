'use client';

import React, { useMemo, useState } from 'react';
import { jsonrepair } from 'jsonrepair';
import { Download, Network, CheckCircle2, Loader2 } from 'lucide-react';
import { buildRadialMindMapSvg } from '@/lib/mindmap-svg';
import { exportMindMapToPdf } from '@/lib/pdf-utils';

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
  hideToolbar?: boolean;
}

export function MindMapRenderer({
  data,
  subjectLabel,
  hideToolbar = false,
}: MindMapRendererProps) {
  const svgMarkup = useMemo(() => buildRadialMindMapSvg(data), [data]);
  const [isExporting, setIsExporting] = useState(false);

  const handleDownload = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      await exportMindMapToPdf(data, { subjectLabel });
    } catch (err) {
      console.error('Errore download PDF Mappa Mentale:', err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-indigo-200 bg-white text-slate-900 shadow-xs overflow-hidden">
      {!hideToolbar && (
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-indigo-50 border-b border-indigo-200">
          <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
            <Network className="w-4 h-4" />
            <span>Mappa Mentale Vettoriale</span>
            {data.pagesCovered && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                <CheckCircle2 className="w-3 h-3" />
                {data.pagesCovered}
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            {isExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{isExporting ? 'Preparazione PDF...' : 'Scarica PDF della Mappa Mentale'}</span>
          </button>
        </div>
      )}

      {/* Diagramma radiale vettoriale SVG su sfondo bianco pulito */}
      <div
        className="p-3 sm:p-4 bg-white overflow-x-auto"
        dangerouslySetInnerHTML={{ __html: svgMarkup }}
      />
    </div>
  );
}
