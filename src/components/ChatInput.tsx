'use client';

import React, { useRef, useState, useEffect } from 'react';
import { Send, Paperclip, Trash2, Loader2, FileText, Network, LayoutGrid, BookOpen } from 'lucide-react';
import { compressImage } from '@/lib/image-utils';
import { countPdfPages } from '@/lib/pdf-utils';
import {
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_MB,
  INLINE_PDF_THRESHOLD_BYTES,
  MAX_TOTAL_INLINE_BASE64_CHARS,
  formatFileSize,
  uploadFileToGemini,
} from '@/lib/gemini-upload';

export interface AttachedFile {
  url: string;
  name: string;
  type: 'image' | 'pdf';
  isCloud?: boolean;
  pageCount?: number | null;
}

interface ChatInputProps {
  onSendMessage: (text: string, files?: string[] | string, fileNames?: string[]) => void;
  disabled?: boolean;
  quickPrompts?: string[];
  authToken: string;
}

export function ChatInput({
  onSendMessage,
  disabled = false,
  quickPrompts = [],
  authToken,
}: ChatInputProps) {
  const [input, setInput] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{ label: string; progress: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const MAX_FILES = 20;

  // Auto-resize textarea based on content
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [input]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (attachedFiles.length + files.length > MAX_FILES) {
      alert(`Puoi allegare al massimo ${MAX_FILES} file per messaggio.`);
      e.target.value = '';
      return;
    }

    setIsProcessing(true);
    setUploadStatus(null);

    try {
      const processedList: AttachedFile[] = [];
      let currentTotalInlineBytes = attachedFiles.reduce(
        (acc, f) => acc + (f.url.startsWith('data:') ? f.url.length : 0),
        0
      );

      for (const file of files) {
        try {
          if (file.size > MAX_FILE_SIZE_BYTES) {
            alert(
              `Il file "${file.name}" (${formatFileSize(file.size)}) supera il limite massimo consentito di ${MAX_FILE_SIZE_MB} MB.`
            );
            continue;
          }

          const isImage = file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(file.name);
          const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

          if (isImage) {
            setUploadStatus({ label: `Ottimizzazione "${file.name}"...`, progress: 25 });
            const compressed = await compressImage(file);
            if (
              compressed.length <= 2 * 1024 * 1024 &&
              currentTotalInlineBytes + compressed.length <= MAX_TOTAL_INLINE_BASE64_CHARS
            ) {
              currentTotalInlineBytes += compressed.length;
              processedList.push({
                url: compressed,
                name: file.name,
                type: 'image',
              });
            } else {
              // Immagine molto pesante o budget inline pieno: carica via Gemini Files API (fino a 50 MB)
              const cloudRef = await uploadFileToGemini(file, authToken, (pct) => {
                setUploadStatus({ label: `Caricamento "${file.name}" (${pct}%)...`, progress: pct });
              });
              processedList.push({
                url: cloudRef,
                name: file.name,
                type: 'image',
                isCloud: true,
              });
            }
          } else if (isPdf) {
            const detectedPages = await countPdfPages(file);
            const estimatedBase64 = Math.ceil(file.size * 1.37);
            if (
              file.size <= INLINE_PDF_THRESHOLD_BYTES &&
              currentTotalInlineBytes + estimatedBase64 <= MAX_TOTAL_INLINE_BASE64_CHARS
            ) {
              setUploadStatus({ label: `Lettura "${file.name}"...`, progress: 50 });
              const dataUrl = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result as string);
                reader.onerror = (err) => reject(err);
                reader.readAsDataURL(file);
              });
              currentTotalInlineBytes += dataUrl.length;
              processedList.push({
                url: dataUrl,
                name: file.name,
                type: 'pdf',
                pageCount: detectedPages,
              });
            } else {
              // PDF grande (fino a 50 MB): caricamento a blocchi su Google Gemini Files API
              const cloudRef = await uploadFileToGemini(file, authToken, (pct) => {
                setUploadStatus({
                  label: `Caricamento "${file.name}" (${formatFileSize(file.size)}${detectedPages ? ` • ${detectedPages} pag.` : ''}) — ${pct}%`,
                  progress: pct,
                });
              });
              processedList.push({
                url: cloudRef,
                name: file.name,
                type: 'pdf',
                isCloud: true,
                pageCount: detectedPages,
              });
            }
          } else {
            alert(`Il formato del file "${file.name}" non è supportato. Puoi caricare immagini (JPG, PNG) o documenti PDF fino a ${MAX_FILE_SIZE_MB} MB.`);
          }
        } catch (fileErr) {
          console.error(`Errore elaborazione del file ${file.name}:`, fileErr);
          const msg = fileErr instanceof Error ? fileErr.message : `Impossibile caricare "${file.name}".`;
          alert(msg);
        }
      }

      if (processedList.length > 0) {
        setAttachedFiles((prev) => {
          const combined = [...prev, ...processedList];
          return combined.slice(0, MAX_FILES);
        });
      }
    } catch (err) {
      console.error('Errore elaborazione allegati:', err);
      alert('Impossibile elaborare alcuni file. Riprova con un formato JPG, PNG o PDF.');
    } finally {
      setIsProcessing(false);
      setUploadStatus(null);
      e.target.value = '';
    }
  };

  const sendWithPrompt = (promptText: string) => {
    if ((!promptText.trim() && attachedFiles.length === 0) || disabled || isProcessing) return;

    const urls = attachedFiles.map((f) => f.url);
    const names = attachedFiles.map((f) =>
      f.type === 'pdf' && f.pageCount ? `${f.name} (${f.pageCount} pag.)` : f.name
    );

    onSendMessage(
      promptText.trim(),
      urls.length > 0 ? urls : undefined,
      names.length > 0 ? names : undefined
    );
    setInput('');
    setAttachedFiles([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    sendWithPrompt(input);
  };

  const totalDetectedPages = attachedFiles.reduce(
    (sum, f) => sum + (f.type === 'pdf' ? f.pageCount || 0 : 1),
    0
  );

  const handleQuickStudyAction = (mode: 'summary' | 'mindmap' | 'infographic') => {
    const pageHint =
      totalDetectedPages > 0
        ? ` di TUTTE le ${totalDetectedPages} pagine allegate (dalla pagina 1 alla pagina ${totalDetectedPages}, includendo la verifica di copertura di ogni pagina)`
        : ' di tutte le pagine allegate (includendo la verifica di copertura dalla prima all\'ultima pagina)';

    if (mode === 'summary') {
      sendWithPrompt(`Fammi un riassunto completo ed esaustivo${pageHint}.`);
    } else if (mode === 'mindmap') {
      sendWithPrompt(`Crea una mappa mentale visiva completa${pageHint}.`);
    } else {
      sendWithPrompt(`Crea un'infografica strutturata di studio completa${pageHint}.`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div
      className="w-full bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-2 sm:p-4 flex-shrink-0"
      style={{
        paddingBottom: 'max(0.75rem, calc(0.5rem + env(safe-area-inset-bottom, 0px)))',
      }}
    >
      <div className="max-w-4xl mx-auto space-y-2">

        {/* Processing indicator */}
        {isProcessing && (
          <div className="p-2.5 bg-sky-50 dark:bg-sky-950/50 rounded-2xl border border-sky-400/40 space-y-1.5 text-xs text-sky-700 dark:text-sky-300">
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-sky-600 dark:text-sky-400 flex-shrink-0" />
              <span className="font-medium truncate">
                {uploadStatus?.label || 'Elaborazione e ottimizzazione file in corso...'}
              </span>
            </div>
            {uploadStatus && uploadStatus.progress > 0 && (
              <div className="w-full h-1.5 bg-sky-200/70 dark:bg-sky-900 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-600 dark:bg-sky-400 transition-all duration-300"
                  style={{ width: `${Math.min(100, uploadStatus.progress)}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* Selected files preview list */}
        {attachedFiles.length > 0 && (
          <div className="p-2 bg-slate-100 dark:bg-slate-800/90 rounded-2xl border border-sky-400/40 animate-in fade-in space-y-1.5">
            <div className="flex items-center justify-between px-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-sky-700 dark:text-sky-300">
                {attachedFiles.length} / {MAX_FILES} file allegati
                {totalDetectedPages > 0 ? ` • ${totalDetectedPages} ${totalDetectedPages === 1 ? 'pagina' : 'pagine'} rilevate` : ''}
              </span>
              <button
                type="button"
                onClick={() => setAttachedFiles([])}
                className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer font-medium"
              >
                Rimuovi tutti
              </button>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto py-0.5 px-0.5 scrollbar-thin">
              {attachedFiles.map((file, idx) => {
                const pdfNumber = attachedFiles.slice(0, idx + 1).filter((f) => f.type === 'pdf').length;
                const photoNumber = attachedFiles.slice(0, idx + 1).filter((f) => f.type !== 'pdf').length;
                return file.type === 'pdf' || file.isCloud ? (
                  <div
                    key={idx}
                    title={file.name}
                    className={`relative flex-shrink-0 group rounded-xl border-2 ${
                      file.type === 'pdf'
                        ? 'border-emerald-400/70'
                        : 'border-sky-400/70'
                    } bg-white dark:bg-slate-900 p-2 shadow-xs flex flex-col justify-between w-28 h-18 sm:w-32 sm:h-20`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0 pr-4">
                      <FileText className={`w-4 h-4 flex-shrink-0 ${file.type === 'pdf' ? 'text-emerald-600 dark:text-emerald-400' : 'text-sky-600'}`} />
                      <span className="text-[10px] font-bold text-slate-800 dark:text-slate-200 truncate" title={file.name}>
                        {file.type === 'pdf' ? `PDF ${pdfNumber}` : `Foto ${photoNumber}`}
                      </span>
                    </div>
                    <span className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold self-start ${
                      file.type === 'pdf'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                    }`}>
                      {file.type === 'pdf'
                        ? `✓ ${file.pageCount ? `${file.pageCount} pag.` : 'PDF'}${file.isCloud ? ' • Pronto' : ''}`
                        : '✓ Foto Cloud'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachedFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-xs opacity-90 hover:opacity-100 transition-all cursor-pointer"
                      title={`Rimuovi ${file.name}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div
                    key={idx}
                    title={file.name || `Foto ${photoNumber}`}
                    className="relative flex-shrink-0 group rounded-xl overflow-hidden border-2 border-sky-400/60 bg-white dark:bg-slate-900 shadow-xs"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={file.url}
                      alt={file.name || `Foto ${photoNumber}`}
                      className="w-16 h-16 sm:w-18 sm:h-18 object-cover"
                    />
                    <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] text-white text-center font-bold py-0.5">
                      Foto {photoNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachedFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-xs opacity-90 hover:opacity-100 transition-all cursor-pointer"
                      title={`Rimuovi foto ${photoNumber}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
            {/* Azioni rapide 1-tap per generare subito Riassunto, Mappa Mentale o Infografica PDF */}
            {!isProcessing && !disabled && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/80 dark:border-slate-700/80">
                <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 mr-0.5">
                  Crea subito:
                </span>
                <button
                  type="button"
                  onClick={() => handleQuickStudyAction('summary')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 hover:bg-sky-50 dark:hover:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-[11px] font-bold transition-colors cursor-pointer shadow-2xs"
                >
                  <BookOpen className="w-3 h-3" />
                  <span>Riassunto completo</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickStudyAction('mindmap')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[11px] font-bold transition-colors cursor-pointer shadow-2xs"
                >
                  <Network className="w-3 h-3" />
                  <span>Mappa Mentale</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickStudyAction('infographic')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold transition-colors cursor-pointer shadow-2xs"
                >
                  <LayoutGrid className="w-3 h-3" />
                  <span>Infografica</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Main input form */}
        <form onSubmit={handleSubmit} className="flex items-center gap-1.5 sm:gap-2">
          {/* Hidden file input */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/*,application/pdf"
            multiple
            className="hidden"
          />

          {/* Upload photo or PDF button */}
          <button
            type="button"
            disabled={disabled || isProcessing}
            onClick={() => fileInputRef.current?.click()}
            title="Carica foto o documenti PDF (puoi selezionarne più di uno)"
            className="relative w-10 h-10 sm:w-[46px] sm:h-[46px] rounded-xl sm:rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-sky-100 dark:hover:bg-sky-950 hover:text-sky-600 dark:hover:text-sky-400 border border-slate-200 dark:border-slate-700 transition-colors flex items-center justify-center cursor-pointer flex-shrink-0 touch-manipulation disabled:opacity-50"
          >
            {isProcessing ? (
              <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin text-sky-600 dark:text-sky-400" />
            ) : (
              <Paperclip className="w-4 h-4 sm:w-5 sm:h-5" />
            )}
            {!isProcessing && attachedFiles.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-sky-600 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                {attachedFiles.length}
              </span>
            )}
          </button>

          {/* Text input area */}
          <div className="flex-1 min-h-[40px] sm:min-h-[46px] relative rounded-xl sm:rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 focus-within:border-sky-500 focus-within:ring-2 focus-within:ring-sky-500/20 transition-all flex items-center overflow-hidden">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={disabled || isProcessing}
              rows={1}
              placeholder={
                isProcessing
                  ? 'Elaborazione file in corso...'
                  : attachedFiles.length > 0
                  ? `Fai una domanda sui ${attachedFiles.length} file allegati o premi Invio...`
                  : 'Scrivi qui il tuo dubbio o esercizio...'
              }
              className="w-full bg-transparent px-3 py-2 sm:px-3.5 sm:py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none resize-none leading-normal"
            />
          </div>

          {/* Send button */}
          <button
            type="submit"
            disabled={disabled || isProcessing || (!input.trim() && attachedFiles.length === 0)}
            className="w-10 h-10 sm:w-[46px] sm:h-[46px] rounded-xl sm:rounded-2xl bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-40 disabled:hover:bg-sky-600 shadow-md shadow-sky-600/20 transition-all cursor-pointer flex-shrink-0 flex items-center justify-center touch-manipulation"
            title="Invia messaggio"
          >
            <Send className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
