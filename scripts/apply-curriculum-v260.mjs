#!/usr/bin/env node
// @ts-check
/**
 * scripts/apply-curriculum-v260.mjs
 * Orquestrador atômico v2.6.0 — Fase A: Currículo Vivo de 16 Lições + Simulador "Ouvir & Ver" + Missão Ativa
 * - Cria js/core/curriculum.js (16 lições, 4 módulos, 3 trilhas, micro-dossiês e revisão espaçada)
 * - Cria js/core/phraseSimulator.js (curva sintética viva com Zahfa + Hazza em tempo real)
 * - Atualiza index.html, styles/melograph.css, styles/themes.css, js/ui/melographCanvas.js e js/main.js
 * - Atualiza sw.js (v2.6.0), package.json (2.6.0), scripts/check.mjs (Seção 16) e scripts/smoke-browser.mjs (Etapa 5G)
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

/** @type {Array<{ relPath: string, content: string, action: string }>} */
const plannedWrites = [];
/** @type {string[]} */
const preflightErrors = [];

function readFileNorm(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) {
    preflightErrors.push("Arquivo esperado não encontrado: " + relPath);
    return "";
  }
  return fs.readFileSync(full, "utf8").replace(/\r\n/g, "\n");
}

function patchOnce(relPath, src, spec) {
  if (src.includes(spec.marker)) return src;
  if (!src.includes(spec.anchor)) {
    preflightErrors.push("[" + relPath + "] Âncora não encontrada para: " + spec.label);
    return src;
  }
  return src.replace(spec.anchor, spec.replacement);
}

// =========================================================================
// 1. NOVO MÓDULO: js/core/curriculum.js (16 LIÇÕES · 4 MÓDULOS · 3 TRILHAS)
// =========================================================================
const CURRICULUM_JS = `// @ts-check
import { safeJsonParse } from "./uiRuntime.js";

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
].join("\\n");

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
].join("\\n");

const SCL_19_TET = [
  "! sayr_19tet.scl",
  "! Divisão Igual de 19 passos (terças meso-tônicas doces)",
  "19-TET (Meso-tônico)",
  " 19",
  "!",
  " 63.16", " 126.32", " 189.47", " 252.63", " 315.79", " 378.95",
  " 442.11", " 505.26", " 568.42", " 631.58", " 694.74", " 757.89",
  " 821.05", " 884.21", " 947.37", " 1010.53", " 1073.68", " 1136.84", " 2/1"
].join("\\n");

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
].join("\\n");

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
    const parsed = safeJsonParse(raw, { maxBytes: 32 * 1024, fallback });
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
`;

// =========================================================================
// 2. NOVO MÓDULO: js/core/phraseSimulator.js (SIMULADOR "OUVIR & VER")
// =========================================================================
const PHRASE_SIMULATOR_JS = `// @ts-check
import { degreeCentsToHz } from "./tuningComparator.js";

/**
 * phraseSimulator.js — Simulador de Frase Modelo ("Ouvir & Ver")
 * Gera curva contínua realista (Zahfa + Hazza) e síntese sonora sincronizada sem precisar de microfone.
 */

/**
 * Resolve passos da lição ou da grade ativa para uma linha do tempo absoluta em cents.
 * @param {Array<{ offsetQ: number, durationMs: number, glideMs?: number, vibratoCents?: number, centsOverride?: number }>} steps
 * @param {ReturnType<import("./tuningComparator.js").buildComparativeGrid>} grid
 */
export function buildDemoTimeline(steps, grid) {
  if (!grid?.degrees?.length) return [];
  const sourceSteps = Array.isArray(steps) && steps.length >= 2
    ? steps
    : grid.degrees.slice(0, 8).map((d) => ({ offsetQ: d.offsetQ, durationMs: 620, glideMs: 100, vibratoCents: 3.5 }));

  const degs = grid.degrees;
  let cursorMs = 0;

  return sourceSteps.map((st, idx) => {
    // Encontra o grau mais próximo na grade ativa
    let matched = degs.find((d) => d.offsetQ === st.offsetQ) || null;
    if (!matched && Number.isFinite(st.centsOverride)) {
      let bestDist = Infinity;
      for (const d of degs) {
        const dist = Math.abs(d.primaryAbsCents - /** @type {number} */ (st.centsOverride));
        if (dist < bestDist) { bestDist = dist; matched = d; }
      }
    }
    if (!matched) {
      let bestDist = Infinity;
      for (const d of degs) {
        const dist = Math.abs(d.offsetQ - st.offsetQ);
        if (dist < bestDist) { bestDist = dist; matched = d; }
      }
    }
    matched = matched || degs[0];
    const targetCents = Number.isFinite(st.centsOverride) ? Number(st.centsOverride) : matched.primaryAbsCents;
    const durationMs = Math.max(360, Math.min(2000, Number(st.durationMs) || 760));
    const glideMs = Math.max(40, Math.min(durationMs * 0.45, Number(st.glideMs) || 120));
    const vibratoCents = Math.max(0, Math.min(18, Number(st.vibratoCents ?? 4)));
    const startMs = cursorMs;
    cursorMs += durationMs;

    return {
      index: idx,
      degree: matched,
      targetCents,
      startMs,
      endMs: cursorMs,
      durationMs,
      glideMs,
      vibratoCents
    };
  });
}

/**
 * Avalia o ponto contínuo (em cents a partir da tônica) no instante elapsedMs.
 * @param {ReturnType<typeof buildDemoTimeline>} timeline
 * @param {number} elapsedMs
 */
export function sampleDemoAtTime(timeline, elapsedMs) {
  if (!timeline.length) return null;
  const seg = timeline.find((s) => elapsedMs >= s.startMs && elapsedMs < s.endMs);
  if (!seg) return null;

  const localMs = elapsedMs - seg.startMs;
  const prevSeg = seg.index > 0 ? timeline[seg.index - 1] : null;
  const fromCents = prevSeg ? prevSeg.targetCents : (seg.targetCents - 18);

  let centsFromRoot = seg.targetCents;
  if (localMs < seg.glideMs) {
    // Glissando orgânico (smoothstep cúbico — Zahfa)
    const u = Math.max(0, Math.min(1, localMs / seg.glideMs));
    const ease = u * u * (3 - 2 * u);
    centsFromRoot = fromCents + (seg.targetCents - fromCents) * ease;
  } else {
    // Sustentação com micro-vibrato orgânico (Hazza ~5.4 Hz) entrando gradualmente
    const holdSec = (localMs - seg.glideMs) / 1000;
    const env = Math.min(1, holdSec / 0.22);
    const hazza = Math.sin(holdSec * Math.PI * 2 * 5.4) * seg.vibratoCents * env;
    centsFromRoot = seg.targetCents + hazza;
  }

  const centsOff = centsFromRoot - seg.degree.primaryAbsCents;
  return {
    seg,
    centsFromRoot,
    centsOff
  };
}

/**
 * Controlador de reprodução em tempo real do Simulador "Ouvir & Ver".
 * @param {{
 *   playTone: (hz: number, durationMs: number) => void,
 *   onFrame: (sample: any, seg: any) => void,
 *   onStepStart?: (seg: any) => void,
 *   onStateChange?: (playing: boolean) => void
 * }} callbacks
 */
export function createPhraseSimulator(callbacks) {
  let active = false;
  /** @type {number | null} */
  let intervalId = null;
  let startedAt = 0;
  let lastStepIdx = -1;
  /** @type {ReturnType<typeof buildDemoTimeline>} */
  let timeline = [];
  let totalDurationMs = 0;
  let rootQ = 0;
  let a4Hz = 440;
  let baseOctave = 3;
  let toleranceCents = 8;

  function stop() {
    if (intervalId !== null) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
    if (active) {
      active = false;
      callbacks.onStateChange?.(false);
    }
  }

  /**
   * @param {{
   *   steps: any[],
   *   grid: any,
   *   a4Hz: number,
   *   baseOctave: number,
   *   toleranceCents: number
   * }} opts
   */
  function start(opts) {
    stop();
    timeline = buildDemoTimeline(opts.steps, opts.grid);
    if (!timeline.length) return false;
    totalDurationMs = timeline[timeline.length - 1].endMs;
    rootQ = opts.grid.rootQ || 0;
    a4Hz = Number(opts.a4Hz) || 440;
    baseOctave = Number(opts.baseOctave) || 3;
    toleranceCents = Number(opts.toleranceCents) || 8;
    startedAt = Date.now();
    lastStepIdx = -1;
    active = true;
    callbacks.onStateChange?.(true);

    const tick = () => {
      if (!active) return;
      const now = Date.now();
      const elapsed = now - startedAt;
      if (elapsed >= totalDurationMs) {
        stop();
        return;
      }
      const pt = sampleDemoAtTime(timeline, elapsed);
      if (!pt) return;

      if (pt.seg.index !== lastStepIdx) {
        lastStepIdx = pt.seg.index;
        const stepHz = degreeCentsToHz(rootQ, pt.seg.targetCents, a4Hz, baseOctave);
        callbacks.playTone(stepHz, Math.round(pt.seg.durationMs * 0.94));
        callbacks.onStepStart?.(pt.seg);
      }

      const freqHz = degreeCentsToHz(rootQ, pt.centsFromRoot, a4Hz, baseOctave);
      const targetHz = degreeCentsToHz(rootQ, pt.seg.degree.primaryAbsCents, a4Hz, baseOctave);
      const absErr = Math.abs(pt.centsOff);
      const status = absErr <= toleranceCents ? "IN_TUNE" : (absErr <= 22 ? "CLOSE" : "OUT_OF_TUNE");

      callbacks.onFrame({
        ts: now,
        freqHz,
        targetHz,
        continuousCentsFromRoot: pt.centsFromRoot,
        cents: pt.centsOff,
        komasOff: pt.centsOff / (1200 / 53),
        status,
        label: pt.seg.degree.label,
        degree: pt.seg.degree,
        isDemo: true
      }, pt.seg);
    };

    tick();
    intervalId = window.setInterval(tick, 33);
    return true;
  }

  return {
    start,
    stop,
    isPlaying: () => active
  };
}
`;

