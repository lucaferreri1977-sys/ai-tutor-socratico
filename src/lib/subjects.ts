export type SchoolLevel = 'media' | 'superiore';

export type HighSchoolTrackId =
  | 'scientifico'
  | 'classico'
  | 'linguistico'
  | 'scienze_umane'
  | 'tecnico_informatico'
  | 'economico_afm'
  | 'artistico'
  | 'altro';

export interface SubjectMeta {
  id: string;
  name: string;
  category: 'STEM' | 'Umanistica' | 'Lingue' | 'Arte & Tecnica';
  emoji: string;
  color: string;
  bgColor: string;
  description: string;
  quickPrompts: string[];
  levels?: SchoolLevel[];
}

export const SUBJECTS: Record<string, SubjectMeta> = {
  // ===== MATERIE SCUOLA MEDIA (e comuni) =====
  matematica: {
    id: 'matematica',
    name: 'Matematica',
    category: 'STEM',
    emoji: '📐',
    color: 'border-blue-500 text-blue-600',
    bgColor: 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300',
    description: 'Algebra, equazioni, funzioni, geometria e problemi.',
    quickPrompts: [
      'Non capisco come impostare questo esercizio passo dopo passo',
      'Mi spieghi la regola dietro questa formula?',
      'Controlla se il mio procedimento fin qui è giusto',
    ],
    levels: ['media', 'superiore'],
  },
  scienze: {
    id: 'scienze',
    name: 'Scienze',
    category: 'STEM',
    emoji: '🔬',
    color: 'border-emerald-500 text-emerald-600',
    bgColor: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300',
    description: 'Biologia, chimica, scienze della Terra e corpo umano.',
    quickPrompts: [
      'Mi aiuti a schematizzare questo capitolo di scienze?',
      'Come funziona questo processo biologico o chimico?',
      'Interrogami sui concetti principali di questo argomento',
    ],
    levels: ['media', 'superiore'],
  },
  italiano_grammatica: {
    id: 'italiano_grammatica',
    name: 'Grammatica & Sintassi',
    category: 'Umanistica',
    emoji: '📖',
    color: 'border-amber-500 text-amber-600',
    bgColor: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300',
    description: 'Analisi grammaticale, analisi logica e analisi del periodo.',
    quickPrompts: [
      'Aiutami a fare l’analisi logica di questa frase',
      'Come riconosco i complementi principali?',
      'Che differenza c’è tra proposizione coordinata e subordinata?',
    ],
    levels: ['media'],
  },
  italiano_scrittura: {
    id: 'italiano_scrittura',
    name: 'Italiano & Scrittura',
    category: 'Umanistica',
    emoji: '✍️',
    color: 'border-orange-500 text-orange-600',
    bgColor: 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300',
    description: 'Temi, analisi del testo, letteratura e testi argomentativi.',
    quickPrompts: [
      'Mi aiuti a costruire una scaletta per questo tema?',
      'Come si analizza un testo narrativo o poetico?',
      'Come strutturo un testo argomentativo efficace?',
    ],
    levels: ['media', 'superiore'],
  },
  storia: {
    id: 'storia',
    name: 'Storia',
    category: 'Umanistica',
    emoji: '🏛️',
    color: 'border-rose-500 text-rose-600',
    bgColor: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300',
    description: 'Cause, conseguenze, date chiave e collegamenti storici.',
    quickPrompts: [
      'Quali furono le cause e le conseguenze di questo evento?',
      'Aiutami a creare una linea del tempo di questo periodo',
      'Interrogami su questo capitolo di storia',
    ],
    levels: ['media', 'superiore'],
  },
  geografia: {
    id: 'geografia',
    name: 'Geografia',
    category: 'Umanistica',
    emoji: '🌍',
    color: 'border-teal-500 text-teal-600',
    bgColor: 'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300',
    description: 'Territori, climi, economia, geopolitica e geostoria.',
    quickPrompts: [
      'Quali sono i fattori che determinano il clima di questa regione?',
      'Aiutami a schematizzare territorio ed economia di questo Stato',
      'Spiegami i settori economici e demografici chiave',
    ],
    levels: ['media', 'superiore'],
  },
  inglese: {
    id: 'inglese',
    name: 'Inglese',
    category: 'Lingue',
    emoji: '🇬🇧',
    color: 'border-indigo-500 text-indigo-600',
    bgColor: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300',
    description: 'Grammar, reading, writing, literature & speaking.',
    quickPrompts: [
      'When do I use Present Perfect vs Past Simple?',
      'Help me practice a conversation or prepare for an oral test',
      'Check if my sentence grammar is right and explain why',
    ],
    levels: ['media', 'superiore'],
  },
  francese: {
    id: 'francese',
    name: 'Francese',
    category: 'Lingue',
    emoji: '🇫🇷',
    color: 'border-cyan-500 text-cyan-600',
    bgColor: 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300',
    description: 'Grammatica, verbi, civiltà e conversazione in francese.',
    quickPrompts: [
      'Come scelgo tra être e avoir al passé composé?',
      'Quando si usano gli articoli partitivi?',
      'Aiutami a preparare un discorso orale in francese',
    ],
    levels: ['media', 'superiore'],
  },
  spagnolo: {
    id: 'spagnolo',
    name: 'Spagnolo',
    category: 'Lingue',
    emoji: '🇪🇸',
    color: 'border-red-500 text-red-600',
    bgColor: 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300',
    description: 'Grammatica, ser/estar, tempi verbali e conversazione.',
    quickPrompts: [
      'Quando si usa ser e quando estar?',
      'Aiutami con il pretérito indefinido vs imperfecto',
      'Facciamo pratica per l’interrogazione di spagnolo',
    ],
    levels: ['media', 'superiore'],
  },
  tecnologia: {
    id: 'tecnologia',
    name: 'Tecnologia',
    category: 'Arte & Tecnica',
    emoji: '⚙️',
    color: 'border-slate-500 text-slate-600',
    bgColor: 'bg-slate-50 dark:bg-slate-900/40 text-slate-700 dark:text-slate-300',
    description: 'Disegno tecnico, materiali, energie rinnovabili e sistemi.',
    quickPrompts: [
      'Come si fa la proiezione ortogonale di questo solido?',
      'Qual è la differenza tra fonti rinnovabili e non rinnovabili?',
      'Cosa sono le proprietà meccaniche dei materiali?',
    ],
    levels: ['media'],
  },
  musica: {
    id: 'musica',
    name: 'Musica',
    category: 'Arte & Tecnica',
    emoji: '🎵',
    color: 'border-purple-500 text-purple-600',
    bgColor: 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300',
    description: 'Teoria musicale, ritmi, strumenti e storia della musica.',
    quickPrompts: [
      'Come calcolo il valore delle pause e delle note?',
      'Quali sono le famiglie degli strumenti musicali?',
      'Riassumiamo la vita e le opere di questo compositore',
    ],
    levels: ['media'],
  },
  arte: {
    id: 'arte',
    name: 'Storia dell’Arte',
    category: 'Arte & Tecnica',
    emoji: '🎨',
    color: 'border-pink-500 text-pink-600',
    bgColor: 'bg-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300',
    description: 'Analisi delle opere, movimenti artistici, architettura e disegno.',
    quickPrompts: [
      'Come si analizza un’opera d’arte (stile, tecnica, significato)?',
      'Quali sono le caratteristiche principali di questo movimento artistico?',
      'Aiutami a confrontare due artisti di questo periodo',
    ],
    levels: ['media', 'superiore'],
  },

  // ===== MATERIE SPECIFICHE SCUOLA SUPERIORE =====
  fisica: {
    id: 'fisica',
    name: 'Fisica',
    category: 'STEM',
    emoji: '⚡',
    color: 'border-violet-500 text-violet-600',
    bgColor: 'bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300',
    description: 'Cinematica, dinamica, termodinamica, onde ed elettromagnetismo.',
    quickPrompts: [
      'Aiutami a impostare questo problema di fisica passo per passo',
      'Come si ricava la formula inversa di questa legge?',
      'Spiegami il significato fisico di questa grandezza',
    ],
    levels: ['superiore'],
  },
  chimica: {
    id: 'chimica',
    name: 'Chimica',
    category: 'STEM',
    emoji: '🧪',
    color: 'border-lime-500 text-lime-600',
    bgColor: 'bg-lime-50 dark:bg-lime-950/40 text-lime-700 dark:text-lime-300',
    description: 'Stechiometria, legami chimici, reazioni, pH e chimica organica.',
    quickPrompts: [
      'Aiutami a bilanciare questa reazione chimica',
      'Come si calcolano le moli in questo esercizio?',
      'Spiegami la differenza tra legame ionico e covalente',
    ],
    levels: ['superiore'],
  },
  letteratura_italiana: {
    id: 'letteratura_italiana',
    name: 'Letteratura Italiana',
    category: 'Umanistica',
    emoji: '🪶',
    color: 'border-amber-600 text-amber-700',
    bgColor: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300',
    description: 'Dante, Petrarca, Manzoni, Leopardi, analisi del testo e poetica.',
    quickPrompts: [
      'Aiutami a fare la parafrasi e l’analisi di questa poesia',
      'Quali sono i temi chiave della poetica di questo autore?',
      'Come collego questo autore al suo contesto storico?',
    ],
    levels: ['superiore'],
  },
  filosofia: {
    id: 'filosofia',
    name: 'Filosofia',
    category: 'Umanistica',
    emoji: '🦉',
    color: 'border-fuchsia-500 text-fuchsia-600',
    bgColor: 'bg-fuchsia-50 dark:bg-fuchsia-950/40 text-fuchsia-700 dark:text-fuchsia-300',
    description: 'Pensiero filosofico, correnti, autori antichi, moderni e contemporanei.',
    quickPrompts: [
      'Spiegami in modo chiaro il pensiero centrale di questo filosofo',
      'Qual è la differenza tra questi due filosofi?',
      'Aiutami a collegare i concetti chiave per l’interrogazione',
    ],
    levels: ['superiore'],
  },
  latino: {
    id: 'latino',
    name: 'Latino',
    category: 'Umanistica',
    emoji: '🏺',
    color: 'border-stone-500 text-stone-600',
    bgColor: 'bg-stone-100 dark:bg-stone-900/40 text-stone-700 dark:text-stone-300',
    description: 'Declinazioni, sintassi dei casi, costruzioni e versione guidata.',
    quickPrompts: [
      'Aiutami ad analizzare i verbi e i casi di questa frase latina',
      'Come riconosco un ablativo assoluto o una perifrastica?',
      'Spiegami la sintassi di questa subordinata in latino',
    ],
    levels: ['superiore'],
  },
  greco: {
    id: 'greco',
    name: 'Greco',
    category: 'Umanistica',
    emoji: '🏛️',
    color: 'border-sky-600 text-sky-700',
    bgColor: 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300',
    description: 'Morfologia, verbi, sintassi e letteratura greca.',
    quickPrompts: [
      'Aiutami a scomporre questa frase in greco antico',
      'Come distinguo il participio congiunto dal genitivo assoluto?',
      'Ripassiamo i punti chiave di questo autore greco',
    ],
    levels: ['superiore'],
  },
  tedesco: {
    id: 'tedesco',
    name: 'Tedesco',
    category: 'Lingue',
    emoji: '🇩🇪',
    color: 'border-yellow-600 text-yellow-700',
    bgColor: 'bg-yellow-50 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-300',
    description: 'Casi (Nominativ, Akkusativ, Dativ), Nebensätze e conversazione.',
    quickPrompts: [
      'Come scelgo tra Akkusativ e Dativ con questa preposizione?',
      'Dove va il verbo in una frase subordinata tedesca?',
      'Aiutami a esercitarmi nella conversazione in tedesco',
    ],
    levels: ['superiore'],
  },
  informatica: {
    id: 'informatica',
    name: 'Informatica',
    category: 'STEM',
    emoji: '💻',
    color: 'border-cyan-600 text-cyan-700',
    bgColor: 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300',
    description: 'Algoritmi, programmazione (C++, Java, Python), database SQL e reti.',
    quickPrompts: [
      'Aiutami a capire la logica di questo algoritmo',
      'Dove sbaglio nel ragionamento di questo codice?',
      'Spiegami come progettare uno schema ER o una query SQL',
    ],
    levels: ['superiore'],
  },
  sistemi_reti: {
    id: 'sistemi_reti',
    name: 'Sistemi & Reti',
    category: 'Arte & Tecnica',
    emoji: '🌐',
    color: 'border-blue-600 text-blue-700',
    bgColor: 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300',
    description: 'Architettura CPU, modello ISO/OSI, TCP/IP, subnetting e sicurezza.',
    quickPrompts: [
      'Aiutami a fare un esercizio di subnetting passo dopo passo',
      'Qual è la differenza tra i livelli del modello ISO/OSI?',
      'Spiegami come funziona il protocollo TCP rispetto a UDP',
    ],
    levels: ['superiore'],
  },
  diritto_economia: {
    id: 'diritto_economia',
    name: 'Diritto & Economia',
    category: 'Umanistica',
    emoji: '⚖️',
    color: 'border-indigo-600 text-indigo-700',
    bgColor: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300',
    description: 'Costituzione, diritto civile/commerciale, domanda/offerta e mercati.',
    quickPrompts: [
      'Spiegami in modo semplice questo istituto giuridico',
      'Come funziona l’equilibrio tra domanda e offerta?',
      'Schematizziamo gli articoli chiave di questo capitolo',
    ],
    levels: ['superiore'],
  },
  economia_aziendale: {
    id: 'economia_aziendale',
    name: 'Economia Aziendale',
    category: 'Arte & Tecnica',
    emoji: '📊',
    color: 'border-emerald-600 text-emerald-700',
    bgColor: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300',
    description: 'Partita doppia, bilancio, IVA, costi, ricavi e analisi di gestione.',
    quickPrompts: [
      'Aiutami a registrare questa operazione in partita doppia',
      'Come si classifica questa voce nello Stato Patrimoniale o Conto Economico?',
      'Spiegami il calcolo del punto di pareggio (break-even)',
    ],
    levels: ['superiore'],
  },
  scienze_umane: {
    id: 'scienze_umane',
    name: 'Scienze Umane',
    category: 'Umanistica',
    emoji: '🧠',
    color: 'border-rose-600 text-rose-700',
    bgColor: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300',
    description: 'Psicologia, pedagogia, sociologia e antropologia culturale.',
    quickPrompts: [
      'Riassumiamo le teorie principali di questo autore di psicologia/pedagogia',
      'Come si collegano sociologia e antropologia in questo capitolo?',
      'Interrogami sui concetti fondamentali di questo modulo',
    ],
    levels: ['superiore'],
  },
};

