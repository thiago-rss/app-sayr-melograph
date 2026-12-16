// @ts-check
import { safeJsonParse } from "./uiRuntime.js";
import { safeParseUntrustedJson } from "./securityGuard.js";

/**
 * curriculum.js — Currículo Vivo de Intonação Sayr (16 Lições, 4 Módulos, 3 Trilhas, Revisão Espaçada)
 */

export const CURRICULUM_STORAGE_KEY = "sayr_melo_curriculum_v1";

/** @typedef {"all" | "maqam" | "strings_voice" | "xenharmonic"} FocusTrackId */

export const FOCUS_TRACKS = Object.freeze([
  { id: "all", label: "Todas (32)", short: "Todas" },
  { id: "maqam", label: "Maqam & Microtons", short: "Maqam" },
  { id: "strings_voice", label: "Voz & Cordas", short: "Voz/Cordas" },
  { id: "xenharmonic", label: "Lab Experimental", short: "Lab Xen" }
]);

export const CURRICULUM_MODULES = Object.freeze([
  { id: 1, code: "M1", title: "Centro & Ressonância" },
  { id: 2, code: "M2", title: "Alma dos Ajnas" },
  { id: 3, code: "M3", title: "Dialetos Regionais" },
  { id: 4, code: "M4", title: "Mundos Microtonais" },
  { id: 5, code: "M5", title: "Maqamat Expressivos & Compostos" },
  { id: 6, code: "M6", title: "Fraseado (Sayr), Formas Clássicas & Taqsim" },
  { id: 7, code: "M7", title: "Blues, Flamenco, Jazz Modal & Brasil" },
  { id: 8, code: "M8", title: "Rota da Seda, Simetrias & Fronteira Espectral" }
]);

const SCL_PURE_MAJOR = [
  "! sayr_just_5_limit.scl",
  "! Entonação Justa 5-limit (Terça pura 5/4 = 386.3¢)",
  "Justo 5-Limit (Terça Pura 5/4)",
  " 7",
  "!",
  " 9/8",
  " 5/4",
  " 4/3",
  " 3/2",
  " 5/3",
  " 15/8",
  " 2/1"
].join("\n");

const SCL_BLUE_NOTES = [
  "! sayr_blue_notes_7limit.scl",
  "! Blue Notes Acústicas (7/6 = 266.9¢ e 7/4 = 968.8¢)",
  "Blues 7-Limit (7/6 e 7/4)",
  " 7",
  "!",
  " 9/8",
  " 7/6",
  " 4/3",
  " 7/5",
  " 3/2",
  " 7/4",
  " 2/1"
].join("\n");

const SCL_19_TET = [
  "! sayr_19tet.scl",
  "! Divisão Igual de 19 passos (terças meso-tônicas doces)",
  "19-TET (Meso-tônico)",
  " 19",
  "!",
  " 63.16", " 126.32", " 189.47", " 252.63", " 315.79", " 378.95",
  " 442.11", " 505.26", " 568.42", " 631.58", " 694.74", " 757.89",
  " 821.05", " 884.21", " 947.37", " 1010.53", " 1073.68", " 1136.84", " 2/1"
].join("\n");

const SCL_SPECTRAL_HARMONIC = [
  "! sayr_spectral_8_16.scl",
  "! Série Harmônica Natural (harmônicos 8 a 16)",
  "Série Harmônica (8:9:10:11:12:13:14:15:16)",
  " 8",
  "!",
  " 9/8",
  " 5/4",
  " 11/8",
  " 3/2",
  " 13/8",
  " 7/4",
  " 15/8",
  " 2/1"
].join("\n");

/**
 * @typedef {{
 *   offsetQ: number,
 *   durationMs: number,
 *   glideMs?: number,
 *   vibratoCents?: number,
 *   centsOverride?: number
 * }} DemoStep
 *
 * @typedef {{
 *   id: string,
 *   index: number,
 *   moduleId: number,
 *   tracks: string[],
 *   title: string,
 *   objective: string,
 *   config: {
 *     mode: "MAQAM" | "JINS" | "SCALE",
 *     entityId: string,
 *     rootQ: number,
 *     temperamentId: string,
 *     compareTemperamentId: string,
 *     toleranceCents: number,
 *     viewMode: "OCTAVE_AUTO" | "TWO_OCTAVES" | "MICRO_ZOOM",
 *     callMode: "SAYR" | "MICRO_FOCUS" | "QAFLA" | "SCALE",
 *     droneOn?: boolean,
 *     droneGhammaz?: boolean,
 *     customSclText?: string
 *   },
 *   demoSteps: DemoStep[],
 *   dossier: {
 *     whatToHear: string,
 *     commonMistake: string,
 *     musicalWhy: string,
 *     checkpointGoal: string
 *   },
 *   checkpoint: { maxMeanAbsCents: number }
 * }} CurriculumLesson
 */