plannedWrites.push(
  { relPath: "js/core/curriculum.js", content: CURRICULUM_JS, action: "CRIAR" },
  { relPath: "js/core/phraseSimulator.js", content: PHRASE_SIMULATOR_JS, action: "CRIAR" }
);

// =========================================================================
// 3. PATCH CIRÚRGICO: index.html (Faixa de Missão Ativa + Aba "Aulas" no Painel)
// =========================================================================
{
  const relPath = "index.html";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Faixa de Missão Ativa (#mission-hud) abaixo do Estrobo",
      marker: 'id="mission-hud"',
      anchor: '        <!-- Fita Estroboscópica Flutuante (Smoked Mirror Ribbon) -->\n        <section id="strobe-hud" aria-live="polite" aria-label="Leitura instantânea de entonação"></section>',
      replacement:
        '        <!-- Fita Estroboscópica Flutuante (Smoked Mirror Ribbon) -->\n' +
        '        <section id="strobe-hud" aria-live="polite" aria-label="Leitura instantânea de entonação"></section>\n\n' +
        '        <!-- Faixa de Missão Ativa & Simulador "Ouvir & Ver" (Direção Pedagógica no Palco) -->\n' +
        '        <section id="mission-hud" class="sayr-mission-hud" aria-label="Missão pedagógica ativa">\n' +
        '          <div class="sayr-mission-nav">\n' +
        '            <button type="button" id="btn-mission-prev" class="sayr-icon-btn sayr-icon-xs" title="Lição anterior" aria-label="Lição anterior">\n' +
        '              <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>\n' +
        '            </button>\n' +
        '            <span id="mission-code-badge" class="sayr-mission-badge">01/16</span>\n' +
        '            <button type="button" id="btn-mission-next" class="sayr-icon-btn sayr-icon-xs" title="Próxima lição" aria-label="Próxima lição">\n' +
        '              <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg>\n' +
        '            </button>\n' +
        '          </div>\n' +
        '          <div class="sayr-mission-copy">\n' +
        '            <strong id="mission-title">Centro do Qarar</strong>\n' +
        '            <span id="mission-objective">Trave a tônica dentro de ±8¢ contra o Drone até o estrobo congelar em esmeralda.</span>\n' +
        '          </div>\n' +
        '          <div class="sayr-mission-actions">\n' +
        '            <button type="button" id="btn-mission-demo" class="sayr-pill-btn sayr-pill-xs sayr-pill-primary" aria-pressed="false" title="Ouvir a frase modelo e ver a curva ao vivo (atalho M)">\n' +
        '              <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true"><polygon points="7 5 19 12 7 19 7 5" fill="currentColor" stroke="none" /></svg>\n' +
        '              <span class="sayr-btn-text">Ouvir &amp; Ver</span>\n' +
        '            </button>\n' +
        '            <button type="button" id="btn-mission-practice" class="sayr-pill-btn sayr-pill-xs" title="Aplicar afinação da lição e iniciar treino Call &amp; Lock">\n' +
        '              <span class="sayr-btn-text">Praticar</span>\n' +
        '            </button>\n' +
        '            <button type="button" id="btn-mission-dossier" class="sayr-chip-btn" title="Abrir dossiê e trilha de 16 lições">\n' +
        '              <span class="sayr-btn-text">Dossiê</span>\n' +
        '            </button>\n' +
        '            <button type="button" id="btn-mission-collapse" class="sayr-icon-btn sayr-icon-xs" aria-expanded="true" title="Recolher ou expandir barra de missão" aria-label="Recolher missão">\n' +
        '              <svg class="sayr-ico" viewBox="0 0 24 24" aria-hidden="true"><polyline points="18 15 12 9 6 15" /></svg>\n' +
        '            </button>\n' +
        '          </div>\n' +
        '        </section>'
    });

    src = patchOnce(relPath, src, {
      label: "Aba Aulas (#tab-btn-curriculum) na barra de abas da gaveta",
      marker: 'id="tab-btn-curriculum"',
      anchor:
        '          <div class="sayr-tabs" role="tablist" aria-label="Seções do Painel">\n' +
        '            <button type="button" id="tab-btn-analysis" class="sayr-tab is-active" role="tab" aria-selected="true" aria-controls="tab-panel-analysis" data-i18n="tabAnalysis">\n' +
        '              Análise\n' +
        '            </button>',
      replacement:
        '          <div class="sayr-tabs" role="tablist" aria-label="Seções do Painel">\n' +
        '            <button type="button" id="tab-btn-curriculum" class="sayr-tab" role="tab" aria-selected="false" aria-controls="tab-panel-curriculum">\n' +
        '              Aulas\n' +
        '            </button>\n' +
        '            <button type="button" id="tab-btn-analysis" class="sayr-tab is-active" role="tab" aria-selected="true" aria-controls="tab-panel-analysis" data-i18n="tabAnalysis">\n' +
        '              Análise\n' +
        '            </button>'
    });

    src = patchOnce(relPath, src, {
      label: "Painel #tab-panel-curriculum (Trilhas, Micro-Dossiê e Lista de 16 Lições)",
      marker: 'id="tab-panel-curriculum"',
      anchor: '        <!-- ABA 1: ANÁLISE AO VIVO, EXPRESSÃO & EVOLUÇÃO -->',
      replacement:
        '        <!-- ABA 0: CURRÍCULO VIVO (16 LIÇÕES · 3 TRILHAS · DOSSIÊ) -->\n' +
        '        <div id="tab-panel-curriculum" class="sayr-tab-panel" role="tabpanel" aria-labelledby="tab-btn-curriculum" hidden>\n' +
        '          <section class="sayr-card">\n' +
        '            <div class="sayr-card-head">\n' +
        '              <h2>Trilha de Estudo</h2>\n' +
        '              <span id="curriculum-progress-badge" class="sayr-badge">0/16</span>\n' +
        '            </div>\n' +
        '            <div id="curriculum-tracks-bar" class="sayr-tracks-bar" role="group" aria-label="Trilha de foco"></div>\n' +
        '            <div class="sayr-curr-bar-track"><div id="curriculum-progress-fill" class="sayr-curr-bar-fill"></div></div>\n' +
        '          </section>\n\n' +
        '          <section class="sayr-card sayr-dossier-card">\n' +
        '            <div class="sayr-card-head">\n' +
        '              <h2 id="dossier-lesson-kicker">M1 · Lição 01</h2>\n' +
        '              <span id="dossier-status-badge" class="sayr-badge">Ativa</span>\n' +
        '            </div>\n' +
        '            <h3 id="dossier-lesson-title" class="sayr-dossier-title">Centro do Qarar</h3>\n' +
        '            <div class="sayr-dossier-blocks">\n' +
        '              <div class="sayr-dossier-item"><strong>O que ouvir</strong><p id="dossier-what-hear"></p></div>\n' +
        '              <div class="sayr-dossier-item"><strong>Erro mais comum</strong><p id="dossier-common-mistake"></p></div>\n' +
        '              <div class="sayr-dossier-item"><strong>Por que importa</strong><p id="dossier-musical-why"></p></div>\n' +
        '            </div>\n' +
        '            <div class="sayr-dossier-actions">\n' +
        '              <button type="button" id="btn-dossier-demo" class="sayr-pill-btn sayr-pill-xs sayr-pill-primary">Ouvir &amp; Ver</button>\n' +
        '              <button type="button" id="btn-dossier-practice" class="sayr-pill-btn sayr-pill-xs">Praticar</button>\n' +
        '              <button type="button" id="btn-dossier-complete" class="sayr-chip-btn">Concluir</button>\n' +
        '            </div>\n' +
        '          </section>\n\n' +
        '          <section class="sayr-card">\n' +
        '            <div class="sayr-card-head">\n' +
        '              <h2>Programa (4 Módulos)</h2>\n' +
        '            </div>\n' +
        '            <div id="curriculum-lessons-list" class="sayr-lessons-list"></div>\n' +
        '          </section>\n' +
        '        </div>\n\n' +
        '        <!-- ABA 1: ANÁLISE AO VIVO, EXPRESSÃO & EVOLUÇÃO -->'
    });

    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