export const MIDDLE_SCHOOL_DEFAULT_SUBJECTS: string[] = [
  'matematica',
  'scienze',
  'italiano_grammatica',
  'italiano_scrittura',
  'storia',
  'geografia',
  'inglese',
  'francese',
  'tecnologia',
  'musica',
  'arte',
];

export interface HighSchoolTrack {
  id: HighSchoolTrackId;
  label: string;
  description: string;
  defaultSubjects: string[];
}

export const HIGH_SCHOOL_TRACKS: Record<HighSchoolTrackId, HighSchoolTrack> = {
  scientifico: {
    id: 'scientifico',
    label: 'Liceo Scientifico',
    description: 'Matematica, Fisica, Scienze, Latino, Filosofia, Letteratura',
    defaultSubjects: [
      'matematica',
      'fisica',
      'scienze',
      'letteratura_italiana',
      'latino',
      'storia',
      'filosofia',
      'inglese',
      'arte',
    ],
  },
  classico: {
    id: 'classico',
    label: 'Liceo Classico',
    description: 'Latino, Greco, Letteratura, Storia, Filosofia, Matematica, Fisica',
    defaultSubjects: [
      'letteratura_italiana',
      'latino',
      'greco',
      'storia',
      'filosofia',
      'inglese',
      'matematica',
      'fisica',
      'scienze',
      'arte',
    ],
  },
  linguistico: {
    id: 'linguistico',
    label: 'Liceo Linguistico',
    description: 'Inglese, Francese/Spagnolo/Tedesco, Letteratura, Storia, Filosofia',
    defaultSubjects: [
      'inglese',
      'francese',
      'spagnolo',
      'letteratura_italiana',
      'storia',
      'filosofia',
      'matematica',
      'scienze',
      'arte',
    ],
  },
  scienze_umane: {
    id: 'scienze_umane',
    label: 'Liceo Scienze Umane',
    description: 'Scienze Umane, Filosofia, Letteratura, Storia, Diritto, Inglese',
    defaultSubjects: [
      'scienze_umane',
      'filosofia',
      'letteratura_italiana',
      'storia',
      'diritto_economia',
      'inglese',
      'matematica',
      'scienze',
      'arte',
    ],
  },
  tecnico_informatico: {
    id: 'tecnico_informatico',
    label: 'Istituto Tecnico / Informatico',
    description: 'Informatica, Sistemi e Reti, Matematica, Fisica, Chimica, Italiano',
    defaultSubjects: [
      'informatica',
      'sistemi_reti',
      'matematica',
      'fisica',
      'chimica',
      'italiano_scrittura',
      'storia',
      'inglese',
      'diritto_economia',
    ],
  },
  economico_afm: {
    id: 'economico_afm',
    label: 'Istituto Economico / AFM',
    description: 'Economia Aziendale, Diritto ed Economia, Matematica, Lingue, Storia',
    defaultSubjects: [
      'economia_aziendale',
      'diritto_economia',
      'matematica',
      'inglese',
      'francese',
      'italiano_scrittura',
      'storia',
      'geografia',
      'informatica',
    ],
  },
  artistico: {
    id: 'artistico',
    label: 'Liceo Artistico',
    description: 'Storia dell’Arte, Letteratura, Filosofia, Storia, Matematica, Fisica',
    defaultSubjects: [
      'arte',
      'letteratura_italiana',
      'storia',
      'filosofia',
      'inglese',
      'matematica',
      'fisica',
      'chimica',
    ],
  },
  altro: {
    id: 'altro',
    label: 'Altro indirizzo (personalizzabile)',
    description: 'Scegli liberamente tutte le materie o aggiungine di nuove',
    defaultSubjects: [
      'matematica',
      'italiano_scrittura',
      'storia',
      'inglese',
      'scienze',
      'fisica',
    ],
  },
};

export function makeCustomSubjectId(label: string): string {
  const clean = label.trim().replace(/\s+/g, ' ');
  return `custom:${clean}`;
}

export function getSubjectMeta(subjectId: string): SubjectMeta {
  if (SUBJECTS[subjectId]) {
    return SUBJECTS[subjectId];
  }

  // Materia personalizzata (formato "custom:Nome Materia" o fallback leggibile)
  const rawName = subjectId.startsWith('custom:')
    ? subjectId.slice('custom:'.length).trim()
    : subjectId.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const name = rawName || 'Materia';

  return {
    id: subjectId,
    name,
    category: 'Umanistica',
    emoji: '📘',
    color: 'border-sky-500 text-sky-600',
    bgColor: 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300',
    description: `Studio guidato, riassunti, mappe e verifiche per ${name}.`,
    quickPrompts: [
      `Aiutami a schematizzare questo argomento di ${name}`,
      `Spiegami in modo chiaro questo concetto di ${name}`,
      `Preparami per l'interrogazione di ${name}`,
    ],
  };
}