/** @type {readonly CurriculumLesson[]} */
export const CURRICULUM_LESSONS = Object.freeze([
  // ==================== MÓDULO 1: CENTRO & RESSONÂNCIA ====================
  {
    id: "m1_qarar_lock",
    index: 1,
    moduleId: 1,
    tracks: ["maqam", "strings_voice"],
    title: "Centro do Qarar",
    objective: "Trave a tônica dentro de ±8¢ contra o Drone até o estrobo congelar em esmeralda.",
    config: {
      mode: "MAQAM", entityId: "maqam_rast", rootQ: 0,
      temperamentId: "arabic_24tet", compareTemperamentId: "ottoman_53tet",
      toleranceCents: 8, viewMode: "OCTAVE_AUTO", callMode: "QAFLA", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 1150, glideMs: 90, vibratoCents: 2 },
      { offsetQ: 4, durationMs: 650, glideMs: 110, vibratoCents: 3 },
      { offsetQ: 0, durationMs: 1250, glideMs: 140, vibratoCents: 2 }
    ],
    dossier: {
      whatToHear: "Ouça a fusão total entre sua nota e o Drone. Quando os batimentos lentos desaparecem e o som parece 'abrir', você chegou ao centro exato.",
      commonMistake: "Oscilar mais de ±12¢ no fim da nota por relaxar o apoio de ar (voz/sopros) ou a pressão do dedo (Oud/violino).",
      musicalWhy: "Sem um Qarar imóvel e confiável, nenhum microtom acima dele terá referência perceptível para o ouvinte.",
      checkpointGoal: "Completar a sequência com desvio médio ≤ 8¢."
    },
    checkpoint: { maxMeanAbsCents: 8 }
  },
  {
    id: "m1_clean_attack",
    index: 2,
    moduleId: 1,
    tracks: ["strings_voice", "maqam"],
    title: "Ataque Limpo (0–150 ms)",
    objective: "Chegue direto ao centro do grau sem escorregar por baixo nos primeiros 150 ms.",
    config: {
      mode: "MAQAM", entityId: "maqam_nahawand", rootQ: 0,
      temperamentId: "arabic_24tet", compareTemperamentId: "",
      toleranceCents: 8, viewMode: "MICRO_ZOOM", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 800, glideMs: 40, vibratoCents: 2 },
      { offsetQ: 4, durationMs: 800, glideMs: 45, vibratoCents: 2 },
      { offsetQ: 6, durationMs: 850, glideMs: 45, vibratoCents: 2 },
      { offsetQ: 10, durationMs: 950, glideMs: 50, vibratoCents: 2 }
    ],
    dossier: {
      whatToHear: "Observe no modo Zoom ±115¢ se a ponta esquerda de cada nota começa reta na linha ou desenhando um 'gancho' de baixo para cima.",
      commonMistake: "Acertar a nota só depois de meio segundo, mascarando um ataque baixo com correção tardia.",
      musicalWhy: "O ouvido humano julga a afinação de um intérprete sobretudo nos primeiros 150 milissegundos do ataque.",
      checkpointGoal: "Manter ataque e sustentação dentro de ±8¢."
    },
    checkpoint: { maxMeanAbsCents: 8 }
  },
  {
    id: "m1_pure_fifth",
    index: 3,
    moduleId: 1,
    tracks: ["strings_voice", "xenharmonic", "maqam"],
    title: "Quinta Justa (3/2) & Ghammaz",
    objective: "Sinta o travamento harmônico da 5ª pura (702¢) sobre o Drone em Qarar.",
    config: {
      mode: "MAQAM", entityId: "maqam_rast", rootQ: 0,
      temperamentId: "pythagorean_just", compareTemperamentId: "arabic_24tet",
      toleranceCents: 5, viewMode: "OCTAVE_AUTO", callMode: "QAFLA", droneOn: true, droneGhammaz: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 850, glideMs: 70, vibratoCents: 2 },
      { offsetQ: 14, durationMs: 1150, glideMs: 120, vibratoCents: 2 },
      { offsetQ: 10, durationMs: 700, glideMs: 100, vibratoCents: 3 },
      { offsetQ: 0, durationMs: 1000, glideMs: 110, vibratoCents: 2 }
    ],
    dossier: {
      whatToHear: "A quinta pura 3/2 mede 701,96¢ — 2¢ acima da quinta igual do piano. Ouça o encaixe cristalino com o Drone duplo (+5ª).",
      commonMistake: "Deixar a 5ª baixa em relação ao 1º grau, enfraquecendo o Ghammaz onde nasce o segundo Jins.",
      musicalWhy: "A 5ª justa é o pilar acústico que estrutura quase toda a música modal e tonal ocidental.",
      checkpointGoal: "Cravar a relação 1º–5º com média ≤ 6¢."
    },
    checkpoint: { maxMeanAbsCents: 6 }
  },
  {
    id: "m1_hazza_control",
    index: 4,
    moduleId: 1,
    tracks: ["strings_voice", "maqam"],
    title: "Controle do Hazza (Vibrato)",
    objective: "Alterne som liso e vibrato centrado (5–6 Hz) sem deslocar a média para cima ou baixo.",
    config: {
      mode: "MAQAM", entityId: "maqam_bayati", rootQ: 4,
      temperamentId: "arabic_24tet", compareTemperamentId: "",
      toleranceCents: 12, viewMode: "MICRO_ZOOM", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 950, glideMs: 60, vibratoCents: 1.5 },
      { offsetQ: 3, durationMs: 1250, glideMs: 120, vibratoCents: 11 },
      { offsetQ: 6, durationMs: 900, glideMs: 100, vibratoCents: 6 },
      { offsetQ: 0, durationMs: 1000, glideMs: 120, vibratoCents: 2 }
    ],
    dossier: {
      whatToHear: "Compare o traço fino em som reto com a onda regular do Hazza no Zoom ±115¢. O eixo central da onda precisa coincidir com a linha do grau.",
      commonMistake: "Usar vibrato largo demais (±25¢) que invade o quarto de tom vizinho e apaga a identidade microtonal.",
      musicalWhy: "No Maqam, o microtom vive numa janela estreita: um vibrato centrado valoriza o grau sem destruí-lo.",
      checkpointGoal: "Manter centro médio ≤ 9¢ durante a frase."
    },
    checkpoint: { maxMeanAbsCents: 9 }
  },

  // ==================== MÓDULO 2: ALMA DOS AJNAS ====================
  {
    id: "m2_jins_rast",
    index: 5,
    moduleId: 2,
    tracks: ["maqam"],
    title: "Jins Rast · A Terça Neutra",
    objective: "Execute o arco de Rast sentindo a 3ª neutra (E♭½) exatamente entre a 3ª menor e a maior.",
    config: {
      mode: "MAQAM", entityId: "maqam_rast", rootQ: 0,
      temperamentId: "arabic_24tet", compareTemperamentId: "pythagorean_just",
      toleranceCents: 8, viewMode: "OCTAVE_AUTO", callMode: "MICRO_FOCUS", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 700, glideMs: 70, vibratoCents: 2 },
      { offsetQ: 4, durationMs: 650, glideMs: 100, vibratoCents: 3 },
      { offsetQ: 7, durationMs: 1150, glideMs: 140, vibratoCents: 5 },
      { offsetQ: 10, durationMs: 650, glideMs: 100, vibratoCents: 3 },
      { offsetQ: 14, durationMs: 850, glideMs: 110, vibratoCents: 4 },
      { offsetQ: 7, durationMs: 900, glideMs: 140, vibratoCents: 5 },
      { offsetQ: 4, durationMs: 600, glideMs: 90, vibratoCents: 3 },
      { offsetQ: 0, durationMs: 1000, glideMs: 110, vibratoCents: 2 }
    ],
    dossier: {
      whatToHear: "A 3ª neutra (350¢ em 24-TET / 355¢ em Zalzal) não soa nem triste como a menor (300¢) nem aberta como a maior (400¢): ela soa luminosa e suspensa.",
      commonMistake: "Puxar o E♭½ para perto de E natural (400¢) por hábito da escala maior ocidental.",
      musicalWhy: "Jins Rast é a coluna vertebral da música árabe clássica; dominar sua 3ª neutra destrava dezenas de Maqamat.",
      checkpointGoal: "Cravar os microtons de Rast com média ≤ 8¢."
    },
    checkpoint: { maxMeanAbsCents: 8 }
  },
  {
    id: "m2_jins_bayati",
    index: 6,
    moduleId: 2,
    tracks: ["maqam"],
    title: "Jins Bayati · O 2º Grau Vivo",
    objective: "Domine o 2º grau neutro de Bayati (E♭½ em Ré) — sensível à direção ascendente e descendente.",
    config: {
      mode: "MAQAM", entityId: "maqam_bayati", rootQ: 4,
      temperamentId: "arabic_24tet", compareTemperamentId: "ottoman_53tet",
      toleranceCents: 8, viewMode: "OCTAVE_AUTO", callMode: "MICRO_FOCUS", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 700, glideMs: 70, vibratoCents: 2 },
      { offsetQ: 3, durationMs: 1050, glideMs: 150, vibratoCents: 5 },
      { offsetQ: 6, durationMs: 700, glideMs: 110, vibratoCents: 3 },
      { offsetQ: 10, durationMs: 850, glideMs: 110, vibratoCents: 4 },
      { offsetQ: 6, durationMs: 650, glideMs: 100, vibratoCents: 3 },
      { offsetQ: 3, durationMs: 950, glideMs: 150, vibratoCents: 5 },
      { offsetQ: 0, durationMs: 1050, glideMs: 130, vibratoCents: 2 }
    ],
    dossier: {
      whatToHear: "Sinta como o 2º grau (150¢) gravita suavemente de volta para a tônica na descida, criando o lirismo característico do Bayati.",
      commonMistake: "Tocar um semitom comum (100¢, soando como Kurd) ou um tom inteiro (200¢, soando como Nahawand).",
      musicalWhy: "Bayati é o Maqam mais presente no canto popular, religioso e clássico do Oriente Médio.",
      checkpointGoal: "Cravar o 2º grau neutro com média ≤ 8¢."
    },
    checkpoint: { maxMeanAbsCents: 8 }
  },
  {
    id: "m2_jins_saba",
    index: 7,
    moduleId: 2,
    tracks: ["maqam"],
    title: "Jins Saba · Tensão Microtonal",
    objective: "Combine o 2º grau neutro com o 4º grau diminuto, sustentando a tensão sem perder o eixo.",
    config: {
      mode: "MAQAM", entityId: "maqam_saba", rootQ: 4,
      temperamentId: "arabic_24tet", compareTemperamentId: "pythagorean_just",
      toleranceCents: 8, viewMode: "OCTAVE_AUTO", callMode: "SAYR", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 700, glideMs: 80, vibratoCents: 2 },
      { offsetQ: 3, durationMs: 850, glideMs: 130, vibratoCents: 5 },
      { offsetQ: 6, durationMs: 800, glideMs: 110, vibratoCents: 4 },
      { offsetQ: 8, durationMs: 1150, glideMs: 140, vibratoCents: 6 },
      { offsetQ: 6, durationMs: 700, glideMs: 110, vibratoCents: 4 },
      { offsetQ: 3, durationMs: 800, glideMs: 130, vibratoCents: 5 },
      { offsetQ: 0, durationMs: 1050, glideMs: 130, vibratoCents: 2 }
    ],
    dossier: {
      whatToHear: "Repare no intervalo comprimido entre o 3º grau (F) e o 4º grau diminuto (G♭): é ele que cria o lamento dramático único do Saba.",
      commonMistake: "Subir o 4º grau para uma 4ª justa (G) por reflexo, transformando o Saba em Bayati comum.",
      musicalWhy: "Saba prova que a expressão emocional nasce da geometria fina entre graus vizinhos.",
      checkpointGoal: "Executar o Sayr de Saba com média ≤ 8¢."
    },
    checkpoint: { maxMeanAbsCents: 8 }
  },
  {
    id: "m2_jins_hijaz",
    index: 8,
    moduleId: 2,
    tracks: ["maqam", "strings_voice"],
    title: "Jins Hijaz · A 2ª Aumentada Orgânica",
    objective: "Modele o salto entre o 2º grau bemol e o 3º grau maior sem exagerar a distância.",
    config: {
      mode: "MAQAM", entityId: "maqam_hijaz", rootQ: 4,
      temperamentId: "arabic_24tet", compareTemperamentId: "ottoman_53tet",
      toleranceCents: 8, viewMode: "OCTAVE_AUTO", callMode: "SAYR", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 700, glideMs: 70, vibratoCents: 2 },
      { offsetQ: 2, durationMs: 750, glideMs: 110, vibratoCents: 4 },
      { offsetQ: 8, durationMs: 1050, glideMs: 150, vibratoCents: 5 },
      { offsetQ: 10, durationMs: 850, glideMs: 100, vibratoCents: 4 },
      { offsetQ: 8, durationMs: 750, glideMs: 120, vibratoCents: 4 },
      { offsetQ: 2, durationMs: 750, glideMs: 130, vibratoCents: 4 },
      { offsetQ: 0, durationMs: 1050, glideMs: 110, vibratoCents: 2 }
    ],
    dossier: {
      whatToHear: "Na prática viva (e no 53-TET), a 2ª aumentada do Hijaz costuma ser ligeiramente mais suave e cantabile que 300¢ rígidos — compare no caliper direito.",
      commonMistake: "Deixar o 2º grau baixo demais e o 3º alto demais, criando um intervalo caricato e desconectado.",
      musicalWhy: "Um Hijaz bem entoado soa nobre e meditativo, não estereotipado.",
      checkpointGoal: "Cravar o Sayr de Hijaz com média ≤ 8¢."
    },
    checkpoint: { maxMeanAbsCents: 8 }
  },

  // ==================== MÓDULO 3: DIALETOS REGIONAIS ====================
  {
    id: "m3_rast_cairo_istanbul",
    index: 9,
    moduleId: 3,
    tracks: ["maqam"],
    title: "Rast: Cairo (24-TET) vs. Istambul (53-TET)",
    objective: "Compare no Zoom ±115¢ os ~34¢ de diferença entre o E♭½ árabe e o Segah otomano.",
    config: {
      mode: "MAQAM", entityId: "maqam_rast", rootQ: 0,
      temperamentId: "ottoman_53tet", compareTemperamentId: "arabic_24tet",
      toleranceCents: 8, viewMode: "MICRO_ZOOM", callMode: "MICRO_FOCUS", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 700, glideMs: 70, vibratoCents: 2 },
      { offsetQ: 4, durationMs: 650, glideMs: 100, vibratoCents: 3 },
      { offsetQ: 7, durationMs: 1250, glideMs: 150, vibratoCents: 4 },
      { offsetQ: 10, durationMs: 750, glideMs: 100, vibratoCents: 3 },
      { offsetQ: 7, durationMs: 1000, glideMs: 130, vibratoCents: 4 },
      { offsetQ: 0, durationMs: 950, glideMs: 120, vibratoCents: 2 }
    ],
    dossier: {
      whatToHear: "Use o botão Ouvir A/B: em 53-TET turco (Arel-Ezgi-Uzdilek), o 3º grau de Rast fica em 17 komas (~385¢), visivelmente mais alto e brilhante que os 350¢ do 24-TET.",
      commonMistake: "Achar que existe um único 'quarto de tom correto' — cada tradição árabe ou turca tem sua assinatura acústica.",
      musicalWhy: "Ouvir e reproduzir esse deslocamento de ~34¢ é o que diferencia um músico regionalmente fluente.",
      checkpointGoal: "Cravar o Segah em 53-TET dentro de ±8¢."
    },
    checkpoint: { maxMeanAbsCents: 8 }
  },
  {
    id: "m3_bayati_ussak",
    index: 10,
    moduleId: 3,
    tracks: ["maqam"],
    title: "Bayati Sírio vs. Uşşak Turco",
    objective: "Explore o 2º grau mais alto do Uşşak (53-TET) em contraste com a grade 24-TET.",
    config: {
      mode: "MAQAM", entityId: "maqam_bayati", rootQ: 4,
      temperamentId: "ottoman_53tet", compareTemperamentId: "arabic_24tet",
      toleranceCents: 8, viewMode: "OCTAVE_AUTO", callMode: "MICRO_FOCUS", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 700, glideMs: 70, vibratoCents: 2 },
      { offsetQ: 3, durationMs: 1150, glideMs: 140, vibratoCents: 5 },
      { offsetQ: 6, durationMs: 750, glideMs: 100, vibratoCents: 3 },
      { offsetQ: 3, durationMs: 950, glideMs: 130, vibratoCents: 5 },
      { offsetQ: 0, durationMs: 1050, glideMs: 120, vibratoCents: 2 }
    ],
    dossier: {
      whatToHear: "Na notação otomana AEU, o 2º grau de Uşşak grafa-se em 8 komas (~181¢), mas na prática executiva de Istambul (e na grade 53-TET deste estúdio) assenta próximo a 7 komas (~158,5¢) — ainda acima do Bayati árabe (~138–150¢).",
      commonMistake: "Usar o mesmo ponto de dedo ao tocar um Sama'i turco e um Muwashshah levantino.",
      musicalWhy: "A régua Vernier em komas (H) permite estudar os dois mundos no mesmo instrumento com precisão objetiva.",
      checkpointGoal: "Cravar o 2º grau em 53-TET com média ≤ 8¢."
    },
    checkpoint: { maxMeanAbsCents: 8 }
  },
  {
    id: "m3_zalzal_ratio",
    index: 11,
    moduleId: 3,
    tracks: ["maqam", "xenharmonic"],
    title: "Terça de Zalzal (11/9 · 347¢)",
    objective: "Sinta a ressonância natural do 11º harmônico (11/9) comparado ao quarto de tom igual.",
    config: {
      mode: "MAQAM", entityId: "maqam_rast", rootQ: 0,
      temperamentId: "pythagorean_just", compareTemperamentId: "arabic_24tet",
      toleranceCents: 5, viewMode: "MICRO_ZOOM", callMode: "MICRO_FOCUS", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 800, glideMs: 70, vibratoCents: 2 },
      { offsetQ: 7, durationMs: 1300, glideMs: 150, vibratoCents: 3 },
      { offsetQ: 14, durationMs: 850, glideMs: 120, vibratoCents: 2 },
      { offsetQ: 7, durationMs: 1100, glideMs: 130, vibratoCents: 3 },
      { offsetQ: 0, durationMs: 950, glideMs: 110, vibratoCents: 2 }
    ],
    dossier: {
      whatToHear: "Mansur Zalzal (século VIII) descreveu a terça neutra como razão acústica pura (27/22 ≈ 355¢ ou 11/9 ≈ 347¢). Ouça a calma harmônica contra o Drone.",
      commonMistake: "Tratar o 24-TET como verdade absoluta quando a tradição acústica histórica se baseia em razões naturais.",
      musicalWhy: "Unir teoria histórica de Al-Farabi/Zalzal com leitura em cents conecta musicologia e prática ao vivo.",
      checkpointGoal: "Cravar a terça Zalzal com tolerância estrita ≤ 6¢."
    },
    checkpoint: { maxMeanAbsCents: 6 }
  },
  {
    id: "m3_qafla_cadence",
    index: 12,
    moduleId: 3,
    tracks: ["maqam", "strings_voice"],
    title: "Qafla · Cadência de Fechamento",
    objective: "Conduza a descida cadencial até o Qarar mantendo a cor microtonal intacta até a resolução.",
    config: {
      mode: "MAQAM", entityId: "maqam_rast", rootQ: 0,
      temperamentId: "arabic_24tet", compareTemperamentId: "pythagorean_just",
      toleranceCents: 8, viewMode: "OCTAVE_AUTO", callMode: "QAFLA", droneOn: true
    },
    demoSteps: [
      { offsetQ: 14, durationMs: 650, glideMs: 80, vibratoCents: 3 },
      { offsetQ: 10, durationMs: 650, glideMs: 100, vibratoCents: 3 },
      { offsetQ: 7, durationMs: 950, glideMs: 130, vibratoCents: 5 },
      { offsetQ: 4, durationMs: 700, glideMs: 110, vibratoCents: 3 },
      { offsetQ: 0, durationMs: 1300, glideMs: 150, vibratoCents: 2 }
    ],
    dossier: {
      whatToHear: "Na descida (Qafla), a gravidade modal puxa levemente os graus para baixo antes do repouso final no Qarar.",
      commonMistake: "Acelerar os últimos três graus e perder a afinação justamente na chegada da frase.",
      musicalWhy: "Uma Qafla firme e afiada convence a plateia e dá senso de conclusão real a qualquer Taqsim.",
      checkpointGoal: "Completar a Qafla com desvio médio ≤ 8¢."
    },
    checkpoint: { maxMeanAbsCents: 8 }
  },

  // ==================== MÓDULO 4: MUNDOS MICROTONAIS & OCIDENTAL ====================
  {
    id: "m4_pure_third",
    index: 13,
    moduleId: 4,
    tracks: ["xenharmonic", "strings_voice"],
    title: "Terça Maior Pura (5/4) vs. 12-TET",
    objective: "Experimente a terça justa (386,3¢) — 14¢ mais doce e sem batimento que a terça do piano (400¢).",
    config: {
      mode: "SCALE", entityId: "maqam_ajam", rootQ: 0,
      temperamentId: "custom_scl", compareTemperamentId: "arabic_24tet",
      toleranceCents: 5, viewMode: "MICRO_ZOOM", callMode: "SCALE", droneOn: true,
      customSclText: SCL_PURE_MAJOR
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 800, glideMs: 70, vibratoCents: 1.5, centsOverride: 0 },
      { offsetQ: 8, durationMs: 1300, glideMs: 140, vibratoCents: 1.5, centsOverride: 386.3 },
      { offsetQ: 14, durationMs: 900, glideMs: 120, vibratoCents: 1.5, centsOverride: 702.0 },
      { offsetQ: 8, durationMs: 1050, glideMs: 120, vibratoCents: 1.5, centsOverride: 386.3 },
      { offsetQ: 0, durationMs: 950, glideMs: 100, vibratoCents: 1.5, centsOverride: 0 }
    ],
    dossier: {
      whatToHear: "Compare no caliper direito os -14¢ entre a terça pura 5/4 (386¢) e a terça temperada (400¢). Com o Drone ligado, os batimentos quase somem.",
      commonMistake: "Tocar acordes longos em cordas ou corais na terça do piano, gerando aspereza constante.",
      musicalWhy: "Quartetos de cordas, corais a cappella e produtores de música barroca usam 5/4 diariamente.",
      checkpointGoal: "Sustentar a tríade justa dentro de ±6¢."
    },
    checkpoint: { maxMeanAbsCents: 6 }
  },
  {
    id: "m4_blue_notes",
    index: 14,
    moduleId: 4,
    tracks: ["xenharmonic", "strings_voice"],
    title: "Blue Notes Acústicas (7/6 e 7/4)",
    objective: "Toque a terça sub-menor (267¢) e a sétima harmônica (969¢) que existem fora das teclas do piano.",
    config: {
      mode: "SCALE", entityId: "maqam_nahawand", rootQ: 0,
      temperamentId: "custom_scl", compareTemperamentId: "arabic_24tet",
      toleranceCents: 8, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true,
      customSclText: SCL_BLUE_NOTES
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 750, glideMs: 70, vibratoCents: 3, centsOverride: 0 },
      { offsetQ: 6, durationMs: 1150, glideMs: 160, vibratoCents: 5, centsOverride: 266.9 },
      { offsetQ: 10, durationMs: 750, glideMs: 110, vibratoCents: 3, centsOverride: 498.0 },
      { offsetQ: 14, durationMs: 750, glideMs: 110, vibratoCents: 3, centsOverride: 702.0 },
      { offsetQ: 20, durationMs: 1200, glideMs: 160, vibratoCents: 5, centsOverride: 968.8 },
      { offsetQ: 0, durationMs: 1000, glideMs: 130, vibratoCents: 2, centsOverride: 0 }
    ],
    dossier: {
      whatToHear: "A sétima harmônica 7/4 fica 31¢ abaixo da sétima menor do piano — é o verdadeiro 'sabor' da sétima de Blues e Barbershop.",
      commonMistake: "Tentar reproduzir o Blues apenas com semitons do 12-TET, perdendo o balanço microtonal dos bends.",
      musicalWhy: "Mostra como o Melógrafo serve tanto ao Maqam quanto ao Blues, Jazz vocal e guitarra/violão expressivo.",
      checkpointGoal: "Alcançar 7/6 e 7/4 com média ≤ 8¢."
    },
    checkpoint: { maxMeanAbsCents: 8 }
  },
  {
    id: "m4_19tet_world",
    index: 15,
    moduleId: 4,
    tracks: ["xenharmonic"],
    title: "Explorando 19-TET (Meso-tônico)",
    objective: "Navegue na grade de 19 divisões iguais da oitava (passos de 63,2¢) com terças ultra-doces.",
    config: {
      mode: "SCALE", entityId: "maqam_ajam", rootQ: 0,
      temperamentId: "custom_scl", compareTemperamentId: "arabic_24tet",
      toleranceCents: 8, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true,
      customSclText: SCL_19_TET
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 700, glideMs: 70, vibratoCents: 2, centsOverride: 0 },
      { offsetQ: 4, durationMs: 700, glideMs: 90, vibratoCents: 2, centsOverride: 189.5 },
      { offsetQ: 8, durationMs: 1000, glideMs: 110, vibratoCents: 3, centsOverride: 378.9 },
      { offsetQ: 14, durationMs: 850, glideMs: 110, vibratoCents: 2, centsOverride: 694.7 },
      { offsetQ: 24, durationMs: 950, glideMs: 110, vibratoCents: 2, centsOverride: 1200 }
    ],
    dossier: {
      whatToHear: "Em 19-TET, a terça maior (379¢) e a terça menor (316¢) lembram cravos renascentistas, enquanto o sistema permite modulações circulares completas.",
      commonMistake: "Confiar na memória do 12-TET em vez de ouvir os novos intervalos pela ressonância contra a tônica.",
      musicalWhy: "19-TET e 31-TET são portas de entrada acessíveis para composição xenharmônica contemporânea.",
      checkpointGoal: "Percorrer a escala 19-TET com média ≤ 9¢."
    },
    checkpoint: { maxMeanAbsCents: 9 }
  },
  {
    id: "m4_spectral_scl",
    index: 16,
    moduleId: 4,
    tracks: ["xenharmonic"],
    title: "Série Harmônica & Exportação .scl",
    objective: "Ouça os harmônicos naturais 8 a 16 (incluindo o 11º e 13º) e exporte seu .scl para DAWs.",
    config: {
      mode: "SCALE", entityId: "maqam_rast", rootQ: 0,
      temperamentId: "custom_scl", compareTemperamentId: "arabic_24tet",
      toleranceCents: 8, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true,
      customSclText: SCL_SPECTRAL_HARMONIC
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 650, glideMs: 60, vibratoCents: 2, centsOverride: 0 },
      { offsetQ: 4, durationMs: 650, glideMs: 80, vibratoCents: 2, centsOverride: 203.9 },
      { offsetQ: 8, durationMs: 700, glideMs: 90, vibratoCents: 2, centsOverride: 386.3 },
      { offsetQ: 11, durationMs: 1050, glideMs: 130, vibratoCents: 3, centsOverride: 551.3 },
      { offsetQ: 14, durationMs: 750, glideMs: 90, vibratoCents: 2, centsOverride: 702.0 },
      { offsetQ: 17, durationMs: 1050, glideMs: 130, vibratoCents: 3, centsOverride: 840.5 },
      { offsetQ: 20, durationMs: 900, glideMs: 110, vibratoCents: 2, centsOverride: 968.8 },
      { offsetQ: 24, durationMs: 900, glideMs: 100, vibratoCents: 2, centsOverride: 1200 }
    ],
    dossier: {
      whatToHear: "O 11º harmônico (11/8 ≈ 551¢) é a '4ª neutra' da trompa alpina e da música espectral; o 13º (13/8 ≈ 841¢) paira entre a 6ª menor e maior.",
      commonMistake: "Deixar a experimentação presa só na teoria — abra a aba Afinação & A/B e clique em Exportar .scl para usar no Ableton, Surge XT, Vital ou Kontakt.",
      musicalWhy: "Conecta a física pura do som ao seu fluxo criativo de estúdio e composição.",
      checkpointGoal: "Explorar os harmônicos 11/8 e 13/8 e exportar o .scl."
    },
    checkpoint: { maxMeanAbsCents: 9 }
  }  ,
  // ==================== M5: MAQAMAT EXPRESSIVOS & COMPOSTOS ====================
  {
    id: "m5_hijaz_augmented",
    index: 17,
    moduleId: 5,
    tracks: ["maqam", "strings_voice"],
    title: "Hijaz: A 2ª Aumentada Equilibrada",
    objective: "Equilibre o salto característico entre Eb (2º grau) e F# (3º grau) sem achatar a 3ª maior nem alargar demais o salto.",
    config: {
      mode: "MAQAM", entityId: "maqam_hijaz", rootQ: 4,
      temperamentId: "arabic_24tet", compareTemperamentId: "ottoman_53tet",
      toleranceCents: 10, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 700, glideMs: 70, vibratoCents: 3 },
      { offsetQ: 2, durationMs: 850, glideMs: 110, vibratoCents: 4 },
      { offsetQ: 8, durationMs: 1000, glideMs: 140, vibratoCents: 6 },
      { offsetQ: 10, durationMs: 850, glideMs: 90, vibratoCents: 4 },
      { offsetQ: 8, durationMs: 750, glideMs: 110, vibratoCents: 5 },
      { offsetQ: 2, durationMs: 800, glideMs: 120, vibratoCents: 4 },
      { offsetQ: 0, durationMs: 900, glideMs: 100, vibratoCents: 3 }
    ],
    dossier: {
      whatToHear: "No Hijaz tradicional (comparação 53-TET), o 2º grau (Eb) é ligeiramente mais alto e o 3º (F#) ligeiramente mais doce que no 12-TET rígido, suavizando o abismo da 2ª aumentada.",
      commonMistake: "Tocar a 2ª aumentada de forma mecânica e áspera, sem deixar o 2º grau resolver por gravidade sobre o Qarar (D).",
      musicalWhy: "O Jins Hijaz é um dos pilares dramáticos do repertório árabe, otomano, sefardita e andaluz.",
      checkpointGoal: "Subir e descer o Jins Hijaz (D–Eb–F#–G) com média de desvio <= 10¢."
    },
    checkpoint: { maxMeanAbsCents: 10 }
  },
  {
    id: "m5_nahawand_kurd",
    index: 18,
    moduleId: 5,
    tracks: ["maqam", "strings_voice"],
    title: "Kurd & Nahawand: O Peso da 2ª Menor",
    objective: "Contraste a gravidade descendente do 2º grau bemol do Maqam Kurd com a estabilidade diatônica do Nahawand.",
    config: {
      mode: "MAQAM", entityId: "maqam_kurd", rootQ: 4,
      temperamentId: "arabic_24tet", compareTemperamentId: "ottoman_53tet",
      toleranceCents: 10, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 700, glideMs: 60, vibratoCents: 3 },
      { offsetQ: 2, durationMs: 900, glideMs: 110, vibratoCents: 5 },
      { offsetQ: 6, durationMs: 850, glideMs: 100, vibratoCents: 4 },
      { offsetQ: 10, durationMs: 950, glideMs: 110, vibratoCents: 4 },
      { offsetQ: 6, durationMs: 750, glideMs: 95, vibratoCents: 4 },
      { offsetQ: 2, durationMs: 900, glideMs: 120, vibratoCents: 5 },
      { offsetQ: 0, durationMs: 950, glideMs: 100, vibratoCents: 3 }
    ],
    dossier: {
      whatToHear: "No Kurd, o 2º grau (Eb) puxa fortemente para o D, criando melancolia urbana sem usar quartos de tom.",
      commonMistake: "Cantar ou tocar o Eb alto demais, transformando o Kurd acidentalmente em um Bayati mal definido.",
      musicalWhy: "Kurd e Nahawand são a ponte natural entre a música ocidental menor e o universo modal do Oriente Médio.",
      checkpointGoal: "Manter o 2º grau (Eb) firme dentro da zona verde do Kurd sem derivar para o ¼ de tom."
    },
    checkpoint: { maxMeanAbsCents: 10 }
  },
  {
    id: "m5_nawa_athar_nikriz",
    index: 19,
    moduleId: 5,
    tracks: ["maqam", "strings_voice"],
    title: "Nikriz & Nawa Athar: Dupla 2ª Aumentada",
    objective: "Domine a arquitetura simétrica de Nawa Athar com duas segundas aumentadas (Eb–F# e Ab–B) mantendo o centro C inabalável.",
    config: {
      mode: "MAQAM", entityId: "maqam_nawa_athar", rootQ: 0,
      temperamentId: "arabic_24tet", compareTemperamentId: "ottoman_53tet",
      toleranceCents: 11, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 700, glideMs: 60, vibratoCents: 3 },
      { offsetQ: 6, durationMs: 850, glideMs: 100, vibratoCents: 4 },
      { offsetQ: 12, durationMs: 950, glideMs: 130, vibratoCents: 5 },
      { offsetQ: 14, durationMs: 850, glideMs: 90, vibratoCents: 4 },
      { offsetQ: 16, durationMs: 850, glideMs: 100, vibratoCents: 4 },
      { offsetQ: 22, durationMs: 950, glideMs: 130, vibratoCents: 5 },
      { offsetQ: 24, durationMs: 900, glideMs: 90, vibratoCents: 3 }
    ],
    dossier: {
      whatToHear: "A 4ª aumentada (F#) cria atração magnética imediata para o 5º grau (G), espelhada na parte superior pela sensível B puxando para o C agudo.",
      commonMistake: "Perder a referência da 5ª justa (G) ao cruzar a 4ª aumentada (F#).",
      musicalWhy: "Nawa Athar e Nikriz inspiram peças clássicas de concerto (Longas e Sama'is) e fusões cinematográficas.",
      checkpointGoal: "Cravar F# -> G e B -> C com precisão e retorno estável ao Qarar."
    },
    checkpoint: { maxMeanAbsCents: 11 }
  },
  {
    id: "m5_compound_suznak_shuri",
    index: 20,
    moduleId: 5,
    tracks: ["maqam"],
    title: "Maqamat Compostos: Suznak (Rast + Hijaz)",
    objective: "Sinta a costura entre o Jins Rast inferior (C–D–E½♭–F–G) e o Jins Hijaz superior a partir do Ghammaz (G–Ab–B–C).",
    config: {
      mode: "MAQAM", entityId: "maqam_suznak", rootQ: 0,
      temperamentId: "arabic_24tet", compareTemperamentId: "ottoman_53tet",
      toleranceCents: 10, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 650, glideMs: 60, vibratoCents: 3 },
      { offsetQ: 7, durationMs: 900, glideMs: 110, vibratoCents: 5 },
      { offsetQ: 14, durationMs: 950, glideMs: 100, vibratoCents: 4 },
      { offsetQ: 16, durationMs: 850, glideMs: 110, vibratoCents: 5 },
      { offsetQ: 22, durationMs: 950, glideMs: 130, vibratoCents: 5 },
      { offsetQ: 24, durationMs: 950, glideMs: 90, vibratoCents: 4 },
      { offsetQ: 14, durationMs: 850, glideMs: 100, vibratoCents: 4 }
    ],
    dossier: {
      whatToHear: "Abaixo do G, o clima é solar e neutro (E½♭); acima do G, o Ab e o B natural acendem o fogo do Jins Hijaz.",
      commonMistake: "Contaminar o E½♭ inferior com o brilho da metade superior, ou esquecer de apoiar a frase no Ghammaz (G) como pivô.",
      musicalWhy: "Dominar a junção de dois Ajnas distintos no Ghammaz é a chave para modular fluentemente em qualquer Maqam composto.",
      checkpointGoal: "Sustentar o pivô G e alternar E½♭ (inferior) com Ab–B (superior) com erro <= 10¢."
    },
    checkpoint: { maxMeanAbsCents: 10 }
  },

  // ==================== M6: FRASEADO (SAYR), FORMAS CLÁSSICAS & TAQSIM ====================
  {
    id: "m6_dulab_entry",
    index: 21,
    moduleId: 6,
    tracks: ["maqam", "strings_voice"],
    title: "Abertura em Dulab: Instalando o Maqam",
    objective: "Pratique uma frase de abertura (Dulab) que percorre Qarar -> 3ª Neutra -> Ghammaz e volta em arco limpo ao repouso.",
    config: {
      mode: "MAQAM", entityId: "maqam_rast", rootQ: 0,
      temperamentId: "arabic_24tet", compareTemperamentId: "ottoman_53tet",
      toleranceCents: 9, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 700, glideMs: 60, vibratoCents: 3 },
      { offsetQ: 4, durationMs: 550, glideMs: 80, vibratoCents: 3 },
      { offsetQ: 7, durationMs: 850, glideMs: 110, vibratoCents: 5 },
      { offsetQ: 10, durationMs: 650, glideMs: 90, vibratoCents: 4 },
      { offsetQ: 14, durationMs: 1050, glideMs: 110, vibratoCents: 5 },
      { offsetQ: 10, durationMs: 600, glideMs: 85, vibratoCents: 3 },
      { offsetQ: 7, durationMs: 750, glideMs: 100, vibratoCents: 4 },
      { offsetQ: 0, durationMs: 1000, glideMs: 110, vibratoCents: 3 }
    ],
    dossier: {
      whatToHear: "O Dulab não é uma escala mecânica: ele respira no 5º grau (Ghammaz) antes de devolver a melodia à tônica com autoridade.",
      commonMistake: "Correr todas as notas com a mesma duração, apagando o peso estrutural do Qarar e do Ghammaz.",
      musicalWhy: "No concerto tradicional, o Dulab prepara o ouvido do público e do solista para todo o Maqam que virá em seguida.",
      checkpointGoal: "Executar o arco do Dulab mantendo o E½♭ e o G cravados no centro."
    },
    checkpoint: { maxMeanAbsCents: 9 }
  },
  {
    id: "m6_samai_melodic_contour",
    index: 22,
    moduleId: 6,
    tracks: ["maqam", "strings_voice"],
    title: "Contorno de Sama'i: Khana & Taslim",
    objective: "Trabalhe o fraseado lírico típico do Sama'i Bayati, entrando pelo 4º grau (G) e descendo com doçura pelo E½♭ até o D.",
    config: {
      mode: "MAQAM", entityId: "maqam_bayati", rootQ: 4,
      temperamentId: "arabic_24tet", compareTemperamentId: "ottoman_53tet",
      toleranceCents: 10, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 10, durationMs: 900, glideMs: 80, vibratoCents: 5 },
      { offsetQ: 6, durationMs: 700, glideMs: 90, vibratoCents: 4 },
      { offsetQ: 3, durationMs: 950, glideMs: 130, vibratoCents: 6 },
      { offsetQ: 6, durationMs: 650, glideMs: 85, vibratoCents: 4 },
      { offsetQ: 3, durationMs: 850, glideMs: 115, vibratoCents: 5 },
      { offsetQ: 0, durationMs: 1050, glideMs: 110, vibratoCents: 3 }
    ],
    dossier: {
      whatToHear: "Repare como a descida F -> E½♭ -> D no Bayati pede um leve deslize descendente (Zahfa), acomodando a 2ª neutra no colo da tônica.",
      commonMistake: "Pular o E½♭ rápido demais na descida, perdendo o sabor característico do Taslim.",
      musicalWhy: "O Sama'i (em compasso 10/8) é a grande escola de fraseado e modulação controlada da música árabe e otomana.",
      checkpointGoal: "Desenhar a curva descendente G–F–E½♭–D com E½♭ estável dentro da tolerância."
    },
    checkpoint: { maxMeanAbsCents: 10 }
  },
  {
    id: "m6_taqsim_four_acts",
    index: 23,
    moduleId: 6,
    tracks: ["maqam"],
    title: "Arco do Taqsim: Istihlal, Dhirwa & Qafla",
    objective: "Construa um mini-Taqsim em Huzam: abertura suave (Istihlal), clímax no agudo (Dhirwa) e fechamento resolutivo (Qafla).",
    config: {
      mode: "MAQAM", entityId: "maqam_huzam", rootQ: 7,
      temperamentId: "arabic_24tet", compareTemperamentId: "ottoman_53tet",
      toleranceCents: 11, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 900, glideMs: 80, vibratoCents: 5 },
      { offsetQ: 3, durationMs: 750, glideMs: 100, vibratoCents: 4 },
      { offsetQ: 7, durationMs: 950, glideMs: 120, vibratoCents: 5 },
      { offsetQ: 13, durationMs: 1100, glideMs: 140, vibratoCents: 6 },
      { offsetQ: 7, durationMs: 800, glideMs: 110, vibratoCents: 5 },
      { offsetQ: 3, durationMs: 750, glideMs: 100, vibratoCents: 4 },
      { offsetQ: 0, durationMs: 1100, glideMs: 120, vibratoCents: 5 }
    ],
    dossier: {
      whatToHear: "O Maqam Huzam nasce sobre a nota Sikah (E½♭): a tônica já é microtonal e o Hijaz no G cria o clímax apaixonado (Dhirwa).",
      commonMistake: "Atingir o agudo logo nos primeiros segundos sem construir silêncio, respiração e retorno ao centro.",
      musicalWhy: "O Taqsim em 4 atos transforma técnica de afinação em narrativa musical viva.",
      checkpointGoal: "Apoiar o repouso final na nota Sikah (E½♭) com estabilidade emocional e métrica livre."
    },
    checkpoint: { maxMeanAbsCents: 11 }
  },
  {
    id: "m6_qafla_cadence_gravity",
    index: 24,
    moduleId: 6,
    tracks: ["maqam", "strings_voice"],
    title: "Gravidade da Qafla: Tensão em Saba",
    objective: "Controle a 4ª diminuta (Gb) do Maqam Saba e resolva a cadência final (Qafla) sem perder o eixo do Qarar.",
    config: {
      mode: "MAQAM", entityId: "maqam_saba", rootQ: 4,
      temperamentId: "arabic_24tet", compareTemperamentId: "ottoman_53tet",
      toleranceCents: 11, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 750, glideMs: 70, vibratoCents: 4 },
      { offsetQ: 3, durationMs: 900, glideMs: 120, vibratoCents: 6 },
      { offsetQ: 6, durationMs: 850, glideMs: 100, vibratoCents: 5 },
      { offsetQ: 8, durationMs: 1050, glideMs: 135, vibratoCents: 6 },
      { offsetQ: 6, durationMs: 800, glideMs: 110, vibratoCents: 5 },
      { offsetQ: 3, durationMs: 850, glideMs: 120, vibratoCents: 5 },
      { offsetQ: 0, durationMs: 1100, glideMs: 110, vibratoCents: 3 }
    ],
    dossier: {
      whatToHear: "No Saba, o 4º grau (Gb) cria uma dor suspensa quase vocal sobre o F e o E½♭ — é a mais intensa gravidade cadencial do sistema.",
      commonMistake: "Subir o Gb até o G natural por hábito ocidental, quebrando o feitiço do Maqam Saba.",
      musicalWhy: "Dominar a Qafla no Saba dá ao músico controle fino de micro-tensões em qualquer estilo expressivo.",
      checkpointGoal: "Sustentar o Gb sem deriva para o G natural e fechar a Qafla em D."
    },
    checkpoint: { maxMeanAbsCents: 11 }
  },

  // ==================== M7: BLUES, FLAMENCO, JAZZ MODAL & BRASIL ====================
  {
    id: "m7_blues_micro_bends",
    index: 25,
    moduleId: 7,
    tracks: ["strings_voice", "xenharmonic"],
    title: "Micro-Bends de Blues: A Zona da 3ª Neutra",
    objective: "Deslize continuamente da 3ª menor (300¢) até a região da 3ª neutra (~350¢) no Blues Microtonal, observando a fita no Melógrafo.",
    config: {
      mode: "SCALE", entityId: "scale_blues_micro", rootQ: 0,
      temperamentId: "arabic_24tet", compareTemperamentId: "just_5limit",
      toleranceCents: 12, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 750, glideMs: 60, vibratoCents: 3 },
      { offsetQ: 6, durationMs: 650, glideMs: 90, vibratoCents: 5 },
      { offsetQ: 7, durationMs: 1050, glideMs: 160, vibratoCents: 7 },
      { offsetQ: 10, durationMs: 750, glideMs: 90, vibratoCents: 4 },
      { offsetQ: 12, durationMs: 900, glideMs: 130, vibratoCents: 6 },
      { offsetQ: 14, durationMs: 850, glideMs: 100, vibratoCents: 4 },
      { offsetQ: 0, durationMs: 950, glideMs: 110, vibratoCents: 3 }
    ],
    dossier: {
      whatToHear: "A 'terça de blues' raramente é uma 3ª menor ou maior estática: ela vive justamente na fronteira do quarto de tom (+340¢ a +360¢).",
      commonMistake: "Fazer o bend ultrapassar até a 3ª maior (400¢) sem perceber, perdendo a ambiguidade bluesy.",
      musicalWhy: "Conecta a tradição afro-americana do Delta Blues à mesma família de intervalos neutros do Maqam.",
      checkpointGoal: "Controlar o bend de +50¢ (Eb -> E½♭) e sustentar por 1 segundo na zona alvo."
    },
    checkpoint: { maxMeanAbsCents: 12 }
  },
  {
    id: "m7_andalusia_flamenco",
    index: 26,
    moduleId: 7,
    tracks: ["strings_voice", "maqam"],
    title: "Andaluzia & Flamenco: Frígio Dominante",
    objective: "Sinta a tensão da Cadência Andaluza (Am–G–F–E) sobre o Frígio Dominante em E, focando no F natural e no G# incisivo.",
    config: {
      mode: "SCALE", entityId: "scale_phrygian_dom", rootQ: 8,
      temperamentId: "arabic_24tet", compareTemperamentId: "just_5limit",
      toleranceCents: 10, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 700, glideMs: 60, vibratoCents: 3 },
      { offsetQ: 2, durationMs: 800, glideMs: 100, vibratoCents: 4 },
      { offsetQ: 8, durationMs: 950, glideMs: 120, vibratoCents: 5 },
      { offsetQ: 10, durationMs: 800, glideMs: 90, vibratoCents: 4 },
      { offsetQ: 14, durationMs: 850, glideMs: 90, vibratoCents: 4 },
      { offsetQ: 2, durationMs: 850, glideMs: 120, vibratoCents: 5 },
      { offsetQ: 0, durationMs: 1000, glideMs: 95, vibratoCents: 3 }
    ],
    dossier: {
      whatToHear: "O Frígio Dominante em E compartilha a espinha dorsal do Jins Hijaz, mas com ataque percussivo e resolução forte F -> E.",
      commonMistake: "Deixar o G# baixo ou hesitante em passagens rápidas de falseta.",
      musicalWhy: "Une a herança mourisca de Al-Andalus ao toque flamenco, à guitarra modal e ao Oud mediterrâneo.",
      checkpointGoal: "Cravar a descida A–G#–F–E mantendo o F colado sobre a tônica E."
    },
    checkpoint: { maxMeanAbsCents: 10 }
  },
  {
    id: "m7_modal_jazz_dorian",
    index: 27,
    moduleId: 7,
    tracks: ["strings_voice"],
    title: "Jazz Modal: A 6ª Maior Dórica sobre Pedal",
    objective: "Explore o brilho da 6ª maior (B natural em D Dórico) sobre o drone em D, evitando o reflexo automático de tocar Bb.",
    config: {
      mode: "SCALE", entityId: "scale_dorian", rootQ: 4,
      temperamentId: "arabic_24tet", compareTemperamentId: "just_5limit",
      toleranceCents: 9, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 700, glideMs: 60, vibratoCents: 2 },
      { offsetQ: 6, durationMs: 750, glideMs: 85, vibratoCents: 3 },
      { offsetQ: 10, durationMs: 700, glideMs: 80, vibratoCents: 3 },
      { offsetQ: 14, durationMs: 800, glideMs: 85, vibratoCents: 3 },
      { offsetQ: 18, durationMs: 1050, glideMs: 110, vibratoCents: 4 },
      { offsetQ: 20, durationMs: 750, glideMs: 90, vibratoCents: 3 },
      { offsetQ: 14, durationMs: 850, glideMs: 95, vibratoCents: 3 }
    ],
    dossier: {
      whatToHear: "A 6ª maior (B = 900¢) em meio a uma sonoridade menor (F e C) cria a cor luminosa de 'So What' e do jazz modal contemporâneo.",
      commonMistake: "Tocar a 6ª maior alta demais ou escorregar para o Bb da menor natural.",
      musicalWhy: "O pensamento modal do Jazz conversa diretamente com a improvisação sobre drone do Oriente Médio.",
      checkpointGoal: "Apoiar frases na tríade superior (A–B–C) com precisão <= 9¢."
    },
    checkpoint: { maxMeanAbsCents: 9 }
  },
  {
    id: "m7_brazilian_armorial_mixolydian",
    index: 28,
    moduleId: 7,
    tracks: ["strings_voice", "xenharmonic"],
    title: "Nordeste Armorial (Lídio b7) & Fraseado Brasileiro",
    objective: "Ouça a magia da 4ª aumentada (F#) combinada com a 7ª menor (Bb) — a assinatura acústica da rabeca, da viola e do baião modal.",
    config: {
      mode: "SCALE", entityId: "scale_lydian_b7", rootQ: 0,
      temperamentId: "arabic_24tet", compareTemperamentId: "just_5limit",
      toleranceCents: 10, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 650, glideMs: 60, vibratoCents: 3 },
      { offsetQ: 4, durationMs: 650, glideMs: 80, vibratoCents: 3 },
      { offsetQ: 8, durationMs: 750, glideMs: 90, vibratoCents: 4 },
      { offsetQ: 12, durationMs: 1050, glideMs: 125, vibratoCents: 5 },
      { offsetQ: 14, durationMs: 850, glideMs: 95, vibratoCents: 4 },
      { offsetQ: 20, durationMs: 950, glideMs: 115, vibratoCents: 5 },
      { offsetQ: 24, durationMs: 900, glideMs: 95, vibratoCents: 3 }
    ],
    dossier: {
      whatToHear: "A escala Lídio b7 (Acústica) aproxima os harmônicos naturais 8–14 da série harmônica, explicando o magnetismo da música nordestina armorial.",
      commonMistake: "Corrigir a 4ª aumentada para F natural ou subir a 7ª menor para B natural por hábito tonal.",
      musicalWhy: "Conecta a rabeca sertaneja, Hermeto Pascoal e a música armorial diretamente à física da série harmônica.",
      checkpointGoal: "Acertar o salto E -> F# -> G e o retorno Bb -> G -> C dentro da tolerância."
    },
    checkpoint: { maxMeanAbsCents: 10 }
  },

  // ==================== M8: ROTA DA SEDA, SIMETRIAS & FRONTEIRA ESPECTRAL ====================
  {
    id: "m8_silk_road_shur_bhairav",
    index: 29,
    moduleId: 8,
    tracks: ["maqam", "xenharmonic"],
    title: "Rota da Seda: Dastgah Shur (Koron)",
    objective: "Explore o 2º grau Koron (rebaixado ~40–50¢) do Dastgah Shur persa, comparando sua doçura com o Bayati árabe.",
    config: {
      mode: "SCALE", entityId: "scale_persian_shur", rootQ: 4,
      temperamentId: "arabic_24tet", compareTemperamentId: "ottoman_53tet",
      toleranceCents: 10, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 750, glideMs: 70, vibratoCents: 4 },
      { offsetQ: 3, durationMs: 1000, glideMs: 130, vibratoCents: 6 },
      { offsetQ: 6, durationMs: 850, glideMs: 100, vibratoCents: 5 },
      { offsetQ: 10, durationMs: 950, glideMs: 110, vibratoCents: 4 },
      { offsetQ: 14, durationMs: 850, glideMs: 100, vibratoCents: 4 },
      { offsetQ: 3, durationMs: 900, glideMs: 130, vibratoCents: 6 },
      { offsetQ: 0, durationMs: 1000, glideMs: 105, vibratoCents: 3 }
    ],
    dossier: {
      whatToHear: "No sistema Radif persa, o intervalo Koron cria uma intimidade contemplativa que se articula com pequenos ornamentos rápidos (Tahrir).",
      commonMistake: "Tratar o Koron como um semitom ocidental fixo em vez de deixar o intervalo respirar sobre o pedal.",
      musicalWhy: "Expande seu ouvido pela Rota da Seda (Irã, Azerbaijão, Ásia Central e Índia), unindo famílias modais irmãs.",
      checkpointGoal: "Manter o 2º grau Koron coerente tanto na subida quanto na descida."
    },
    checkpoint: { maxMeanAbsCents: 10 }
  },
  {
    id: "m8_symmetries_messiaen",
    index: 30,
    moduleId: 8,
    tracks: ["xenharmonic", "strings_voice"],
    title: "Simetrias Pós-Tonais & Modos de Messiaen",
    objective: "Navegue pela escala octatônica simétrica (tom–semitom, Modo 2 de Messiaen) preservando a pureza de cada eixo de terça menor.",
    config: {
      mode: "SCALE", entityId: "scale_melodic_minor", rootQ: 0,
      temperamentId: "custom_scl", compareTemperamentId: "arabic_24tet",
      toleranceCents: 9, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true,
      customSclText: "! sayr_messiaen_mode2.scl\n! Modo 2 de Messiaen (Octatônica Simétrica)\nMessiaen Modo 2 (Octatônica)\n 8\n!\n 100.0\n 300.0\n 400.0\n 600.0\n 700.0\n 900.0\n 1000.0\n 2/1"
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 650, glideMs: 60, vibratoCents: 2, centsOverride: 0 },
      { offsetQ: 2, durationMs: 650, glideMs: 75, vibratoCents: 2, centsOverride: 100 },
      { offsetQ: 6, durationMs: 750, glideMs: 85, vibratoCents: 3, centsOverride: 300 },
      { offsetQ: 8, durationMs: 750, glideMs: 85, vibratoCents: 3, centsOverride: 400 },
      { offsetQ: 12, durationMs: 900, glideMs: 100, vibratoCents: 3, centsOverride: 600 },
      { offsetQ: 18, durationMs: 900, glideMs: 100, vibratoCents: 3, centsOverride: 900 },
      { offsetQ: 24, durationMs: 900, glideMs: 95, vibratoCents: 2, centsOverride: 1200 }
    ],
    dossier: {
      whatToHear: "Os modos de transposição limitada eliminam o puxão tonal único e criam uma arquitetura cristalina em quatro eixos simétricos (0, 300, 600, 900¢).",
      commonMistake: "Perder o centro ao atravessar o trítono (600¢) por falta de apoio visual nos eixos simétricos.",
      musicalWhy: "Conecta a composição contemporânea (Messiaen, Slonimsky, Takemitsu) à disciplina de ouvido fino do Melógrafo.",
      checkpointGoal: "Acertar os quatro polos simétricos (C–Eb–F#–A) com desvio médio <= 9¢."
    },
    checkpoint: { maxMeanAbsCents: 9 }
  },
  {
    id: "m8_quartal_spectral_31tet",
    index: 31,
    moduleId: 8,
    tracks: ["xenharmonic"],
    title: "Fronteira 31-TET: Terças Puras & 7ª Harmônica",
    objective: "Experimente o temperamento 31-TET (Huygens/Fokker), onde a terça maior (387.1¢) e a sétima harmônica 7/4 (967.7¢) soam quase sem batimento.",
    config: {
      mode: "MAQAM", entityId: "maqam_rast", rootQ: 0,
      temperamentId: "custom_scl", compareTemperamentId: "just_5limit",
      toleranceCents: 8, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true,
      customSclText: "! sayr_31tet_septimal.scl\n! Subconjunto 31-TET (Terça Pura 10/31 e Sétima Harmônica 25/31)\n31-TET Septimal (387¢ e 968¢)\n 7\n!\n 193.55\n 387.10\n 503.23\n 696.77\n 890.32\n 967.74\n 2/1"
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 700, glideMs: 60, vibratoCents: 2, centsOverride: 0 },
      { offsetQ: 4, durationMs: 700, glideMs: 80, vibratoCents: 2, centsOverride: 193.55 },
      { offsetQ: 8, durationMs: 1000, glideMs: 110, vibratoCents: 2, centsOverride: 387.10 },
      { offsetQ: 14, durationMs: 850, glideMs: 90, vibratoCents: 2, centsOverride: 696.77 },
      { offsetQ: 19, durationMs: 1100, glideMs: 130, vibratoCents: 3, centsOverride: 967.74 },
      { offsetQ: 24, durationMs: 900, glideMs: 95, vibratoCents: 2, centsOverride: 1200 }
    ],
    dossier: {
      whatToHear: "Em 31-TET, o batimento da terça maior e da 7ª dominante quase desaparece: o acorde parece 'congelar' no ar em consonância septimal.",
      commonMistake: "Tocar a 7ª harmônica (967.7¢) alta como a 7ª menor do piano (1000¢), perdendo a doçura septimal.",
      musicalWhy: "31-TET é o elo histórico entre o mesotônico renascentista, a harmonia septimal e a música microtonal moderna.",
      checkpointGoal: "Atingir a terça 387¢ e a 7ª septimal 968¢ com batimento mínimo no Estrobo."
    },
    checkpoint: { maxMeanAbsCents: 8 }
  },
  {
    id: "m8_recital_synthesis_53tet",
    index: 32,
    moduleId: 8,
    tracks: ["maqam", "strings_voice", "xenharmonic"],
    title: "Recital de Síntese: Precisão 24-TET × 53-TET",
    objective: "Prova final de maestria: fraseie livremente em Maqam Rast comparando os pinos 53-TET na Lupa Óptica e sustentando erro médio <= 8¢.",
    config: {
      mode: "MAQAM", entityId: "maqam_rast", rootQ: 0,
      temperamentId: "ottoman_53tet", compareTemperamentId: "arabic_24tet",
      toleranceCents: 8, viewMode: "OCTAVE_AUTO", callMode: "SCALE", droneOn: true
    },
    demoSteps: [
      { offsetQ: 0, durationMs: 750, glideMs: 65, vibratoCents: 3 },
      { offsetQ: 4, durationMs: 700, glideMs: 85, vibratoCents: 3 },
      { offsetQ: 7, durationMs: 1050, glideMs: 130, vibratoCents: 5 },
      { offsetQ: 10, durationMs: 750, glideMs: 90, vibratoCents: 3 },
      { offsetQ: 14, durationMs: 950, glideMs: 100, vibratoCents: 4 },
      { offsetQ: 21, durationMs: 1050, glideMs: 130, vibratoCents: 5 },
      { offsetQ: 24, durationMs: 950, glideMs: 100, vibratoCents: 4 },
      { offsetQ: 0, durationMs: 1000, glideMs: 110, vibratoCents: 3 }
    ],
    dossier: {
      whatToHear: "Na Lupa Óptica (±55¢), observe os ~35¢ de diferença entre o E½♭ árabe (350¢ em 24-TET) e o Segâh otomano AEU (17 komas ≈ 385¢; ~370–378¢ na prática ao vivo) — você agora escolhe o dialeto com consciência.",
      commonMistake: "Oscilar entre 24-TET e 53-TET por distração em vez de assumir deliberadamente o dialeto escolhido.",
      musicalWhy: "Consolida toda a jornada da suíte Sayr Audio Labs: escuta física, estilo regional e liberdade microtonal.",
      checkpointGoal: "Completar uma frase inteira de oitava em 53-TET com média de desvio <= 8¢."
    },
    checkpoint: { maxMeanAbsCents: 8 }
  }

]);