// =========================================================================
// 4. PATCH CIRÚRGICO: styles/melograph.css & styles/themes.css
// =========================================================================
{
  const relPath = "styles/melograph.css";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Ajustar .sayr-tabs para 4 abas (Aulas, Análise, Afinação, Estúdio)",
      marker: "grid-template-columns: repeat(4, 1fr);",
      anchor: "flex: 1; display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px;",
      replacement: "flex: 1; display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px;"
    });

    src = patchOnce(relPath, src, {
      label: "Mover #stage-status-readout abaixo da faixa de missão",
      marker: "top: 162px;",
      anchor: "  position: fixed;\n  top: 118px;",
      replacement: "  position: fixed;\n  top: 162px;"
    });

    src = patchOnce(relPath, src, {
      label: "Estilos de #mission-hud e Aba Currículo / Micro-Dossiê",
      marker: ".sayr-mission-hud {",
      anchor: "/* =========================================================================\n   RESPONSIVO MOBILE / TABLET (ZERO OVERFLOW HORIZONTAL)",
      replacement:
        "/* =========================================================================\n" +
        "   FAIXA DE MISSÃO ATIVA (#mission-hud) & CURRÍCULO VIVO (v2.6.0)\n" +
        "   ========================================================================= */\n" +
        ".sayr-icon-xs {\n" +
        "  width: 24px;\n" +
        "  height: 24px;\n" +
        "}\n\n" +
        ".sayr-mission-hud {\n" +
        "  position: fixed;\n" +
        "  top: 112px;\n" +
        "  left: 50%;\n" +
        "  transform: translateX(-50%);\n" +
        "  width: min(860px, calc(100vw - 240px));\n" +
        "  z-index: 27;\n" +
        "  display: flex;\n" +
        "  align-items: center;\n" +
        "  gap: 10px;\n" +
        "  padding: 5px 10px;\n" +
        "  border-radius: var(--radius-pill);\n" +
        "  background: var(--glass-sheen), var(--glass-bg);\n" +
        "  backdrop-filter: blur(24px) saturate(160%);\n" +
        "  -webkit-backdrop-filter: blur(24px) saturate(160%);\n" +
        "  border: 1px solid var(--border-subtle);\n" +
        "  box-shadow: var(--glass-inset), var(--glass-shadow);\n" +
        "}\n\n" +
        ".sayr-mission-hud.is-collapsed {\n" +
        "  width: auto;\n" +
        "  max-width: min(460px, calc(100vw - 240px));\n" +
        "}\n\n" +
        ".sayr-mission-hud.is-collapsed .sayr-mission-copy span,\n" +
        ".sayr-mission-hud.is-collapsed #btn-mission-practice,\n" +
        ".sayr-mission-hud.is-collapsed #btn-mission-dossier {\n" +
        "  display: none;\n" +
        "}\n\n" +
        ".sayr-mission-hud.is-collapsed #btn-mission-collapse svg {\n" +
        "  transform: rotate(180deg);\n" +
        "}\n\n" +
        ".sayr-app.is-zen .sayr-mission-hud {\n" +
        "  display: none;\n" +
        "}\n\n" +
        ".sayr-mission-nav {\n" +
        "  display: inline-flex;\n" +
        "  align-items: center;\n" +
        "  gap: 2px;\n" +
        "  flex-shrink: 0;\n" +
        "}\n\n" +
        ".sayr-mission-badge {\n" +
        "  font-family: var(--font-mono);\n" +
        "  font-size: 10.5px;\n" +
        "  font-weight: 700;\n" +
        "  color: var(--accent-gold);\n" +
        "  padding: 2px 7px;\n" +
        "  border-radius: var(--radius-pill);\n" +
        "  background: color-mix(in srgb, var(--accent-gold) 14%, transparent);\n" +
        "  border: 1px solid color-mix(in srgb, var(--accent-gold) 36%, transparent);\n" +
        "}\n\n" +
        ".sayr-mission-copy {\n" +
        "  flex: 1;\n" +
        "  min-width: 0;\n" +
        "  display: flex;\n" +
        "  align-items: baseline;\n" +
        "  gap: 8px;\n" +
        "  overflow: hidden;\n" +
        "}\n\n" +
        ".sayr-mission-copy strong {\n" +
        "  font-size: 12px;\n" +
        "  font-weight: 700;\n" +
        "  white-space: nowrap;\n" +
        "  flex-shrink: 0;\n" +
        "}\n\n" +
        ".sayr-mission-copy span {\n" +
        "  font-size: 11.4px;\n" +
        "  color: var(--text-muted);\n" +
        "  white-space: nowrap;\n" +
        "  overflow: hidden;\n" +
        "  text-overflow: ellipsis;\n" +
        "}\n\n" +
        ".sayr-mission-actions {\n" +
        "  display: inline-flex;\n" +
        "  align-items: center;\n" +
        "  gap: 5px;\n" +
        "  flex-shrink: 0;\n" +
        "}\n\n" +
        ".sayr-tracks-bar {\n" +
        "  display: grid;\n" +
        "  grid-template-columns: repeat(2, 1fr);\n" +
        "  gap: 5px;\n" +
        "}\n\n" +
        ".sayr-track-btn {\n" +
        "  height: 27px;\n" +
        "  padding: 0 9px;\n" +
        "  border-radius: var(--radius-pill);\n" +
        "  border: 1px solid var(--border-subtle);\n" +
        "  background: rgba(0, 0, 0, 0.16);\n" +
        "  color: var(--text-muted);\n" +
        "  font-family: inherit;\n" +
        "  font-size: 11px;\n" +
        "  font-weight: 600;\n" +
        "  cursor: pointer;\n" +
        "}\n\n" +
        ".sayr-track-btn.is-active {\n" +
        "  border-color: var(--accent-gold);\n" +
        "  color: var(--accent-gold);\n" +
        "  background: color-mix(in srgb, var(--accent-gold) 15%, transparent);\n" +
        "}\n\n" +
        ".sayr-curr-bar-track {\n" +
        "  height: 5px;\n" +
        "  border-radius: var(--radius-pill);\n" +
        "  background: rgba(255, 255, 255, 0.08);\n" +
        "  overflow: hidden;\n" +
        "}\n\n" +
        ".sayr-curr-bar-fill {\n" +
        "  height: 100%;\n" +
        "  width: var(--curr-pct, 0%);\n" +
        "  background: linear-gradient(90deg, var(--accent-gold), var(--status-ok));\n" +
        "  transition: width 220ms ease;\n" +
        "}\n\n" +
        ".sayr-dossier-title {\n" +
        "  margin: 0;\n" +
        "  font-size: 15px;\n" +
        "  font-weight: 700;\n" +
        "}\n\n" +
        ".sayr-dossier-blocks {\n" +
        "  display: flex;\n" +
        "  flex-direction: column;\n" +
        "  gap: 7px;\n" +
        "}\n\n" +
        ".sayr-dossier-item {\n" +
        "  padding: 7px 9px;\n" +
        "  border-radius: var(--radius-sm);\n" +
        "  background: rgba(0, 0, 0, 0.16);\n" +
        "  border: 1px solid var(--border-subtle);\n" +
        "}\n\n" +
        ':root[data-color-scheme="light"] .sayr-dossier-item,\n' +
        ':root[data-color-scheme="light"] .sayr-track-btn,\n' +
        ':root[data-color-scheme="light"] .sayr-lesson-row {\n' +
        "  background: rgba(255, 255, 255, 0.58);\n" +
        "}\n\n" +
        ".sayr-dossier-item strong {\n" +
        "  display: block;\n" +
        "  font-size: 10px;\n" +
        "  letter-spacing: 0.06em;\n" +
        "  text-transform: uppercase;\n" +
        "  color: var(--accent-gold);\n" +
        "  margin-bottom: 2px;\n" +
        "}\n\n" +
        ".sayr-dossier-item p {\n" +
        "  margin: 0;\n" +
        "  font-size: 11.6px;\n" +
        "  line-height: 1.45;\n" +
        "  color: var(--text-primary);\n" +
        "}\n\n" +
        ".sayr-dossier-actions {\n" +
        "  display: flex;\n" +
        "  align-items: center;\n" +
        "  gap: 6px;\n" +
        "  flex-wrap: wrap;\n" +
        "}\n\n" +
        ".sayr-lessons-list {\n" +
        "  display: flex;\n" +
        "  flex-direction: column;\n" +
        "  gap: 5px;\n" +
        "}\n\n" +
        ".sayr-module-heading {\n" +
        "  font-family: var(--font-mono);\n" +
        "  font-size: 10px;\n" +
        "  font-weight: 700;\n" +
        "  letter-spacing: 0.08em;\n" +
        "  text-transform: uppercase;\n" +
        "  color: var(--text-muted);\n" +
        "  padding: 6px 2px 2px;\n" +
        "}\n\n" +
        ".sayr-lesson-row {\n" +
        "  width: 100%;\n" +
        "  display: grid;\n" +
        "  grid-template-columns: 28px 1fr auto;\n" +
        "  align-items: center;\n" +
        "  gap: 8px;\n" +
        "  padding: 7px 9px;\n" +
        "  border-radius: var(--radius-sm);\n" +
        "  border: 1px solid var(--border-subtle);\n" +
        "  background: rgba(0, 0, 0, 0.16);\n" +
        "  color: var(--text-primary);\n" +
        "  font-family: inherit;\n" +
        "  font-size: 11.8px;\n" +
        "  text-align: start;\n" +
        "  cursor: pointer;\n" +
        "}\n\n" +
        ".sayr-lesson-row:hover {\n" +
        "  border-color: var(--border-strong);\n" +
        "}\n\n" +
        ".sayr-lesson-row.is-active {\n" +
        "  border-color: var(--accent-gold);\n" +
        "  background: color-mix(in srgb, var(--accent-gold) 14%, transparent);\n" +
        "}\n\n" +
        ".sayr-lesson-row.is-done {\n" +
        "  border-color: rgba(92, 214, 154, 0.42);\n" +
        "}\n\n" +
        ".sayr-lesson-num {\n" +
        "  font-family: var(--font-mono);\n" +
        "  font-size: 10.5px;\n" +
        "  font-weight: 700;\n" +
        "  color: var(--accent-gold);\n" +
        "}\n\n" +
        ".sayr-lesson-tag {\n" +
        "  font-family: var(--font-mono);\n" +
        "  font-size: 9.8px;\n" +
        "  color: var(--text-muted);\n" +
        "}\n\n" +
        ".sayr-lesson-row.is-done .sayr-lesson-tag {\n" +
        "  color: var(--status-ok);\n" +
        "}\n\n" +
        "/* =========================================================================\n" +
        "   RESPONSIVO MOBILE / TABLET (ZERO OVERFLOW HORIZONTAL)"
    });

    src = patchOnce(relPath, src, {
      label: "Layout responsivo de #mission-hud em mobile (zero overflow horizontal)",
      marker: ".sayr-mission-hud {\n    position: static;",
      anchor: "  .sayr-hud-readouts { justify-content: flex-start; flex-wrap: wrap; }",
      replacement:
        "  .sayr-hud-readouts { justify-content: flex-start; flex-wrap: wrap; }\n\n" +
        "  .sayr-mission-hud {\n" +
        "    position: static;\n" +
        "    transform: none;\n" +
        "    width: calc(100% - 16px);\n" +
        "    max-width: calc(100% - 16px);\n" +
        "    margin: 6px auto 0;\n" +
        "    order: -1;\n" +
        "    flex-wrap: wrap;\n" +
        "    border-radius: var(--radius-md);\n" +
        "    padding: 7px 10px;\n" +
        "  }\n\n" +
        "  .sayr-mission-copy {\n" +
        "    flex-basis: 100%;\n" +
        "    flex-direction: column;\n" +
        "    gap: 2px;\n" +
        "  }\n\n" +
        "  .sayr-mission-copy span {\n" +
        "    white-space: normal;\n" +
        "  }"
    });

    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

