import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { streamText } from 'ai';
import { SubjectId, getSubjectMeta, QuizQuestion, StudentId, QuizTestRecord, ReinforcementRecapPoint } from '@/lib/types';
import { verifyAuthorizedSession, sessionReplacedResponse } from '@/lib/auth-check';
import { getFirestoreDb, TUTOR_QUIZZES_COLLECTION } from '@/lib/firebase-admin';
import { cleanTopicInput } from '@/lib/topic-utils';
import { parseQuizJson, shuffleQuizOptions } from '@/lib/quiz-parser';
import { isValidGeminiFileUri, parseAttachment } from '@/lib/gemini-upload';
import { resolveLiveStudentSchoolContext } from '@/lib/families';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const { user, replaced } = await verifyAuthorizedSession(req);
    if (replaced) return sessionReplacedResponse();
    if (!user) {
      return new Response(JSON.stringify({ error: 'Accesso protetto: effettua il login per generare le verifiche.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const {
      subject,
      studentId,
      topic,
      images,
      files,
      attachments,
      questionCount: rawCount,
      excludeQuestions: clientExcludeQuestions,
      mode = 'standard',
      missedQuestions,
    } = (await req.json()) as {
      subject: SubjectId;
      studentId?: StudentId;
      topic?: string;
      images?: string[];
      files?: string[];
      attachments?: string[];
      questionCount?: number;
      excludeQuestions?: string[];
      mode?: 'standard' | 'reinforcement';
      missedQuestions?: Array<{
        questionText: string;
        selectedOptionText?: string;
        correctOptionText?: string;
        explanation?: string;
      }>;
    };

    if (!subject || typeof subject !== 'string' || !subject.trim()) {
      return new Response(JSON.stringify({ error: 'Materia didattica non valida.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const subjectMeta = getSubjectMeta(subject);
    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return new Response(JSON.stringify({ error: 'Chiave API Google Gemini mancante.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const google = createGoogleGenerativeAI({ apiKey });
    const modelName = process.env.GEMINI_MODEL || 'gemini-flash-latest';
    const cleanedTopic = cleanTopicInput(topic);
    const promptTopic = cleanedTopic.length > 0 ? cleanedTopic : '';
    // Il numero di domande è ESCLUSIVAMENTE quello preimpostato dai pulsanti (minimo 20 o 30 domande)
    const allowedCounts = [20, 30];
    const parsedCount = Number(rawCount);
    const questionCount = allowedCounts.includes(parsedCount) ? parsedCount : 20;
    const rawAttachments = images || files || attachments || [];
    const hasAttachments = Array.isArray(rawAttachments) && rawAttachments.length > 0;

    // Legge in diretta da Firestore il livello scolastico aggiornato (Medie / Superiori + indirizzo)
    const liveSchool = await resolveLiveStudentSchoolContext(
      user.familyId,
      user.studentId || studentId,
      { schoolLevel: user.schoolLevel, gradeLabel: user.gradeLabel }
    );
    const schoolLevelDesc =
      liveSchool.schoolLevel === 'superiore'
        ? `Scuola Superiore (${liveSchool.gradeLabel}, 14-19 anni)`
        : `Scuola Media (${liveSchool.gradeLabel}, 11-14 anni)`;

    // ==========================================
    // MODALITÀ REINFORCEMENT (RIPASSO & RECUPERO ERRORI)
    // ==========================================
    if (mode === 'reinforcement' && Array.isArray(missedQuestions) && missedQuestions.length > 0) {
      const reinforcementCount = Math.min(missedQuestions.length, 10);

      const reinforcementSystemPrompt = `
Sei Socrate, esperto docente e tutor empatico per la **${schoolLevelDesc}** in Italia.
Uno studente di **${schoolLevelDesc}** ha terminato una verifica di **${subjectMeta.name}** (${subjectMeta.category}) e ha risposto in modo errato a ${missedQuestions.length} quesiti.
Il tuo compito ora è guidarlo nel **RECUPERO E RINFORZO DEGLI ERRORI (Mastery Learning Socratico)**:
1. Genera una **Scheda di Ripasso Mirato** ("recapPoints"): per ciascun errore, isola il concetto didattico sottostante, spiega la regola in modo chiarissimo e semplice (max 2 frasi) calibrata su **${schoolLevelDesc}**, e fornisci un trucco pratico o consiglio mentale di Socrate per non cadere più in trappola.
2. Genera un **Mini-Test di Rivincita** ("questions"): esattamente ${reinforcementCount} domande a risposta multipla inedite (una per ciascun concetto errato).

REGOLE TASSATIVE PER LE DOMANDE DEL MINI-TEST:
1. Genera ESATTAMENTE ${reinforcementCount} domande a risposta multipla calibrate sul livello **${schoolLevelDesc}** (4 opzioni per domanda, 1 corretta e 3 plausibili distrattori didattici).
2. Ciascuna domanda DEVE riguardare ESATTAMENTE lo stesso concetto/formula dell'errore corrispondente (senza introdurre formule inverse o concetti nuovi non richiesti), MA DEVE ESSERE COMPLETAMENTE DIVERSA DALLA DOMANDA ORIGINALE: cambia valori numerici, frasi d'esempio o contesti! NON riproporre le stesse domande.
3. DISTRIBUZIONE CASUALE: Alterna e distribuisci la risposta corretta tra tutte le posizioni (A, B, C, D).
4. SUGGERIMENTO MAIEUTICO ("hint"): Per ciascuna domanda fornisci un vero indizio autonomo di ragionamento (un richiamo alla regola, alla causa o a un passaggio logico) senza svelare la soluzione. È SEVERAMENTE VIETATO scrivere suggerimenti pigri che rimandano al libro o ai file allegati (es. MAI scrivere 'controlla la pagina allegata', 'rileggi il PDF', 'guarda il testo' o simili: lo studente sta facendo la verifica a libro chiuso!).
5. Includi una spiegazione chiara ("explanation") per la risposta corretta.
6. REGOLE RIGOROSE PER IL FORMATO JSON:
   - Rispondi ESCLUSIVAMENTE con un oggetto JSON valido privo di markdown o commenti esterni.
   - NON usare MAI virgolette doppie (") all'interno dei testi delle domande, opzioni o spiegazioni: usa sempre apici singoli (') o caporali (« »).
   - Nelle formule matematiche non usare backslash isolati.
   - Nessuna virgola finale prima di ] o }.

Formato JSON atteso:
{
  "topic": "${promptTopic || subjectMeta.name}",
  "recapPoints": [
    {
      "concept": "Nome del concetto chiave",
      "summary": "Spiegazione chiara e semplice della regola calibrata sul livello dello studente.",
      "tip": "Un trucco mnemonico o consiglio pratico di Socrate."
    }
  ],
  "questions": [
    {
      "id": "rq1",
      "question": "Nuova domanda di verifica inedita su questo concetto...",
      "options": ["Opzione A", "Opzione B", "Opzione C", "Opzione D"],
      "correctOptionIndex": 1,
      "hint": "Breve indizio di metodo...",
      "explanation": "Spiegazione chiara della risposta corretta..."
    }
  ]
}
`;

      const reinforcementUserText = `Ecco gli errori commessi dallo studente nel test precedente di ${subjectMeta.name} ${promptTopic ? `sull'argomento "${promptTopic}"` : ''}:
${missedQuestions.map((m, idx) => `
ERRORE ${idx + 1}:
- Domanda originale: "${m.questionText}"
${m.selectedOptionText ? `- Risposta errata selezionata dallo studente: "${m.selectedOptionText}"` : ''}
${m.correctOptionText ? `- Risposta corretta attesa: "${m.correctOptionText}"` : ''}
${m.explanation ? `- Spiegazione: "${m.explanation}"` : ''}
`).join('\n')}

Genera la Scheda di Ripasso ("recapPoints", uno per ciascun errore) e il Mini-Test di Rivincita ("questions", esattamente ${reinforcementCount} nuove domande diverse). Rispondi solo in JSON.`;

      let reinforcementStreamErrorMessage: string | null = null;
      const reinforcementResult = streamText({
        model: google(modelName),
        system: reinforcementSystemPrompt,
        messages: [{ role: 'user', content: [{ type: 'text', text: reinforcementUserText }] }],
        temperature: 0.5,
        maxOutputTokens: 8192,
        providerOptions: {
          google: {
            thinkingConfig: {
              thinkingBudget: 0,
            },
          },
        },
        onError({ error }: { error: any }) {
          console.error('Reinforcement streamText error:', error);
          const msg = error?.message || String(error);
          reinforcementStreamErrorMessage = msg.includes('prepayment credits') || msg.includes('depleted') || error?.statusCode === 402
            ? 'I crediti dell\'API Google Gemini sono esauriti.'
            : `Errore: ${msg}`;
        },
      });

      const customReinforcementStream = new ReadableStream({
        async start(controller) {
          const encoder = new TextEncoder();
          try {
            for await (const chunk of reinforcementResult.textStream) {
              controller.enqueue(encoder.encode(chunk));
            }
            if (reinforcementStreamErrorMessage) {
              controller.enqueue(encoder.encode(`\n\n⚠️ ${reinforcementStreamErrorMessage}`));
            }
            controller.close();
          } catch (err: any) {
            const errorMsg = reinforcementStreamErrorMessage || err?.message || 'Errore durante la generazione del ripasso.';
            controller.enqueue(encoder.encode(`\n\n⚠️ ${errorMsg}`));
            controller.close();
          }
        },
      });

      return new Response(customReinforcementStream, {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-cache',
        },
      });
    }

    // Recupera lo storico delle domande già somministrate per non ripeterle
    const pastQuestionsSet = new Set<string>();

    if (Array.isArray(clientExcludeQuestions)) {
      clientExcludeQuestions.forEach((q) => {
        if (typeof q === 'string' && q.trim()) {
          pastQuestionsSet.add(q.trim());
        }
      });
    }

    if (studentId) {
      try {
        const db = getFirestoreDb();
        const snapshot = await db
          .collection(TUTOR_QUIZZES_COLLECTION)
          .where('studentId', '==', studentId)
          .where('subject', '==', subject)
          .get();

        const docs = snapshot.docs.map((d) => d.data() as QuizTestRecord);
        docs.sort((a, b) => {
          const tA = a.completedAt ? new Date(a.completedAt).getTime() : 0;
          const tB = b.completedAt ? new Date(b.completedAt).getTime() : 0;
          return tB - tA;
        });

        const targetTopicLower = promptTopic.toLowerCase();
        for (const quiz of docs) {
          if (Array.isArray(quiz.answers)) {
            const quizTopicLower = (quiz.topic || '').toLowerCase();
            const isRelevant =
              !targetTopicLower ||
              quizTopicLower.includes(targetTopicLower) ||
              targetTopicLower.includes(quizTopicLower) ||
              docs.length <= 5;

            if (isRelevant) {
              quiz.answers.forEach((ans) => {
                if (ans.questionText && ans.questionText.trim()) {
                  pastQuestionsSet.add(ans.questionText.trim());
                }
              });
            }
          }
        }

        // Se l'insieme è ancora limitato, aggiungi domande anche dalle altre verifiche della stessa materia
        if (pastQuestionsSet.size < 25) {
          for (const quiz of docs) {
            if (Array.isArray(quiz.answers)) {
              quiz.answers.forEach((ans) => {
                if (ans.questionText && ans.questionText.trim()) {
                  pastQuestionsSet.add(ans.questionText.trim());
                }
              });
            }
          }
        }
      } catch (err) {
        console.warn('Impossibile recuperare storico verifiche per deduplicazione:', err);
      }
    }

    const pastQuestionsList = Array.from(pastQuestionsSet).slice(0, 50);

    const deduplicationInstructions =
      pastQuestionsList.length > 0
        ? `
REGOLA CRITICA DI NON-RIPETIZIONE DELLE DOMANDE (MASSIMA PRIORITÀ):
Lo studente ha già sostenuto verifiche su questo argomento/materia e si ricorda le domande precedenti!
NON DEVI ASSOLUTAMENTE RIPETERE o RIFORMULARE IN MODO BANALE nessuna delle seguenti domande già svolte:
${pastQuestionsList.map((q, idx) => `${idx + 1}. "${q}"`).join('\n')}

COME CREARE DOMANDE NUOVE E DIVERSIFICATE:
- Esplora altri aspetti teorici, definizioni, proprietà, eccezioni o applicazioni pratiche dell'argomento.
- Se si tratta di quesiti o problemi matematici/scientifici con calcoli: CAMBIA COMPLETAMENTE TUTTI I NUMERI, i valori e i contesti pratici (restando RIGOROSAMENTE sulle sole formule e figure presenti negli allegati se ci sono file caricati!).
- Se si tratta di lingue/grammatica/letteratura/storia/geografia: usa frasi di esempio, contesti, eventi, personaggi o termini totalmente diversi.
- Se ci sono foto del libro o quaderno: individua altri paragrafi, concetti, dettagli o esercizi presenti nelle immagini.`
        : `
REGOLA DI VARIETÀ E CREATIVITÀ:
Formula domande originali, variegate e stimolanti. Non limitarti alle domande più ovvie o scontate: esplora diverse angolazioni dell'argomento e varia i valori numerici e gli esempi.`;

    const openCount = Math.max(1, Math.round(questionCount * 0.3)); // 6 su 20, 9 su 30
    const mcCount = questionCount - openCount; // 14 su 20, 21 su 30
    const isMathSubject = subject === 'matematica';

    const mathOpenRule = isMathSubject
      ? `
REGOLA RIGIDA PER LE DOMANDE APERTE DI MATEMATICA:
- Per le ${openCount} domande a risposta aperta ("type": "open") di Matematica/Geometria è SEVERAMENTE VIETATO chiedere di scrivere espressioni algebriche lunghe, frazioni complesse, radici, esponenti o simboli speciali scomodi da digitare su tastiera.
- Le domande aperte di Matematica DEVONO chiedere ESCLUSIVAMENTE:
  a) Una definizione o regola a parole tratta dall'argomento della verifica, OPPURE
  b) Un singolo risultato numerico semplice e pulito (specificando di scrivere solo il numero o con l'unità di misura).`
      : `
REGOLA PER LE DOMANDE APERTE ("type": "open"):
- Le ${openCount} domande a risposta aperta devono richiedere una risposta sintetica e chiara di 1–2 frasi (o una breve traduzione / coniugazione / definizione / spiegazione del perché di un fenomeno). Evita risposte troppo lunghe da tema.`;

    const attachmentFidelityBlock = hasAttachments
      ? `
VINCOLO ASSOLUTO DI FEDELTÀ ESCLUSIVA AI DOCUMENTI / FOTO ALLEGATI (MASSIMA PRIORITÀ — TUTTE LE MATERIE):
Lo studente ha caricato ${rawAttachments.length} allegati (foto di pagine di libro/quaderno o file PDF).
1. ANALIZZA CON ESTREMA CURA solo ciò che è effettivamente spiegato, definito o dimostrato in queste pagine.
2. IL 100% DELLE ${questionCount} DOMANDE DEVE RIGUARDARE ESCLUSIVAMENTE GLI ARGOMENTI, LE DEFINIZIONI, LE REGOLE E LE FORMULE PRESENTI IN QUESTE PAGINE ALLEGATE.
3. DIVIETO TASSATIVO DI SCONFINARE O AGGIUNGERE ARGOMENTI ESTERNI:
   - Se una pagina di geometria spiega SOLO la formula diretta dell'area del cerchio (A = pi * r^2) e NON menziona la formula inversa, la corona circolare o il settore circolare, È SEVERAMENTE VIETATO fare domande su formule inverse, corone circolari, settori o altri poligoni/teoremi non presenti nella pagina!
   - Se le pagine di storia/scienze/inglese trattano solo un determinato paragrafo o regola grammaticale, È SEVERAMENTE VIETATO inserire periodi successivi, fenomeni o regole non trattati in quelle pagine!
   - Per raggiungere ${questionCount} domande restando al 100% dentro poche pagine: varia i valori numerici dei problemi diretti, crea problemi pratici quotidiani sulla stessa formula, fai confronti qualitativi (es. cosa succede se raddoppio il raggio?), verifica le definizioni e le proprietà spiegate nel testo.
4. DIVIETO ASSOLUTO DI RIFERIMENTI ALLE IMMAGINI O AGLI ESERCIZI DEL DOCUMENTO ALLEGATO (VERIFICA A LIBRO CHIUSO!):
   - È SEVERAMENTE VIETATO scrivere frasi come 'osserva la figura nella pagina allegata', 'guarda il disegno della foto', 'nell'esercizio 2 del PDF' o 'come mostrato nell'immagine del libro'.
   - Lo studente NON deve riaprire le foto allegate (dove spesso compaiono anche le soluzioni svolte!).
   - Ogni domanda DEVE essere 100% autosufficiente con dati numerici/testuali NUOVI (diversi dagli esercizi già svolti nella pagina allegata).
   - Se un problema geometrico o visivo ha bisogno di una figura di supporto, usa il campo opzionale "diagram" descritto sotto (così l'app disegna una figura pulita e NUOVA senza soluzione!).
${promptTopic ? `5. Argomento specifico richiesto dallo studente dentro gli allegati: "${promptTopic}". Concentrati esclusivamente su quella parte degli allegati.` : '5. Copri in modo equilibrato i soli concetti presenti nei documenti/foto e indica l\'argomento nel campo "topic".'}`
      : `
LIVELLO SCOLASTICO OBBLIGATORIO (${schoolLevelDesc.toUpperCase()}):
Lo studente frequenta **${schoolLevelDesc}** in Italia. Calibra linguaggio, difficoltà e rigore esattamente su questo livello scolastico e sull'argomento richiesto (${promptTopic || subjectMeta.name}).`;

    const diagramSupportBlock = `
DIAGRAMMI E FIGURE DI SUPPORTO VISIVO OPZIONALI ("diagram"):
Quando una domanda di Geometria, Matematica, Scienze, Geografia o Storia beneficia davvero di una figura o schema pulito (soprattutto al posto di rimandare alle immagini del libro!), puoi includere nella singola domanda il campo opzionale "diagram" (altrimenti omettilo o metti null).
REGOLA D'ORO DEI DIAGRAMMI: inserisci nel diagramma SOLO i dati noti del problema (o "?" per l'incognita), MAI la soluzione! I valori nel diagramma DEVONO coincidere al 100% con i numeri scritti nel testo della domanda.
Formati supportati per "diagram":
- Cerchio: { "type": "circle", "radiusLabel": "r = 6 cm", "caption": "Cerchio di centro O" } (oppure "diameterLabel": "d = 12 cm")
- Corona circolare: { "type": "annulus", "outerRadiusLabel": "R = 10 cm", "innerRadiusLabel": "r = 4 cm" }
- Settore circolare: { "type": "sector", "radiusLabel": "r = 8 cm", "angleDeg": 90, "angleLabel": "90°" }
- Cerchio inscritto in quadrato: { "type": "inscribed_circle", "sideLabel": "l = 10 cm", "radiusLabel": "r = 5 cm", "shaded": "outside" }
- Triangolo rettangolo: { "type": "right_triangle", "aLabel": "6 cm", "bLabel": "8 cm", "cLabel": "?" }
- Triangolo generico: { "type": "triangle", "baseLabel": "10 cm", "heightLabel": "h = 6 cm" }
- Rettangolo o Quadrato: { "type": "rectangle", "widthLabel": "12 cm", "heightLabel": "5 cm" } (oppure "type": "square", "sideLabel": "7 cm")
- Trapezio: { "type": "trapezoid", "baseMajorLabel": "14 cm", "baseMinorLabel": "8 cm", "heightLabel": "h = 5 cm" }
- Rombo: { "type": "rhombus", "d1Label": "D = 12 cm", "d2Label": "d = 8 cm" }
- Piano cartesiano: { "type": "cartesian", "points": [{"label": "A", "x": 2, "y": 3}, {"label": "B", "x": -2, "y": 1}], "connect": true }
- Frazione visiva: { "type": "fraction_bar", "numerator": 3, "denominator": 8 }
- Grafico a barre (Scienze/Geografia/Statistica): { "type": "bar_chart", "bars": [{"label": "A", "value": 20}, {"label": "B", "value": 45}], "unit": "°C" }
- Linea del tempo con incognita (Storia/Scienze): { "type": "timeline", "events": [{"date": "1789", "label": "Presa della Bastiglia"}, {"date": "?", "label": "Evento chiave"}] }
- Schema Causa -> Evento -> Conseguenza con incognita "?" (Storia/Scienze/Geografia): { "type": "cause_effect", "cause": "Crisi fiscale del 1789", "eventLabel": "Evento", "event": "?", "effect": "Fine della monarchia assoluta" }
- Opera d'arte, monumento o personaggio storico reale da Wikipedia Italia (SOLO per Storia, Arte, Letteratura, Geografia quando l'argomento cita una vera opera celebre, un monumento o un personaggio storico pubblico dominio, es. "Il Quarto Stato", "La Libertà che guida il popolo", "Colosseo", "Giuseppe Garibaldi"): { "type": "wiki_image", "wikiQuery": "Titolo esatto su Wikipedia Italia", "caption": "Opera storica di riferimento" }
  ATTENZIONE per "wiki_image": la "caption" NON deve MAI rivelare la risposta della domanda! E il testo della domanda deve restare comunque chiaro e comprensibile anche se l'immagine non fosse disponibile su Wikimedia (es. opere moderne sotto copyright).
Usa "diagram" SOLO sui quesiti dove la figura aggiunge chiarezza reale (es. 4–8 domande di una verifica di geometria/scienze/storia/arte, non su domande puramente teoriche).`;

    const systemPrompt = `
Sei un esperto docente italiano per la **${schoolLevelDesc}**.
Il tuo compito è creare un test didattico formativo **in modalità MISTA** di ${questionCount} domande per la materia: **${subjectMeta.name}** (${subjectMeta.category}):
- **${mcCount} domande a scelta multipla** ("type": "multiple_choice")
- **${openCount} domande a risposta aperta breve** ("type": "open")
Distribuisci le ${openCount} domande aperte in modo alternato e ben mescolato dentro il test (non metterle tutte in fondo!).

REGOLA IMPERATIVA E NON NEGOZIABILE SUL NUMERO DI DOMANDE (${questionCount}):
- DEVI GENERARE TASSATIVAMENTE ED ESATTAMENTE ${questionCount} DOMANDE NELL'ARRAY "questions" (${mcCount} "multiple_choice" + ${openCount} "open").
- L'utente ha selezionato ${questionCount} domande tramite i pulsanti ufficiali dell'interfaccia.
- SE NEL TESTO DELL'ARGOMENTO L'UTENTE HA INDICATO O RICHIESTO UN ALTRO NUMERO DI DOMANDE (ad es. "fammi 5 domande", "15 domande", ecc.), DEVI IGNORARE TOTALMENTE QUEL NUMERO: IL NUMERO UFFICIALE ED INDISCUTIBILE È ESCLUSIVAMENTE ${questionCount}.

${attachmentFidelityBlock}

${diagramSupportBlock}

${mathOpenRule}

${deduplicationInstructions}

REGOLE TASSATIVE:
1. Genera ESATTAMENTE ${questionCount} domande calibrate per **${schoolLevelDesc}**: ${mcCount} con "type": "multiple_choice" e ${openCount} con "type": "open".
2. Per le domande "multiple_choice": includi ESATTAMENTE 4 opzioni di risposta ("options") e "correctOptionIndex" (0, 1, 2 o 3) distribuito in modo casuale ed equilibrato.
3. Per le domande "open": imposta "options": [], "correctOptionIndex": -1, e includi "expectedAnswer" (la risposta modello sintetica e precisa di 1–2 frasi o il singolo valore numerico atteso).
4. VARIETÀ ASSOLUTA: Nessuna domanda deve essere identica o quasi identica a quelle già viste in precedenza dallo studente né a un'altra domanda dello stesso test.
5. SUGGERIMENTO MAIEUTICO ("hint"): Per ciascuna domanda DEVI generare un campo "hint" (suggerimento socratico) realmente utile a libro chiuso. Deve essere un vero indizio autonomo di ragionamento, un collegamento logico, una parola-chiave di richiamo alla regola o alla causa del fenomeno che aiuti lo studente a sbloccarsi da solo, SENZA MAI svelare la risposta esatta. È SEVERAMENTE VIETATO rimandare lo studente al libro o ai documenti caricati (es. NON scrivere MAI 'controlla la pagina allegata', 'rileggi il paragrafo nel PDF', 'guarda lo schema a pagina X' o 'rivedi gli appunti'): lo studente durante la verifica NON ha il libro aperto davanti!
6. Includi una spiegazione chiara, incoraggiante e formativa ("explanation") per ciascuna domanda.
7. REGOLE RIGOROSE PER IL FORMATO JSON (FONDAMENTALE PER EVITARE ERRORI DI PARSING):
   - Rispondi ESCLUSIVAMENTE con un oggetto JSON valido privo di testo o commenti all'esterno.
   - NON usare MAI virgolette doppie (") all'interno del testo delle domande, delle opzioni o delle spiegazioni: usa sempre apici singoli (') oppure apici caporali (« »).
   - Nelle formule matematiche, NON usare backslash isolati di LaTeX (scrivi "sqrt(25)" anziché "\\sqrt{25}", "x^2" anziché "x^{2}", "pi" o "π", "18 gradi" o "18°" senza caratteri di escape non standard).
   - Non inserire virgole finali superflue dopo l'ultimo elemento di array o oggetti.

Formato JSON atteso:
{
  "topic": "${promptTopic || (hasAttachments ? 'Argomento tratto dai documenti/foto caricati' : subjectMeta.name)}",
  "questions": [
    {
      "id": "q1",
      "type": "multiple_choice",
      "question": "Testo chiaro e 100% autosufficiente della domanda a scelta multipla...",
      "diagram": null,
      "options": ["Distrattore A", "Risposta corretta", "Distrattore C", "Distrattore D"],
      "correctOptionIndex": 1,
      "hint": "Indizio di metodo senza dare la soluzione...",
      "explanation": "Spiegazione didattica del perché questa è la risposta corretta..."
    },
    {
      "id": "q2",
      "type": "open",
      "question": "Testo chiaro e 100% autosufficiente della domanda a risposta aperta breve...",
      "diagram": null,
      "options": [],
      "correctOptionIndex": -1,
      "expectedAnswer": "Risposta modello sintetica attesa (1-2 frasi o numero semplice)...",
      "hint": "Indizio di metodo senza dare la soluzione...",
      "explanation": "Spiegazione didattica chiara del concetto..."
    }
  ]
}
`;

    // Construct prompt content
    let userPromptText = '';
    if (hasAttachments) {
      userPromptText = `Ecco i documenti PDF / foto delle pagine del libro/quaderno su cui basare ESCLUSIVAMENTE il test di verifica MISTO per ${subjectMeta.name} (${schoolLevelDesc}).
${promptTopic ? `Argomento di riferimento specificato: "${promptTopic}".` : 'Identifica l\'argomento esclusivamente dalle pagine allegate.'}
Genera ESATTAMENTE ${questionCount} domande (${mcCount} a scelta multipla + ${openCount} a risposta aperta breve, ben mescolate) basate SOLO ED ESCLUSIVAMENTE sui concetti e sulle formule presenti in queste pagine (ZERO formule inverse o concetti esterni assenti dal documento, ZERO rimandi alle figure allegate; usa il campo "diagram" se serve una figura di supporto pulita). Rispondi solo in formato JSON.`;
    } else {
      userPromptText = `Genera un test di verifica MISTO di ESATTAMENTE ${questionCount} domande (${mcCount} a scelta multipla + ${openCount} a risposta aperta breve, ben mescolate) per ${subjectMeta.name} (${schoolLevelDesc}) ${promptTopic ? `sull'argomento: "${promptTopic}"` : `sul programma di ${schoolLevelDesc}`}. Rispondi solo in formato JSON.`;
    }

    const userContent: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; image: string }
      | { type: 'file'; data: string | URL; mediaType: string }
    > = [
      { type: 'text', text: userPromptText },
    ];

    if (hasAttachments) {
      for (const item of rawAttachments) {
        if (typeof item !== 'string') continue;
        const parsed = parseAttachment(item);
        if (parsed.kind === 'gemini-file') {
          if (isValidGeminiFileUri(parsed.uri)) {
            userContent.push({
              type: 'file',
              data: new URL(parsed.uri),
              mediaType: parsed.mimeType,
            });
          }
        } else if (parsed.isPdf) {
          userContent.push({
            type: 'file',
            data: item,
            mediaType: 'application/pdf',
          });
        } else if (item.startsWith('data:image/') || item.startsWith('http')) {
          userContent.push({
            type: 'image',
            image: item,
          });
        }
      }
    }

    let streamErrorMessage: string | null = null;
    const result = streamText({
      model: google(modelName),
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: userContent,
        },
      ],
      temperature: 0.5,
      maxOutputTokens: 8192,
      providerOptions: {
        google: {
          thinkingConfig: {
            thinkingBudget: 0,
          },
        },
      },
      onError({ error }: { error: any }) {
        console.error('Quiz streamText error:', error);
        const msg = error?.message || String(error);
        if (msg.includes('prepayment credits') || msg.includes('depleted') || (error as any)?.statusCode === 402) {
          streamErrorMessage = 'I crediti dell\'API Google Gemini sono esauriti. Ricarica il credito prepagato su Google AI Studio per generare verifiche.';
        } else if (msg.includes('RESOURCE_EXHAUSTED') || (error as any)?.statusCode === 429) {
          streamErrorMessage = 'Limite di richieste temporaneamente superato per Google Gemini. Attendi un momento e riprova.';
        } else {
          streamErrorMessage = `Errore di connessione a Google Gemini: ${msg}`;
        }
      },
    });

    const customStream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        try {
          for await (const chunk of result.textStream) {
            controller.enqueue(encoder.encode(chunk));
          }
          if (streamErrorMessage) {
            controller.enqueue(encoder.encode(`\n\n⚠️ ${streamErrorMessage}`));
          }
          controller.close();
        } catch (err: any) {
          console.error('Error during textStream consumption:', err);
          const errorMsg = streamErrorMessage || err?.message || 'Errore durante la generazione della verifica.';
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
    console.error('Quiz generation error:', error);
    let msg = error instanceof Error ? error.message : 'Errore nella generazione del test';
    if (msg.includes('prepayment credits') || msg.includes('depleted') || (error as any)?.statusCode === 402) {
      msg = 'I crediti dell\'API Google Gemini sono esauriti. Ricarica il credito prepagato su Google AI Studio (ai.studio/projects) per generare verifiche.';
    } else if (msg.includes('RESOURCE_EXHAUSTED') || (error as any)?.statusCode === 429) {
      msg = 'Limite temporaneo di richieste a Google Gemini raggiunto. Attendi circa 15-30 secondi e riprova.';
    }
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
