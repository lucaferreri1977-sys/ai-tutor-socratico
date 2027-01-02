import { streamText } from 'ai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { buildSocraticSystemPrompt } from '@/lib/socratic-prompts';
import { SubjectId } from '@/lib/types';
import { verifyAuthorizedSession, sessionReplacedResponse } from '@/lib/auth-check';
import { isValidGeminiFileUri, parseAttachment } from '@/lib/gemini-upload';
import { detectRequestedDocType, checkFamilyTrialDocLimit } from '@/lib/trial-limits';
import { resolveLiveStudentSchoolContext } from '@/lib/families';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface ClientMessage {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  imageUrl?: string;
  imageUrls?: string[];
  fileNames?: string[];
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.json();
    const { messages, subject = 'matematica', studentName } = rawBody as {
      messages: ClientMessage[];
      subject: SubjectId;
      studentName?: string;
    };

    // 1. Verifica autenticazione e singola sessione attiva
    const { user, replaced } = await verifyAuthorizedSession(req);
    if (replaced) {
      return sessionReplacedResponse();
    }
    if (!user) {
      return new Response(
        JSON.stringify({
          error: 'Accesso protetto: devi effettuare il login con la tua password per utilizzare Socrate.',
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // 1b. Controllo limiti prova gratuita (5 Riassunti, 5 Mappe Mentali, 5 Infografiche)
    const lastUserMessage = [...(messages || [])].reverse().find((m) => m.role === 'user');
    const requestedDocType = lastUserMessage ? detectRequestedDocType(lastUserMessage.content) : null;
    if (requestedDocType && user.familyId) {
      const limitCheck = await checkFamilyTrialDocLimit(user.familyId, requestedDocType, user.userId);
      if (!limitCheck.allowed) {
        return new Response(
          JSON.stringify({
            error: limitCheck.message || 'Hai raggiunto il limite previsto nella prova gratuita di 7 giorni.',
            code: 'TRIAL_DOC_LIMIT_REACHED',
          }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    // 2. Verifica Chiave API Gemini
    const apiKey =
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return new Response(
        JSON.stringify({
          error:
            'Chiave API Google Gemini non trovata! Aggiungi GOOGLE_GENERATIVE_AI_API_KEY nelle impostazioni del server.',
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const google = createGoogleGenerativeAI({
      apiKey,
    });

    const modelName = process.env.GEMINI_MODEL || 'gemini-flash-latest';
    const effectiveStudentName = studentName || user.name;
    const liveSchool = await resolveLiveStudentSchoolContext(user.familyId, user.studentId, {
      schoolLevel: user.schoolLevel,
      gradeLabel: user.gradeLabel,
    });
    const systemPrompt = buildSocraticSystemPrompt(subject, effectiveStudentName, {
      schoolLevel: liveSchool.schoolLevel,
      gradeLabel: liveSchool.gradeLabel,
    });

    // 3. Gestione della memoria didattica, visiva e finestra contestuale:
    // Individuiamo l'ultimo messaggio dell'utente che ha caricato foto nella sessione
    let activeImageMessageIndex = -1;
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      const hasImg = (msg.imageUrls && msg.imageUrls.length > 0) || !!msg.imageUrl;
      if (msg.role === 'user' && hasImg) {
        activeImageMessageIndex = i;
        break;
      }
    }

    // Sliding Window intelligente:
    // Manteniamo fino a 14 messaggi recenti per la fluidità del dialogo.
    // FONDAMENTALE: se il messaggio con le foto del libro/compito è antecedente,
    // lo preserviamo SEMPRE come primo messaggio del contesto con la prima risposta di Socrate.
    // In questo modo Socrate non dice MAI "non c'è nessuna foto" e mantiene sempre
    // la visione completa delle pagine del libro durante tutto lo studio.
    const MAX_RECENT_MESSAGES = 14;
    let windowedMessages: ClientMessage[] = [];

    if (messages.length <= MAX_RECENT_MESSAGES) {
      windowedMessages = [...messages];
    } else if (activeImageMessageIndex !== -1 && activeImageMessageIndex < messages.length - MAX_RECENT_MESSAGES) {
      const imageMsg = messages[activeImageMessageIndex];
      const nextMsg = messages[activeImageMessageIndex + 1];
      const initialPair = nextMsg && nextMsg.role === 'assistant' ? [imageMsg, nextMsg] : [imageMsg];

      // Calcola l'inizio della fetta recente garantendo di non duplicare initialPair
      const minRecentStart = activeImageMessageIndex + initialPair.length;
      const desiredRecentStart = messages.length - (MAX_RECENT_MESSAGES - initialPair.length);
      const actualRecentStart = Math.max(minRecentStart, desiredRecentStart);
      const recentSlice = messages.slice(actualRecentStart);

      windowedMessages = [...initialPair, ...recentSlice];
    } else {
      windowedMessages = messages.slice(-MAX_RECENT_MESSAGES);
    }

    // Assicuriamo che la sequenza inizi SEMPRE con un messaggio 'user' (requisito API Gemini)
    while (windowedMessages.length > 0 && windowedMessages[0].role !== 'user') {
      windowedMessages.shift();
    }

    // Assicuriamo che la sequenza finisca SEMPRE con un messaggio 'user' (requisito ferreo API Gemini:
    // "Requests ending with a model turn are not supported")
    while (windowedMessages.length > 0 && windowedMessages[windowedMessages.length - 1].role !== 'user') {
      windowedMessages.pop();
    }

    // Fusione di messaggi consecutivi con lo stesso ruolo per garantire rigorosa alternanza user <-> assistant
    const mergedMessages: ClientMessage[] = [];
    for (const msg of windowedMessages) {
      const prev = mergedMessages[mergedMessages.length - 1];
      if (prev && prev.role === msg.role) {
        prev.content = `${prev.content}\n${msg.content}`.trim();
        const prevImgs = prev.imageUrls || (prev.imageUrl ? [prev.imageUrl] : []);
        const curImgs = msg.imageUrls || (msg.imageUrl ? [msg.imageUrl] : []);
        const combinedImgs = [...prevImgs, ...curImgs];
        if (combinedImgs.length > 0) {
          prev.imageUrls = combinedImgs;
          prev.imageUrl = combinedImgs[0];
        }
        if (prev.fileNames || msg.fileNames) {
          prev.fileNames = [...(prev.fileNames || []), ...(msg.fileNames || [])];
        }
      } else {
        mergedMessages.push({ ...msg });
      }
    }

    // Controllo finale di sicurezza: deve iniziare con 'user' e finire tassativamente con 'user'
    while (mergedMessages.length > 0 && mergedMessages[0].role !== 'user') {
      mergedMessages.shift();
    }
    while (mergedMessages.length > 0 && mergedMessages[mergedMessages.length - 1].role !== 'user') {
      mergedMessages.pop();
    }

    // Se per qualsiasi motivo l'elenco fosse vuoto, creiamo un messaggio utente valido di fallback
    if (mergedMessages.length === 0) {
      const lastUser = [...messages].reverse().find((m) => m.role === 'user');
      mergedMessages.push(lastUser || {
        role: 'user',
        content: 'Ciao Socrate! Continuiamo con lo studio.',
      });
    }

    // Individuiamo l'indice del messaggio con allegati (foto o PDF) all'interno dei messaggi normalizzati
    let targetAttachmentMsgIndex = -1;
    for (let i = mergedMessages.length - 1; i >= 0; i--) {
      const m = mergedMessages[i];
      if (m.role === 'user' && ((m.imageUrls && m.imageUrls.length > 0) || !!m.imageUrl)) {
        targetAttachmentMsgIndex = i;
        break;
      }
    }

    const modelMessages = mergedMessages.map((msg, index) => {
      const isTargetAttachmentMessage = index === targetAttachmentMsgIndex;
      const attachments =
        msg.imageUrls && msg.imageUrls.length > 0
          ? msg.imageUrls
          : msg.imageUrl
          ? [msg.imageUrl]
          : [];

      // Alleghiamo SEMPRE gli allegati (immagini e documenti PDF, sia inline sia via Gemini Files API fino a 50 MB)
      // dello studio attivo al messaggio target.
      if (isTargetAttachmentMessage && attachments.length > 0) {
        const parsedAttachments = attachments.map((att) => parseAttachment(att));
        const hasPdf = parsedAttachments.some((p) => p.isPdf);
        const defaultPromptText = hasPdf
          ? `Ho caricato ${attachments.length > 1 ? `${attachments.length} allegati (documenti PDF e/o foto delle pagine del libro)` : 'un documento PDF delle pagine del libro/compito'}. Aiutami a capire come procedere, a studiare o a schematizzare.`
          : `Ho caricato ${attachments.length > 1 ? `${attachments.length} foto del mio compito o delle pagine del libro` : 'questa foto del mio compito'}. Aiutami a capire come procedere o a schematizzare per studiare.`;

        const attachmentParts: Array<
          | { type: 'file'; data: string | URL; mediaType: string }
          | { type: 'image'; image: string }
        > = [];

        for (const parsed of parsedAttachments) {
          if (parsed.kind === 'gemini-file') {
            if (!isValidGeminiFileUri(parsed.uri)) continue;
            attachmentParts.push({
              type: 'file',
              data: new URL(parsed.uri),
              mediaType: parsed.mimeType,
            });
          } else if (parsed.isPdf) {
            attachmentParts.push({
              type: 'file',
              data: parsed.uri,
              mediaType: 'application/pdf',
            });
          } else {
            attachmentParts.push({
              type: 'image',
              image: parsed.uri,
            });
          }
        }

        return {
          role: 'user' as const,
          content: [
            {
              type: 'text' as const,
              text: msg.content || defaultPromptText,
            },
            ...attachmentParts,
          ],
        };
      }

      return {
        role: msg.role as 'user' | 'assistant',
        content: msg.content || 'Continuiamo.',
      };
    });

    // Usa sempre esclusivamente il modello configurato (default: gemini-flash-latest),
    // ritentando una seconda volta sullo stesso modello se il primo tentativo si blocca prima del primo token.
    const candidateModels = [
      { id: modelName, firstTokenTimeoutMs: 25000 },
      { id: modelName, firstTokenTimeoutMs: 25000 },
    ];

    const customStream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        // Invia subito un byte invisibile (Word Joiner U+2060) per aprire immediatamente lo stream HTTP 200
        // ed evitare errori 504 Gateway Timeout su Vercel mentre Gemini elabora PDF o foto pesanti.
        controller.enqueue(encoder.encode('\u2060'));
        let gotFirstChunk = false;
        const keepAliveTimer = setInterval(() => {
          if (!gotFirstChunk) {
            try {
              controller.enqueue(encoder.encode('\u2060'));
            } catch {
              clearInterval(keepAliveTimer);
            }
          }
        }, 4000);

        let lastErrorMessage: string | null = null;
        let wroteAnyText = false;

        try {
          for (const candidate of candidateModels) {
            let candidateError: string | null = null;
            let candidateProducedText = false;
            const abortController = new AbortController();
            const firstTokenTimer = setTimeout(() => {
              if (!candidateProducedText) {
                candidateError = `Risposta lenta da ${candidate.id}, nuovo tentativo automatico in corso.`;
                abortController.abort();
              }
            }, candidate.firstTokenTimeoutMs);

            try {
              const result = streamText({
                model: google(candidate.id),
                system: systemPrompt,
                messages: modelMessages,
                temperature: 0.35,
                maxOutputTokens: 65536,
                abortSignal: abortController.signal,
                providerOptions: {
                  google: {
                    thinkingConfig: {
                      thinkingBudget: 0,
                    },
                  },
                },
                onError({ error }: { error: any }) {
                  console.error(`Gemini streamText error (${candidate.id}):`, error);
                  const msg = error?.message || String(error);
                  if (msg.includes('prepayment credits') || msg.includes('depleted') || error?.statusCode === 402) {
                    candidateError =
                      'I crediti dell\'API Google Gemini sono esauriti. Ricarica il credito prepagato su Google AI Studio (ai.studio/projects) per riprendere lo studio con Socrate.';
                  } else if (msg.includes('RESOURCE_EXHAUSTED') || error?.statusCode === 429) {
                    candidateError =
                      'Limite di richieste temporaneamente superato per Google Gemini. Attendi un momento e riprova.';
                  } else {
                    candidateError = `Errore di connessione a Google Gemini: ${msg}`;
                  }
                },
              });

              for await (const chunk of result.textStream) {
                if (!candidateProducedText) {
                  candidateProducedText = true;
                  clearTimeout(firstTokenTimer);
                }
                if (!gotFirstChunk) {
                  gotFirstChunk = true;
                  clearInterval(keepAliveTimer);
                }
                wroteAnyText = true;
                controller.enqueue(encoder.encode(chunk));
              }
              clearTimeout(firstTokenTimer);
            } catch (err: any) {
              clearTimeout(firstTokenTimer);
              if (!abortController.signal.aborted) {
                console.error(`Error during textStream (${candidate.id}):`, err);
                const rawMsg = err?.message || String(err);
                if (!candidateError) {
                  candidateError = `Errore durante la generazione della risposta (${rawMsg}).`;
                }
              }
            }

            if (candidateProducedText) {
              lastErrorMessage = candidateError;
              break;
            }

            lastErrorMessage = candidateError || lastErrorMessage;
            // Se i crediti sono esauriti (402), inutile provare il modello di riserva
            if (lastErrorMessage && lastErrorMessage.includes('crediti')) {
              break;
            }
          }

          clearInterval(keepAliveTimer);
          if (!wroteAnyText && lastErrorMessage) {
            controller.enqueue(encoder.encode(`\n\n⚠️ ${lastErrorMessage}`));
          } else if (lastErrorMessage) {
            controller.enqueue(encoder.encode(`\n\n⚠️ ${lastErrorMessage}`));
          } else if (wroteAnyText) {
            // Marcatore invisibile Unicode (3 caratteri U+2063)
            controller.enqueue(encoder.encode('\u2063\u2063\u2063'));
          } else {
            controller.enqueue(
              encoder.encode(
                '\n\n⚠️ Google Gemini ha impiegato troppo tempo ad analizzare questo allegato. Riprova tra qualche secondo oppure carica meno pagine alla volta.'
              )
            );
          }
          controller.close();
        } catch (err: any) {
          clearInterval(keepAliveTimer);
          console.error('Fatal customStream error:', err);
          const errorMsg =
            lastErrorMessage ||
            err?.message ||
            'Errore durante la generazione della risposta da parte di Socrate.';
          controller.enqueue(encoder.encode(`\n\n⚠️ ${errorMsg}`));
          controller.close();
        }
      },
    });

    return new Response(customStream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error: unknown) {
    console.error('Chat API Error:', error);
    const message =
      error instanceof Error
        ? error.message
        : 'Errore imprevisto durante l\'elaborazione della risposta.';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