{
  const relPath = "styles/themes.css";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Integrar .sayr-mission-hud às 4 arquiteturas estruturais de forma",
      marker: ".sayr-mission-hud {",
      anchor: "/* CALIBRAÇÃO CLARO / ESCURO */",
      replacement:
        "/* INTEGRAÇÃO DA FAIXA DE MISSÃO NAS 4 ARQUITETURAS DE FORMA */\n" +
        ':root[data-shape="chamfer_architectural"] .sayr-mission-hud {\n' +
        "  clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px);\n" +
        "  border-radius: 0;\n" +
        "  border-color: var(--border-strong);\n" +
        "}\n\n" +
        ':root[data-shape="arch_editorial"] .sayr-mission-hud {\n' +
        "  border: 1px solid var(--border-strong);\n" +
        "  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--bg-primary) 55%, transparent), inset 0 0 0 3px var(--border-subtle), var(--glass-shadow);\n" +
        "}\n\n" +
        ':root[data-shape="arch_editorial"] #mission-title,\n' +
        ':root[data-shape="arch_editorial"] .sayr-dossier-title {\n' +
        "  font-family: var(--font-display);\n" +
        "}\n\n" +
        ':root[data-shape="monolith_swiss"] .sayr-mission-hud {\n' +
        "  border: 1px solid var(--border-strong);\n" +
        "  background: var(--glass-bg-strong);\n" +
        "  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28);\n" +
        "}\n\n" +
        "/* CALIBRAÇÃO CLARO / ESCURO */"
    });
    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

