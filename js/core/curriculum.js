// @ts-check
import { safeJsonParse } from "./uiRuntime.js";
import { safeParseUntrustedJson } from "./securityGuard.js";

/**
 * curriculum.js — Currículo Vivo de Intonação Sayr (16 Lições, 4 Módulos, 3 Trilhas, Revisão Espaçada)
 */

export const CURRICULUM_STORAGE_KEY = "sayr_melo_curriculum_v1";

/** @typedef {"all" | "maqam" | "strings_voice" | "xenharmonic"} FocusTrackId */

export const FOCUS_TRACKS = Object.freeze([
  { id: "all", label: "Todas (16)", short: "Todas" },
  { id: "maqam", label: "Maqam & Microtons", short: "Maqam" },
  { id: "strings_voice", label: "Voz & Cordas", short: "Voz/Cordas" },
  { id: "xenharmonic", label: "Lab Experimental", short: "Lab Xen" }
]);

export const CURRICULUM_MODULES = Object.freeze([
  { id: 1, code: "M1", title: "Centro & Ressonância" },
  { id: 2, code: "M2", title: "Alma dos Ajnas" },
  { id: 3, code: "M3", title: "Dialetos Regionais" },
  { id: 4, code: "M4", title: "Mundos Microtonais" }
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
      whatToHear: "Em Uşşak otomano, o 2º grau (8 komas ≈ 181¢) aproxima-se mais do tom inteiro do que no Bayati egípcio/sírio (~150¢).",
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
