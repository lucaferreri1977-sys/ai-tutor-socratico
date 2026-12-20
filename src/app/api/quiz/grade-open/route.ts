import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { generateText } from 'ai';
import { verifyAuthorizedSession, sessionReplacedResponse } from '@/lib/auth-check';
import { parseQuizJson } from '@/lib/quiz-parser';
import { SubjectId, getSubjectMeta } from '@/lib/types';
import { resolveLiveStudentSchoolContext } from '@/lib/families';

export const runtime = 'nodejs';
export const maxDuration = 30;

interface GradeOpenRequest {
  subject: SubjectId;
  question: string;
  expectedAnswer: string;
  explanation?: string;
  studentAnswer: string;
}

interface GradeOpenResponse {
  status: 'correct' | 'partial' | 'wrong';
  score: 1 | 0.5 | 0;
  feedback: string;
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
    const body = (await req.json()) as GradeOpenRequest;
    const { subject = 'matematica', question, expectedAnswer, explanation, studentAnswer } = body;

    if (!question || !expectedAnswer) {
      return new Response(JSON.stringify({ error: 'Dati domanda mancanti.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const trimmedAnswer = (studentAnswer || '').trim();
    if (!trimmedAnswer || trimmedAnswer.length < 1) {
      return new Response(
        JSON.stringify({
          status: 'wrong',
          score: 0,
          feedback: 'Non hai scritto alcuna risposta. Leggi con attenzione la risposta corretta qui sotto per ripassare!',
        } satisfies GradeOpenResponse),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const subjectMeta = getSubjectMeta(subject || 'matematica');
    const google = createGoogleGenerativeAI({ apiKey });
    const modelName = process.env.GEMINI_MODEL || 'gemini-flash-latest';

    const liveSchool = await resolveLiveStudentSchoolContext(user.familyId, user.studentId, {
      schoolLevel: user.schoolLevel,
      gradeLabel: user.gradeLabel,
    });
    const schoolLabel =
      liveSchool.schoolLevel === 'superiore'
        ? `Scuola Superiore (${liveSchool.gradeLabel})`
        : `Scuola Media (${liveSchool.gradeLabel})`;

    const systemPrompt = `Sei Socrate, un professore di ${schoolLabel} giusto, incoraggiante e rigoroso in ${subjectMeta.name}.
Devi valutare la risposta aperta scritta da uno studente confrontandola con la risposta attesa.

CRITERI DI VALUTAZIONE (IMPORTANTE):
1. Valuta il SIGNIFICATO e la CORRETTEZZA CONCETTUALE, non la corrispondenza letterale parola per parola.
2. Tollera piccoli errori di battitura, accenti mancanti o maiuscole/minuscole (tranne se la domanda riguarda specificamente ortografia o coniugazioni in Grammatica/Inglese/Francese).
3. Assegna:
   - "correct" (score: 1): la risposta coglie correttamente il concetto chiave o il risultato numerico corretto.
   - "partial" (score: 0.5): la risposta è sulla strada giusta ma incompleta (manca un dettaglio importante o solo una parte è esatta).
   - "wrong" (score: 0): la risposta è errata, fuori tema, troppo vaga ("non lo so", "boh") o confonde il concetto.
4. Scrivi un "feedback" brevissimo e diretto (massimo 2 frasi chiare in italiano): di' allo studente cosa ha fatto bene e, se parziale o errata, esattamente cosa mancava.

Rispondi ESCLUSIVAMENTE con un oggetto JSON valido con questa forma esatta:
{
  "status": "correct" | "partial" | "wrong",
  "score": 1 | 0.5 | 0,
  "feedback": "Breve commento didattico di 1-2 frasi."
}`;

    const userPrompt = `Domanda: "${question}"
Risposta corretta attesa: "${expectedAnswer}"
${explanation ? `Spiegazione di riferimento: "${explanation}"` : ''}
Risposta scritta dallo studente: "${trimmedAnswer}"

Valuta ora in formato JSON.`;

    const { text } = await generateText({
      model: google(modelName),
      system: systemPrompt,
      prompt: userPrompt,
      temperature: 0.1,
      maxOutputTokens: 400,
      providerOptions: {
        google: {
          thinkingConfig: {
            thinkingBudget: 0,
          },
        },
      },
    });

    const parsed = parseQuizJson<{
      status?: string;
      score?: number;
      feedback?: string;
    }>(text);

    let status: 'correct' | 'partial' | 'wrong' = 'wrong';
    let score: 1 | 0.5 | 0 = 0;

    if (parsed.status === 'correct' || parsed.score === 1) {
      status = 'correct';
      score = 1;
    } else if (parsed.status === 'partial' || parsed.score === 0.5) {
      status = 'partial';
      score = 0.5;
    }

    const result: GradeOpenResponse = {
      status,
      score,
      feedback:
        parsed.feedback?.trim() ||
        (status === 'correct'
          ? 'Ottima risposta, hai centrato il concetto!'
          : status === 'partial'
          ? 'Risposta parzialmente corretta: controlla i dettagli nella risposta modello.'
          : 'Risposta non corretta. Dai un’occhiata alla risposta modello qui sotto!'),
    };

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: unknown) {
    console.error('Grade open answer error:', err);
    const msg = err instanceof Error ? err.message : 'Errore durante la correzione della risposta.';
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