// =========================================================================
// 5. PATCH CIRÚRGICO: js/ui/melographCanvas.js (respiro superior para #mission-hud)
// =========================================================================
{
  const relPath = "js/ui/melographCanvas.js";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Reservar padding superior dinâmico para #mission-hud em getLayoutPads()",
      marker: "missionCollapsed",
      anchor:
        "    return {\n" +
        "      left: 112,\n" +
        "      right: 112,\n" +
        "      top: isDesktop ? (isZen ? 66 : 116) : 22,\n" +
        "      bottom: isDesktop ? 92 : 28\n" +
        "    };",
      replacement:
        '    const missionCollapsed = typeof document !== "undefined" && Boolean(document.getElementById("mission-hud")?.classList.contains("is-collapsed"));\n' +
        "    return {\n" +
        "      left: 112,\n" +
        "      right: 112,\n" +
        "      top: isDesktop ? (isZen ? 66 : (missionCollapsed ? 120 : 162)) : 22,\n" +
        "      bottom: isDesktop ? 92 : 28\n" +
        "    };"
    });
    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

// =========================================================================
// 6. PATCH CIRÚRGICO: js/main.js (Currículo Vivo + Simulador Ouvir & Ver + Missão Ativa)
// =========================================================================
{
  const relPath = "js/main.js";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Imports de curriculum.js e phraseSimulator.js em js/main.js",
      marker: "./core/curriculum.js",
      anchor: 'import { buildMiniMotifSvg } from "./ui/themeMotifs.js";',
      replacement:
        'import { buildMiniMotifSvg } from "./ui/themeMotifs.js";\n' +
        "import {\n" +
        "  FOCUS_TRACKS,\n" +
        "  CURRICULUM_MODULES,\n" +
        "  CURRICULUM_LESSONS,\n" +
        "  getLessonById,\n" +
        "  getLessonsForTrack,\n" +
        "  loadCurriculumProgress,\n" +
        "  saveCurriculumProgress,\n" +
        "  recordLessonResult,\n" +
        "  isLessonDueForReview,\n" +
        "  getCurriculumStats\n" +
        '} from "./core/curriculum.js";\n' +
        'import { createPhraseSimulator } from "./core/phraseSimulator.js";'
    });

    src = patchOnce(relPath, src, {
      label: "Referências DOM da Missão Ativa e Aba Currículo em els",
      marker: "missionHud:",
      anchor: '  toast: /** @type {HTMLElement} */ (document.getElementById("sayr-toast"))',
      replacement:
        '  missionHud: /** @type {HTMLElement} */ (document.getElementById("mission-hud")),\n' +
        '  btnMissionPrev: /** @type {HTMLButtonElement} */ (document.getElementById("btn-mission-prev")),\n' +
        '  btnMissionNext: /** @type {HTMLButtonElement} */ (document.getElementById("btn-mission-next")),\n' +
        '  missionCodeBadge: /** @type {HTMLElement} */ (document.getElementById("mission-code-badge")),\n' +
        '  missionTitle: /** @type {HTMLElement} */ (document.getElementById("mission-title")),\n' +
        '  missionObjective: /** @type {HTMLElement} */ (document.getElementById("mission-objective")),\n' +
        '  btnMissionDemo: /** @type {HTMLButtonElement} */ (document.getElementById("btn-mission-demo")),\n' +
        '  btnMissionPractice: /** @type {HTMLButtonElement} */ (document.getElementById("btn-mission-practice")),\n' +
        '  btnMissionDossier: /** @type {HTMLButtonElement} */ (document.getElementById("btn-mission-dossier")),\n' +
        '  btnMissionCollapse: /** @type {HTMLButtonElement} */ (document.getElementById("btn-mission-collapse")),\n' +
        '  tabBtnCurriculum: /** @type {HTMLButtonElement} */ (document.getElementById("tab-btn-curriculum")),\n' +
        '  tabPanelCurriculum: /** @type {HTMLElement} */ (document.getElementById("tab-panel-curriculum")),\n' +
        '  curriculumProgressBadge: /** @type {HTMLElement} */ (document.getElementById("curriculum-progress-badge")),\n' +
        '  curriculumProgressFill: /** @type {HTMLElement} */ (document.getElementById("curriculum-progress-fill")),\n' +
        '  curriculumTracksBar: /** @type {HTMLElement} */ (document.getElementById("curriculum-tracks-bar")),\n' +
        '  dossierLessonKicker: /** @type {HTMLElement} */ (document.getElementById("dossier-lesson-kicker")),\n' +
        '  dossierStatusBadge: /** @type {HTMLElement} */ (document.getElementById("dossier-status-badge")),\n' +
        '  dossierLessonTitle: /** @type {HTMLElement} */ (document.getElementById("dossier-lesson-title")),\n' +
        '  dossierWhatHear: /** @type {HTMLElement} */ (document.getElementById("dossier-what-hear")),\n' +
        '  dossierCommonMistake: /** @type {HTMLElement} */ (document.getElementById("dossier-common-mistake")),\n' +
        '  dossierMusicalWhy: /** @type {HTMLElement} */ (document.getElementById("dossier-musical-why")),\n' +
        '  btnDossierDemo: /** @type {HTMLButtonElement} */ (document.getElementById("btn-dossier-demo")),\n' +
        '  btnDossierPractice: /** @type {HTMLButtonElement} */ (document.getElementById("btn-dossier-practice")),\n' +
        '  btnDossierComplete: /** @type {HTMLButtonElement} */ (document.getElementById("btn-dossier-complete")),\n' +
        '  curriculumLessonsList: /** @type {HTMLElement} */ (document.getElementById("curriculum-lessons-list")),\n' +
        '  toast: /** @type {HTMLElement} */ (document.getElementById("sayr-toast"))'
    });

    // Adiciona a aba "curriculum" em setActiveDrawerTab (regex resiliente)
    const tabFnRe = /function setActiveDrawerTab\(tabId\)\s*\{[\s\S]*?\n\}/;
    if (!src.includes('id: "curriculum"')) {
      if (tabFnRe.test(src)) {
        src = src.replace(
          tabFnRe,
          "function setActiveDrawerTab(tabId) {\n" +
          "  const pairs = [\n" +
          '    { id: "curriculum", btn: els.tabBtnCurriculum, panel: els.tabPanelCurriculum },\n' +
          '    { id: "analysis", btn: els.tabBtnAnalysis, panel: els.tabPanelAnalysis },\n' +
          '    { id: "tuning", btn: els.tabBtnTuning, panel: els.tabPanelTuning },\n' +
          '    { id: "studio", btn: els.tabBtnStudio, panel: els.tabPanelStudio }\n' +
          "  ];\n" +
          "  pairs.forEach((p) => {\n" +
          "    const active = p.id === tabId;\n" +
          '    p.btn.classList.toggle("is-active", active);\n' +
          '    p.btn.setAttribute("aria-selected", String(active));\n' +
          "    p.panel.hidden = !active;\n" +
          "  });\n" +
          "}"
        );
      } else {
        preflightErrors.push("[js/main.js] Função setActiveDrawerTab não encontrada");
      }
    }

    // Marca conclusão automática da lição ativa quando Call & Lock completar
    src = patchOnce(relPath, src, {
      label: "Registrar conclusão de lição ao finalizar Call & Lock",
      marker: "completeActiveLessonFromPractice(",
      anchor: "    renderPracticeHistory();\n    els.btnCallLock.classList.remove(\"is-active\");",
      replacement:
        "    renderPracticeHistory();\n" +
        "    completeActiveLessonFromPractice(summary.meanAbsCents);\n" +
        '    els.btnCallLock.classList.remove("is-active");'
    });

    // Motor do Currículo + Simulador "Ouvir & Ver"
    src = patchOnce(relPath, src, {
      label: "Motor de estado do Currículo Vivo e Simulador Ouvir & Ver em js/main.js",
      marker: "const phraseSim = createPhraseSimulator(",
      anchor: "function handleGuideAction(actionId) {",
      replacement:
        "let curriculumProgress = loadCurriculumProgress();\n\n" +
        "const phraseSim = createPhraseSimulator({\n" +
        "  playTone: (hz, durMs) => {\n" +
        "    suspendPitchDetection(durMs + 220);\n" +
        "    synth.playTargetFrequency(hz, durMs);\n" +
        "  },\n" +
        "  onStepStart: (seg) => {\n" +
        "    if (seg?.degree && Number.isFinite(seg.degree.modQ)) {\n" +
        "      canvasCtrl.exciteDegree?.(seg.degree.modQ, 0.95);\n" +
        "    }\n" +
        "  },\n" +
        "  onFrame: (sample) => {\n" +
        "    canvasCtrl.pushSample(sample);\n" +
        "    canvasCtrl.setAmbientEnergy?.(0.52);\n" +
        '    strobeHud.update(sample, { showKomas: state.temperamentId === "ottoman_53tet" || state.compareTemperamentId === "ottoman_53tet", strobeLockCents: 4 });\n' +
        "  },\n" +
        "  onStateChange: (playing) => {\n" +
        '    els.btnMissionDemo.classList.toggle("is-active", playing);\n' +
        '    els.btnMissionDemo.setAttribute("aria-pressed", String(playing));\n' +
        '    setButtonLabel(els.btnMissionDemo, playing ? "Parar Demo" : "Ouvir & Ver");\n' +
        '    els.btnDossierDemo.textContent = playing ? "Parar Demo" : "Ouvir & Ver";\n' +
        "    if (playing) {\n" +
        '      els.stageStatusReadout.textContent = "MODELO AO VIVO · Ouvir & Ver (" + getLessonById(curriculumProgress.activeLessonId).title + ")";\n' +
        "      els.stageStatusReadout.hidden = false;\n" +
        "    } else {\n" +
        "      canvasCtrl.setAmbientEnergy?.(0);\n" +
        '      if (els.stageStatusReadout.textContent.startsWith("MODELO AO VIVO")) {\n' +
        "        els.stageStatusReadout.hidden = true;\n" +
        "      }\n" +
        "    }\n" +
        "  }\n" +
        "});\n\n" +
        "function resolveEntityOptionValue(desiredId) {\n" +
        "  const opts = Array.from(els.selectEntity.options);\n" +
        "  const exact = opts.find((o) => o.value === desiredId);\n" +
        "  if (exact) return exact.value;\n" +
        '  const key = String(desiredId || "").replace(/^(maqam_|jins_|scale_)/, "");\n' +
        "  const fuzzy = opts.find((o) => o.value.includes(key));\n" +
        "  return fuzzy ? fuzzy.value : (opts[0]?.value || desiredId);\n" +
        "}\n\n" +
        "function renderCurriculumUI() {\n" +
        "  const lesson = getLessonById(curriculumProgress.activeLessonId);\n" +
        "  const stats = getCurriculumStats(curriculumProgress);\n" +
        "  const modInfo = CURRICULUM_MODULES.find((m) => m.id === lesson.moduleId) || CURRICULUM_MODULES[0];\n" +
        "  const rec = curriculumProgress.completed[lesson.id];\n" +
        "  const due = isLessonDueForReview(curriculumProgress, lesson.id);\n\n" +
        '  els.missionCodeBadge.textContent = String(lesson.index).padStart(2, "0") + "/" + stats.total;\n' +
        "  els.missionTitle.textContent = lesson.title;\n" +
        "  els.missionObjective.textContent = lesson.objective;\n\n" +
        '  els.curriculumProgressBadge.textContent = stats.completedCount + "/" + stats.total + (stats.dueCount ? (" · " + stats.dueCount + " revisar") : "");\n' +
        '  els.curriculumProgressFill.style.setProperty("--curr-pct", stats.pct + "%");\n\n' +
        '  els.dossierLessonKicker.textContent = modInfo.code + " · Lição " + String(lesson.index).padStart(2, "0");\n' +
        '  els.dossierStatusBadge.textContent = due ? "Revisar" : (rec ? ("Concluída · ±" + rec.bestMeanAbsCents + "¢") : "Ativa");\n' +
        "  els.dossierLessonTitle.textContent = lesson.title;\n" +
        "  els.dossierWhatHear.textContent = lesson.dossier.whatToHear;\n" +
        "  els.dossierCommonMistake.textContent = lesson.dossier.commonMistake;\n" +
        "  els.dossierMusicalWhy.textContent = lesson.dossier.musicalWhy;\n\n" +
        "  els.curriculumTracksBar.replaceChildren();\n" +
        "  FOCUS_TRACKS.forEach((tr) => {\n" +
        '    const b = document.createElement("button");\n' +
        '    b.type = "button";\n' +
        '    b.className = "sayr-track-btn" + (curriculumProgress.activeTrack === tr.id ? " is-active" : "");\n' +
        "    b.dataset.trackId = tr.id;\n" +
        "    b.textContent = tr.label;\n" +
        '    b.addEventListener("click", () => {\n' +
        "      curriculumProgress.activeTrack = /** @type {any} */ (tr.id);\n" +
        "      saveCurriculumProgress(curriculumProgress);\n" +
        "      const list = getLessonsForTrack(curriculumProgress.activeTrack);\n" +
        "      if (list.length && !list.some((l) => l.id === curriculumProgress.activeLessonId)) {\n" +
        "        applyCurriculumLesson(list[0].id, { applyStage: true });\n" +
        "        return;\n" +
        "      }\n" +
        "      renderCurriculumUI();\n" +
        "    });\n" +
        "    els.curriculumTracksBar.appendChild(b);\n" +
        "  });\n\n" +
        "  const visibleLessons = getLessonsForTrack(curriculumProgress.activeTrack);\n" +
        "  els.curriculumLessonsList.replaceChildren();\n" +
        "  let lastMod = -1;\n" +
        "  visibleLessons.forEach((ls) => {\n" +
        "    if (ls.moduleId !== lastMod) {\n" +
        "      lastMod = ls.moduleId;\n" +
        "      const m = CURRICULUM_MODULES.find((x) => x.id === ls.moduleId);\n" +
        '      const hdr = document.createElement("div");\n' +
        '      hdr.className = "sayr-module-heading";\n' +
        '      hdr.textContent = m ? (m.code + " · " + m.title) : ("M" + ls.moduleId);\n' +
        "      els.curriculumLessonsList.appendChild(hdr);\n" +
        "    }\n" +
        "    const r = curriculumProgress.completed[ls.id];\n" +
        "    const isDue = isLessonDueForReview(curriculumProgress, ls.id);\n" +
        '    const row = document.createElement("button");\n' +
        '    row.type = "button";\n' +
        '    row.className = "sayr-lesson-row" + (ls.id === lesson.id ? " is-active" : "") + (r ? " is-done" : "");\n' +
        "    row.dataset.lessonId = ls.id;\n" +
        '    const num = document.createElement("span");\n' +
        '    num.className = "sayr-lesson-num";\n' +
        '    num.textContent = String(ls.index).padStart(2, "0");\n' +
        '    const ttl = document.createElement("span");\n' +
        "    ttl.textContent = ls.title;\n" +
        '    const tag = document.createElement("span");\n' +
        '    tag.className = "sayr-lesson-tag";\n' +
        '    tag.textContent = isDue ? "Revisar" : (r ? ("±" + r.bestMeanAbsCents + "¢") : "");\n' +
        "    row.append(num, ttl, tag);\n" +
        '    row.addEventListener("click", () => applyCurriculumLesson(ls.id, { applyStage: true }));\n' +
        "    els.curriculumLessonsList.appendChild(row);\n" +
        "  });\n" +
        "}\n\n" +
        "/** @param {string} lessonId @param {{ applyStage?: boolean, startPractice?: boolean }} [opts={}] */\n" +
        "function applyCurriculumLesson(lessonId, opts = {}) {\n" +
        "  phraseSim.stop();\n" +
        "  const lesson = getLessonById(lessonId);\n" +
        "  curriculumProgress.activeLessonId = lesson.id;\n" +
        "  saveCurriculumProgress(curriculumProgress);\n\n" +
        "  if (opts.applyStage !== false) {\n" +
        "    const cfg = lesson.config;\n" +
        "    if (cfg.customSclText) {\n" +
        "      saveCustomSclFromText(cfg.customSclText);\n" +
        "    }\n" +
        "    state.mode = cfg.mode;\n" +
        "    els.selectMode.value = cfg.mode;\n" +
        "    populateEntitySelect();\n" +
        "    const resolvedId = resolveEntityOptionValue(cfg.entityId);\n" +
        "    state.entityId = resolvedId;\n" +
        "    els.selectEntity.value = resolvedId;\n" +
        "    state.rootQ = cfg.rootQ;\n" +
        "    els.selectRoot.value = String(cfg.rootQ);\n" +
        "    state.temperamentId = cfg.temperamentId;\n" +
        "    els.selectTemperament.value = cfg.temperamentId;\n" +
        "    state.compareTemperamentId = cfg.compareTemperamentId;\n" +
        "    els.selectCompare.value = cfg.compareTemperamentId;\n" +
        "    state.toleranceCents = cfg.toleranceCents;\n" +
        "    els.selectTolerance.value = String(cfg.toleranceCents);\n" +
        "    canvasCtrl.setToleranceCents(cfg.toleranceCents);\n" +
        "    els.selectViewMode.value = cfg.viewMode;\n" +
        "    canvasCtrl.setViewMode(cfg.viewMode);\n" +
        "    els.selectCallMode.value = cfg.callMode;\n" +
        "    rebuildModalGrid();\n" +
        "    canvasCtrl.clear();\n" +
        "    showToast(\"Lição \" + String(lesson.index).padStart(2, \"0\") + \": \" + lesson.title, 2000);\n" +
        "  }\n" +
        "  renderCurriculumUI();\n\n" +
        "  if (opts.startPractice) {\n" +
        '    setActiveDockMode("train");\n' +
        "    if (lesson.config.droneOn && !synth.isDroneActive()) {\n" +
        "      els.btnDrone.click();\n" +
        "    }\n" +
        "    if (!coach.isActive()) {\n" +
        "      els.btnCallLock.click();\n" +
        "    }\n" +
        "  }\n" +
        "}\n\n" +
        "function toggleLessonDemo() {\n" +
        "  if (phraseSim.isPlaying()) {\n" +
        "    phraseSim.stop();\n" +
        "    return;\n" +
        "  }\n" +
        "  const lesson = getLessonById(curriculumProgress.activeLessonId);\n" +
        "  if (canvasCtrl.isFrozen()) {\n" +
        "    canvasCtrl.setFrozen(false);\n" +
        '    els.btnFreeze.classList.remove("is-active");\n' +
        "  }\n" +
        "  canvasCtrl.clear();\n" +
        "  phraseSim.start({\n" +
        "    steps: lesson.demoSteps,\n" +
        "    grid: activeGrid,\n" +
        "    a4Hz: state.a4Hz,\n" +
        "    baseOctave: state.baseOctave,\n" +
        "    toleranceCents: state.toleranceCents\n" +
        "  });\n" +
        "}\n\n" +
        "function stepCurriculumLesson(delta) {\n" +
        "  const list = getLessonsForTrack(curriculumProgress.activeTrack);\n" +
        "  if (!list.length) return;\n" +
        "  const curIdx = Math.max(0, list.findIndex((l) => l.id === curriculumProgress.activeLessonId));\n" +
        "  const nextIdx = (curIdx + delta + list.length) % list.length;\n" +
        "  applyCurriculumLesson(list[nextIdx].id, { applyStage: true });\n" +
        "}\n\n" +
        "function completeActiveLessonFromPractice(meanAbsCents) {\n" +
        "  const lesson = getLessonById(curriculumProgress.activeLessonId);\n" +
        "  curriculumProgress = recordLessonResult(curriculumProgress, lesson.id, Number(meanAbsCents) || 0);\n" +
        "  renderCurriculumUI();\n" +
        "}\n\n" +
        "function handleGuideAction(actionId) {"
    });

    // Listeners dos botões da Missão Ativa e Aba Aulas
    src = patchOnce(relPath, src, {
      label: "Listeners da Faixa de Missão, Aba Aulas e atalho M em js/main.js",
      marker: "els.btnMissionDemo.addEventListener",
      anchor: '  els.btnPlayScale.addEventListener("click", () => {',
      replacement:
        '  els.tabBtnCurriculum.addEventListener("click", () => setActiveDrawerTab("curriculum"));\n' +
        '  els.btnMissionPrev.addEventListener("click", () => stepCurriculumLesson(-1));\n' +
        '  els.btnMissionNext.addEventListener("click", () => stepCurriculumLesson(1));\n' +
        '  els.btnMissionDemo.addEventListener("click", () => toggleLessonDemo());\n' +
        '  els.btnDossierDemo.addEventListener("click", () => toggleLessonDemo());\n' +
        '  els.btnMissionPractice.addEventListener("click", () => applyCurriculumLesson(curriculumProgress.activeLessonId, { applyStage: true, startPractice: true }));\n' +
        '  els.btnDossierPractice.addEventListener("click", () => applyCurriculumLesson(curriculumProgress.activeLessonId, { applyStage: true, startPractice: true }));\n' +
        '  els.btnMissionDossier.addEventListener("click", () => {\n' +
        "    setDrawerOpen(true);\n" +
        '    setActiveDrawerTab("curriculum");\n' +
        "    renderCurriculumUI();\n" +
        "  });\n" +
        '  els.btnMissionCollapse.addEventListener("click", () => {\n' +
        '    const collapsed = els.missionHud.classList.toggle("is-collapsed");\n' +
        '    els.btnMissionCollapse.setAttribute("aria-expanded", String(!collapsed));\n' +
        "    window.setTimeout(() => canvasCtrl.resize(), 30);\n" +
        "  });\n" +
        '  els.btnDossierComplete.addEventListener("click", () => {\n' +
        "    const avg = sessionSamples.length\n" +
        "      ? (sessionSamples.reduce((a, s) => a + Math.abs(s.cents), 0) / sessionSamples.length)\n" +
        "      : 4.0;\n" +
        "    completeActiveLessonFromPractice(avg);\n" +
        '    showToast("Lição marcada como concluída · revisão agendada!");\n' +
        "  });\n\n" +
        '  els.btnPlayScale.addEventListener("click", () => {'
    });

    // Atalho M para Ouvir & Ver Modelo
    src = patchOnce(relPath, src, {
      label: "Atalho de teclado M para acionar Ouvir & Ver",
      marker: '} else if (k === "m") {',
      anchor: '    } else if (k === "z") {',
      replacement:
        '    } else if (k === "m") {\n' +
        "      toggleLessonDemo();\n" +
        '    } else if (k === "z") {'
    });

    // Inicializa Currículo no boot (init)
    src = patchOnce(relPath, src, {
      label: "Renderizar Currículo e Missão Ativa em init()",
      marker: "renderCurriculumUI();",
      anchor: "  populateEdoSelect();\n  renderPracticeHistory();",
      replacement:
        "  populateEdoSelect();\n" +
        "  renderPracticeHistory();\n" +
        "  renderCurriculumUI();"
    });

    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

