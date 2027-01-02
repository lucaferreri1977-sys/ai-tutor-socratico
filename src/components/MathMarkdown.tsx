'use client';

import React, { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Loader2, Network, LayoutGrid } from 'lucide-react';
import { MindMapRenderer, tryParseMindMap } from './MindMapRenderer';
import { InfographicRenderer, tryParseInfographic } from './InfographicRenderer';

interface MathMarkdownProps {
  content: string;
  className?: string;
  subjectLabel?: string;
}

type Segment =
  | { type: 'markdown'; text: string }
  | { type: 'mindmap'; raw: string; complete: boolean }
  | { type: 'infographic'; raw: string; complete: boolean };

/**
 * Estrae eventuali blocchi ```mindmap ... ``` e ```infographic ... ``` dal markdown,
 * gestendo in modo fluido anche i blocchi ancora aperti durante lo streaming.
 */
function splitVisualBlocks(content: string): Segment[] {
  const segments: Segment[] = [];
  const blockRegex = /```(mindmap|infographic)\s*\n([\s\S]*?)(```|$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = blockRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      const before = content.slice(lastIndex, match.index).trim();
      if (before) {
        segments.push({ type: 'markdown', text: before });
      }
    }

    const kind = match[1] as 'mindmap' | 'infographic';
    const body = match[2];
    const isComplete = match[3] === '```';

    segments.push({
      type: kind,
      raw: body,
      complete: isComplete,
    });

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    const rest = content.slice(lastIndex).trim();
    if (rest) {
      segments.push({ type: 'markdown', text: rest });
    }
  }

  if (segments.length === 0) {
    segments.push({ type: 'markdown', text: content });
  }

  return segments;
}

export function MathMarkdown({ content, className = '', subjectLabel }: MathMarkdownProps) {
  const cleanContent = useMemo(
    () => content.replace(/[\u2060\u2063]+/g, '').replace(/\n?<!--SOCRATE_DONE-->/g, ''),
    [content]
  );
  const segments = useMemo(() => splitVisualBlocks(cleanContent), [cleanContent]);

  return (
    <div className={`prose prose-slate dark:prose-invert max-w-none text-base leading-relaxed break-words [overflow-wrap:anywhere] ${className}`}>
      {segments.map((seg, idx) => {
        if (seg.type === 'mindmap') {
          if (!seg.complete) {
            return (
              <div
                key={idx}
                className="my-3 p-4 rounded-2xl border-2 border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30 flex items-center gap-3 text-xs sm:text-sm font-semibold text-indigo-800 dark:text-indigo-200"
              >
                <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
                <Network className="w-4 h-4 flex-shrink-0" />
                <span>Generazione della Mappa Mentale visiva in corso...</span>
              </div>
            );
          }

          const parsed = tryParseMindMap(seg.raw);
          if (parsed) {
            return <MindMapRenderer key={idx} data={parsed} subjectLabel={subjectLabel} />;
          }
          // Fallback: se il JSON non è valido, non mostrare errori bloccanti
          return (
            <pre key={idx} className="my-2 p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs overflow-x-auto">
              {seg.raw}
            </pre>
          );
        }

        if (seg.type === 'infographic') {
          if (!seg.complete) {
            return (
              <div
                key={idx}
                className="my-3 p-4 rounded-2xl border-2 border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 flex items-center gap-3 text-xs sm:text-sm font-semibold text-sky-800 dark:text-sky-200"
              >
                <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
                <LayoutGrid className="w-4 h-4 flex-shrink-0" />
                <span>Generazione dell&apos;Infografica Strutturata di studio in corso...</span>
              </div>
            );
          }

          const parsed = tryParseInfographic(seg.raw);
          if (parsed) {
            return <InfographicRenderer key={idx} data={parsed} subjectLabel={subjectLabel} />;
          }
          return (
            <pre key={idx} className="my-2 p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs overflow-x-auto">
              {seg.raw}
            </pre>
          );
        }

        return (
          <ReactMarkdown
            key={idx}
            remarkPlugins={[remarkGfm, remarkMath]}
            rehypePlugins={[rehypeKatex]}
            components={{
              p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
              ul: ({ children }) => <ul className="list-disc pl-5 mb-3 space-y-1">{children}</ul>,
              ol: ({ children }) => <ol className="list-decimal pl-5 mb-3 space-y-1">{children}</ol>,
              li: ({ children }) => <li className="pl-1">{children}</li>,
              strong: ({ children }) => (
                <strong className="font-semibold text-sky-800 dark:text-sky-300">{children}</strong>
              ),
              blockquote: ({ children }) => (
                <blockquote className="border-l-4 border-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/30 px-3.5 py-2.5 my-2.5 rounded-r-xl text-slate-700 dark:text-slate-200 not-italic">
                  {children}
                </blockquote>
              ),
              code: ({ children }) => (
                <code className="bg-slate-100 dark:bg-slate-800 text-pink-600 dark:text-pink-400 px-1.5 py-0.5 rounded text-sm font-mono">
                  {children}
                </code>
              ),
              table: ({ children }) => (
                <div className="my-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full border-collapse text-sm text-left">{children}</table>
                </div>
              ),
              thead: ({ children }) => (
                <thead className="bg-sky-50 dark:bg-slate-800/80 text-sky-900 dark:text-sky-200">
                  {children}
                </thead>
              ),
              tbody: ({ children }) => (
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">{children}</tbody>
              ),
              tr: ({ children }) => (
                <tr className="even:bg-slate-50/60 dark:even:bg-slate-800/30">{children}</tr>
              ),
              th: ({ children }) => (
                <th className="px-3.5 py-2.5 font-bold border-b border-slate-200 dark:border-slate-700">
                  {children}
                </th>
              ),
              td: ({ children }) => (
                <td className="px-3.5 py-2.5 align-top text-slate-700 dark:text-slate-200">
                  {children}
                </td>
              ),
            }}
          >
            {seg.text}
          </ReactMarkdown>
        );
      })}
    </div>
  );
}
