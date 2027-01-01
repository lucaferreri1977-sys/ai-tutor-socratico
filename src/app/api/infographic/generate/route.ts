import { GoogleGenAI } from '@google/genai';
import { verifyAuthorizedSession, sessionReplacedResponse } from '@/lib/auth-check';
import { resolveLiveStudentSchoolContext } from '@/lib/families';
import type { InfographicData } from '@/components/InfographicRenderer';

export const runtime = 'nodejs';
export const maxDuration = 60;

const TRAILING_DANGLING_IT = new Set([
  'a', 'ad', 'al', 'allo', 'alla', 'ai', 'agli', 'alle',
  'da', 'dal', 'dallo', 'dalla', 'dai', 'dagli', 'dalle',
  'di', 'del', 'dello', 'della', 'dei', 'degli', 'delle',
  'in', 'nel', 'nello', 'nella', 'nei', 'negli', 'nelle',
  'su', 'sul', 'sullo', 'sulla', 'sui', 'sugli', 'sulle',
  'con', 'per', 'tra', 'fra', 'e', 'ed', 'o', 'od', 'ma', 'che',
  'il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'uno', 'una',
  'priva', 'privo', 'privi', 'prive', 'senza', 'verso', 'contro',
]);

function cleanCompletePhrase(text: string, maxWords = 18): string {
  const cleaned = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  const words = cleaned.split(' ');
  if (words.length <= maxWords) return cleaned;

  const sliced = words.slice(0, maxWords);
  // Non lasciare mai preposizioni, articoli o congiunzioni appese a fine frase
  while (
    sliced.length > 3 &&
    TRAILING_DANGLING_IT.has(sliced[sliced.length - 1].toLowerCase().replace(/[,;:\-(.'"]+$/, ''))
  ) {
    sliced.pop();
  }
  return sliced.join(' ').replace(/[,;:\-(]+$/, '');
}

function sanitizeForSafeVisualPrompt(text: string): string {
  return String(text || '')
    .replace(/\b(strage|massacro|eccidio)\b/gi, 'crisi storica')
    .replace(/\b(uccide|assassinato|assassinio|omicidio)\b/gi, 'attentato storico')
    .replace(/\b(cannonate|sparare con i cannoni|violenta repressione|repressione violenta)\b/gi, 'dura repressione')
    .replace(/\b(quasi cento morti|morti|vittime)\b/gi, 'caduti')
    .replace(/\b(vendicare)\b/gi, 'rispondere a');
}

function buildEditorialInfographicPrompt(
  data: InfographicData,
  subjectLabel?: string,
  schoolContext?: { schoolLevel: 'media' | 'superiore'; gradeLabel: string }
): string {
  const highlightsText = (data.highlights || [])
    .slice(0, 4)
    .map((h) => `- ${sanitizeForSafeVisualPrompt(cleanCompletePhrase(h.label, 8))}: ${sanitizeForSafeVisualPrompt(cleanCompletePhrase(h.value, 10))}`)
    .join('\n');

  const sectionsText = (data.sections || [])
    .slice(0, 6)
    .map((s, idx) => {
      const topPoints = (s.points || [])
        .slice(0, 3)
        .map((p) => sanitizeForSafeVisualPrompt(cleanCompletePhrase(p, 16)))
        .join(' | ');
      return `${idx + 1}. ${sanitizeForSafeVisualPrompt(cleanCompletePhrase(s.title, 10))}${s.pages ? ` (${s.pages})` : ''}: ${topPoints}`;
    })
    .join('\n');

  const timelineText = (data.timeline || [])
    .slice(0, 5)
    .map((t) => `${cleanCompletePhrase(t.when, 6)}: ${sanitizeForSafeVisualPrompt(cleanCompletePhrase(t.event, 12))}`)
    .join(' | ');

  return `Create a stunning, publication-grade EDUCATIONAL POSTER INFOGRAPHIC in Italian (16:9 widescreen landscape layout), designed in the classic modern flat-vector editorial infographic style (inspired by National Geographic / NotebookLM / vintage-modern data visualization posters).

CRITICAL TYPOGRAPHY & TEXT COMPLETENESS RULES:
- Distill each fact below into a SHORT, GRAMMATICALLY COMPLETE Italian caption (3 to 8 words per caption under each illustration).
- NEVER write long paragraphs or multi-line walls of text under small icons.
- NEVER cut off, clip, or truncate any sentence mid-phrase and NEVER end a caption on a dangling preposition or article (like "di", "del", "dello", "priva di", "per", "con", "a", "da", "in"). Every single caption MUST be a complete, natural Italian thought, spelled accurately, large enough to read effortlessly, and surrounded by clean breathing space.
- Prefer visual storytelling (clean symbolic classroom illustrations, labeled diagrams, maps, pie/bar charts, big bold numbers) over dense text.
- Keep all illustrations 100% classroom-safe, symbolic, and non-violent (use peaceful civic, architectural, map, or textbook icons; never depict violence or weapons).

VISUAL STYLE & COMPOSITION:
- Warm off-white / cream editorial paper background (#F5F1E3) with crisp dark charcoal typography (#18181B) and a harmonious flat-vector color palette (mustard gold #EAB308, cobalt blue #0284C7, emerald #059669, terracotta #DC2626, indigo #4338CA).
- Top centerpiece: a bold decorative ribbon/banner header containing the main Italian title in large condensed uppercase lettering: "${data.title.toUpperCase()}"${subjectLabel ? ` with a small "${subjectLabel.toUpperCase()}" badge` : ''}${data.pagesCovered ? ` and a small green pill "${data.pagesCovered}"` : ''}.
- Divide the poster into clean editorial visual zones separated by subtle dotted divider lines.
- Use RICH CUSTOM FLAT-VECTOR ILLUSTRATIONS, schematic diagrams, icons, proportional visual comparisons, and big bold typographic callout numbers.
- Include a clean horizontal timeline bar at the bottom with short 3 to 5 word complete captions.
- Crisp vector edges, generous whitespace, zero clutter, zero cut-off text, zero watermarks.

CONTENT TO VISUALIZE (in concise, complete Italian):
Subject: ${subjectLabel || 'Studio Scolastico'}
Target School Level: ${schoolContext?.schoolLevel === 'superiore' ? `Italian High School (${schoolContext.gradeLabel}, ages 14-19, mature rigorous academic visual style)` : `Italian Middle School (${schoolContext?.gradeLabel || 'Scuola Media'}, ages 11-14, clear friendly educational visual style)`}
Main Title: ${data.title}

Key Visual Callout Numbers / Facts:
${highlightsText || '- Concetti principali illustrati visivamente'}

Visual Modules / Illustrated Sections to depict (turn each into clear illustrations + short 2 to 5 word complete Italian labels):
${sectionsText}
${timelineText ? `\nBottom Visual Timeline (short complete labels only):\n${timelineText}` : ''}`;
}

export async function POST(req: Request) {
  const { user, replaced } = await verifyAuthorizedSession(req);
  if (replaced) return sessionReplacedResponse();
  if (!user) {
    return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const apiKey =
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'Chiave API Google Gemini non configurata sul server.' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body = (await req.json()) as {
      data?: InfographicData;
      subjectLabel?: string;
    };

    if (!body.data || !body.data.title) {
      return new Response(
        JSON.stringify({ error: 'Dati dell\'infografica mancanti o non validi.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const liveSchool = await resolveLiveStudentSchoolContext(user.familyId, user.studentId, {
      schoolLevel: user.schoolLevel,
      gradeLabel: user.gradeLabel,
    });
    const ai = new GoogleGenAI({ apiKey });
    const prompt = buildEditorialInfographicPrompt(body.data, body.subjectLabel, liveSchool);

    // Prova prima Nano Banana 2.1 (rapido ~15s e ottima ortografia italiana),
    // con fallback su Gemini 3 Pro Image e Gemini 2.5 Flash Image (~7s) con timeout per modello
    const candidateModels = [
      { id: process.env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-2.1', timeoutMs: 25000 },
      { id: 'gemini-3-pro-image', timeoutMs: 22000 },
      { id: 'gemini-2.5-flash-image', timeoutMs: 18000 },
    ];

    let imageDataUrl: string | null = null;
    let lastError = '';

    for (const candidate of candidateModels) {
      try {
        const response = await Promise.race([
          ai.models.generateContent({
            model: candidate.id,
            contents: [{ text: prompt }],
            config: {
              responseModalities: ['TEXT', 'IMAGE'],
              imageConfig: {
                aspectRatio: '16:9',
              },
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`Timeout after ${candidate.timeoutMs}ms`)), candidate.timeoutMs)
          ),
        ]);

        const parts = response.candidates?.[0]?.content?.parts || [];
        for (const part of parts) {
          if (part.inlineData?.data && part.inlineData?.mimeType?.startsWith('image/')) {
            imageDataUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
            break;
          }
        }

        if (imageDataUrl) {
          break;
        }
      } catch (modelErr: unknown) {
        lastError = modelErr instanceof Error ? modelErr.message : String(modelErr);
        console.warn(`Infographic image generation failed on ${candidate.id}:`, lastError);
      }
    }

    if (!imageDataUrl) {
      return new Response(
        JSON.stringify({
          error: lastError || 'Impossibile generare il poster illustrato al momento.',
        }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ imageDataUrl }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: unknown) {
    console.error('Infographic generate error:', err);
    const msg = err instanceof Error ? err.message : 'Errore generazione infografica illustrata.';
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