/**
 * @param {string} id
 * @returns {CurriculumLesson}
 */
export function getLessonById(id) {
  return CURRICULUM_LESSONS.find((l) => l.id === id) || CURRICULUM_LESSONS[0];
}

/**
 * @param {FocusTrackId} trackId
 * @returns {CurriculumLesson[]}
 */
export function getLessonsForTrack(trackId) {
  if (!trackId || trackId === "all") return [...CURRICULUM_LESSONS];
  return CURRICULUM_LESSONS.filter((l) => l.tracks.includes(trackId));
}

/**
 * @typedef {{
 *   activeLessonId: string,
 *   activeTrack: FocusTrackId,
 *   completed: Record<string, {
 *     completedAt: number,
 *     bestMeanAbsCents: number,
 *     attempts: number,
 *     nextReviewAt: number
 *   }>
 * }} CurriculumProgress
 */

/** @returns {CurriculumProgress} */
export function loadCurriculumProgress() {
  const fallback = {
    activeLessonId: CURRICULUM_LESSONS[0].id,
    activeTrack: /** @type {FocusTrackId} */ ("all"),
    completed: {}
  };
  try {
    const raw = typeof window !== "undefined" ? window.localStorage?.getItem(CURRICULUM_STORAGE_KEY) : null;
    if (!raw) return fallback;
    const parsed = safeParseUntrustedJson(raw, { maxBytes: 32 * 1024, maxDepth: 6, fallback }) || safeJsonParse(raw, { maxBytes: 32 * 1024, fallback });
    if (!parsed || typeof parsed !== "object") return fallback;
    return {
      activeLessonId: CURRICULUM_LESSONS.some((l) => l.id === parsed.activeLessonId) ? parsed.activeLessonId : fallback.activeLessonId,
      activeTrack: FOCUS_TRACKS.some((t) => t.id === parsed.activeTrack) ? parsed.activeTrack : "all",
      completed: parsed.completed && typeof parsed.completed === "object" ? parsed.completed : {}
    };
  } catch {
    return fallback;
  }
}

