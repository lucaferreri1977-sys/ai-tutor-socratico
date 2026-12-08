import { GoogleGenAI } from '@google/genai';
import { getAuthorizedUser } from '@/lib/auth-check';
import type { InfographicData } from '@/components/InfographicRenderer';

export const runtime = 'nodejs';
export const maxDuration = 60;

function buildEditorialInfographicPrompt(data: InfographicData, subjectLabel?: string): string {
  const highlightsText = (data.highlights || [])
    .slice(0, 4)
    .map((h) => `- ${h.label}: ${h.value}`)
    .join('\n');

  const sectionsText = (data.sections || [])
    .slice(0, 6)
    .map((s, idx) => {
      const topPoints = (s.points || [])
        .slice(0, 3)
        .map((p) => p.slice(0, 85))
        .join(' | ');
      return `${idx + 1}. ${s.title}${s.pages ? ` (${s.pages})` : ''}: ${topPoints}`;
    })
    .join('\n');

  const timelineText = (data.timeline || [])
    .slice(0, 5)
    .map((t) => `${t.when} -> ${t.event.slice(0, 65)}`)
    .join('; ');

  return `Create a stunning, publication-grade EDUCATIONAL POSTER INFOGRAPHIC in Italian (16:9 widescreen landscape layout), designed in the classic modern flat-vector editorial infographic style (inspired by National Geographic / NotebookLM / vintage-modern data visualization posters).

VISUAL STYLE & COMPOSITION:
- Warm off-white / cream editorial paper background (#F5F1E3) with crisp dark charcoal typography (#18181B) and a harmonious flat-vector color palette (mustard gold #EAB308, cobalt blue #0284C7, emerald #059669, terracotta #DC2626, indigo #4338CA).
- Top centerpiece: a bold decorative ribbon/banner header containing the main Italian title in large condensed uppercase lettering: "${data.title.toUpperCase()}"${subjectLabel ? ` with a small "${subjectLabel.toUpperCase()}" badge` : ''}${data.pagesCovered ? ` and a small green pill "${data.pagesCovered}"` : ''}.
- Divide the poster into clean editorial visual zones separated by subtle dotted divider lines (like a real magazine infographic).
- Use RICH CUSTOM FLAT-VECTOR ILLUSTRATIONS, schematic diagrams, icons, visual charts, proportional comparisons, and visual metaphors directly representing the topic (NOT boring walls of bullet-point text!).
- Display key numbers and facts in LARGE bold typographic callouts, circular badges, bar/pie visual diagrams, or illustrated icons.
- Include a clean visual horizontal timeline or process flow bar if dates/phases are present.
- ALL text inside the poster MUST be in accurate, properly spelled ITALIAN, concise, large, and 100% legible (short labels and headings only, no tiny unreadable paragraphs).
- Crisp vector edges, balanced whitespace, zero clutter, zero watermarks.

CONTENT TO VISUALIZE (in Italian):
Subject: ${subjectLabel || 'Studio Scolastico'}
Main Title: ${data.title}
${data.subtitle ? `Subtitle: ${data.subtitle}` : ''}

Key Visual Callout Numbers / Facts:
${highlightsText || '- Concetti principali illustrati visivamente'}

Visual Modules / Illustrated Sections to depict:
${sectionsText}
${timelineText ? `\nVisual Timeline / Sequence:\n${timelineText}` : ''}`;
}

export async function POST(req: Request) {
  const user = getAuthorizedUser(req);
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

    const ai = new GoogleGenAI({ apiKey });
    const prompt = buildEditorialInfographicPrompt(body.data, body.subjectLabel);

    // Prova prima Gemini 3 Pro Image (massima qualità per testi italiani e infografiche),
    // con fallback automatico su Gemini 2.5 Flash Image
    const candidateModels = [
      process.env.GEMINI_IMAGE_MODEL || 'gemini-3-pro-image-preview',
      'gemini-2.5-flash-image',
    ];

    let imageDataUrl: string | null = null;
    let lastError = '';

    for (const modelId of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelId,
          contents: [{ text: prompt }],
          config: {
            responseModalities: ['TEXT', 'IMAGE'],
            imageConfig: {
              aspectRatio: '16:9',
            },
          },
        });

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
        console.warn(`Infographic image generation failed on ${modelId}:`, lastError);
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