// =========================================================================
// 7. PATCH CIRÚRGICO: sw.js, package.json, scripts/check.mjs & smoke-browser.mjs
// =========================================================================
{
  const relPath = "sw.js";
  let src = readFileNorm(relPath);
  if (src) {
    src = src.replace(/const CACHE_NAME = "sayr-melograph-v[^"]+";/, 'const CACHE_NAME = "sayr-melograph-v2.6.0";');
    src = patchOnce(relPath, src, {
      label: "Adicionar curriculum.js e phraseSimulator.js em PRECACHE_ASSETS",
      marker: "./js/core/curriculum.js",
      anchor: '  "./js/core/experimentalLab.js",',
      replacement:
        '  "./js/core/experimentalLab.js",\n' +
        '  "./js/core/curriculum.js",\n' +
        '  "./js/core/phraseSimulator.js",'
    });
    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

{
  const relPath = "package.json";
  let src = readFileNorm(relPath);
  if (src) {
    const pkg = JSON.parse(src);
    pkg.version = "2.6.0";
    plannedWrites.push({ relPath, content: JSON.stringify(pkg, null, 2) + "\n", action: "PATCH" });
  }
}

{
  const relPath = "scripts/check.mjs";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Adicionar curriculum.js e phraseSimulator.js em REQUIRED_FILES",
      marker: '"js/core/curriculum.js"',
      anchor: '  "js/core/experimentalLab.js",',
      replacement:
        '  "js/core/experimentalLab.js",\n' +
        '  "js/core/curriculum.js",\n' +
        '  "js/core/phraseSimulator.js",'
    });

    src = patchOnce(relPath, src, {
      label: "Seção 16 (Currículo Vivo de 16 lições, Simulador Ouvir & Ver e Revisão Espaçada)",
      marker: "16. Currículo Vivo",
      anchor:
        '      assert.doesNotMatch(vals, emojiRe, "Emoji encontrado nas traduções de " + lg.id);\n' +
        "    }\n" +
        "  });\n" +
        "}\n\n" +
        "// =========================================================================\n" +
        "// RELATÓRIO FINAL",
      replacement:
        '      assert.doesNotMatch(vals, emojiRe, "Emoji encontrado nas traduções de " + lg.id);\n' +
        "    }\n" +
        "  });\n\n" +
        '  const currMod = await loadMod("js/core/curriculum.js");\n' +
        '  const simMod = await loadMod("js/core/phraseSimulator.js");\n\n' +
        '  await check("16. Currículo Vivo", "16 lições em 4 módulos, 3 trilhas, dossiês completos e revisão espaçada", () => {\n' +
        "    assert.equal(currMod.CURRICULUM_LESSONS.length, 16);\n" +
        "    assert.equal(currMod.CURRICULUM_MODULES.length, 4);\n" +
        "    assert.equal(currMod.FOCUS_TRACKS.length, 4);\n" +
        "    for (const l of currMod.CURRICULUM_LESSONS) {\n" +
        "      assert.ok(l.dossier.whatToHear.length > 20 && l.dossier.commonMistake.length > 20 && l.dossier.musicalWhy.length > 20);\n" +
        "      assert.ok(Array.isArray(l.demoSteps) && l.demoSteps.length >= 3);\n" +
        "    }\n" +
        '    const prog0 = { activeLessonId: "m1_qarar_lock", activeTrack: "all", completed: {} };\n' +
        "    const now = 1_700_000_000_000;\n" +
        '    const prog1 = currMod.recordLessonResult(prog0, "m1_qarar_lock", 4.6, now);\n' +
        '    assert.equal(currMod.isLessonDueForReview(prog1, "m1_qarar_lock", now + 1000), false);\n' +
        '    assert.equal(currMod.isLessonDueForReview(prog1, "m1_qarar_lock", now + 90_000_000), true);\n' +
        "  });\n\n" +
        '  await check("16. Currículo Vivo", "Simulador Ouvir & Ver gera linha do tempo contínua com Zahfa e Hazza", () => {\n' +
        '    const grid = compMod.buildComparativeGrid({ name: "Rast", intervals: [0, 4, 7, 10, 14, 18, 21, 24] }, 0, "arabic_24tet", "ottoman_53tet", {}, null, dbMod.PITCH_CLASSES_24);\n' +
        "    const tl = simMod.buildDemoTimeline(currMod.CURRICULUM_LESSONS[4].demoSteps, grid);\n" +
        "    assert.ok(tl.length >= 6);\n" +
        "    const s0 = simMod.sampleDemoAtTime(tl, 40);\n" +
        "    const sMid = simMod.sampleDemoAtTime(tl, tl[2].startMs + 400);\n" +
        "    assert.ok(s0 && Number.isFinite(s0.centsFromRoot));\n" +
        "    assert.ok(sMid && Number.isFinite(sMid.centsFromRoot));\n" +
        "  });\n" +
        "}\n\n" +
        "// =========================================================================\n" +
        "// RELATÓRIO FINAL"
    });

    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

{
  const relPath = "scripts/smoke-browser.mjs";
  let src = readFileNorm(relPath);
  if (src) {
    src = patchOnce(relPath, src, {
      label: "Etapa 5G no Smoke E2E (Missão Ativa, Ouvir & Ver e 16 Lições)",
      marker: "Currículo Vivo v2.6",
      anchor: "    // 6. Mobile Viewport 390×844 (zero overflow horizontal)",
      replacement:
        "    // 5G. Currículo Vivo v2.6: Faixa de Missão + Dossiê + Simulador Ouvir & Ver + 16 Lições\n" +
        "    const currCheck = await cdp.evalJs(`(() => {\n" +
        '      const missionVisible = Boolean(document.getElementById("mission-hud") && !document.getElementById("mission-hud").hidden);\n' +
        '      document.getElementById("btn-mission-dossier").click();\n' +
        '      const tabOpen = !document.getElementById("tab-panel-curriculum").hidden;\n' +
        '      const lessonsCount = document.querySelectorAll("#curriculum-lessons-list .sayr-lesson-row").length;\n' +
        '      const blueBtn = document.querySelector(\'[data-lesson-id="m4_blue_notes"]\');\n' +
        "      if (blueBtn) blueBtn.click();\n" +
        '      const blueTemp = document.getElementById("select-temperament").value;\n' +
        '      document.getElementById("btn-mission-demo").click();\n' +
        '      const demoOn = document.getElementById("btn-mission-demo").classList.contains("is-active");\n' +
        '      document.getElementById("btn-mission-demo").click();\n' +
        '      const demoOff = !document.getElementById("btn-mission-demo").classList.contains("is-active");\n' +
        '      const l1 = document.querySelector(\'[data-lesson-id="m1_qarar_lock"]\');\n' +
        "      if (l1) l1.click();\n" +
        '      document.getElementById("btn-drawer-close").click();\n' +
        "      return { missionVisible, tabOpen, lessonsCount, blueTemp, demoOn, demoOff };\n" +
        "    })()`);\n" +
        "    assert.equal(currCheck.missionVisible, true);\n" +
        "    assert.equal(currCheck.tabOpen, true);\n" +
        "    assert.equal(currCheck.lessonsCount, 16);\n" +
        '    assert.equal(currCheck.blueTemp, "custom_scl");\n' +
        "    assert.equal(currCheck.demoOn, true);\n" +
        "    assert.equal(currCheck.demoOff, true);\n" +
        '    console.log("  [OK] Currículo Vivo v2.6: Missão Ativa, 16 Lições (.scl Blue Notes) e Simulador Ouvir & Ver validados");\n\n' +
        "    // 6. Mobile Viewport 390×844 (zero overflow horizontal)"
    });
    plannedWrites.push({ relPath, content: src, action: "PATCH" });
  }
}

// =========================================================================
// 8. PRE-FLIGHT GATE & EXECUÇÃO ATÔMICA
// =========================================================================
if (preflightErrors.length > 0) {
  console.error("\n❌ Pre-flight falhou — nenhum arquivo foi modificado:\n");
  for (const err of preflightErrors) {
    console.error("  • " + err);
  }
  process.exit(1);
}

console.log("\nAplicando v2.6.0 (Fase A — Currículo Vivo de 16 Lições, Simulador Ouvir & Ver e Faixa de Missão)...\n");
for (const item of plannedWrites) {
  const full = path.join(ROOT, item.relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, item.content, "utf8");
  console.log("  [" + item.action + "] " + item.relPath);
}

console.log("\nExecutando bateria completa (npm run test:all)...\n");
try {
  execFileSync(process.execPath, [path.join(ROOT, "scripts/check.mjs")], { stdio: "inherit" });
  execFileSync(process.execPath, [path.join(ROOT, "scripts/smoke-browser.mjs")], { stdio: "inherit" });
} catch {
  process.exit(1);
}