/** @param {CurriculumProgress} progress */
export function saveCurriculumProgress(progress) {
  try {
    window.localStorage?.setItem(CURRICULUM_STORAGE_KEY, JSON.stringify(progress));
  } catch {}
}

/**
 * Registra conclusão ou prática de uma lição com agenda de Revisão Espaçada (1d -> 3d -> 7d -> 14d).
 * @param {CurriculumProgress} progress
 * @param {string} lessonId
 * @param {number} meanAbsCents
 * @param {number} [nowTs=Date.now()]
 * @returns {CurriculumProgress}
 */
export function recordLessonResult(progress, lessonId, meanAbsCents, nowTs = Date.now()) {
  const prev = progress.completed[lessonId];
  const attempts = (prev?.attempts || 0) + 1;
  const best = prev ? Math.min(prev.bestMeanAbsCents, meanAbsCents) : meanAbsCents;
  const intervalDays = attempts === 1 ? 1 : (attempts === 2 ? 3 : (attempts === 3 ? 7 : 14));
  const next = {
    ...progress,
    completed: {
      ...progress.completed,
      [lessonId]: {
        completedAt: nowTs,
        bestMeanAbsCents: Number(best.toFixed(1)),
        attempts,
        nextReviewAt: nowTs + intervalDays * 86_400_000
      }
    }
  };
  saveCurriculumProgress(next);
  return next;
}

/**
 * @param {CurriculumProgress} progress
 * @param {string} lessonId
 * @param {number} [nowTs=Date.now()]
 */
export function isLessonDueForReview(progress, lessonId, nowTs = Date.now()) {
  const rec = progress.completed?.[lessonId];
  return Boolean(rec && Number.isFinite(rec.nextReviewAt) && nowTs >= rec.nextReviewAt);
}

/**
 * @param {CurriculumProgress} progress
 */
export function getCurriculumStats(progress) {
  const total = CURRICULUM_LESSONS.length;
  const completedIds = Object.keys(progress.completed || {}).filter((id) =>
    CURRICULUM_LESSONS.some((l) => l.id === id)
  );
  const dueCount = completedIds.filter((id) => isLessonDueForReview(progress, id)).length;
  return {
    total,
    completedCount: completedIds.length,
    dueCount,
    pct: Math.round((completedIds.length / Math.max(1, total)) * 100)
  };
}
