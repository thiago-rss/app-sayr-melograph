import { applyRuntimeProfileToDom } from './ui/runtimeProfile.js';
import { createPhysicsLabView } from "./ui/physicsLabView.js";
import { createSayrSyncBridge } from "./core/sayrSyncBridge.js";
import { initSayrTermPopover } from "./ui/termPopover.js";
// @ts-check
import { DB, PITCH_CLASSES_24 } from "./core/database.js";
import { getActiveStructure } from "./core/modalEngine.js";
import {
  TEMPERAMENT_PROFILES,
  getActiveTemperamentId,
  setActiveTemperamentId,
  getSavedCustomScl,
  saveCustomSclFromText
} from "./core/scalaTuning.js";
import {
  buildComparativeGrid,
  evaluatePitchAgainstGrid,
  degreeCentsToHz,
  getDegreeOffsetsForEntity,
  setDegreeOffsetForEntity,
  resetDegreeOffsetsForEntity,
  exportComparativeGridToScalaScl,
  formatSignedNumber
} from "./core/tuningComparator.js";
import {
  computeEnhancedDiagnosis,
  createCallLockTrainer
} from "./core/intonationCoach.js";
import {
  buildGuidedGhostTrack,
  formatMelographCsv
} from "./ui/melographView.js";
import { createMelographCanvasController } from "./ui/melographCanvas.js";
import { createStrobeHudView } from "./ui/strobeHudView.js";
import { createReferenceSynth } from "./audio/referenceSynth.js";
import { midiMpeBridge } from "./audio/midiMpeBridge.js";
import { mountAudioCalibrationPanel } from "./ui/audioCalibrationPanel.js";
import {
  INSTRUMENT_PROFILES,
  getInstrumentProfileById,
  loadSavedInstrumentProfileId,
  saveInstrumentProfileId
} from "./core/instrumentProfiles.js";
import { createExpressiveAnalyzer } from "./core/expressiveAnalyzer.js";
import { createTakeRecorder } from "./audio/takeRecorder.js";
import {
  ARCHITECTURES,
  SAYR_THEMES,
  loadSavedThemeId,
  loadSavedShapeOverride,
  saveShapeOverride,
  toCanonicalArchId,
  applyThemeToDocument
} from "./core/themes.js";
import {
  SUPPORTED_LANGS,
  loadSavedLang,
  tMelo,
  applyLangToDocument
} from "./core/meloI18n.js";
import {
  encodeSessionHash,
  decodeSessionHash
} from "./core/stateCodec.js";
import { createCommandPalette } from "./ui/commandPalette.js";
import { createGuideModalView } from "./ui/guideModalView.js";
import { buildMiniMotifSvg, buildBrandMedallionSvg } from "./ui/themeMotifs.js";
import {
  FOCUS_TRACKS,
  CURRICULUM_MODULES,
  CURRICULUM_LESSONS,
  getLessonById,
  getLessonsForTrack,
  loadCurriculumProgress,
  saveCurriculumProgress,
  recordLessonResult,
  isLessonDueForReview,
  getCurriculumStats
} from "./core/curriculum.js";
import { createPhraseSimulator } from "./core/phraseSimulator.js";
import {
  analyzeHarmonicBeating,
  analyzeIntervalPair,
  buildPhraseVerdict,
  createDyadSynth
} from "./core/acousticBeatEngine.js";
import {
  MAX_SCL_BYTES,
  MAX_PACK_BYTES,
  validateImportedFile,
  guardDeepLinkHash
} from "./core/securityGuard.js";
import { getExperimentalSclById, getContextualTip } from "./core/learningGuide.js";
import { resolveBibliographyForLesson, getBibliographyHeading, formatCitationText } from "./core/bibliographyRegistry.js";
import { buildSayrPack, buildAssignmentSayrPack, buildStudentReportSayrPack, parseSayrPack } from "./core/sayrPack.js";
import { createWakeLockGuard } from "./audio/wakeLockGuard.js";
import {
  EDO_PRESETS,
  generateEdoScl,
  buildSclFromCustomList,
  loadPracticeHistory,
  savePracticeSnapshot
} from "./core/experimentalLab.js";
import {
  REGIONAL_PRESETS,
  getRegionalPresetById,
  buildSystemComparisonTable
} from "./core/regionalPresets.js";
import { formatMmSs } from "./core/uiRuntime.js";
import {
  startPitchListening,
  stopPitchListening,
  isPitchListening,
  getActiveInputMediaStream,
  listAudioInputDevices,
  setPitchDetectionMode,
  setPitchInputProfile,
  setPitchInputChannel,
  setPitchInputDeviceId,
  setPitchNoiseGate,
  setCaptureSignalConfig,
  getCaptureSignalConfig,
  applyCapturePreset,
  calibrateCaptureNoiseFloor,
  setPitchReferenceA4Hz,
  getPitchReferenceA4Hz,
  setBassSubHarmonicBias,
  getBassSubHarmonicBias,
  setPitchFrequencyRange,
  suspendPitchDetection
} from "./audio/pitchEngine.js";

/**
 * main.js — Sayr Melograph & Intonation Lab (24-TET / 53-TET)
 */

const state = {
  lang: loadSavedLang(),
  themeId: loadSavedThemeId(),
  mode: /** @type {"MAQAM" | "JINS" | "SCALE"} */ ("MAQAM"),
  entityId: DB.maqamat?.[0]?.id || "rast",
  rootQ: 0, // C = 0
  direction: /** @type {"ASC" | "DESC"} */ ("ASC"),
  jinsFilter: /** @type {"ALL" | "LOWER" | "UPPER"} */ ("ALL"),
  tuningId: DB.tunings?.[0]?.id || "arabic_c",
  cadenceStepIndex: 0,
  sayrPhraseIndex: 0,

  temperamentId: getActiveTemperamentId(),
  compareTemperamentId: /** @type {string | null} */ ("ottoman_53tet"),
  toleranceCents: 8,
  windowSeconds: 10,
  showGhostTrack: true,
  a4Hz: getPitchReferenceA4Hz(),
  baseOctave: 3,
  includeGhammaz: false,
  instrumentProfileId: loadSavedInstrumentProfileId(),
  viewMode: /** @type {"OCTAVE_AUTO" | "TWO_OCTAVES" | "MICRO_ZOOM"} */ ("OCTAVE_AUTO"),
  showHistogram: true,
  callLockMode: /** @type {"SAYR" | "MICRO_FOCUS" | "QAFLA" | "SCALE"} */ ("SAYR"),
  blindLockMode: false,
  drawerOpen: false
};

// Evita comparar um sistema contra ele mesmo na inicialização
if (state.compareTemperamentId === state.temperamentId) {
  state.compareTemperamentId = state.temperamentId === "arabic_24tet" ? "ottoman_53tet" : "arabic_24tet";
}

// =========================================================================
// REFERÊNCIAS DE DOM
// =========================================================================
const els = {
  workspace: /** @type {HTMLElement} */ (document.querySelector(".sayr-workspace")),
  selectMode: /** @type {HTMLSelectElement} */ (document.getElementById("select-mode")),
  selectEntity: /** @type {HTMLSelectElement} */ (document.getElementById("select-entity")),
  selectRoot: /** @type {HTMLSelectElement} */ (document.getElementById("select-root")),
  selectJinsFilter: /** @type {HTMLSelectElement} */ (document.getElementById("select-jins-filter")),
  selectTemperament: /** @type {HTMLSelectElement} */ (document.getElementById("select-temperament")),
  selectCompare: /** @type {HTMLSelectElement} */ (document.getElementById("select-compare")),

  btnMic: /** @type {HTMLButtonElement} */ (document.getElementById("btn-mic")),
  btnMicLabel: /** @type {HTMLElement} */ (document.getElementById("btn-mic-label")),
  selectInputProfile: /** @type {HTMLSelectElement} */ (document.getElementById("select-input-profile")),
  selectInputChannel: /** @type {HTMLSelectElement} */ (document.getElementById("select-input-channel")),
  selectInputDevice: /** @type {HTMLSelectElement} */ (document.getElementById("select-input-device")),
  vuBarFill: /** @type {HTMLElement} */ (document.getElementById("vu-bar-fill")),
  vuGateMarker: /** @type {HTMLElement} */ (document.getElementById("vu-gate-marker")),
  vuClipLed: /** @type {HTMLElement} */ (document.getElementById("vu-clip-led")),

  btnDrone: /** @type {HTMLButtonElement} */ (document.getElementById("btn-drone")),
  btnGhammaz: /** @type {HTMLButtonElement} */ (document.getElementById("btn-ghammaz")),
  inputA4: /** @type {HTMLInputElement} */ (document.getElementById("input-a4")),
  btnDrawerToggle: /** @type {HTMLButtonElement} */ (document.getElementById("btn-drawer-toggle")),

  strobeHud: /** @type {HTMLElement} */ (document.getElementById("strobe-hud")),
  canvas: /** @type {HTMLCanvasElement} */ (document.getElementById("melograph-canvas")),
  stagePill: /** @type {HTMLElement} */ (document.getElementById("stage-status-readout")),

  btnFreeze: /** @type {HTMLButtonElement} */ (document.getElementById("btn-freeze")),
  btnGhost: /** @type {HTMLButtonElement} */ (document.getElementById("btn-ghost")),
  btnCallLock: /** @type {HTMLButtonElement} */ (document.getElementById("btn-call-lock")),
  btnPlayTarget: /** @type {HTMLButtonElement} */ (document.getElementById("btn-play-target")),
  selectTolerance: /** @type {HTMLSelectElement} */ (document.getElementById("select-tolerance")),
  selectWindow: /** @type {HTMLSelectElement} */ (document.getElementById("select-window")),
  btnClear: /** @type {HTMLButtonElement} */ (document.getElementById("btn-clear")),

  diagSampleCount: /** @type {HTMLElement} */ (document.getElementById("diag-sample-count")),
  diagSummary: /** @type {HTMLElement} */ (document.getElementById("diag-summary")),
  diagDegreesList: /** @type {HTMLElement} */ (document.getElementById("diag-degrees-list")),

  calibDegreesList: /** @type {HTMLElement} */ (document.getElementById("calib-degrees-list")),
  btnResetOffsets: /** @type {HTMLButtonElement} */ (document.getElementById("btn-reset-offsets")),
  inputImportScl: /** @type {HTMLInputElement} */ (document.getElementById("input-import-scl")),
  btnExportScl: /** @type {HTMLButtonElement} */ (document.getElementById("btn-export-scl")),

  inputNoiseGate: /** @type {HTMLInputElement} */ (document.getElementById("input-noise-gate")),
  noiseGateValue: /** @type {HTMLElement} */ (document.getElementById("noise-gate-value")),
  selectBassBias: /** @type {HTMLSelectElement} */ (document.getElementById("select-bass-bias")),

  btnExportCsv: /** @type {HTMLButtonElement} */ (document.getElementById("btn-export-csv")),
  btnExportJson: /** @type {HTMLButtonElement} */ (document.getElementById("btn-export-json")),
  btnExportSummarySvg: /** @type {HTMLButtonElement | null} */ (document.getElementById("btn-export-summary-svg")),
  selectSessionGoal: /** @type {HTMLSelectElement | null} */ (document.getElementById("select-session-goal")),
  sessionGoalStatus: document.getElementById("session-goal-status"),
  btnExportPng: /** @type {HTMLButtonElement} */ (document.getElementById("btn-export-png")),
  selectInstrument: /** @type {HTMLSelectElement} */ (document.getElementById("select-instrument")),
  selectViewMode: /** @type {HTMLSelectElement} */ (document.getElementById("select-view-mode")),
  btnHistogram: /** @type {HTMLButtonElement} */ (document.getElementById("btn-histogram")),
  exprHabitBadge: /** @type {HTMLElement} */ (document.getElementById("expr-habit-badge")),
  exprVibratoVal: /** @type {HTMLElement} */ (document.getElementById("expr-vibrato-val")),
  exprVibratoMeta: /** @type {HTMLElement} */ (document.getElementById("expr-vibrato-meta")),
  exprAttackVal: /** @type {HTMLElement} */ (document.getElementById("expr-attack-val")),
  exprAttackMeta: /** @type {HTMLElement} */ (document.getElementById("expr-attack-meta")),
  exprSustainVal: /** @type {HTMLElement} */ (document.getElementById("expr-sustain-val")),
  btnTakeRec: /** @type {HTMLButtonElement} */ (document.getElementById("btn-take-rec")),
  takeReplayBar: /** @type {HTMLElement} */ (document.getElementById("take-replay-bar")),
  btnTakePlay: /** @type {HTMLButtonElement} */ (document.getElementById("btn-take-play")),
  selectTakeRate: /** @type {HTMLSelectElement} */ (document.getElementById("select-take-rate")),
  takeTimeReadout: /** @type {HTMLElement} */ (document.getElementById("take-time-readout")),
  btnLoopA: /** @type {HTMLButtonElement} */ (document.getElementById("btn-loop-a")),
  btnLoopB: /** @type {HTMLButtonElement} */ (document.getElementById("btn-loop-b")),
  btnLoopToggle: /** @type {HTMLButtonElement} */ (document.getElementById("btn-loop-toggle")),
  btnLoopClear: /** @type {HTMLButtonElement} */ (document.getElementById("btn-loop-clear")),
  btnTakeDlAudio: /** @type {HTMLButtonElement} */ (document.getElementById("btn-take-dl-audio")),
  btnTakeExit: /** @type {HTMLButtonElement} */ (document.getElementById("btn-take-exit")),
  selectCallMode: /** @type {HTMLSelectElement} */ (document.getElementById("select-call-mode")),
  btnBlindLock: /** @type {HTMLButtonElement} */ (document.getElementById("btn-blind-lock")),
  btnAbCompare: /** @type {HTMLButtonElement} */ (document.getElementById("btn-ab-compare")),
  selectRegionalPreset: /** @type {HTMLSelectElement} */ (document.getElementById("select-regional-preset")),
  btnApplyPreset: /** @type {HTMLButtonElement} */ (document.getElementById("btn-apply-preset")),
  comparisonTableBody: /** @type {HTMLElement} */ (document.getElementById("comparison-table-body")),
  selectTheme: /** @type {HTMLSelectElement} */ (document.getElementById("select-theme")),
  themeSwatchGrid: /** @type {HTMLElement} */ (document.getElementById("theme-swatch-grid")),
  brandMedallion: /** @type {HTMLElement | null} */ (document.getElementById("brand-medallion")),
  themeShapeBar: /** @type {HTMLElement | null} */ (document.getElementById("theme-shape-bar")),
  btnThemeCycle: /** @type {HTMLButtonElement | null} */ (document.getElementById("btn-theme-cycle")),
  selectLang: /** @type {HTMLSelectElement} */ (document.getElementById("select-lang")),
  btnShareLink: /** @type {HTMLButtonElement} */ (document.getElementById("btn-share-link")),
  btnCmdK: /** @type {HTMLButtonElement} */ (document.getElementById("btn-cmd-k")),
  cmdPaletteBackdrop: /** @type {HTMLElement} */ (document.getElementById("cmd-palette-backdrop")),
  cmdPaletteInput: /** @type {HTMLInputElement} */ (document.getElementById("cmd-palette-input")),
  cmdPaletteList: /** @type {HTMLElement} */ (document.getElementById("cmd-palette-list")),
  btnGuide: /** @type {HTMLButtonElement} */ (document.getElementById("btn-guide")),
  btnModalPopover: /** @type {HTMLButtonElement} */ (document.getElementById("btn-modal-popover")),
  modalPopover: /** @type {HTMLElement} */ (document.getElementById("modal-popover")),
  modalPillSummary: /** @type {HTMLElement} */ (document.getElementById("modal-pill-summary")),
  btnTuningPopover: /** @type {HTMLButtonElement} */ (document.getElementById("btn-tuning-popover")),
  tuningPopover: /** @type {HTMLElement} */ (document.getElementById("tuning-popover")),
  tuningPillSummary: /** @type {HTMLElement} */ (document.getElementById("tuning-pill-summary")),
  btnStagePopover: /** @type {HTMLButtonElement} */ (document.getElementById("btn-stage-popover")),
  stagePopover: /** @type {HTMLElement} */ (document.getElementById("stage-popover")),
  stagePillSummary: /** @type {HTMLElement} */ (document.getElementById("stage-pill-summary")),
  dockTabLive: /** @type {HTMLButtonElement} */ (document.getElementById("dock-tab-live")),
  dockTabTrain: /** @type {HTMLButtonElement} */ (document.getElementById("dock-tab-train")),
  dockTabTake: /** @type {HTMLButtonElement} */ (document.getElementById("dock-tab-take")),
  dockPanelLive: /** @type {HTMLElement} */ (document.getElementById("dock-panel-live")),
  dockPanelTrain: /** @type {HTMLElement} */ (document.getElementById("dock-panel-train")),
  dockPanelTake: /** @type {HTMLElement} */ (document.getElementById("dock-panel-take")),
  btnDrawerClose: /** @type {HTMLButtonElement} */ (document.getElementById("btn-drawer-close")),
  btnInputPopover: /** @type {HTMLButtonElement | null} */ (document.getElementById("btn-input-popover")),
  inputPopover: /** @type {HTMLElement | null} */ (document.getElementById("input-popover")),
  btnThemePopover: /** @type {HTMLButtonElement | null} */ (document.getElementById("btn-theme-popover")),
  themePopover: /** @type {HTMLElement | null} */ (document.getElementById("theme-popover")),
  btnSettingsPopover: /** @type {HTMLButtonElement} */ (document.getElementById("btn-settings-popover")),
  settingsPopover: /** @type {HTMLElement} */ (document.getElementById("settings-popover")),
  langPillsRow: /** @type {HTMLElement | null} */ (document.getElementById("lang-pills-row")),
  btnOpenOud: /** @type {HTMLButtonElement} */ (document.getElementById("btn-open-oud")),
  btnOpenFretlab: /** @type {HTMLButtonElement | null} */ (document.getElementById("btn-open-fretlab")),
  btnOpenMicrolab: /** @type {HTMLButtonElement | null} */ (document.getElementById("btn-open-microlab")),
  btnOpenIqa: /** @type {HTMLButtonElement | null} */ (document.getElementById("btn-open-iqa")),
  btnOpenHub: /** @type {HTMLButtonElement | null} */ (document.getElementById("btn-open-hub")),
  contextTipText: /** @type {HTMLElement} */ (document.getElementById("context-tip-text")),
  btnContextGuide: /** @type {HTMLButtonElement} */ (document.getElementById("btn-context-guide")),
  tabBtnAnalysis: /** @type {HTMLButtonElement} */ (document.getElementById("tab-btn-analysis")),
  tabBtnTuning: /** @type {HTMLButtonElement} */ (document.getElementById("tab-btn-tuning")),
  tabBtnStudio: /** @type {HTMLButtonElement} */ (document.getElementById("tab-btn-studio")),
  tabPanelAnalysis: /** @type {HTMLElement} */ (document.getElementById("tab-panel-analysis")),
  tabPanelTuning: /** @type {HTMLElement} */ (document.getElementById("tab-panel-tuning")),
  tabPanelStudio: /** @type {HTMLElement} */ (document.getElementById("tab-panel-studio")),
  wakeLockBadge: /** @type {HTMLElement} */ (document.getElementById("wake-lock-badge")),
  btnExportPack: /** @type {HTMLButtonElement} */ (document.getElementById("btn-export-pack")),
  inputImportPack: /** @type {HTMLInputElement} */ (document.getElementById("input-import-pack")),
  guideModalBackdrop: /** @type {HTMLElement} */ (document.getElementById("guide-modal-backdrop")),
  guideSearchInput: /** @type {HTMLInputElement} */ (document.getElementById("guide-search-input")),
  guideChapterNav: /** @type {HTMLElement} */ (document.getElementById("guide-chapter-nav")),
  guideChapterBody: /** @type {HTMLElement} */ (document.getElementById("guide-chapter-body")),
  btnGuideClose: /** @type {HTMLButtonElement} */ (document.getElementById("btn-guide-close")),
  appRoot: /** @type {HTMLElement} */ (document.getElementById("sayr-app")),
  btnPlayScale: /** @type {HTMLButtonElement} */ (document.getElementById("btn-play-scale")),
  btnZenMode: /** @type {HTMLButtonElement} */ (document.getElementById("btn-zen-mode")),
  btnSaveProgress: /** @type {HTMLButtonElement} */ (document.getElementById("btn-save-progress")),
  progressBarsWrap: /** @type {HTMLElement} */ (document.getElementById("progress-bars-wrap")),
  progressMetaText: /** @type {HTMLElement} */ (document.getElementById("progress-meta-text")),
  selectEdoGen: /** @type {HTMLSelectElement} */ (document.getElementById("select-edo-gen")),
  btnGenEdo: /** @type {HTMLButtonElement} */ (document.getElementById("btn-gen-edo")),
  inputCustomRatios: /** @type {HTMLInputElement} */ (document.getElementById("input-custom-ratios")),
  btnApplyRatios: /** @type {HTMLButtonElement} */ (document.getElementById("btn-apply-ratios")),
  stageStatusReadout: /** @type {HTMLElement | null} */ (document.getElementById("stage-status-readout")),
  missionHud: /** @type {HTMLElement} */ (document.getElementById("mission-hud")),
  btnMissionPrev: /** @type {HTMLButtonElement} */ (document.getElementById("btn-mission-prev")),
  btnMissionNext: /** @type {HTMLButtonElement} */ (document.getElementById("btn-mission-next")),
  missionCodeBadge: /** @type {HTMLElement} */ (document.getElementById("mission-code-badge")),
  missionTitle: /** @type {HTMLElement} */ (document.getElementById("mission-title")),
  missionObjective: /** @type {HTMLElement} */ (document.getElementById("mission-objective")),
  btnMissionDemo: /** @type {HTMLButtonElement} */ (document.getElementById("btn-mission-demo")),
  btnMissionPractice: /** @type {HTMLButtonElement} */ (document.getElementById("btn-mission-practice")),
  btnMissionDossier: /** @type {HTMLButtonElement} */ (document.getElementById("btn-mission-dossier")),
  btnMissionCollapse: /** @type {HTMLButtonElement} */ (document.getElementById("btn-mission-collapse")),
  tabBtnCurriculum: /** @type {HTMLButtonElement} */ (document.getElementById("tab-btn-curriculum")),
  tabPanelCurriculum: /** @type {HTMLElement} */ (document.getElementById("tab-panel-curriculum")),
  curriculumProgressBadge: /** @type {HTMLElement} */ (document.getElementById("curriculum-progress-badge")),
  curriculumProgressFill: /** @type {HTMLElement} */ (document.getElementById("curriculum-progress-fill")),
  curriculumTracksBar: /** @type {HTMLElement} */ (document.getElementById("curriculum-tracks-bar")),
  dossierLessonKicker: /** @type {HTMLElement} */ (document.getElementById("dossier-lesson-kicker")),
  dossierStatusBadge: /** @type {HTMLElement} */ (document.getElementById("dossier-status-badge")),
  dossierLessonTitle: /** @type {HTMLElement} */ (document.getElementById("dossier-lesson-title")),
  dossierWhatHear: /** @type {HTMLElement} */ (document.getElementById("dossier-what-hear")),
  dossierCommonMistake: /** @type {HTMLElement} */ (document.getElementById("dossier-common-mistake")),
  dossierMusicalWhy: /** @type {HTMLElement} */ (document.getElementById("dossier-musical-why")),
  btnDossierDemo: /** @type {HTMLButtonElement} */ (document.getElementById("btn-dossier-demo")),
  btnDossierPractice: /** @type {HTMLButtonElement} */ (document.getElementById("btn-dossier-practice")),
  btnDossierComplete: /** @type {HTMLButtonElement} */ (document.getElementById("btn-dossier-complete")),
  curriculumLessonsList: /** @type {HTMLElement} */ (document.getElementById("curriculum-lessons-list")),
  verdictCard: /** @type {HTMLElement} */ (document.getElementById("verdict-card")),
  verdictGrade: /** @type {HTMLElement} */ (document.getElementById("verdict-grade")),
  verdictHeadline: /** @type {HTMLElement} */ (document.getElementById("verdict-headline")),
  verdictMetrics: /** @type {HTMLElement} */ (document.getElementById("verdict-metrics")),
  verdictAdvice: /** @type {HTMLElement} */ (document.getElementById("verdict-advice")),
  verdictDialect: /** @type {HTMLElement} */ (document.getElementById("verdict-dialect")),
  btnVerdictClose: /** @type {HTMLButtonElement} */ (document.getElementById("btn-verdict-close")),
  btnVerdictRetry: /** @type {HTMLButtonElement} */ (document.getElementById("btn-verdict-retry")),
  btnVerdictNext: /** @type {HTMLButtonElement} */ (document.getElementById("btn-verdict-next")),
  btnShowVerdict: /** @type {HTMLButtonElement} */ (document.getElementById("btn-show-verdict")),
  btnTakePinRef: /** @type {HTMLButtonElement} */ (document.getElementById("btn-take-pin-ref")),
  lensBtnFlow: /** @type {HTMLButtonElement} */ (document.getElementById("lens-btn-flow")),
  lensBtnPolar: /** @type {HTMLButtonElement} */ (document.getElementById("lens-btn-polar")),
  lensBtnMicro: /** @type {HTMLButtonElement} */ (document.getElementById("lens-btn-micro")),
  btnLoupeToggle: /** @type {HTMLButtonElement} */ (document.getElementById("btn-loupe-toggle")),
  btnIntervalMode: /** @type {HTMLButtonElement} */ (document.getElementById("btn-interval-mode")),
  toast: /** @type {HTMLElement} */ (document.getElementById("sayr-toast"))
};

// =========================================================================
// ESTADO DA SESSÃO & CONTROLADORES
// =========================================================================
/** @type {any} */
let activeStruct = null;
/** @type {ReturnType<typeof buildComparativeGrid> | null} */
let activeGrid = null;
/** @type {ReturnType<typeof buildGuidedGhostTrack> | null} */
let activeGhostTrack = null;

/** @type {any[]} */
let sessionSamples = [];
/** @type {Map<number, { count: number, sumCents: number, inTuneCount: number, label: string, micro: boolean }>} */
const sessionHeatMap = new Map();
let sessionGoalTarget = 25;
let sessionInTuneHits = 0;
let sessionGoalReachedNotified = false;

function updateSessionGoalUi() {
  if (!els.sessionGoalStatus) return;
  if (sessionGoalTarget <= 0) {
    els.sessionGoalStatus.textContent = sessionInTuneHits + " OK";
    return;
  }
  const done = sessionInTuneHits >= sessionGoalTarget;
  els.sessionGoalStatus.textContent = sessionInTuneHits + " / " + sessionGoalTarget + (done ? " OK" : "");
}

function escapeSummaryXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildSessionSummaryCardSvg() {
  const cs = getComputedStyle(document.documentElement);
  const bg = (cs.getPropertyValue("--bg-canvas") || cs.getPropertyValue("--bg") || "#12100e").trim();
  const card = (cs.getPropertyValue("--bg-surface") || cs.getPropertyValue("--surface") || "#1d1915").trim();
  const border = (cs.getPropertyValue("--border-subtle") || cs.getPropertyValue("--border") || "#3a3128").trim();
  const ink = (cs.getPropertyValue("--text-main") || cs.getPropertyValue("--ink") || "#f5efe6").trim();
  const muted = (cs.getPropertyValue("--text-muted") || "#b5a898").trim();
  const accent = (cs.getPropertyValue("--accent-gold") || cs.getPropertyValue("--accent") || "#d4a657").trim();

  const total = sessionSamples.length;
  const inTune = sessionSamples.filter((s) => s.status === "IN_TUNE").length;
  const pct = total ? Math.round((inTune / total) * 100) : 0;
  const avgAbs = total
    ? (sessionSamples.reduce((acc, s) => acc + Math.abs(Number(s.cents) || 0), 0) / total).toFixed(1)
    : "0.0";
  const topDegrees = [...sessionHeatMap.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
  const maxCnt = Math.max(1, ...topDegrees.map((d) => d.count));

  const barsSvg = topDegrees.map((d, idx) => {
    const y = 216 + idx * 28;
    const w = Math.max(12, Math.round((d.count / maxCnt) * 420));
    const accDeg = d.count ? Math.round((d.inTuneCount / d.count) * 100) : 0;
    return [
      '<text x="48" y="' + (y + 14) + '" fill="' + ink + '" font-size="13" font-family="system-ui, sans-serif">' + escapeSummaryXml(d.label) + '</text>',
      '<rect x="150" y="' + y + '" width="420" height="18" rx="6" fill="' + bg + '" stroke="' + border + '" />',
      '<rect x="150" y="' + y + '" width="' + w + '" height="18" rx="6" fill="' + accent + '" opacity="0.88" />',
      '<text x="586" y="' + (y + 14) + '" fill="' + muted + '" font-size="12" font-family="system-ui, sans-serif">' + accDeg + '% (' + d.count + ')</text>'
    ].join("");
  }).join("");

  const goalTxt = sessionGoalTarget > 0 ? (sessionInTuneHits + " / " + sessionGoalTarget) : (sessionInTuneHits + " hits");
  const titleLine = escapeSummaryXml(String(state.mode || "MAQAM") + " · " + String(state.entityId || "rast").toUpperCase());
  const metaLine = escapeSummaryXml("A4=" + state.a4Hz + " Hz · " + state.temperamentId + " · ±" + state.toleranceCents + "¢");

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 420" width="880" height="420">',
    '<rect width="880" height="420" rx="20" fill="' + bg + '" />',
    '<rect x="20" y="20" width="840" height="380" rx="16" fill="' + card + '" stroke="' + border + '" stroke-width="1.5" />',
    '<text x="48" y="64" fill="' + accent + '" font-size="13" font-weight="700" letter-spacing="2" font-family="system-ui, sans-serif">SAYR MELOGRAPH · SESSION SUMMARY</text>',
    '<text x="48" y="98" fill="' + ink + '" font-size="26" font-weight="700" font-family="system-ui, sans-serif">' + titleLine + '</text>',
    '<text x="48" y="122" fill="' + muted + '" font-size="13" font-family="system-ui, sans-serif">' + metaLine + '</text>',
    '<rect x="48" y="142" width="180" height="54" rx="10" fill="' + bg + '" stroke="' + border + '" />',
    '<text x="64" y="164" fill="' + muted + '" font-size="11" font-family="system-ui, sans-serif">IN-TUNE ACCURACY</text>',
    '<text x="64" y="186" fill="' + accent + '" font-size="20" font-weight="700" font-family="system-ui, sans-serif">' + pct + '%</text>',
    '<rect x="244" y="142" width="180" height="54" rx="10" fill="' + bg + '" stroke="' + border + '" />',
    '<text x="260" y="164" fill="' + muted + '" font-size="11" font-family="system-ui, sans-serif">MEAN ABS OFFSET</text>',
    '<text x="260" y="186" fill="' + ink + '" font-size="20" font-weight="700" font-family="system-ui, sans-serif">±' + avgAbs + '¢</text>',
    '<rect x="440" y="142" width="180" height="54" rx="10" fill="' + bg + '" stroke="' + border + '" />',
    '<text x="456" y="164" fill="' + muted + '" font-size="11" font-family="system-ui, sans-serif">SAMPLES</text>',
    '<text x="456" y="186" fill="' + ink + '" font-size="20" font-weight="700" font-family="system-ui, sans-serif">' + total + '</text>',
    '<rect x="636" y="142" width="196" height="54" rx="10" fill="' + bg + '" stroke="' + border + '" />',
    '<text x="652" y="164" fill="' + muted + '" font-size="11" font-family="system-ui, sans-serif">SESSION GOAL</text>',
    '<text x="652" y="186" fill="' + ink + '" font-size="20" font-weight="700" font-family="system-ui, sans-serif">' + escapeSummaryXml(goalTxt) + '</text>',
    barsSvg || '<text x="48" y="246" fill="' + muted + '" font-size="14" font-family="system-ui, sans-serif">No pitch samples captured yet in this session.</text>',
    '<text x="48" y="384" fill="' + muted + '" font-size="11" font-family="system-ui, sans-serif">Sayr Audio Labs · 100% Local Offline · ' + new Date().toISOString().slice(0, 16).replace("T", " ") + ' UTC</text>',
    '</svg>'
  ].join("\n");
}
let lastDiagRenderTs = 0;
let toastTimer = 0;

const synth = createReferenceSynth();
const expressive = createExpressiveAnalyzer();
const rawStrobeHud = createStrobeHudView(els.strobeHud);
function computeLiveBeatInfo(sample) {
  if (!sample || !Number.isFinite(sample.freqHz) || !activeGrid) return null;
  const rootHz = degreeCentsToHz(activeGrid.rootQ, 0, state.a4Hz, state.baseOctave);
  return analyzeHarmonicBeating(sample.freqHz, rootHz, sample.targetHz);
}
const strobeHud = {
  reset: () => {
    canvasCtrl.setBeatTelemetry?.(null);
    rawStrobeHud.reset();
  },
  update: (sample, opts = {}) => {
    const bInfo = sample ? computeLiveBeatInfo(sample) : null;
    canvasCtrl.setBeatTelemetry?.(bInfo);
    rawStrobeHud.update(sample, { ...opts, beatInfo: bInfo });
  }
};
const canvasCtrl = createMelographCanvasController(els.canvas, {
  windowSeconds: state.windowSeconds,
  toleranceCents: state.toleranceCents,
  onTakeSeek: (ratio) => {
    takeRecorder.seekToRatio(ratio);
  },
  onDegreeClick: (deg, meta = {}) => {
    handleCanvasDegreeClick(deg, meta);
  },
  onScrubSample: (sample) => {
    if (!canvasCtrl.isFrozen()) {
      updateStagePill("");
      return;
    }
    if (!sample) {
      updateStagePill("CONGELADO · Arraste sobre o gráfico para inspecionar");
      return;
    }
    const komaTxt = shouldShowKomas() ? ` · ${formatSignedNumber(sample.komasOff, 2)} H` : "";
    updateStagePill(`INSPEÇÃO · ${sample.label} (${sample.freqHz.toFixed(1)} Hz) · ${formatSignedNumber(sample.cents, 1)}¢${komaTxt}`);
  }
});

const takeRecorder = createTakeRecorder({
  onRecordingChange: (rec) => {
    els.btnTakeRec.classList.toggle("is-recording", rec);
    els.btnTakeRec.setAttribute("aria-pressed", String(rec));
    setButtonLabel(els.btnTakeRec, rec ? tMelo(state.lang, "btnStopTake") : tMelo(state.lang, "btnRecTake"));
    if (rec) {
      updateStagePill("GRAVANDO TAKE · Áudio + curva de pitch sincronizados");
    }
  },
  onTakeReady: (info) => {
    canvasCtrl.setFrozen(false);
    els.btnFreeze.classList.remove("is-active");
    els.btnFreeze.setAttribute("aria-pressed", "false");
    setButtonLabel(els.btnFreeze, tMelo(state.lang, "btnFreeze"));
    canvasCtrl.setTakeReview({
      samples: info.samples,
      startTs: info.startTs,
      endTs: info.endTs,
      playheadRatio: 0,
      loopA: null,
      loopB: null,
      loopEnabled: false
    });
    setActiveDockMode("take");
    els.takeReplayBar.hidden = false;
    window.setTimeout(() => canvasCtrl.resize(), 30);
    updateStagePill("TAKE PRONTO (" + formatMmSs(info.durationSec) + ") · Clique na curva para navegar ou marque A–B");
    showToast("Take gravado (" + info.samples.length + " amostras · " + formatMmSs(info.durationSec) + ").");
  },
  onPlayheadUpdate: (info) => {
    canvasCtrl.updateTakePlayhead(info.ratio);
    setButtonLabel(els.btnTakePlay, info.playing ? tMelo(state.lang, "btnPause") : tMelo(state.lang, "btnPlay"));
    els.btnTakePlay.classList.toggle("is-active", info.playing);
    els.btnTakePlay.setAttribute("aria-pressed", String(info.playing));
    const notePart = info.sample ? (" · " + info.sample.label + " (" + formatSignedNumber(info.sample.cents, 1) + "¢)") : "";
    els.takeTimeReadout.textContent = formatMmSs(info.currentSec) + " / " + formatMmSs(info.durationSec) + notePart;
    if (info.sample) {
      strobeHud.update(info.sample, { showKomas: shouldShowKomas(), strobeLockCents: 4 });
    }
  },
  onLoopChange: (info) => {
    canvasCtrl.updateTakeLoop(info.loopA, info.loopB, info.loopEnabled);
    els.btnLoopA.classList.toggle("is-active", info.loopA !== null);
    els.btnLoopB.classList.toggle("is-active", info.loopB !== null);
    els.btnLoopToggle.classList.toggle("is-active", info.loopEnabled);
    els.btnLoopToggle.setAttribute("aria-pressed", String(info.loopEnabled));
  },
  onError: (msg) => {
    showToast(msg, 2600);
  }
});

const callLock = createCallLockTrainer({
  toleranceCents: state.toleranceCents,
  holdDurationMs: 750,
  onTargetChange: (target, snap) => {
    canvasCtrl.setCallLockOverlay(target ? { degree: target, progress01: 0, blindMode: state.blindLockMode } : null);
    if (target && activeGrid) {
      const blindTag = state.blindLockMode ? " [CEGO]" : "";
      updateStagePill("CALL & LOCK" + blindTag + " (" + (snap.stepIndex + 1) + "/" + snap.totalSteps + ") · Alvo: " + target.label + " (" + target.degree + "º)");
      playDegreeReference(target, 700);
    }
  },
  onStepLocked: (target, snap) => {
    const rev = snap?.lastReveal;
    const errTxt = rev ? (" · média " + formatSignedNumber(rev.avgCents, 1) + "¢") : "";
    showToast("Grau cravado: " + target.label + " (" + target.degree + "º)" + errTxt);
  },
  onSessionComplete: (summary) => {
    savePracticeSnapshot({
      ts: Date.now(),
      entityId: state.entityId,
      temperamentId: state.temperamentId,
      sampleCount: summary.completedSteps,
      meanAbsCents: summary.meanAbsCents,
      inTunePct: 100,
      stdDevCents: null,
      source: "CALL_LOCK"
    });
    renderPracticeHistory();
    completeActiveLessonFromPractice(summary.meanAbsCents);
    canvasCtrl.setSayrStepProgress?.(-1);
    showPhraseVerdictCard(summary);
    els.btnCallLock.classList.remove("is-active");
    els.btnCallLock.setAttribute("aria-pressed", "false");
    canvasCtrl.setCallLockOverlay(null);
    updateStagePill("");
    showToast(`Call & Lock concluído! ${summary.completedSteps} graus · erro médio ±${summary.meanAbsCents}¢`);
  }
});

// =========================================================================
// UTILITÁRIOS
// =========================================================================
/**
 * @param {string} msg
 * @param {number} [durationMs=2400]
 */
/** @param {HTMLElement | null} el @param {string} text */
function setButtonLabel(el, text) {
  if (!el) return;
  const span = el.querySelector(".sayr-btn-text");
  if (span) span.textContent = text;
  else el.textContent = text;
}

function showToast(msg, durationMs = 2400) {
  window.clearTimeout(toastTimer);
  els.toast.textContent = msg;
  els.toast.hidden = false;
  toastTimer = window.setTimeout(() => {
    els.toast.hidden = true;
  }, durationMs);
}

/**
 * @param {string} text
 */
function updateStagePill(text) {
  if (!text) {
    els.stagePill.hidden = true;
    els.stagePill.textContent = "";
    return;
  }
  els.stagePill.textContent = text;
  els.stagePill.hidden = false;
}

function shouldShowKomas() {
  return state.temperamentId === "ottoman_53tet" || state.compareTemperamentId === "ottoman_53tet";
}

/**
 * @param {string} content
 * @param {string} mime
 * @param {string} filename
 */
function downloadTextFile(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Toca a frequência exata de um grau do temperamento ativo e suspende brevemente
 * o detector no modo MIC para não poluir o Melógrafo com o próprio som de referência.
 * @param {import("./core/tuningComparator.js").ComparativeDegree} deg
 * @param {number} [durationMs=950]
 */
function playDegreeReference(deg, durationMs = 950) {
  if (deg && Number.isFinite(deg.modQ)) canvasCtrl.exciteDegree?.(deg.modQ, 1.0);
  if (!activeGrid || !deg) return;
  const hz = degreeCentsToHz(activeGrid.rootQ, deg.primaryAbsCents, state.a4Hz, state.baseOctave);
  suspendPitchDetection(durationMs + 140);
  synth.playTargetFrequency(hz, durationMs);
}

/**
 * Preserva o centsMap tradicional bruto da entidade (especialmente em JINS/SCALE,
 * onde modalEngine.js já aplica o temperamento global sobre o retorno).
 */
function getStructureWithCanonicalCents() {
  const struct = getActiveStructure(/** @type {any} */ (state));
  if (state.mode === "JINS" && struct?.entity?.intervals_q && Array.isArray(struct.entity.cents_dev)) {
    /** @type {Record<number, number>} */
    const rawMap = {};
    struct.entity.intervals_q.forEach((intQ, idx) => {
      rawMap[intQ] = struct.entity.cents_dev[idx] || 0;
    });
    return { ...struct, centsMap: rawMap };
  }
  if (state.mode === "SCALE") {
    return { ...struct, centsMap: {} };
  }
  return struct;
}

// =========================================================================
// RECONSTRUÇÃO DA GRADE MODAL & UI
// =========================================================================
function getEntitiesForMode(mode) {
  if (mode === "JINS") return DB.ajnas || [];
  if (mode === "SCALE") return DB.scales || [];
  return DB.maqamat || [];
}

function populateEntitySelect() {
  const list = getEntitiesForMode(state.mode);
  els.selectEntity.replaceChildren();
  list.forEach((item) => {
    const opt = document.createElement("option");
    opt.value = item.id;
    opt.textContent = item.name_pt || item.name || item.id;
    els.selectEntity.appendChild(opt);
  });
  if (!list.some((x) => x.id === state.entityId) && list[0]) {
    state.entityId = list[0].id;
  }
  els.selectEntity.value = state.entityId;
  els.selectJinsFilter.hidden = state.mode !== "MAQAM";
}

function populateRootSelect() {
  els.selectRoot.replaceChildren();
  PITCH_CLASSES_24.forEach((pc, idx) => {
    const opt = document.createElement("option");
    opt.value = String(idx);
    opt.textContent = pc.arabic ? `${pc.flat} · ${pc.arabic}` : pc.flat;
    els.selectRoot.appendChild(opt);
  });
  els.selectRoot.value = String(state.rootQ);
}

function populateTemperamentSelects() {
  els.selectTemperament.replaceChildren();
  els.selectCompare.replaceChildren();

  const noneOpt = document.createElement("option");
  noneOpt.value = "";
  noneOpt.textContent = "Sem comparação";
  els.selectCompare.appendChild(noneOpt);

  TEMPERAMENT_PROFILES.forEach((p) => {
    const opt1 = document.createElement("option");
    opt1.value = p.id;
    opt1.textContent = p.namePt;
    els.selectTemperament.appendChild(opt1);

    const opt2 = document.createElement("option");
    opt2.value = p.id;
    opt2.textContent = `vs. ${p.namePt}`;
    els.selectCompare.appendChild(opt2);
  });

  els.selectTemperament.value = state.temperamentId;
  els.selectCompare.value = state.compareTemperamentId || "";
}

function syncDroneToGrid() {
  if (!activeGrid) return;
  const rootHz = degreeCentsToHz(activeGrid.rootQ, 0, state.a4Hz, state.baseOctave);
  const ghammazDeg = activeGrid.degrees.find((d) => d.jinsRole === "GHAMMAZ");
  const ghammazHz = degreeCentsToHz(activeGrid.rootQ, ghammazDeg?.primaryAbsCents || 700, state.a4Hz, state.baseOctave);
  synth.updateDroneFrequencies(rootHz, ghammazHz);
}

/** @type {ReturnType<typeof createCommandPalette> | null} */
let cmdPalette = null;
/** @type {ReturnType<typeof createGuideModalView> | null} */
let guideModal = null;

const OUD_VISUALIZER_URL = "https://thiago-rss.github.io/app-oud-visualizer/";
const SAYR_FRETLAB_URL = "https://thiago-rss.github.io/app-sayr-fretlab/";
const SAYR_MICROLAB_URL = "https://thiago-rss.github.io/app-sayr-microlab/";
const SAYR_IQA_URL = "https://thiago-rss.github.io/app-sayr-iqa/";
const SAYR_HUB_PORTAL_URL = "https://thiago-rss.github.io/sayr-audio-labs/";

const wakeLock = createWakeLockGuard((locked) => {
  els.wakeLockBadge.textContent = locked ? "Tela: Ativa" : "Tela: Auto";
});

function syncWakeLock() {
  wakeLock.setActive(isPitchListening() || synth.isDroneActive());
}

function updateContextTip() {
  els.contextTipText.textContent = getContextualTip(state.temperamentId, state.lang);
}

/** @param {"analysis" | "tuning" | "studio"} tabId */
function setActiveDrawerTab(tabId) {
  const pairs = [
    { id: "curriculum", btn: els.tabBtnCurriculum, panel: els.tabPanelCurriculum },
    { id: "analysis", btn: els.tabBtnAnalysis, panel: els.tabPanelAnalysis },
    { id: "tuning", btn: els.tabBtnTuning, panel: els.tabPanelTuning },
    { id: "studio", btn: els.tabBtnStudio, panel: els.tabPanelStudio }
  ];
  pairs.forEach((p) => {
    const active = p.id === tabId;
    p.btn.classList.toggle("is-active", active);
    p.btn.setAttribute("aria-selected", String(active));
    p.panel.hidden = !active;
  });
}

/** @param {"modal" | "tuning" | "input" | "theme" | "settings" | "stage" | null} which */
function openPopover(which) {
  if (which !== null) setDrawerOpen(false);
  const list = [
    { id: "modal", btn: els.btnModalPopover, pop: els.modalPopover },
    { id: "tuning", btn: els.btnTuningPopover, pop: els.tuningPopover },
    { id: "input", btn: els.btnInputPopover, pop: els.inputPopover },
    { id: "theme", btn: els.btnThemePopover, pop: els.themePopover },
    { id: "settings", btn: els.btnSettingsPopover, pop: els.settingsPopover },
    { id: "stage", btn: els.btnStagePopover, pop: els.stagePopover }
  ];
  list.forEach((item) => {
    if (!item.btn || !item.pop) return;
    const isOpen = item.id === which;
    item.pop.hidden = !isOpen;
    item.btn.setAttribute("aria-expanded", String(isOpen));
    item.btn.classList.toggle("is-active", isOpen);
  });
}

/** @param {"live" | "train" | "take"} modeId */
function setActiveDockMode(modeId) {
  const tabs = [
    { id: "live", btn: els.dockTabLive, panel: els.dockPanelLive },
    { id: "train", btn: els.dockTabTrain, panel: els.dockPanelTrain },
    { id: "take", btn: els.dockTabTake, panel: els.dockPanelTake }
  ];
  tabs.forEach((t) => {
    const on = t.id === modeId;
    t.btn.classList.toggle("is-active", on);
    t.btn.setAttribute("aria-selected", String(on));
    t.panel.hidden = !on;
  });
}

function setDrawerOpen(open) {
  const next = Boolean(open);
  state.drawerOpen = next;
  if (next) openPopover(null);
  const ws = document.getElementById("sayr-workspace") || document.querySelector(".sayr-workspace");
  if (ws) ws.classList.toggle("is-drawer-closed", !next);
  els.btnDrawerToggle.setAttribute("aria-expanded", String(next));
  els.btnDrawerToggle.classList.toggle("is-active", next);
  window.setTimeout(() => canvasCtrl.resize(), 40);
}

function updateCapsuleSummaries() {
  const entName = els.selectEntity.selectedOptions?.[0]?.textContent?.trim() || activeStruct?.name_pt || activeStruct?.name || state.entityId;
  const rootPc = PITCH_CLASSES_24[((state.rootQ % 24) + 24) % 24];
  els.modalPillSummary.textContent = entName + " · " + (rootPc?.flat || "C");
  const shortSys = (id) => {
    if (id === "ottoman_53tet") return "53-TET";
    if (id === "pythagorean_just") return "Zalzal";
    if (id === "custom_scl") return ".scl";
    return "24-TET";
  };
  const compTxt = state.compareTemperamentId ? (" vs " + shortSys(state.compareTemperamentId)) : "";
  els.tuningPillSummary.textContent = shortSys(state.temperamentId) + compTxt;
  const viewTxt = activeStageLens === "POLAR"
    ? "Polar 360°"
    : (els.selectViewMode.value === "MICRO_ZOOM" ? "Micro ±105¢" : (els.selectViewMode.value === "TWO_OCTAVES" ? "2 Oitavas" : "1 Oitava"));
  els.stagePillSummary.textContent = viewTxt + " · ±" + state.toleranceCents + "¢";
}

function setSettingsPopoverOpen(open) {
  openPopover(open ? "settings" : null);
}



function loadExperimentalSclPreset(presetId) {
  const preset = getExperimentalSclById(presetId);
  const parsed = saveCustomSclFromText(preset.sclText);
  if (!parsed) return;
  state.temperamentId = "custom_scl";
  state.compareTemperamentId = "arabic_24tet";
  els.selectTemperament.value = "custom_scl";
  els.selectCompare.value = "arabic_24tet";
  rebuildModalGrid();
  setDrawerOpen(true);
  setActiveDrawerTab("tuning");
  showToast("Escala experimental carregada: " + preset.namePt, 3000);
}

let zenMode = false;

function toggleZenMode(forceNext) {
  zenMode = typeof forceNext === "boolean" ? forceNext : !zenMode;
  els.appRoot.classList.toggle("is-zen", zenMode);
  els.btnZenMode.classList.toggle("is-active", zenMode);
  els.btnZenMode.setAttribute("aria-pressed", String(zenMode));
  setSettingsPopoverOpen(false);
  window.setTimeout(() => canvasCtrl.resize(), 40);
}

function playActiveScalePreview() {
  if (!activeGrid?.degrees?.length) return;
  const degs = activeGrid.degrees.slice(0, 9);
  const freqs = degs.map((d) => degreeCentsToHz(activeGrid.rootQ, d.primaryAbsCents, state.a4Hz, state.baseOctave));
  suspendPitchDetection(freqs.length * 410 + 300);
  synth.playScaleSequence(freqs, {
    stepMs: 380,
    onStep: (idx) => {
      const d = degs[idx];
      if (d) {
        canvasCtrl.setComparisonHighlight({ modQ: d.modQ, phase: "A", label: d.degree + "º " + d.label + " (" + Math.round(d.primaryAbsCents) + "¢)" });
      }
    },
    onDone: () => {
      canvasCtrl.setComparisonHighlight(null);
    }
  });
}

function populateEdoSelect() {
  els.selectEdoGen.replaceChildren();
  EDO_PRESETS.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = String(p.n);
    opt.textContent = p.label;
    els.selectEdoGen.appendChild(opt);
  });
}

function renderPracticeHistory() {
  const history = loadPracticeHistory();
  els.progressBarsWrap.replaceChildren();
  if (!history.length) {
    els.progressBarsWrap.hidden = true;
    els.progressMetaText.textContent = "Conclua um Call & Lock ou clique em Registrar para acompanhar sua evolução.";
    return;
  }
  els.progressBarsWrap.hidden = false;
  history.slice(-12).forEach((entry) => {
    const col = document.createElement("div");
    col.className = "sayr-prog-col";
    const bar = document.createElement("div");
    bar.className = "sayr-prog-bar" + (entry.inTunePct >= 75 ? " is-high" : "");
    const hPct = Math.max(12, Math.min(100, entry.inTunePct || Math.round(Math.max(15, 100 - entry.meanAbsCents * 4))));
    bar.style.height = hPct + "%";
    bar.title = entry.entityId + " · ±" + entry.meanAbsCents + "¢ · " + entry.inTunePct + "% cravado";
    col.appendChild(bar);
    els.progressBarsWrap.appendChild(col);
  });
  const last = history[history.length - 1];
  els.progressMetaText.textContent = history.length + " registro(s) · Último: ±" + last.meanAbsCents + "¢ (" + last.inTunePct + "% cravado)";
}

let curriculumProgress = loadCurriculumProgress();

/** @type {any[]} */
let __demoGhostSamples = [];

const phraseSim = createPhraseSimulator({
  playTone: (hz, durMs) => {
    suspendPitchDetection(durMs + 220);
    synth.playTargetFrequency(hz, durMs);
  },
  onStepStart: (seg) => {
    if (seg && Number.isInteger(seg.index)) {
      canvasCtrl.setSayrStepProgress?.(seg.index);
    }
    if (seg?.degree && Number.isFinite(seg.degree.modQ)) {
      canvasCtrl.exciteDegree?.(seg.degree.modQ, 0.95);
    }
  },
  onFrame: (sample) => {
    if (sample) __demoGhostSamples.push({ ts: sample.ts, continuousCentsFromRoot: sample.continuousCentsFromRoot });
    canvasCtrl.pushSample(sample);
    canvasCtrl.setAmbientEnergy?.(0.52);
    strobeHud.update(sample, { showKomas: state.temperamentId === "ottoman_53tet" || state.compareTemperamentId === "ottoman_53tet", strobeLockCents: 4 });
  },
  onStateChange: (playing) => {
    els.btnMissionDemo.classList.toggle("is-active", playing);
    els.btnMissionDemo.setAttribute("aria-pressed", String(playing));
    setButtonLabel(els.btnMissionDemo, playing ? "Parar Demo" : "Ouvir & Ver");
    els.btnDossierDemo.textContent = playing ? "Parar Demo" : "Ouvir & Ver";
    const statusEl = els.stageStatusReadout || document.getElementById("stage-status-readout");
    if (playing) {
      __demoGhostSamples = [];
      if (statusEl) {
        statusEl.textContent = "MODELO AO VIVO · Ouvir & Ver (" + getLessonById(curriculumProgress.activeLessonId).title + ")";
        statusEl.hidden = false;
      }
    } else {
      if (__demoGhostSamples.length >= 12) {
        const firstTs = __demoGhostSamples[0].ts;
        const lastTs = __demoGhostSamples[__demoGhostSamples.length - 1].ts;
        if (lastTs > firstTs + 200) {
          canvasCtrl.setReferenceTakeGhost?.({
            samples: __demoGhostSamples.slice(),
            startTs: firstTs,
            endTs: lastTs
          });
        }
      }
      canvasCtrl.setAmbientEnergy?.(0);
      canvasCtrl.setSayrStepProgress?.(-1);
      if (statusEl && statusEl.textContent.startsWith("MODELO AO VIVO")) {
        statusEl.hidden = true;
      }
    }
  }
});

function resolveEntityOptionValue(desiredId) {
  const opts = Array.from(els.selectEntity.options);
  const exact = opts.find((o) => o.value === desiredId);
  if (exact) return exact.value;
  const key = String(desiredId || "").replace(/^(maqam_|jins_|scale_)/, "");
  const fuzzy = opts.find((o) => o.value.includes(key));
  return fuzzy ? fuzzy.value : (opts[0]?.value || desiredId);
}

function renderCurriculumUI() {
  const lesson = getLessonById(curriculumProgress.activeLessonId);
  const stats = getCurriculumStats(curriculumProgress);
  const modInfo = CURRICULUM_MODULES.find((m) => m.id === lesson.moduleId) || CURRICULUM_MODULES[0];
  const rec = curriculumProgress.completed[lesson.id];
  const due = isLessonDueForReview(curriculumProgress, lesson.id);

  els.missionCodeBadge.textContent = String(lesson.index).padStart(2, "0") + "/" + stats.total;
  els.missionTitle.textContent = lesson.title;
  els.missionObjective.textContent = lesson.objective;

  els.curriculumProgressBadge.textContent = stats.completedCount + "/" + stats.total + (stats.dueCount ? (" · " + stats.dueCount + " revisar") : "");
  els.curriculumProgressFill.style.setProperty("--curr-pct", stats.pct + "%");

  els.dossierLessonKicker.textContent = modInfo.code + " · Lição " + String(lesson.index).padStart(2, "0");
  els.dossierStatusBadge.textContent = due ? "Revisar" : (rec ? ("Concluída · ±" + rec.bestMeanAbsCents + "¢") : "Ativa");
  els.dossierLessonTitle.textContent = lesson.title;
  els.dossierWhatHear.textContent = lesson.dossier.whatToHear;
  els.dossierCommonMistake.textContent = lesson.dossier.commonMistake;
  els.dossierMusicalWhy.textContent = lesson.dossier.musicalWhy;
  const bibParent = els.dossierMusicalWhy.parentElement;
  if (bibParent) {
    let bibBox = bibParent.querySelector(".sayr-biblio-box");
    if (!bibBox) {
      bibBox = document.createElement("div");
      bibBox.className = "sayr-biblio-box";
      bibParent.appendChild(bibBox);
    }
    const bibFrag = document.createDocumentFragment();
    const bibHead = document.createElement("strong");
    bibHead.className = "sayr-biblio-title";
    bibHead.textContent = getBibliographyHeading(state.lang);
    const bibUl = document.createElement("ul");
    bibUl.className = "sayr-biblio-list";
    const bibList = resolveBibliographyForLesson({
      studioId: "melograph",
      lessonId: lesson.id,
      moduleId: String(lesson.moduleId || ""),
      textHint: [lesson.title, lesson.objective, lesson.dossier.whatToHear, lesson.dossier.musicalWhy].join(" "),
      maxItems: 3
    });
    bibList.forEach((ref) => {
      const li = document.createElement("li");
      li.className = "sayr-biblio-item";
      li.textContent = formatCitationText(ref);
      bibUl.appendChild(li);
    });
    bibFrag.append(bibHead, bibUl);
    bibBox.replaceChildren(bibFrag);
  }

  els.curriculumTracksBar.replaceChildren();
  FOCUS_TRACKS.forEach((tr) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sayr-track-btn" + (curriculumProgress.activeTrack === tr.id ? " is-active" : "");
    b.dataset.trackId = tr.id;
    b.textContent = tr.label;
    b.addEventListener("click", () => {
      curriculumProgress.activeTrack = /** @type {any} */ (tr.id);
      saveCurriculumProgress(curriculumProgress);
      const list = getLessonsForTrack(curriculumProgress.activeTrack);
      if (list.length && !list.some((l) => l.id === curriculumProgress.activeLessonId)) {
        applyCurriculumLesson(list[0].id, { applyStage: true });
        return;
      }
      renderCurriculumUI();
    });
    els.curriculumTracksBar.appendChild(b);
  });

  const visibleLessons = getLessonsForTrack(curriculumProgress.activeTrack);
  els.curriculumLessonsList.replaceChildren();
  let lastMod = -1;
  visibleLessons.forEach((ls) => {
    if (ls.moduleId !== lastMod) {
      lastMod = ls.moduleId;
      const m = CURRICULUM_MODULES.find((x) => x.id === ls.moduleId);
      const hdr = document.createElement("div");
      hdr.className = "sayr-module-heading";
      hdr.textContent = m ? (m.code + " · " + m.title) : ("M" + ls.moduleId);
      els.curriculumLessonsList.appendChild(hdr);
    }
    const r = curriculumProgress.completed[ls.id];
    const isDue = isLessonDueForReview(curriculumProgress, ls.id);
    const row = document.createElement("button");
    row.type = "button";
    row.className = "sayr-lesson-row" + (ls.id === lesson.id ? " is-active" : "") + (r ? " is-done" : "");
    row.dataset.lessonId = ls.id;
    const num = document.createElement("span");
    num.className = "sayr-lesson-num";
    num.textContent = String(ls.index).padStart(2, "0");
    const ttl = document.createElement("span");
    ttl.textContent = ls.title;
    const tag = document.createElement("span");
    tag.className = "sayr-lesson-tag";
    tag.textContent = isDue ? "Revisar" : (r ? ("±" + r.bestMeanAbsCents + "¢") : "");
    row.append(num, ttl, tag);
    row.addEventListener("click", () => applyCurriculumLesson(ls.id, { applyStage: true }));
    els.curriculumLessonsList.appendChild(row);
  });
}

/** @param {string} lessonId @param {{ applyStage?: boolean, startPractice?: boolean }} [opts={}] */
function applyCurriculumLesson(lessonId, opts = {}) {
  phraseSim.stop();
  const lesson = getLessonById(lessonId);
  curriculumProgress.activeLessonId = lesson.id;
  saveCurriculumProgress(curriculumProgress);

  if (opts.applyStage !== false) {
    const cfg = lesson.config;
    if (cfg.customSclText) {
      saveCustomSclFromText(cfg.customSclText);
    }
    state.mode = cfg.mode;
    els.selectMode.value = cfg.mode;
    populateEntitySelect();
    const resolvedId = resolveEntityOptionValue(cfg.entityId);
    state.entityId = resolvedId;
    els.selectEntity.value = resolvedId;
    state.rootQ = cfg.rootQ;
    els.selectRoot.value = String(cfg.rootQ);
    state.temperamentId = cfg.temperamentId;
    els.selectTemperament.value = cfg.temperamentId;
    state.compareTemperamentId = cfg.compareTemperamentId;
    els.selectCompare.value = cfg.compareTemperamentId;
    state.toleranceCents = cfg.toleranceCents;
    els.selectTolerance.value = String(cfg.toleranceCents);
    canvasCtrl.setToleranceCents(cfg.toleranceCents);
    els.selectViewMode.value = cfg.viewMode;
    canvasCtrl.setViewMode(cfg.viewMode);
    els.selectCallMode.value = cfg.callMode;
    rebuildModalGrid();
    canvasCtrl.clear();
    showToast("Lição " + String(lesson.index).padStart(2, "0") + ": " + lesson.title, 2000);
  }
  renderCurriculumUI();

  if (opts.startPractice) {
    setActiveDockMode("train");
    if (lesson.config.droneOn && els.btnDrone.getAttribute("aria-pressed") !== "true") {
      els.btnDrone.click();
    }
    if (els.btnCallLock.getAttribute("aria-pressed") !== "true") {
      els.btnCallLock.click();
    }
  }
}

function toggleLessonDemo() {
  if (phraseSim.isPlaying()) {
    phraseSim.stop();
    return;
  }
  const lesson = getLessonById(curriculumProgress.activeLessonId);
  if (canvasCtrl.isFrozen()) {
    canvasCtrl.setFrozen(false);
    els.btnFreeze.classList.remove("is-active");
  }
  canvasCtrl.clear();
  phraseSim.start({
    steps: lesson.demoSteps,
    grid: activeGrid,
    a4Hz: state.a4Hz,
    baseOctave: state.baseOctave,
    toleranceCents: state.toleranceCents
  });
}

function stepCurriculumLesson(delta) {
  const list = getLessonsForTrack(curriculumProgress.activeTrack);
  if (!list.length) return;
  const curIdx = Math.max(0, list.findIndex((l) => l.id === curriculumProgress.activeLessonId));
  const nextIdx = (curIdx + delta + list.length) % list.length;
  applyCurriculumLesson(list[nextIdx].id, { applyStage: true });
}

function completeActiveLessonFromPractice(meanAbsCents) {
  const lesson = getLessonById(curriculumProgress.activeLessonId);
  curriculumProgress = recordLessonResult(curriculumProgress, lesson.id, Number(meanAbsCents) || 0);
  renderCurriculumUI();
}

const dyadSynth = createDyadSynth();
let intervalInspectorMode = false;
/** @type {any | null} */
let intervalAnchorDeg = null;

function handleCanvasDegreeClick(deg, meta = {}) {
  if (!deg) return;
  const useDyad = intervalInspectorMode || Boolean(meta.shiftKey);
  if (!useDyad) {
    intervalAnchorDeg = deg;
    playDegreeReference(deg, 880);
    showToast(deg.degree + "º " + deg.label + " · " + deg.primaryModCents.toFixed(1) + "¢", 1500);
    return;
  }
  if (!intervalAnchorDeg || intervalAnchorDeg.modQ === deg.modQ) {
    intervalAnchorDeg = deg;
    playDegreeReference(deg, 760);
    showToast("Base do intervalo: " + deg.label + " · clique no 2º grau para ouvir o bicorde", 2200);
    return;
  }
  const pair = analyzeIntervalPair(intervalAnchorDeg, deg, activeGrid.rootQ, state.a4Hz, state.baseOctave);
  if (!pair) return;
  canvasCtrl.exciteDegree?.(pair.lowDeg.modQ, 1.0);
  canvasCtrl.exciteDegree?.(pair.highDeg.modQ, 1.0);
  canvasCtrl.setIntervalPairHighlight?.(pair);
  window.setTimeout(() => canvasCtrl.setIntervalPairHighlight?.(null), 3200);
  suspendPitchDetection(1700);
  dyadSynth.playDyad(pair.freqA, pair.freqB, 1550);
  const beatTxt = pair.consonance === "PURE" ? "PURO" : ("batimento " + pair.beatHz.toFixed(1) + " Hz");
  const msg = pair.lowDeg.label + " + " + pair.highDeg.label + " · " + pair.deltaCents + "¢ · " + pair.ratioLabel + " (" + pair.ratioName + ") · " + beatTxt;
  const statusEl = els.stageStatusReadout || document.getElementById("stage-status-readout");
  if (statusEl) {
    statusEl.textContent = "INTERVALO · " + msg;
    statusEl.hidden = false;
  }
  showToast(msg, 3400);
  intervalAnchorDeg = deg;
}

function showPhraseVerdictCard(summary = {}) {
  const lesson = getLessonById(curriculumProgress.activeLessonId);
  const v = buildPhraseVerdict(summary, sessionSamples, activeGrid, lesson);
  els.verdictGrade.textContent = v.grade;
  els.verdictHeadline.textContent = v.headline;
  els.verdictMetrics.textContent = "Média ±" + v.meanAbsCents + "¢ · viés " + (v.biasCents >= 0 ? "+" : "") + v.biasCents + "¢ · σ " + v.stdDevCents + "¢";
  els.verdictAdvice.textContent = v.advice;
  if (v.dialectNote) {
    els.verdictDialect.textContent = v.dialectNote;
    els.verdictDialect.hidden = false;
  } else {
    els.verdictDialect.hidden = true;
  }
  els.verdictCard.hidden = false;
}

/** @type {"FLOW" | "POLAR" | "MICRO"} */
let activeStageLens = "FLOW";

/** @param {"FLOW" | "POLAR" | "MICRO"} lensId @param {{ announce?: boolean }} [opts={}] */
function setStageLens(lensId, opts = {}) {
  if (lensId !== "FLOW" && lensId !== "POLAR" && lensId !== "MICRO") return;
  activeStageLens = lensId;
  const items = [
    { id: "FLOW", btn: els.lensBtnFlow },
    { id: "POLAR", btn: els.lensBtnPolar },
    { id: "MICRO", btn: els.lensBtnMicro }
  ];
  items.forEach((it) => {
    const on = it.id === lensId;
    it.btn.classList.toggle("is-active", on);
    it.btn.setAttribute("aria-selected", String(on));
  });
  canvasCtrl.setLensMode?.(lensId);
  if (lensId === "MICRO") {
    els.selectViewMode.value = "MICRO_ZOOM";
  } else if (lensId === "FLOW" && els.selectViewMode.value === "MICRO_ZOOM") {
    els.selectViewMode.value = "OCTAVE_AUTO";
  }
  updateCapsuleSummaries();
  if (opts.announce) {
    const names = { FLOW: "Visão Linear de Entonação", POLAR: "Visão Polar Microtonal 360°", MICRO: "Visão Microscópio (±105¢ · Ataque & Vibrato)" };
    showToast(names[lensId], 1700);
  }
}

function cycleStageLens() {
  const order = /** @type {const} */ (["FLOW", "POLAR", "MICRO"]);
  const next = order[(order.indexOf(activeStageLens) + 1) % order.length];
  setStageLens(next, { announce: true });
}

function handleGuideAction(actionId) {
  if (actionId.startsWith("scl:")) {
    loadExperimentalSclPreset(actionId.slice(4));
  } else if (actionId.startsWith("preset:")) {
    applyRegionalPreset(actionId.slice(7));
    setActiveDrawerTab("tuning");
  } else if (actionId.startsWith("view:")) {
    els.selectViewMode.value = actionId.slice(5);
    els.selectViewMode.dispatchEvent(new Event("change"));
  } else if (actionId.startsWith("call:")) {
    setActiveDockMode("train");
    els.selectCallMode.value = actionId.slice(5);
    els.selectCallMode.dispatchEvent(new Event("change"));
    if (!callLock.isActive()) els.btnCallLock.click();
  } else if (actionId === "action:drone") {
    els.btnDrone.click();
  } else if (actionId === "action:ab") {
    els.btnAbCompare.click();
  } else if (actionId === "action:blind") {
    if (!state.blindLockMode) els.btnBlindLock.click();
  } else if (actionId.startsWith("tab:")) {
    setActiveDrawerTab(/** @type {any} */ (actionId.slice(4)));
  }
}

function populateThemeAndLangSelects() {
  els.selectTheme.replaceChildren();
  const grpDark = document.createElement("optgroup");
  grpDark.label = "Escuros (8)";
  const grpLight = document.createElement("optgroup");
  grpLight.label = "Claros (8)";
  els.themeSwatchGrid.replaceChildren();

  if (els.themeShapeBar) {
    els.themeShapeBar.replaceChildren();
    ARCHITECTURES.forEach((arch) => {
      const sb = document.createElement("button");
      sb.type = "button";
      sb.className = "sayr-shape-btn";
      sb.dataset.selectShape = arch.id;
      sb.textContent = state.lang === "en" ? arch.labelEn : arch.labelPt;
      sb.setAttribute("aria-pressed", "false");
      sb.addEventListener("click", () => {
        saveShapeOverride(arch.id);
        applyTheme(state.themeId, arch.id);
      });
      els.themeShapeBar.appendChild(sb);
    });
  }

  const appendSectionLabel = (text) => {
    const lbl = document.createElement("div");
    lbl.className = "sayr-gallery-section-label";
    lbl.textContent = text;
    els.themeSwatchGrid.appendChild(lbl);
  };

  const appendThemeCard = (th) => {
    const opt = document.createElement("option");
    opt.value = th.id;
    opt.textContent = th.name;
    if (th.scheme === "dark") grpDark.appendChild(opt);
    else grpLight.appendChild(opt);

    const sw = document.createElement("button");
    sw.type = "button";
    sw.className = "sayr-swatch-btn sayr-theme-card";
    sw.dataset.themeId = th.id;
    sw.dataset.scheme = th.scheme;
    sw.dataset.shape = th.shape;
    sw.title = th.name + " — " + th.subtitlePt;
    sw.setAttribute("aria-label", th.name + " (" + th.subtitlePt + ")");
    sw.style.setProperty("--sw-bg", th.bgPrimary);
    sw.style.setProperty("--sw-panel", th.bgElevated || th.bgPanel);
    sw.style.setProperty("--sw-ink", th.textPrimary);
    sw.style.setProperty("--sw-muted", th.textMuted);
    sw.style.setProperty("--sw-accent", th.accentGold);

    const emblem = document.createElement("span");
    emblem.className = "sayr-theme-emblem";
    emblem.appendChild(buildMiniMotifSvg(th.motifId));

    const info = document.createElement("span");
    info.className = "sayr-theme-card-info";
    const nm = document.createElement("strong");
    nm.textContent = th.name;
    const sub = document.createElement("small");
    sub.textContent = state.lang === "en" ? th.subtitleEn : th.subtitlePt;

    const dots = document.createElement("span");
    dots.className = "sayr-theme-swatches";
    [th.bgPrimary, th.bgElevated || th.bgPanel, th.accentGold, th.accentCompare || th.accentMicro].forEach((hex) => {
      const dot = document.createElement("span");
      dot.className = "sayr-theme-dot";
      dot.style.backgroundColor = hex;
      dots.appendChild(dot);
    });

    info.append(nm, sub, dots);
    sw.append(emblem, info);
    sw.addEventListener("click", () => {
      saveShapeOverride(null);
      applyTheme(th.id, null);
    });
    els.themeSwatchGrid.appendChild(sw);
  };

  appendSectionLabel(state.lang === "en" ? "Dark Atmospheres (8)" : "Temas Escuros (8)");
  SAYR_THEMES.filter((th) => th.scheme === "dark").forEach(appendThemeCard);
  appendSectionLabel(state.lang === "en" ? "Light Atmospheres (8)" : "Temas Claros (8)");
  SAYR_THEMES.filter((th) => th.scheme === "light").forEach(appendThemeCard);
  els.selectTheme.append(grpDark, grpLight);
  els.selectTheme.value = state.themeId;

  els.selectLang.replaceChildren();
  SUPPORTED_LANGS.forEach((lg) => {
    const opt = document.createElement("option");
    opt.value = lg.id;
    opt.textContent = lg.label;
    els.selectLang.appendChild(opt);
  });
  els.selectLang.value = state.lang;
  if (els.langPillsRow) {
    els.langPillsRow.querySelectorAll("[data-set-lang]").forEach((btn) => {
      const active = btn.getAttribute("data-set-lang") === state.lang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }
}

function applyTheme(themeId, shapeOverride = undefined) {
  const resolvedOverride = shapeOverride === undefined ? loadSavedShapeOverride() : shapeOverride;
  const applied = applyThemeToDocument(themeId, resolvedOverride);
  state.themeId = applied.id;
  els.selectTheme.value = applied.id;
  if (els.brandMedallion && els.brandMedallion.dataset.renderedMotif !== applied.motifId) {
    els.brandMedallion.replaceChildren(buildBrandMedallionSvg(applied.motifId));
    els.brandMedallion.dataset.renderedMotif = applied.motifId;
  }
  els.themeSwatchGrid.querySelectorAll(".sayr-swatch-btn").forEach((b) => {
    b.classList.toggle("is-active", b.getAttribute("data-theme-id") === applied.id);
  });
  if (els.themeShapeBar) {
    const activeArch = toCanonicalArchId(document.documentElement.dataset.shape);
    els.themeShapeBar.querySelectorAll("[data-select-shape]").forEach((b) => {
      const isAct = b.getAttribute("data-select-shape") === activeArch;
      b.classList.toggle("is-active", isAct);
      b.setAttribute("aria-pressed", isAct ? "true" : "false");
    });
  }
  canvasCtrl.refreshTheme();
}

// === SAYR MELO MENU 6-LANG I18N (Lote 2) ===
const MELO_MENU_COPY = {
  pt: { head: "MENU & PREFERÊNCIAS", lang: "Idioma", view: "Visual & Sessão", studio: "Estúdio & Ajuda", zen: "Modo Imersivo (Zen)", guide: "Guia", shortcuts: "Atalhos (?)", diag: "Diagnóstico", colorblind: "Modo Daltonismo", teacher: "Modo Professor (.sayrpack)", rearm: "Reativar Áudio", rearmToast: "Motor de áudio reativado (Panic Stop aplicado)." },
  en: { head: "MENU & PREFERENCES", lang: "Language", view: "View & Session", studio: "Studio & Help", zen: "Immersive Mode (Zen)", guide: "Guide", shortcuts: "Shortcuts (?)", diag: "Diagnostics", colorblind: "Colorblind Mode", teacher: "Teacher Mode (.sayrpack)", rearm: "Reset Audio", rearmToast: "Audio engine reset (Panic Stop applied)." },
  es: { head: "MENÚ Y PREFERENCIAS", lang: "Idioma", view: "Vista y Sesión", studio: "Estudio y Ayuda", zen: "Modo Inmersivo (Zen)", guide: "Guía", shortcuts: "Atajos (?)", diag: "Diagnóstico", colorblind: "Modo Daltonismo", teacher: "Modo Profesor (.sayrpack)", rearm: "Reiniciar Audio", rearmToast: "Motor de audio reiniciado (Panic Stop aplicado)." },
  fr: { head: "MENU ET PRÉFÉRENCES", lang: "Langue", view: "Vue et Session", studio: "Studio et Aide", zen: "Mode Immersif (Zen)", guide: "Guide", shortcuts: "Raccourcis (?)", diag: "Diagnostic", colorblind: "Mode Daltonisme", teacher: "Mode Professeur (.sayrpack)", rearm: "Réarmer Audio", rearmToast: "Moteur audio réinitialisé (Panic Stop appliqué)." },
  ar: { head: "القائمة والتفضيلات", lang: "اللغة", view: "العرض والجلسة", studio: "الاستوديو والمساعدة", zen: "الوضع الغامر (Zen)", guide: "الدليل", shortcuts: "الاختصارات (?)", diag: "التشخيص", colorblind: "وضع عمى الألوان", teacher: "وضع المعلم (.sayrpack)", rearm: "إعادة تفعيل الصوت", rearmToast: "تمت إعادة تفعيل محرك الصوت." },
  tr: { head: "MENÜ VE TERCİHLER", lang: "Dil", view: "Görünüm ve Oturum", studio: "Stüdyo ve Yardım", zen: "Odak Modu (Zen)", guide: "Rehber", shortcuts: "Kısayollar (?)", diag: "Tanılama", colorblind: "Renk Körlüğü Modu", teacher: "Öğretmen Modu (.sayrpack)", rearm: "Sesi Sıfırla", rearmToast: "Ses motoru sıfırlandı (Panic Stop)." }
};
function syncMeloSettingsMenuI18n(lang) {
  const c = MELO_MENU_COPY[lang] || MELO_MENU_COPY.pt;
  const pop = els.settingsPopover;
  if (!pop) return;
  const ey = pop.querySelector(".sayr-eyebrow");
  if (ey) ey.textContent = c.head;
  const labels = pop.querySelectorAll(".sayr-menu-label");
  if (labels[0]) labels[0].textContent = c.lang;
  if (labels[1]) labels[1].textContent = c.view;
  if (labels[2]) labels[2].textContent = c.studio;
  const zenSpan = pop.querySelector("#btn-menu-zen .sayr-btn-text");
  if (zenSpan) zenSpan.textContent = c.zen;
  const cbSpan = pop.querySelector("#btn-menu-colorblind .sayr-btn-text");
  if (cbSpan && c.colorblind) cbSpan.textContent = c.colorblind;
  const teachSpan = pop.querySelector("#btn-menu-teacher .sayr-btn-text");
  if (teachSpan && c.teacher) teachSpan.textContent = c.teacher;
  const map = [
    ["#btn-menu-guide span", c.guide],
    ["#btn-menu-shortcuts span", c.shortcuts],
    ["#btn-menu-diagnostics span", c.diag],
    ["#btn-menu-rearm-audio span", c.rearm]
  ];
  for (const [sel, txt] of map) {
    const node = pop.querySelector(sel);
    if (node) node.textContent = txt;
  }
}

function applyLanguage(lang) {
  state.lang = applyLangToDocument(lang);
  els.selectLang.value = state.lang;
  if (els.langPillsRow) {
    els.langPillsRow.querySelectorAll("[data-set-lang]").forEach((btn) => {
      const active = btn.getAttribute("data-set-lang") === state.lang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }
  els.btnMicLabel.textContent = isPitchListening() ? tMelo(state.lang, "btnStop") : tMelo(state.lang, "btnListen");
  setButtonLabel(els.btnDrone, tMelo(state.lang, "btnDrone"));
  setButtonLabel(els.btnFreeze, canvasCtrl.isFrozen() ? tMelo(state.lang, "btnResume") : tMelo(state.lang, "btnFreeze"));
  setButtonLabel(els.btnGhost, tMelo(state.lang, "btnGhost"));
  setButtonLabel(els.btnCallLock, tMelo(state.lang, "btnCallLock"));
  setButtonLabel(els.btnBlindLock, tMelo(state.lang, "btnBlind"));
  setButtonLabel(els.btnPlayTarget, tMelo(state.lang, "btnPlayTarget"));
  setButtonLabel(els.btnAbCompare, tMelo(state.lang, "btnAbCompare"));
  setButtonLabel(els.btnHistogram, tMelo(state.lang, "btnHistogram"));
  setButtonLabel(els.btnClear, tMelo(state.lang, "btnClear"));
  setButtonLabel(els.btnTakeRec, takeRecorder.isRecording() ? tMelo(state.lang, "btnStopTake") : tMelo(state.lang, "btnRecTake"));
  updateCapsuleSummaries();
  setButtonLabel(els.btnApplyPreset, tMelo(state.lang, "btnApply"));
  setButtonLabel(els.btnResetOffsets, tMelo(state.lang, "btnReset"));
  setButtonLabel(els.btnExportScl, tMelo(state.lang, "btnExportScl"));
  updateContextTip();
  guideModal?.refresh();
  syncMeloSettingsMenuI18n(state.lang);
}

function getSharePayloadState() {
  return {
    ...state,
    arch: toCanonicalArchId(typeof document !== "undefined" ? document.documentElement.dataset.shape : "fluid")
  };
}

function copyShareableLink() {
  const hash = encodeSessionHash(getSharePayloadState());
  els.btnShareLink.dataset.lastHash = hash;
  const fullUrl = window.location.origin + window.location.pathname + hash;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    navigator.clipboard.writeText(fullUrl).catch(() => {});
  }
  showToast(tMelo(state.lang, "linkCopied"), 2600);
  return fullUrl;
}

function restoreFromLocationHash() {
  if (window.location.hash && !guardDeepLinkHash(window.location.hash).ok) {
    try { window.history?.replaceState?.(null, "", window.location.pathname + window.location.search); } catch {}
    return false;
  }
  const decoded = decodeSessionHash(window.location.hash);
  if (!decoded) return false;
  state.mode = decoded.mode;
  if (decoded.entityId) {
    const list = state.mode === "JINS" ? (DB.ajnas || []) : (state.mode === "SCALE" ? (DB.scales || []) : (DB.maqamat || []));
    const bare = decoded.entityId.replace(/^(maqam_|jins_|scale_)/, "");
    const found = list.find((x) => x.id === decoded.entityId || x.id === bare || x.id === "maqam_" + bare);
    state.entityId = found ? found.id : decoded.entityId;
  }
  if (decoded.rootQ !== null) state.rootQ = decoded.rootQ;
  state.jinsFilter = decoded.jinsFilter;
  if (decoded.temperamentId) state.temperamentId = decoded.temperamentId;
  if (decoded.compareTemperamentId !== undefined) state.compareTemperamentId = decoded.compareTemperamentId;
  if (decoded.a4Hz !== null) state.a4Hz = setPitchReferenceA4Hz(decoded.a4Hz);
  if (decoded.instrumentProfileId) state.instrumentProfileId = decoded.instrumentProfileId;
  if (decoded.toleranceCents !== null) state.toleranceCents = decoded.toleranceCents;
  if (decoded.themeId) state.themeId = decoded.themeId;
  if (decoded.arch) saveShapeOverride(decoded.arch);
  if (decoded.lang) state.lang = decoded.lang;
  try {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  } catch {}
  return true;
}

function buildPaletteCommands() {
  /** @type {Array<{ id: string, group: string, label: string, keywords?: string, run: () => void }>} */
  const cmds = [
    { id: "act-guide", group: "Guia", label: "Abrir Guia Didático & Escalas Experimentais", keywords: "guia manual blues experimental scl", run: () => guideModal?.open() },
    { id: "act-mic", group: "Áudio", label: "Iniciar / Parar Microfone (YIN)", keywords: "mic listen audio", run: () => toggleMicListening() },
    { id: "act-drone", group: "Áudio", label: "Alternar Drone na Tônica", keywords: "drone qarar", run: () => els.btnDrone.click() },
    { id: "act-rec", group: "Take Lab", label: "Gravar / Parar Take Sincronizado", keywords: "record take loop", run: () => els.btnTakeRec.click() },
    { id: "act-ab", group: "Comparador", label: "Ouvir Comparação Auditiva A/B", keywords: "compare 24-tet 53-tet zalzal", run: () => els.btnAbCompare.click() },
    { id: "act-lock", group: "Treino", label: "Iniciar / Parar Call & Lock", keywords: "call lock qafla", run: () => els.btnCallLock.click() },
    { id: "act-blind", group: "Treino", label: "Alternar Modo Cego (Blind Lock)", keywords: "blind cego", run: () => els.btnBlindLock.click() },
    { id: "act-share", group: "Hub", label: "Copiar Link Compartilhável (#s=...)", keywords: "share url link", run: () => copyShareableLink() },
    { id: "act-hub-oud", group: "Hub", label: "Abrir no Oud Visualizer (com Tema & Maqam)", keywords: "oud hub studio", run: () => els.btnOpenOud.click() },
    { id: "act-hub-fretlab", group: "Hub", label: "Abrir no Sayr FretLab (com Tema & Escala)", keywords: "fretlab guitar hub studio", run: () => els.btnOpenFretlab?.click() },
      { id: "act-hub-microlab", group: "Hub", label: "Abrir no Sayr MicroLab (com Tema & Sistema)", keywords: "microlab piano keyboard temperament hub studio", run: () => els.btnOpenMicrolab?.click() },
    { id: "act-hub-portal", group: "Hub", label: "Abrir Portal Sayr Audio Labs Hub", keywords: "portal hub sayr", run: () => els.btnOpenHub?.click() },
    { id: "act-zoom", group: "Palco", label: "Ativar Zoom Microscópico ±115¢", keywords: "zoom micro", run: () => { els.selectViewMode.value = "MICRO_ZOOM"; els.selectViewMode.dispatchEvent(new Event("change")); } }
  ];
  (DB.maqamat || []).forEach((m) => {
    cmds.push({
      id: "maqam-" + m.id,
      group: "Maqam",
      label: m.name_pt || m.name || m.id,
      keywords: "maqam " + m.id,
      run: () => {
        state.mode = "MAQAM";
        els.selectMode.value = "MAQAM";
        state.entityId = m.id;
        populateEntitySelect();
        rebuildModalGrid();
      }
    });
  });
  TEMPERAMENT_PROFILES.forEach((p) => {
    cmds.push({
      id: "temp-" + p.id,
      group: "Afinação",
      label: p.namePt,
      keywords: "tuning 24-tet 53-tet zalzal scl " + p.id,
      run: () => {
        els.selectTemperament.value = p.id;
        els.selectTemperament.dispatchEvent(new Event("change"));
      }
    });
  });
  REGIONAL_PRESETS.forEach((p) => {
    cmds.push({
      id: "reg-" + p.id,
      group: "Escola",
      label: p.namePt,
      keywords: "escola preset " + p.id,
      run: () => applyRegionalPreset(p.id)
    });
  });
  SAYR_THEMES.forEach((th) => {
    cmds.push({
      id: "th-" + th.id,
      group: "Tema",
      label: (th.scheme === "dark" ? "Escuro · " : "Claro · ") + th.name,
      keywords: "theme tema " + th.scheme + " " + th.id,
      run: () => {
        saveShapeOverride(null);
        applyTheme(th.id, null);
      }
    });
  });
  ARCHITECTURES.forEach((arch) => {
    cmds.push({
      id: "arch-" + arch.id,
      group: "Arquitetura",
      label: "Forma · " + arch.labelPt,
      keywords: "shape forma arquitetura " + arch.id + " " + arch.labelPt + " " + arch.labelEn,
      run: () => {
        saveShapeOverride(arch.id);
        applyTheme(state.themeId, arch.id);
      }
    });
  });
  SUPPORTED_LANGS.forEach((lg) => {
    cmds.push({
      id: "lg-" + lg.id,
      group: "Idioma",
      label: lg.label,
      keywords: "lang language idioma rtl " + lg.id,
      run: () => applyLanguage(lg.id)
    });
  });
  return cmds;
}

function populateRegionalPresets() {
  els.selectRegionalPreset.replaceChildren();
  REGIONAL_PRESETS.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.namePt;
    els.selectRegionalPreset.appendChild(opt);
  });
}

function applyRegionalPreset(presetId) {
  if (!activeGrid) return;
  const preset = getRegionalPresetById(presetId);
  state.temperamentId = preset.temperamentId;
  state.compareTemperamentId = preset.compareTemperamentId;
  els.selectTemperament.value = state.temperamentId;
  els.selectCompare.value = state.compareTemperamentId || "";
  resetDegreeOffsetsForEntity(activeGrid.entityId);
  Object.entries(preset.offsetsByModQ).forEach(([modQ, delta]) => {
    setDegreeOffsetForEntity(activeGrid.entityId, Number(modQ), Number(delta));
  });
  rebuildModalGrid();
  showToast("Escola aplicada: " + preset.namePt + " — " + preset.descPt, 3000);
}

/** @param {any} deg */
function triggerAbComparisonForDegree(deg) {
  if (!activeGrid || !deg) return;
  const rootHz = degreeCentsToHz(activeGrid.rootQ, 0, state.a4Hz, state.baseOctave);
  const hzA = degreeCentsToHz(activeGrid.rootQ, deg.primaryModCents, state.a4Hz, state.baseOctave);
  const compareCents = deg.compareModCents !== null
    ? deg.compareModCents
    : (deg.modQ * 50);
  const hzB = degreeCentsToHz(activeGrid.rootQ, compareCents, state.a4Hz, state.baseOctave);
  const nameA = activeGrid.primaryProfile?.namePt?.split(" ")[0] || "A";
  const nameB = activeGrid.compareProfile?.namePt?.split(" ")[0] || "24-TET";
  const labelA = nameA + " (" + deg.primaryModCents.toFixed(0) + "¢)";
  const labelB = nameB + " (" + compareCents.toFixed(0) + "¢)";
  suspendPitchDetection(3600);
  synth.playComparisonSequence(rootHz, hzA, hzB, (phase) => {
    if (phase === "A") {
      canvasCtrl.setComparisonHighlight({ modQ: deg.modQ, phase: "A", label: labelA });
      updateStagePill("COMPARADOR A/B · Ouvindo A: " + deg.label + " em " + labelA);
    } else if (phase === "B") {
      canvasCtrl.setComparisonHighlight({ modQ: deg.modQ, phase: "B", label: labelB });
      updateStagePill("COMPARADOR A/B · Ouvindo B: " + deg.label + " em " + labelB);
    } else {
      canvasCtrl.setComparisonHighlight(null);
      if (!callLock.isActive() && !canvasCtrl.isFrozen() && !takeRecorder.isReviewing()) updateStagePill("");
    }
  });
}

function renderComparisonTable() {
  els.comparisonTableBody.replaceChildren();
  if (!activeStruct || !activeGrid) return;
  const rows = buildSystemComparisonTable(activeStruct, PITCH_CLASSES_24, state.a4Hz, state.baseOctave);
  rows.forEach((row) => {
    const tr = document.createElement("tr");
    if (row.micro) tr.className = "is-micro";
    const tdDeg = document.createElement("td");
    tdDeg.textContent = row.degree + "º " + row.label;
    const td24 = document.createElement("td");
    td24.textContent = Math.round(row.cents24) + "¢";
    const td53 = document.createElement("td");
    td53.textContent = Math.round(row.cents53) + "¢ (" + Math.round(row.komas53) + "H)";
    const tdZal = document.createElement("td");
    tdZal.textContent = Math.round(row.centsZalzal) + "¢";
    const tdAct = document.createElement("td");
    if (row.modQ > 0) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sayr-btn sayr-comp-ab-btn";
      btn.textContent = "A/B";
      btn.title = "Comparar auditivamente " + row.label + " entre os sistemas ativos";
      btn.addEventListener("click", () => {
        const deg = activeGrid?.degrees.find((d) => d.modQ === row.modQ);
        if (deg) triggerAbComparisonForDegree(deg);
      });
      tdAct.appendChild(btn);
    } else {
      tdAct.textContent = "—";
    }
    tr.append(tdDeg, td24, td53, tdZal, tdAct);
    els.comparisonTableBody.appendChild(tr);
  });
}

function renderCalibrationControls() {
  els.calibDegreesList.replaceChildren();
  if (!activeGrid) return;

  activeGrid.degrees.forEach((deg) => {
    if (deg.offsetQ === 0 || deg.offsetQ === 24) return;

    const row = document.createElement("div");
    row.className = "sayr-calib-row";

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = `sayr-btn sayr-calib-note-btn${deg.micro ? " is-micro" : ""}`;
    playBtn.textContent = `${deg.degree}º ${deg.label}`;
    playBtn.title = `Ouvir ${deg.label} (${deg.primaryAbsCents.toFixed(1)}¢)`;
    playBtn.addEventListener("click", () => playDegreeReference(deg, 950));

    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "-35";
    slider.max = "35";
    slider.step = "1";
    slider.value = String(Math.round(deg.userOffsetCents));
    slider.setAttribute("aria-label", `Ajuste fino ${deg.label} em cents`);

    const valEl = document.createElement("span");
    valEl.className = "sayr-calib-val";
    valEl.dir = "ltr";
    valEl.textContent = `${formatSignedNumber(deg.userOffsetCents, 0)}¢`;

    slider.addEventListener("input", () => {
      const nextOffset = Number(slider.value) || 0;
      valEl.textContent = `${formatSignedNumber(nextOffset, 0)}¢`;
      setDegreeOffsetForEntity(activeGrid.entityId, deg.modQ, nextOffset);
      rebuildModalGrid({ skipCalibrationRerender: true });
    });

    row.append(playBtn, slider, valEl);
    els.calibDegreesList.appendChild(row);
  });
}

function populateInstrumentSelect() {
  els.selectInstrument.replaceChildren();
  INSTRUMENT_PROFILES.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.namePt + " (" + p.rangeLabel + ")";
    els.selectInstrument.appendChild(opt);
  });
  els.selectInstrument.value = state.instrumentProfileId;
}

function applyInstrumentProfile(profileId, announce = false) {
  const prof = getInstrumentProfileById(profileId);
  state.instrumentProfileId = saveInstrumentProfileId(prof.id);
  state.baseOctave = prof.baseOctave;

  setPitchFrequencyRange(prof.minHz, prof.maxHz);
  setBassSubHarmonicBias(prof.bassBias);
  setPitchNoiseGate(prof.suggestedGate);

  els.selectBassBias.value = prof.bassBias;
  els.inputNoiseGate.value = String(prof.suggestedGate);
  els.noiseGateValue.textContent = prof.suggestedGate.toFixed(3);
  syncDroneToGrid();

  if (announce) {
    showToast("Perfil " + prof.namePt + ": " + prof.minHz + "–" + prof.maxHz + " Hz · Oitava base " + prof.baseOctave);
  }
}

function renderExpressivePanel() {
  const vib = expressive.getVibrato();
  if (vib.active) {
    const clsMap = { SUBTLE: "Sutil", EXPRESSIVE: "Expressivo", WIDE: "Amplo", NONE: "—" };
    els.exprVibratoVal.textContent = vib.rateHz.toFixed(1) + " Hz · ±" + vib.depthCents.toFixed(0) + "¢";
    els.exprVibratoMeta.textContent = "Vibrato " + clsMap[vib.classification];
  } else {
    els.exprVibratoVal.textContent = "—";
    els.exprVibratoMeta.textContent = "Sem oscilação";
  }

  const att = expressive.getAttackSustainSummary();
  if (!att.hasData) {
    els.exprHabitBadge.textContent = "Aguardando";
    els.exprAttackVal.textContent = "—";
    els.exprSustainVal.textContent = "—";
    return;
  }

  const habitLabels = {
    DIRECT: "Ataque Direto",
    SCOOP_UP: "Ataque Baixo ↑",
    OVERSHOOT: "Ataque Alto ↓",
    NONE: "Aguardando"
  };
  els.exprHabitBadge.textContent = habitLabels[att.habit] + " (" + att.noteCount + " notas)";
  els.exprAttackVal.textContent = formatSignedNumber(att.meanAttackCents, 1) + "¢";
  els.exprSustainVal.textContent = formatSignedNumber(att.meanSustainCents, 1) + "¢";
}

function renderDiagnosticsPanel() {
  els.diagSampleCount.textContent = `${sessionSamples.length} amostras`;
  const diag = computeEnhancedDiagnosis(sessionSamples, sessionHeatMap, activeStruct, PITCH_CLASSES_24);

  if (!diag.hasData) {
    els.diagSummary.textContent = "Toque ou cante para iniciar o diagnóstico por grau, microtons e Jins.";
    els.diagDegreesList.replaceChildren();
    return;
  }

  const parts = [];
  if (diag.microAvgAbsCents !== null) parts.push(`Microtons: ±${diag.microAvgAbsCents}¢`);
  if (diag.lowerAvgAbsCents !== null) parts.push(`Jins Base: ±${diag.lowerAvgAbsCents}¢`);
  if (diag.upperAvgAbsCents !== null) parts.push(`Jins Sup.: ±${diag.upperAvgAbsCents}¢`);
  if (diag.globalStdDevCents !== null) parts.push(`Estabilidade σ: ${diag.globalStdDevCents}¢`);
  els.diagSummary.textContent = parts.join(" · ");

  els.diagDegreesList.replaceChildren();
  diag.enhancedDegrees.slice(0, 8).forEach((deg) => {
    const row = document.createElement("div");
    row.className = "sayr-diag-row";
    row.dataset.status = deg.status;

    const noteEl = document.createElement("strong");
    if (deg.micro) noteEl.className = "is-micro";
    noteEl.textContent = `${deg.degree}º ${deg.label}`;

    const actionMap = {
      LOCKED: "Cravado",
      SHIFT_DOWN: "Tendência alta ↓",
      SHIFT_UP: "Tendência baixa ↑",
      STABILIZE: "Estabilizar emissão"
    };
    const centerEl = document.createElement("div");
    centerEl.className = "sayr-diag-center";

    const metaEl = document.createElement("span");
    metaEl.className = "sayr-diag-meta";
    metaEl.textContent = actionMap[deg.adviceCode] + " · σ " + deg.stdDevCents + "¢";

    const meterEl = document.createElement("div");
    meterEl.className = "sayr-diag-meter";
    meterEl.dir = "ltr";
    const barEl = document.createElement("div");
    barEl.className = "sayr-diag-bar";
    const clamped = Math.max(-35, Math.min(35, deg.avgCents));
    const magPct = Math.max(4, (Math.abs(clamped) / 35) * 50);
    const leftPct = clamped >= 0 ? 50 : Math.max(0, 50 - magPct);
    barEl.style.setProperty("--bar-left", leftPct.toFixed(1) + "%");
    barEl.style.setProperty("--bar-width", magPct.toFixed(1) + "%");
    meterEl.appendChild(barEl);
    centerEl.append(metaEl, meterEl);

    const centsEl = document.createElement("span");
    centsEl.className = "sayr-diag-cents";
    centsEl.dir = "ltr";
    centsEl.textContent = formatSignedNumber(deg.avgCents, 1) + "¢";

    row.append(noteEl, centerEl, centsEl);
    els.diagDegreesList.appendChild(row);
  });
}

function rebuildModalGrid(opts = {}) {
  setActiveTemperamentId(state.temperamentId);
  activeStruct = getStructureWithCanonicalCents();
  activeGrid = buildComparativeGrid(activeStruct, PITCH_CLASSES_24, {
    primaryProfileId: state.temperamentId,
    compareProfileId: state.compareTemperamentId
  });
  activeGhostTrack = buildGuidedGhostTrack(activeStruct, PITCH_CLASSES_24, state.sayrPhraseIndex);

  canvasCtrl.setGrid(activeGrid);
  canvasCtrl.setGhostTrack(activeGhostTrack, state.showGhostTrack);
  canvasCtrl.setShowCompareGrid(Boolean(state.compareTemperamentId));
  syncDroneToGrid();

  synth.cancelComparison();
  canvasCtrl.setComparisonHighlight(null);
  if (!opts.skipCalibrationRerender) {
    renderCalibrationControls();
  }
  renderComparisonTable();
  renderDiagnosticsPanel();
  updateContextTip();
  updateCapsuleSummaries();
}

// =========================================================================
// PIPELINE DE DETECÇÃO YIN (pitchEngine.js -> tuningComparator -> Canvas/HUD)
// =========================================================================
function onPitchDetection(detection) {
  if (!detection || !detection.active) {
    els.strobeHud.dataset.holding = "0";
    strobeHud.update(null, { showKomas: shouldShowKomas() });
    expressive.notifySilence();
    canvasCtrl.setVibratoTelemetry(null);
    renderExpressivePanel();
    return;
  }

  // Durante hold visual do pitchEngine, mantém o HUD suave mas não grava amostras duplicadas
  if (detection.isHolding) {
    els.strobeHud.dataset.holding = "1";
    return;
  }
  els.strobeHud.dataset.holding = "0";

  // Usa a frequência física real estabilizada (sem dupla normalização de A4)
  const physicalHz = Number.isFinite(detection.rawDetectedHz) ? detection.rawDetectedHz : detection.freqHz;
  const evaluated = evaluatePitchAgainstGrid(physicalHz, activeGrid, {
    a4Hz: state.a4Hz,
    toleranceCents: state.toleranceCents,
    baseOctave: state.baseOctave,
    rms: detection.rms,
    confidence: detection.clarity
  });
  if (!evaluated) return;

  const isBlindRun = callLock.isActive() && state.blindLockMode;
  if (isBlindRun) {
    strobeHud.update(null, { showKomas: shouldShowKomas() });
  } else {
    strobeHud.update(evaluated, {
      showKomas: shouldShowKomas(),
      strobeLockCents: 4
    });
  }

  if (canvasCtrl.isFrozen() || takeRecorder.isReviewing()) return;

  canvasCtrl.pushSample(evaluated);
  if (takeRecorder.isRecording()) {
    takeRecorder.pushSample(evaluated);
  }
  expressive.pushSample(evaluated);
  canvasCtrl.setVibratoTelemetry(expressive.getVibrato());
  canvasCtrl.setHistogramData(expressive.getHistogramSnapshot());

  if (evaluated.status !== "OUT_OF_SCALE") {
    sessionSamples.push(evaluated);
    if (sessionSamples.length > 2400) {
      sessionSamples.shift();
    }

    const prev = sessionHeatMap.get(evaluated.pcq) || {
      count: 0,
      sumCents: 0,
      inTuneCount: 0,
      label: evaluated.label,
      micro: Boolean(evaluated.degree?.micro)
    };
    prev.count += 1;
    prev.sumCents += evaluated.cents;
    if (evaluated.status === "IN_TUNE") prev.inTuneCount += 1;
    if (evaluated.status === "IN_TUNE") {
      sessionInTuneHits += 1;
      updateSessionGoalUi();
      if (sessionGoalTarget > 0 && sessionInTuneHits >= sessionGoalTarget && !sessionGoalReachedNotified) {
        sessionGoalReachedNotified = true;
        showToast("Meta atingida: " + sessionGoalTarget + " notas na tolerância!");
      }
    }
    sessionHeatMap.set(evaluated.pcq, prev);
  }

  if (callLock.isActive()) {
    const lockSnap = callLock.feed(evaluated);
    canvasCtrl.setCallLockOverlay(
      lockSnap.active && lockSnap.target
        ? { degree: lockSnap.target, progress01: lockSnap.progress01, blindMode: state.blindLockMode }
        : null
    );
  }

  const now = Date.now();
  if (now - lastDiagRenderTs > 350) {
    lastDiagRenderTs = now;
    renderDiagnosticsPanel();
    renderExpressivePanel();
  }
}

function onInputLevel(level) {
  if (!level) {
    els.vuBarFill.style.setProperty("--vu-pct", "0%");
      canvasCtrl.setAmbientEnergy?.(parseFloat("0%") / 100);
    els.vuClipLed.classList.remove("is-clipping");
    return;
  }
  els.vuBarFill.style.setProperty("--vu-pct", `${level.pct.toFixed(1)}%`);
  els.vuGateMarker.style.setProperty("--gate-pct", `${level.gatePct.toFixed(1)}%`);
  els.vuClipLed.classList.toggle("is-clipping", Boolean(level.clipping));
}

function populateAudioDevices(devices) {
  const prev = els.selectInputDevice.value;
  els.selectInputDevice.replaceChildren();
  const defOpt = document.createElement("option");
  defOpt.value = "";
  defOpt.textContent = "Entrada padrão do sistema";
  els.selectInputDevice.appendChild(defOpt);

  (devices || []).forEach((d) => {
    const opt = document.createElement("option");
    opt.value = d.deviceId;
    opt.textContent = d.label;
    els.selectInputDevice.appendChild(opt);
  });
  if (prev) els.selectInputDevice.value = prev;
}

async function toggleMicListening() {
  if (isPitchListening()) {
    stopPitchListening();
    return;
  }
  setPitchDetectionMode("MAQAM_24TET");
  const ok = await startPitchListening({
    getState: () => /** @type {any} */ (state),
    onDetection: onPitchDetection,
    onLevel: onInputLevel,
    onDevicesChange: populateAudioDevices,
    onStateChange: (active) => {
      els.btnMic.classList.toggle("is-listening", active);
      els.btnMic.setAttribute("aria-pressed", String(active));
      els.btnMicLabel.textContent = active ? tMelo(state.lang, "btnStop") : tMelo(state.lang, "btnListen");
      syncWakeLock();
    },
    onError: (code) => {
      const msgMap = {
        PERMISSION_DENIED: "Permissão de microfone negada pelo navegador.",
        NO_MICROPHONE: "Nenhuma entrada de áudio encontrada.",
        INSECURE_CONTEXT: "Captura de áudio exige HTTPS ou localhost.",
        UNSUPPORTED: "Navegador sem suporte a captura Web Audio.",
        DEVICE_DISCONNECTED: "Interface de áudio desconectada.",
        UNKNOWN: "Falha ao iniciar captura de áudio."
      };
      showToast(msgMap[code] || msgMap.UNKNOWN, 3200);
    }
  });
  if (ok) {
    showToast("Captura YIN ativa.");
  }
}

// =========================================================================
// BINDINGS DE EVENTOS
// =========================================================================
function bindEvents() {
  els.selectMode.addEventListener("change", () => {
    state.mode = /** @type {any} */ (els.selectMode.value);
    populateEntitySelect();
    rebuildModalGrid();
  });

  els.selectEntity.addEventListener("change", () => {
    state.entityId = els.selectEntity.value;
    rebuildModalGrid();
  });

  els.selectRoot.addEventListener("change", () => {
    state.rootQ = Number(els.selectRoot.value) || 0;
    rebuildModalGrid();
  });

  els.selectJinsFilter.addEventListener("change", () => {
    state.jinsFilter = /** @type {any} */ (els.selectJinsFilter.value);
    rebuildModalGrid();
  });

  els.selectTemperament.addEventListener("change", () => {
    state.temperamentId = els.selectTemperament.value;
    if (state.compareTemperamentId === state.temperamentId) {
      state.compareTemperamentId = null;
      els.selectCompare.value = "";
    }
    rebuildModalGrid();
  });

  els.selectCompare.addEventListener("change", () => {
    const val = els.selectCompare.value || null;
    state.compareTemperamentId = val === state.temperamentId ? null : val;
    rebuildModalGrid();
  });

  els.btnMic.addEventListener("click", () => {
    toggleMicListening();
  });

  els.selectInputProfile.addEventListener("change", () => {
    const prof = els.selectInputProfile.value === "LINE" ? "LINE" : "MIC";
    setPitchInputProfile(prof);
    els.selectInputChannel.hidden = prof !== "LINE";
    showToast(prof === "LINE" ? "Modo Linha DI ativo (filtro anti-piezo)." : "Modo Microfone Acústico ativo.");
  });

  els.selectInputChannel.addEventListener("change", () => {
    setPitchInputChannel(/** @type {any} */ (els.selectInputChannel.value));
  });

  els.selectInputDevice.addEventListener("change", async () => {
    setPitchInputDeviceId(els.selectInputDevice.value);
    if (isPitchListening()) {
      stopPitchListening();
      await toggleMicListening();
    }
  });

  els.btnDrone.addEventListener("click", () => {
    if (!activeGrid) return;
    const rootHz = degreeCentsToHz(activeGrid.rootQ, 0, state.a4Hz, state.baseOctave);
    const ghammazDeg = activeGrid.degrees.find((d) => d.jinsRole === "GHAMMAZ");
    const ghammazHz = degreeCentsToHz(activeGrid.rootQ, ghammazDeg?.primaryAbsCents || 700, state.a4Hz, state.baseOctave);
    const active = synth.toggleDrone(rootHz, ghammazHz);
    els.btnDrone.classList.toggle("is-active", active);
    els.btnDrone.setAttribute("aria-pressed", String(active));
    els.btnGhammaz.hidden = !active;
    syncWakeLock();
  });

  els.btnGhammaz.addEventListener("click", () => {
    state.includeGhammaz = !state.includeGhammaz;
    synth.setIncludeGhammaz(state.includeGhammaz);
    els.btnGhammaz.classList.toggle("is-active", state.includeGhammaz);
    els.btnGhammaz.setAttribute("aria-pressed", String(state.includeGhammaz));
  });

  els.inputA4.addEventListener("change", () => {
    state.a4Hz = setPitchReferenceA4Hz(Number(els.inputA4.value) || 440);
    els.inputA4.value = String(state.a4Hz);
    syncDroneToGrid();
  });

  els.btnDrawerToggle.addEventListener("click", () => {
    const ws = document.getElementById("sayr-workspace") || document.querySelector(".sayr-workspace");
    setDrawerOpen(Boolean(ws && ws.classList.contains("is-drawer-closed")));
  });

  els.btnFreeze.addEventListener("click", () => {
    const next = !canvasCtrl.isFrozen();
    canvasCtrl.setFrozen(next);
    els.btnFreeze.classList.toggle("is-active", next);
    els.btnFreeze.setAttribute("aria-pressed", String(next));
    setButtonLabel(els.btnFreeze, next ? tMelo(state.lang, "btnResume") : tMelo(state.lang, "btnFreeze"));
    updateStagePill(next ? "CONGELADO · Arraste sobre o gráfico para inspecionar" : "");
  });

  els.btnGhost.addEventListener("click", () => {
    state.showGhostTrack = !state.showGhostTrack;
    canvasCtrl.setGhostTrack(activeGhostTrack, state.showGhostTrack);
    els.btnGhost.classList.toggle("is-active", state.showGhostTrack);
    els.btnGhost.setAttribute("aria-pressed", String(state.showGhostTrack));
  });

  els.btnCallLock.addEventListener("click", () => {
    if (callLock.isActive()) {
      callLock.stop();
      canvasCtrl.setCallLockOverlay(null);
      updateStagePill("");
      els.btnCallLock.classList.remove("is-active");
      els.btnCallLock.setAttribute("aria-pressed", "false");
      return;
    }
    if (!activeGrid) return;
    if (canvasCtrl.isFrozen()) {
      canvasCtrl.setFrozen(false);
      els.btnFreeze.classList.remove("is-active");
      setButtonLabel(els.btnFreeze, tMelo(state.lang, "btnFreeze"));
    }
    callLock.start(activeStruct, activeGrid.degrees, PITCH_CLASSES_24, {
      mode: state.callLockMode,
      sayrPhraseIndex: state.sayrPhraseIndex,
      blindMode: state.blindLockMode
    });
    els.btnCallLock.classList.add("is-active");
    els.btnCallLock.setAttribute("aria-pressed", "true");
    if (!isPitchListening()) {
      toggleMicListening();
    }
  });

  els.selectCallMode.addEventListener("change", () => {
    state.callLockMode = /** @type {any} */ (els.selectCallMode.value);
    if (callLock.isActive() && activeGrid) {
      callLock.start(activeStruct, activeGrid.degrees, PITCH_CLASSES_24, {
        mode: state.callLockMode,
        sayrPhraseIndex: state.sayrPhraseIndex,
        blindMode: state.blindLockMode
      });
    }
  });

  els.btnBlindLock.addEventListener("click", () => {
    state.blindLockMode = !state.blindLockMode;
    callLock.setBlindMode(state.blindLockMode);
    els.btnBlindLock.classList.toggle("is-active", state.blindLockMode);
    els.btnBlindLock.setAttribute("aria-pressed", String(state.blindLockMode));
    if (callLock.isActive()) {
      const snap = callLock.getSnapshot();
      canvasCtrl.setCallLockOverlay(snap.target ? { degree: snap.target, progress01: snap.progress01, blindMode: state.blindLockMode } : null);
    }
    showToast(state.blindLockMode ? "Modo Cego ativado no Call & Lock." : "Modo Cego desativado.");
  });

  els.btnAbCompare.addEventListener("click", () => {
    if (!activeGrid) return;
    const lockSnap = callLock.getSnapshot();
    const targetDeg = (lockSnap.active && lockSnap.target && lockSnap.target.modQ > 0)
      ? lockSnap.target
      : (activeGrid.degrees.find((d) => d.micro && d.modQ > 0) || activeGrid.degrees.find((d) => d.modQ > 0));
    if (targetDeg) triggerAbComparisonForDegree(targetDeg);
  });

  els.btnApplyPreset.addEventListener("click", () => {
    applyRegionalPreset(els.selectRegionalPreset.value);
  });

  els.btnPlayTarget.addEventListener("click", () => {
    const lockSnap = callLock.getSnapshot();
    const targetDeg = lockSnap.active && lockSnap.target
      ? lockSnap.target
      : (activeGrid?.degrees.find((d) => d.micro) || activeGrid?.degrees[0]);
    if (targetDeg) {
      playDegreeReference(targetDeg, 1000);
      showToast(`Referência: ${targetDeg.label} (${targetDeg.degree}º · ${targetDeg.primaryAbsCents.toFixed(1)}¢)`);
    }
  });

  els.selectTolerance.addEventListener("change", () => {
    state.toleranceCents = Number(els.selectTolerance.value) || 8;
    canvasCtrl.setToleranceCents(state.toleranceCents);
    callLock.setToleranceCents(state.toleranceCents);
  });

  els.selectInstrument.addEventListener("change", () => {
    applyInstrumentProfile(els.selectInstrument.value, true);
  });

  els.selectViewMode.addEventListener("change", () => {
    state.viewMode = /** @type {any} */ (els.selectViewMode.value);
    canvasCtrl.setViewMode(state.viewMode);
  });

  els.btnHistogram.addEventListener("click", () => {
    state.showHistogram = !state.showHistogram;
    canvasCtrl.setShowHistogram(state.showHistogram);
    els.btnHistogram.classList.toggle("is-active", state.showHistogram);
    els.btnHistogram.setAttribute("aria-pressed", String(state.showHistogram));
  });

  els.selectWindow.addEventListener("change", () => {
    state.windowSeconds = Number(els.selectWindow.value) || 10;
    canvasCtrl.setWindowSeconds(state.windowSeconds);
  });

  els.btnTakeRec.addEventListener("click", async () => {
    if (takeRecorder.isRecording()) {
      takeRecorder.stop();
      return;
    }
    if (takeRecorder.isReviewing()) {
      takeRecorder.exitReview();
      canvasCtrl.setTakeReview(null);
      els.takeReplayBar.hidden = true;
      window.setTimeout(() => canvasCtrl.resize(), 30);
    }
    if (!isPitchListening()) {
      await toggleMicListening();
    }
    const stream = getActiveInputMediaStream();
    if (!stream) {
      showToast("Ative o microfone ou interface de áudio para gravar um take.", 2600);
      return;
    }
    if (canvasCtrl.isFrozen()) {
      canvasCtrl.setFrozen(false);
      els.btnFreeze.classList.remove("is-active");
      els.btnFreeze.setAttribute("aria-pressed", "false");
      setButtonLabel(els.btnFreeze, tMelo(state.lang, "btnFreeze"));
    }
    takeRecorder.start(stream);
  });

  els.btnTakePlay.addEventListener("click", () => {
    takeRecorder.togglePlay();
  });

  els.selectTakeRate.addEventListener("change", () => {
    takeRecorder.setPlaybackRate(Number(els.selectTakeRate.value) || 1);
  });

  els.btnLoopA.addEventListener("click", () => {
    takeRecorder.setLoopPointA();
  });

  els.btnLoopB.addEventListener("click", () => {
    takeRecorder.setLoopPointB();
  });

  els.btnLoopToggle.addEventListener("click", () => {
    const on = takeRecorder.toggleLoop();
    if (!on && !takeRecorder.getLoopState().valid) {
      showToast("Marque os pontos A e B na curva antes de ativar o loop.", 2200);
    }
  });

  els.btnLoopClear.addEventListener("click", () => {
    takeRecorder.clearLoop();
  });

  els.btnTakeDlAudio.addEventListener("click", () => {
    if (!takeRecorder.downloadAudio()) {
      showToast("Nenhum áudio gravado para baixar.");
    }
  });

  els.btnTakeExit.addEventListener("click", () => {
    takeRecorder.exitReview();
    canvasCtrl.setTakeReview(null);
    els.takeReplayBar.hidden = true;
    updateStagePill("");
    window.setTimeout(() => canvasCtrl.resize(), 30);
  });

  els.btnClear.addEventListener("click", () => {
    sessionSamples = [];
    sessionHeatMap.clear();
    canvasCtrl.clear();
    expressive.reset();
    renderExpressivePanel();
    takeRecorder.dispose();
    els.takeReplayBar.hidden = true;
    els.btnTakeRec.classList.remove("is-recording");
    els.btnTakeRec.setAttribute("aria-pressed", "false");
    setButtonLabel(els.btnTakeRec, tMelo(state.lang, "btnRecTake"));
    window.setTimeout(() => canvasCtrl.resize(), 30);
    els.btnFreeze.classList.remove("is-active");
    els.btnFreeze.setAttribute("aria-pressed", "false");
    setButtonLabel(els.btnFreeze, tMelo(state.lang, "btnFreeze"));
    updateStagePill("");
    renderDiagnosticsPanel();
    showToast("Sessão limpa.");
  });

  els.btnResetOffsets.addEventListener("click", () => {
    if (!activeGrid) return;
    resetDegreeOffsetsForEntity(activeGrid.entityId);
    rebuildModalGrid();
    showToast("Calibração regional resetada.");
  });

  els.inputImportScl.addEventListener("change", async () => {
    const file = els.inputImportScl.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = saveCustomSclFromText(text);
    els.inputImportScl.value = "";
    if (!parsed) {
      showToast("Arquivo Scala (.scl) inválido.", 2600);
      return;
    }
    state.temperamentId = "custom_scl";
    els.selectTemperament.value = "custom_scl";
    rebuildModalGrid();
    showToast(`Scala importado: ${parsed.description} (${parsed.noteCount} notas)`);
  });

  els.btnExportScl.addEventListener("click", () => {
    if (!activeGrid) return;
    const sclText = exportComparativeGridToScalaScl(activeGrid);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(sclText, "text/plain;charset=utf-8", `sayr-${activeGrid.entityId}-${stamp}.scl`);
    showToast("Arquivo Scala (.scl) exportado.");
  });

  els.inputNoiseGate.addEventListener("input", () => {
    const val = Number(els.inputNoiseGate.value) || 0.008;
    els.noiseGateValue.textContent = val.toFixed(3);
    setPitchNoiseGate(val);
  });

  els.selectBassBias.addEventListener("change", () => {
    setBassSubHarmonicBias(/** @type {any} */ (els.selectBassBias.value));
  });

  els.btnExportCsv.addEventListener("click", () => {
    if (!sessionSamples.length) {
      showToast("Nenhuma amostra capturada para exportar.");
      return;
    }
    const csv = formatMelographCsv(sessionSamples);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    downloadTextFile(csv, "text/csv;charset=utf-8", `sayr-melograph-${stamp}.csv`);
  });

  els.btnExportJson.addEventListener("click", () => {
    if (!sessionSamples.length) {
      showToast("Nenhuma amostra capturada para exportar.");
      return;
    }
    const diag = computeEnhancedDiagnosis(sessionSamples, sessionHeatMap, activeStruct, PITCH_CLASSES_24);
    const payload = {
      exportedAt: new Date().toISOString(),
      a4Hz: state.a4Hz,
      mode: state.mode,
      entityId: state.entityId,
      rootQ: state.rootQ,
      temperamentId: state.temperamentId,
      compareTemperamentId: state.compareTemperamentId,
      instrumentProfileId: state.instrumentProfileId,
      expressive: {
        attackSustain: expressive.getAttackSustainSummary(),
        histogramTotalHits: expressive.getHistogramSnapshot().totalHits
      },
      diagnosis: diag,
      samples: sessionSamples
    };
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    downloadTextFile(JSON.stringify(payload, null, 2), "application/json;charset=utf-8", `sayr-melograph-${stamp}.json`);
  });

  els.btnExportPng.addEventListener("click", () => {
    canvasCtrl.exportPng();
  });

  els.selectSessionGoal?.addEventListener("change", () => {
    sessionGoalTarget = Math.max(0, Math.trunc(Number(els.selectSessionGoal?.value) || 0));
    sessionGoalReachedNotified = false;
    updateSessionGoalUi();
  });

  els.btnExportSummarySvg?.addEventListener("click", () => {
    const svg = buildSessionSummaryCardSvg();
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    downloadTextFile(svg, "image/svg+xml;charset=utf-8", "sayr-melograph-card-" + stamp + ".svg");
    showToast("Cartão-resumo SVG exportado.");
  });
  updateSessionGoalUi();

  els.selectTheme.addEventListener("change", () => {
    saveShapeOverride(null);
    applyTheme(els.selectTheme.value, null);
  });

  if (els.btnThemeCycle) {
    els.btnThemeCycle.addEventListener("click", () => {
      const idx = SAYR_THEMES.findIndex((th) => th.id === state.themeId);
      const next = SAYR_THEMES[(idx + 1) % SAYR_THEMES.length];
      saveShapeOverride(null);
      applyTheme(next.id, null);
    });
  }

  els.selectLang.addEventListener("change", () => {
    applyLanguage(els.selectLang.value);
  });

  els.btnShareLink.addEventListener("click", () => {
    copyShareableLink();
  });

  els.btnGuide.addEventListener("click", () => {
    setSettingsPopoverOpen(false);
    guideModal?.open();
  });

  els.btnContextGuide.addEventListener("click", () => {
    guideModal?.open(state.temperamentId === "custom_scl" ? "experimental" : "temperaments");
  });

  els.btnModalPopover.addEventListener("click", (ev) => {
    ev.stopPropagation();
    openPopover(els.modalPopover.hidden ? "modal" : null);
  });

  els.btnTuningPopover.addEventListener("click", (ev) => {
    ev.stopPropagation();
    openPopover(els.tuningPopover.hidden ? "tuning" : null);
  });

  els.btnStagePopover.addEventListener("click", (ev) => {
    ev.stopPropagation();
    openPopover(els.stagePopover.hidden ? "stage" : null);
  });

  els.dockTabLive.addEventListener("click", () => setActiveDockMode("live"));
  els.dockTabTrain.addEventListener("click", () => setActiveDockMode("train"));
  els.dockTabTake.addEventListener("click", () => setActiveDockMode("take"));

  els.btnDrawerClose.addEventListener("click", () => setDrawerOpen(false));

  els.selectViewMode.addEventListener("change", updateCapsuleSummaries);
  els.selectTolerance.addEventListener("change", updateCapsuleSummaries);

  if (els.btnInputPopover && els.inputPopover) {
    els.btnInputPopover.addEventListener("click", (ev) => {
      ev.stopPropagation();
      openPopover(els.inputPopover.hidden ? "input" : null);
    });
  }

  if (els.btnThemePopover && els.themePopover) {
    els.btnThemePopover.addEventListener("click", (ev) => {
      ev.stopPropagation();
      openPopover(els.themePopover.hidden ? "theme" : null);
    });
  }

  if (els.langPillsRow) {
    els.langPillsRow.addEventListener("click", (ev) => {
      const btn = ev.target instanceof Element ? ev.target.closest("[data-set-lang]") : null;
      const code = btn?.getAttribute("data-set-lang");
      if (code && els.selectLang) {
        els.selectLang.value = code;
        els.selectLang.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
  }

  els.btnSettingsPopover.addEventListener("click", (ev) => {
    ev.stopPropagation();
    setSettingsPopoverOpen(els.settingsPopover.hidden);
  });

  document.addEventListener("click", (ev) => {
    const t = /** @type {Node} */ (ev.target);
    const insidePop =
      els.modalPopover.contains(t) || els.btnModalPopover.contains(t) ||
      els.tuningPopover.contains(t) || els.btnTuningPopover.contains(t) ||
      Boolean(els.inputPopover?.contains(t) || els.btnInputPopover?.contains(t)) ||
      Boolean(els.themePopover?.contains(t) || els.btnThemePopover?.contains(t)) ||
      els.settingsPopover.contains(t) || els.btnSettingsPopover.contains(t) ||
      els.stagePopover.contains(t) || els.btnStagePopover.contains(t);
    if (!insidePop) openPopover(null);
  });

  els.tabBtnAnalysis.addEventListener("click", () => setActiveDrawerTab("analysis"));
  els.tabBtnTuning.addEventListener("click", () => setActiveDrawerTab("tuning"));
  els.tabBtnStudio.addEventListener("click", () => setActiveDrawerTab("studio"));

  els.btnOpenOud.addEventListener("click", () => {
    const targetUrl = OUD_VISUALIZER_URL + encodeSessionHash(getSharePayloadState());
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  });

  if (els.btnOpenFretlab) {
    els.btnOpenFretlab.addEventListener("click", () => {
      const targetUrl = SAYR_FRETLAB_URL + encodeSessionHash(getSharePayloadState());
      window.open(targetUrl, "_blank", "noopener,noreferrer");
    });
  }

  if (els.btnOpenMicrolab) {
    els.btnOpenMicrolab.addEventListener("click", () => {
      const targetUrl = SAYR_MICROLAB_URL + encodeSessionHash(getSharePayloadState());
      window.open(targetUrl, "_blank", "noopener,noreferrer");
    });
  }
  if (els.btnOpenIqa) {
    els.btnOpenIqa.addEventListener("click", () => {
      const targetUrl = SAYR_IQA_URL + encodeSessionHash(getSharePayloadState());
      window.open(targetUrl, "_blank", "noopener,noreferrer");
    });
  }

  if (els.btnOpenHub) {
    els.btnOpenHub.addEventListener("click", () => {
      window.open(SAYR_HUB_PORTAL_URL, "_blank", "noopener,noreferrer");
    });
  }

  els.btnExportPack.addEventListener("click", () => {
    const offsets = activeGrid ? getDegreeOffsetsForEntity(activeGrid.entityId) : {};
    const pack = buildSayrPack(state, offsets, getSavedCustomScl());
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(JSON.stringify(pack, null, 2), "application/json;charset=utf-8", "sayr-lab-" + state.entityId + "-" + stamp + ".sayrpack");
    showToast("Pacote .sayrpack exportado!");
  });

  els.inputImportPack.addEventListener("change", async () => {
    const file = els.inputImportPack.files?.[0];
    if (!file) return;
    const text = await file.text();
    els.inputImportPack.value = "";
    const pack = parseSayrPack(text);
    if (!pack) {
      showToast("Arquivo .sayrpack inválido.", 2600);
      return;
    }
    if (pack.customSclRaw) saveCustomSclFromText(pack.customSclRaw);
    state.mode = pack.session.mode;
    if (pack.session.entityId) state.entityId = pack.session.entityId;
    if (pack.session.rootQ !== null) state.rootQ = pack.session.rootQ;
    state.jinsFilter = pack.session.jinsFilter;
    if (pack.session.temperamentId) state.temperamentId = pack.session.temperamentId;
    if (pack.session.compareTemperamentId !== undefined) state.compareTemperamentId = pack.session.compareTemperamentId;
    if (pack.session.a4Hz !== null) state.a4Hz = setPitchReferenceA4Hz(pack.session.a4Hz);
    if (pack.session.instrumentProfileId) state.instrumentProfileId = pack.session.instrumentProfileId;
    if (pack.session.toleranceCents !== null) state.toleranceCents = pack.session.toleranceCents;
    els.selectMode.value = state.mode;
    els.selectJinsFilter.value = state.jinsFilter;
    els.inputA4.value = String(state.a4Hz);
    els.selectTolerance.value = String(state.toleranceCents);
    populateEntitySelect();
    populateRootSelect();
    populateTemperamentSelects();
    applyInstrumentProfile(state.instrumentProfileId, false);
    resetDegreeOffsetsForEntity(state.entityId);
    Object.entries(pack.degreeOffsets).forEach(([q, c]) => setDegreeOffsetForEntity(state.entityId, Number(q), Number(c)));
    rebuildModalGrid();
    if (pack.studentReport) {
    meloLastStudentReport = pack.studentReport;
    if (pack.assignment) meloActiveAssignment = pack.assignment;
    openMeloAssignmentDialog();
  } else if (pack.assignment) {
    meloActiveAssignment = pack.assignment;
    meloCheckedSteps.clear();
    meloLastStudentReport = null;
    openMeloAssignmentDialog();
  }
  showToast("Pacote .sayrpack carregado: " + pack.title, 2800);
  });

  els.tabBtnCurriculum.addEventListener("click", () => setActiveDrawerTab("curriculum"));
  els.btnMissionPrev.addEventListener("click", () => stepCurriculumLesson(-1));
  els.btnMissionNext.addEventListener("click", () => stepCurriculumLesson(1));
  els.btnMissionDemo.addEventListener("click", () => toggleLessonDemo());
  els.btnDossierDemo.addEventListener("click", () => toggleLessonDemo());
  els.btnMissionPractice.addEventListener("click", () => applyCurriculumLesson(curriculumProgress.activeLessonId, { applyStage: true, startPractice: true }));
  els.btnDossierPractice.addEventListener("click", () => applyCurriculumLesson(curriculumProgress.activeLessonId, { applyStage: true, startPractice: true }));
  els.btnMissionDossier.addEventListener("click", () => {
    setDrawerOpen(true);
    setActiveDrawerTab("curriculum");
    renderCurriculumUI();
  });
  els.btnMissionCollapse.addEventListener("click", () => {
    const collapsed = els.missionHud.classList.toggle("is-collapsed");
    els.btnMissionCollapse.setAttribute("aria-expanded", String(!collapsed));
    window.setTimeout(() => canvasCtrl.resize(), 30);
  });
  els.btnDossierComplete.addEventListener("click", () => {
    const avg = sessionSamples.length
      ? (sessionSamples.reduce((a, s) => a + Math.abs(s.cents), 0) / sessionSamples.length)
      : 4.0;
    completeActiveLessonFromPractice(avg);
    showToast("Lição marcada como concluída · revisão agendada!");
  });

  els.lensBtnFlow.addEventListener("click", () => setStageLens("FLOW"));
  els.lensBtnPolar.addEventListener("click", () => setStageLens("POLAR"));
  els.lensBtnMicro.addEventListener("click", () => setStageLens("MICRO"));
  els.selectViewMode.addEventListener("change", () => {
    if (els.selectViewMode.value === "MICRO_ZOOM") {
      setStageLens("MICRO");
    } else if (activeStageLens === "MICRO") {
      setStageLens("FLOW");
    }
  });

  els.btnVerdictClose.addEventListener("click", () => { els.verdictCard.hidden = true; });
  els.btnVerdictRetry.addEventListener("click", () => {
    els.verdictCard.hidden = true;
    applyCurriculumLesson(curriculumProgress.activeLessonId, { applyStage: true, startPractice: true });
  });
  els.btnVerdictNext.addEventListener("click", () => {
    els.verdictCard.hidden = true;
    stepCurriculumLesson(1);
  });
  els.btnShowVerdict.addEventListener("click", () => {
    showPhraseVerdictCard({});
  });

  els.btnTakePinRef.addEventListener("click", () => {
    const pinned = canvasCtrl.togglePinCurrentTakeAsReference?.();
    els.btnTakePinRef.classList.toggle("is-active", Boolean(pinned));
    els.btnTakePinRef.setAttribute("aria-pressed", String(Boolean(pinned)));
    els.btnTakePinRef.textContent = pinned ? "Soltar Ref" : "Fixar Ref";
    showToast(pinned ? "Take fixado como referência fantasma (Antes vs. Depois)!" : "Referência fantasma removida.");
  });

  els.btnLoupeToggle.addEventListener("click", () => {
    const next = !(canvasCtrl.isLoupeEnabled?.() ?? true);
    canvasCtrl.setShowLoupe?.(next);
    els.btnLoupeToggle.classList.toggle("is-active", next);
    els.btnLoupeToggle.setAttribute("aria-pressed", String(next));
    showToast(next ? "Lupa Óptica (±55¢) ativada no cabeçote." : "Lupa Óptica ocultada.", 1800);
  });

  els.btnIntervalMode.addEventListener("click", () => {
    intervalInspectorMode = !intervalInspectorMode;
    intervalAnchorDeg = null;
    els.btnIntervalMode.classList.toggle("is-active", intervalInspectorMode);
    els.btnIntervalMode.setAttribute("aria-pressed", String(intervalInspectorMode));
    showToast(intervalInspectorMode ? "Inspetor ativo: clique em 2 graus na esquerda para ouvir o bicorde e a razão justa." : "Inspetor de Intervalos desativado (Shift+Clique continua disponível).", 2600);
  });

  els.btnPlayScale.addEventListener("click", () => {
    playActiveScalePreview();
  });

  els.btnZenMode.addEventListener("click", () => {
    toggleZenMode();
  });

  // === SAYR UNIFIED MENU UTILITIES (Lote 1) ===
  function openMeloUtilityDialog(title, rows) {
    document.getElementById("sayr-melo-util-backdrop")?.remove();
    const backdrop = document.createElement("div");
    backdrop.id = "sayr-melo-util-backdrop";
    backdrop.className = "sayr-melo-util-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", title);

    const card = document.createElement("div");
    card.className = "sayr-melo-util-card";

    const head = document.createElement("div");
    head.className = "sayr-melo-util-head";
    const h = document.createElement("strong");
    h.textContent = title;
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "sayr-pill-btn";
    closeBtn.textContent = "✕";
    closeBtn.setAttribute("aria-label", "Fechar");
    const closeModal = () => {
      backdrop.remove();
      window.removeEventListener("keydown", onEsc);
    };
    const onEsc = (e) => { if (e.key === "Escape") closeModal(); };
    closeBtn.addEventListener("click", closeModal);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeModal(); });
    window.addEventListener("keydown", onEsc);
    head.append(h, closeBtn);

    const list = document.createElement("div");
    list.className = "sayr-melo-util-list";
    for (const [k, v] of rows) {
      const row = document.createElement("div");
      row.className = "sayr-melo-util-row";
      const sp = document.createElement("span");
      sp.textContent = k;
      const val = document.createElement("code");
      val.textContent = String(v);
      row.append(sp, val);
      list.appendChild(row);
    }
    card.append(head, list);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
  }

  document.getElementById("btn-menu-guide")?.addEventListener("click", () => {
    setSettingsPopoverOpen(false);
    els.btnGuide?.click();
  });

  document.getElementById("btn-menu-shortcuts")?.addEventListener("click", () => {
    setSettingsPopoverOpen(false);
    openMeloUtilityDialog("Atalhos de Teclado · Sayr Melograph", [
      ["Ligar / Parar Microfone", "M"],
      ["Alternar Drone na Tônica", "D"],
      ["Congelar / Descongelar Curva (Freeze)", "F"],
      ["Tocar Nota Alvo", "Espaço"],
      ["Paleta de Comandos", "⌘K / Ctrl+K"],
      ["Fechar Popovers / Parar Som", "Esc"]
    ]);
  });

  document.getElementById("btn-menu-diagnostics")?.addEventListener("click", () => {
    setSettingsPopoverOpen(false);
    const diag = typeof getPitchEngineDiagnostics === "function" ? getPitchEngineDiagnostics() : {};
    openMeloUtilityDialog("Diagnóstico do Estúdio · Sayr Melograph", [
      ["Temperamento Ativo", state.temperamentId || "24tet"],
      ["Referência A4", (state.a4Hz || 440) + " Hz"],
      ["Perfil de Instrumento", state.instrumentProfileId || "oud"],
      ["Perfil de Entrada", state.inputProfile || "mic"],
      ["Captura Ativa (YIN)", diag.listening ? "SIM" : "NÃO"],
      ["Motor DSP", String(diag.dspEngine || "analyser")],
      ["Web MIDI / MPE", midiMpeBridge.connected ? (midiMpeBridge.selectedOutputName || "Conectado") : "Desconectado"],
      ["Noise Gate", typeof diag.noiseGate === "number" ? diag.noiseGate.toFixed(4) : "auto"],
      ["Tema / Idioma", (state.themeId || "—") + " · " + (state.lang || "pt").toUpperCase()],
      ["PWA / Online", (navigator.onLine ? "Online" : "Offline") + ("serviceWorker" in navigator ? " · SW OK" : "")]
    ]);
  });

  function openMeloMidiMpeDialog() {
    document.querySelector(".sayr-melo-util-backdrop")?.remove();
    const wrap = document.createElement("div");
    wrap.className = "sayr-melo-util-backdrop";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-label", "Web MIDI / MPE");

    const mkEl = (tag, cls, text) => {
      const el = document.createElement(tag);
      if (cls) el.className = cls;
      if (text !== undefined) el.textContent = text;
      return el;
    };

    const onKey = (ev) => { if (ev.key === "Escape") close(); };
    const close = () => {
      document.removeEventListener("keydown", onKey);
      wrap.remove();
    };

    const renderBody = () => {
      const st = midiMpeBridge.getStatus();
      midiMpeBridge.setConfig({ refA4Hz: Number(state.a4Hz) || 440 });

      const card = mkEl("div", "sayr-melo-util-card");
      const head = mkEl("div", "sayr-melo-util-head");
      head.append(mkEl("strong", "", "Web MIDI / MPE · Microtonal"));
      const btnClose = mkEl("button", "sayr-icon-btn sayr-icon-xs", "✕");
      btnClose.type = "button";
      btnClose.setAttribute("aria-label", "Fechar");
      btnClose.addEventListener("click", close);
      head.append(btnClose);
      card.append(head);

      const list = mkEl("div", "sayr-melo-util-list");

      const rowStatus = mkEl("div", "sayr-melo-util-row");
      rowStatus.append(
        mkEl("span", "", "Status"),
        mkEl("code", "", st.connected ? "Conectado" : (st.supported ? "Desconectado" : "Indisponível"))
      );
      list.append(rowStatus);

      const rowActions = mkEl("div", "sayr-melo-util-row");
      const btnConnect = mkEl("button", "sayr-pill-btn sayr-pill-xs sayr-pill-primary", "Conectar MIDI / MPE");
      btnConnect.type = "button";
      btnConnect.disabled = !st.supported;
      btnConnect.addEventListener("click", async () => {
        const ok = await midiMpeBridge.connect();
        showToast(ok ? "Web MIDI / MPE conectado" : (midiMpeBridge.error || "Web MIDI indisponível"), 2200);
        renderBody();
      });
      const btnTest = mkEl("button", "sayr-pill-btn sayr-pill-xs", "Testar ¼ tom");
      btnTest.type = "button";
      btnTest.disabled = !st.connected;
      btnTest.addEventListener("click", () => {
        midiMpeBridge.sendNoteQ(103, { durationSec: 0.75, velocity: 0.8 });
      });
      rowActions.append(btnConnect, btnTest);
      list.append(rowActions);

      const rowOut = mkEl("label", "sayr-melo-util-row");
      rowOut.append(mkEl("span", "", "Saída MIDI"));
      const selOut = mkEl("select", "sayr-select");
      if (st.outputs.length) {
        st.outputs.forEach((p) => {
          const opt = document.createElement("option");
          opt.value = p.id;
          opt.textContent = p.name;
          opt.selected = p.id === st.selectedOutputId;
          selOut.append(opt);
        });
      } else {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "Nenhuma porta";
        selOut.append(opt);
      }
      selOut.addEventListener("change", () => midiMpeBridge.setOutputPort(selOut.value));
      rowOut.append(selOut);
      list.append(rowOut);

      const rowIn = mkEl("label", "sayr-melo-util-row");
      rowIn.append(mkEl("span", "", "Entrada MIDI"));
      const selIn = mkEl("select", "sayr-select");
      if (st.inputs.length) {
        st.inputs.forEach((p) => {
          const opt = document.createElement("option");
          opt.value = p.id;
          opt.textContent = p.name;
          opt.selected = p.id === st.selectedInputId;
          selIn.append(opt);
        });
      } else {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "Nenhuma porta";
        selIn.append(opt);
      }
      selIn.addEventListener("change", () => midiMpeBridge.setInputPort(selIn.value));
      rowIn.append(selIn);
      list.append(rowIn);

      const rowMpe = mkEl("label", "sayr-melo-util-row");
      rowMpe.append(mkEl("span", "", "MPE 15 canais (Ch 2–16)"));
      const chkMpe = document.createElement("input");
      chkMpe.type = "checkbox";
      chkMpe.checked = st.mpeEnabled;
      chkMpe.addEventListener("change", () => midiMpeBridge.setConfig({ mpeEnabled: chkMpe.checked }));
      rowMpe.append(chkMpe);
      list.append(rowMpe);

      const rowThru = mkEl("label", "sayr-melo-util-row");
      rowThru.append(mkEl("span", "", "MIDI In -> Sintetizador"));
      const chkThru = document.createElement("input");
      chkThru.type = "checkbox";
      chkThru.checked = st.inputThruAudio;
      chkThru.addEventListener("change", () => midiMpeBridge.setConfig({ inputThruAudio: chkThru.checked }));
      rowThru.append(chkThru);
      list.append(rowThru);

      const rowRange = mkEl("label", "sayr-melo-util-row");
      rowRange.append(mkEl("span", "", "Pitch Bend Range"));
      const selRange = mkEl("select", "sayr-select");
      [[2, "±2 semitons"], [48, "±48 semitons (MPE)"]].forEach(([val, lbl]) => {
        const opt = document.createElement("option");
        opt.value = String(val);
        opt.textContent = String(lbl);
        opt.selected = st.bendRangeSemitones === val;
        selRange.append(opt);
      });
      selRange.addEventListener("change", () => {
        midiMpeBridge.setConfig({ bendRangeSemitones: Number(selRange.value) === 48 ? 48 : 2 });
      });
      rowRange.append(selRange);
      list.append(rowRange);

      card.append(list);
      wrap.replaceChildren(card);
    };

    wrap.addEventListener("click", (ev) => { if (ev.target === wrap) close(); });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(wrap);
    renderBody();
  }

  /** @type {any} */
  let meloActiveAssignment = null;
  /** @type {any} */
  let meloLastStudentReport = null;
  /** @type {Set<number>} */
  const meloCheckedSteps = new Set();

  function openMeloAssignmentDialog() {
    document.querySelector(".sayr-melo-util-backdrop")?.remove();
    const wrap = document.createElement("div");
    wrap.className = "sayr-melo-util-backdrop";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-label", "Professor / Aluno .sayrpack");

    const mkEl = (tag, cls, text) => {
      const el = document.createElement(tag);
      if (cls) el.className = cls;
      if (text !== undefined) el.textContent = text;
      return el;
    };

    const onKey = (ev) => { if (ev.key === "Escape") close(); };
    const close = () => {
      document.removeEventListener("keydown", onKey);
      wrap.remove();
    };

    const renderDialog = () => {
      const card = mkEl("div", "sayr-melo-util-card");
      const head = mkEl("div", "sayr-melo-util-head");
      head.append(mkEl("strong", "", "Professor ↔ Aluno · .sayrpack"));
      const btnClose = mkEl("button", "sayr-icon-btn sayr-icon-xs", "✕");
      btnClose.type = "button";
      btnClose.setAttribute("aria-label", "Fechar");
      btnClose.addEventListener("click", close);
      head.append(btnClose);
      card.append(head);

      const list = mkEl("div", "sayr-melo-util-list");

      if (meloLastStudentReport) {
        const r = meloLastStudentReport;
        const revRow = mkEl("div", "sayr-melo-util-row");
        revRow.append(
          mkEl("strong", "", "Relatório: " + r.studentName + " (" + r.scorePct + "%)"),
          mkEl("code", "", r.completedSteps + "/" + r.totalSteps + " · ±" + (r.toleranceCents || 8) + "¢")
        );
        list.append(revRow);
        if (r.notes) {
          const noteRow = mkEl("div", "sayr-melo-util-row");
          noteRow.append(mkEl("span", "", r.notes));
          list.append(noteRow);
        }
      }

      if (meloActiveAssignment) {
        const asg = meloActiveAssignment;
        const mHead = mkEl("div", "sayr-melo-util-row");
        mHead.append(mkEl("strong", "", "Missão: " + asg.title), mkEl("code", "", asg.teacher || "Professor"));
        list.append(mHead);
        if (asg.instructions) {
          const mDesc = mkEl("div", "sayr-melo-util-row");
          mDesc.append(mkEl("span", "", asg.instructions));
          list.append(mDesc);
        }
        (asg.checklist || []).forEach((step, idx) => {
          const stepLbl = mkEl("label", "sayr-melo-util-row");
          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.checked = meloCheckedSteps.has(idx);
          cb.addEventListener("change", () => {
            if (cb.checked) meloCheckedSteps.add(idx);
            else meloCheckedSteps.delete(idx);
          });
          stepLbl.append(mkEl("span", "", step), cb);
          list.append(stepLbl);
        });
        const rowStuName = mkEl("label", "sayr-melo-util-row");
        rowStuName.append(mkEl("span", "", "Aluno"));
        const inpStuName = mkEl("input", "sayr-select");
        inpStuName.type = "text";
        inpStuName.placeholder = "Nome do aluno";
        rowStuName.append(inpStuName);
        list.append(rowStuName);

        const rowStuNotes = mkEl("label", "sayr-melo-util-row");
        rowStuNotes.append(mkEl("span", "", "Notas"));
        const inpStuNotes = mkEl("input", "sayr-select");
        inpStuNotes.type = "text";
        inpStuNotes.placeholder = "Observações da sessão";
        rowStuNotes.append(inpStuNotes);
        list.append(rowStuNotes);

        const rowExportRep = mkEl("div", "sayr-melo-util-row");
        const btnExpRep = mkEl("button", "sayr-pill-btn sayr-pill-xs sayr-pill-primary", "Exportar Relatório .sayrpack");
        btnExpRep.type = "button";
        btnExpRep.addEventListener("click", () => {
          const offsets = getDegreeOffsetsForEntity(state.entityId);
          const studentName = inpStuName.value.trim() || "Aluno";
          const pack = buildStudentReportSayrPack(state, offsets, getSavedCustomScl(), asg, {
            studentName,
            notes: inpStuNotes.value.trim(),
            checkedIndices: [...meloCheckedSteps]
          });
          const stamp = new Date().toISOString().slice(0, 10);
          downloadTextFile(JSON.stringify(pack, null, 2), "application/json;charset=utf-8", "sayr-relatorio-" + state.entityId + "-" + stamp + ".sayrpack");
          showToast("Relatório .sayrpack exportado!", 2400);
        });
        rowExportRep.append(btnExpRep);
        list.append(rowExportRep);
      }

      // Criação rápida de Tarefa (Professor -> Aluno)
      const rowTTitle = mkEl("label", "sayr-melo-util-row");
      rowTTitle.append(mkEl("span", "", "Título da Tarefa"));
      const inpTitle = mkEl("input", "sayr-select");
      inpTitle.type = "text";
      inpTitle.value = "Afinação · " + String(state.entityId || "rast");
      rowTTitle.append(inpTitle);
      list.append(rowTTitle);

      const rowTTeacher = mkEl("label", "sayr-melo-util-row");
      rowTTeacher.append(mkEl("span", "", "Professor"));
      const inpTeacher = mkEl("input", "sayr-select");
      inpTeacher.type = "text";
      inpTeacher.placeholder = "Opcional";
      rowTTeacher.append(inpTeacher);
      list.append(rowTTeacher);

      const rowTNotes = mkEl("label", "sayr-melo-util-row");
      rowTNotes.append(mkEl("span", "", "Instruções"));
      const inpInstr = mkEl("input", "sayr-select");
      inpInstr.type = "text";
      inpInstr.placeholder = "Foco pedagógico da semana";
      rowTNotes.append(inpInstr);
      list.append(rowTNotes);

      const rowBtns = mkEl("div", "sayr-melo-util-row");
      const btnCreate = mkEl("button", "sayr-pill-btn sayr-pill-xs sayr-pill-primary", "Exportar Tarefa .sayrpack");
      btnCreate.type = "button";
      btnCreate.addEventListener("click", () => {
        const offsets = getDegreeOffsetsForEntity(state.entityId);
        const pack = buildAssignmentSayrPack(state, offsets, getSavedCustomScl(), {
          title: inpTitle.value.trim() || ("Afinação · " + state.entityId),
          teacher: inpTeacher.value.trim(),
          instructions: inpInstr.value.trim()
        });
        const stamp = new Date().toISOString().slice(0, 10);
        downloadTextFile(JSON.stringify(pack, null, 2), "application/json;charset=utf-8", "sayr-tarefa-" + state.entityId + "-" + stamp + ".sayrpack");
        showToast("Tarefa .sayrpack exportada!", 2400);
      });

      const btnImp = mkEl("button", "sayr-pill-btn sayr-pill-xs", "Importar .sayrpack");
      btnImp.type = "button";
      btnImp.addEventListener("click", () => {
        close();
        els.inputImportPack?.click();
      });
      rowBtns.append(btnCreate, btnImp);
      list.append(rowBtns);

      card.append(list);
      wrap.replaceChildren(card);
    };

    wrap.addEventListener("click", (ev) => { if (ev.target === wrap) close(); });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(wrap);
    renderDialog();
  }

  document.getElementById("btn-menu-assignment")?.addEventListener("click", () => {
    setSettingsPopoverOpen(false);
    openMeloAssignmentDialog();
  });

  document.getElementById("btn-menu-midi")?.addEventListener("click", () => {
    setSettingsPopoverOpen(false);
    openMeloMidiMpeDialog();
  });

  document.getElementById("btn-menu-rearm-audio")?.addEventListener("click", () => {
    setSettingsPopoverOpen(false);
    try { synth.panicStop(); } catch {}
    try { resetPitchStabilizer(); } catch {}
    showToast((MELO_MENU_COPY[state.lang] || MELO_MENU_COPY.pt).rearmToast);
  });

  const btnMenuZen = document.getElementById("btn-menu-zen");
  if (btnMenuZen) {
    btnMenuZen.addEventListener("click", () => {
      toggleZenMode();
    });
  }

  els.btnGenEdo.addEventListener("click", () => {
    const n = Number(els.selectEdoGen.value) || 19;
    const sclText = generateEdoScl(n);
    const parsed = saveCustomSclFromText(sclText);
    if (!parsed) return;
    state.temperamentId = "custom_scl";
    state.compareTemperamentId = "arabic_24tet";
    els.selectTemperament.value = "custom_scl";
    els.selectCompare.value = "arabic_24tet";
    rebuildModalGrid();
    showToast("Escala " + n + "-TET (EDO) carregada no palco (.scl)!");
  });

  els.btnApplyRatios.addEventListener("click", () => {
    const built = buildSclFromCustomList(els.inputCustomRatios.value);
    if (!built) {
      showToast("Informe ao menos 2 razões (ex: 9/8, 5/4) ou valores em cents.", 2600);
      return;
    }
    saveCustomSclFromText(built.sclText);
    state.temperamentId = "custom_scl";
    els.selectTemperament.value = "custom_scl";
    rebuildModalGrid();
    showToast("Escala experimental aplicada (" + built.parsed.noteCount + " intervalos)!");
  });

  els.btnSaveProgress.addEventListener("click", () => {
    if (!sessionSamples.length) {
      showToast("Toque ou cante algumas notas antes de registrar a sessão.");
      return;
    }
    const inTuneHits = sessionSamples.filter((s) => s.status === "IN_TUNE").length;
    const meanAbs = sessionSamples.reduce((acc, s) => acc + Math.abs(s.cents), 0) / sessionSamples.length;
    const diag = computeEnhancedDiagnosis(sessionSamples, sessionHeatMap, activeStruct, PITCH_CLASSES_24);
    savePracticeSnapshot({
      ts: Date.now(),
      entityId: state.entityId,
      temperamentId: state.temperamentId,
      sampleCount: sessionSamples.length,
      meanAbsCents: meanAbs,
      inTunePct: Math.round((inTuneHits / sessionSamples.length) * 100),
      stdDevCents: diag.globalStdDevCents,
      source: "SESSION"
    });
    renderPracticeHistory();
    showToast("Sessão registrada no histórico de evolução!");
  });

  els.btnCmdK.addEventListener("click", () => {
    cmdPalette?.toggle();
  });

  window.addEventListener("keydown", (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") {
      ev.preventDefault();
      cmdPalette?.toggle();
      return;
    }
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if (cmdPalette?.isOpen() || guideModal?.isOpen()) return;
    const tag = (/** @type {HTMLElement} */ (ev.target))?.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
    const k = ev.key.toLowerCase();
    if (k === " ") {
      ev.preventDefault();
      if (takeRecorder.isReviewing()) takeRecorder.togglePlay();
      else toggleMicListening();
    } else if (k === "d") {
      els.btnDrone.click();
    } else if (k === "f") {
      els.btnFreeze.click();
    } else if (k === "a") {
      els.btnAbCompare.click();
    } else if (k === "g") {
      guideModal?.open();
    } else if (k === "l") {
      cycleStageLens();
    } else if (k === "m") {
      toggleLessonDemo();
    } else if (k === "z") {
      toggleZenMode();
    } else if (k === "escape" && zenMode) {
      toggleZenMode(false);
    } else if (/^[1-8]$/.test(k) && activeGrid?.degrees?.length) {
      const deg = activeGrid.degrees[Number(k) - 1];
      if (deg) {
        playDegreeReference(deg, 900);
        showToast(deg.degree + "º " + deg.label + " · " + deg.primaryAbsCents.toFixed(1) + "¢", 1500);
      }
    }
  });

  window.addEventListener("hashchange", () => {
    if (!restoreFromLocationHash()) return;
    els.selectMode.value = state.mode;
    els.selectJinsFilter.value = state.jinsFilter;
    els.selectTolerance.value = String(state.toleranceCents);
    canvasCtrl.setToleranceCents(state.toleranceCents);
    callLock.setToleranceCents(state.toleranceCents);
    els.inputA4.value = String(state.a4Hz);
    applyTheme(state.themeId);
    populateEntitySelect();
    populateRootSelect();
    populateTemperamentSelects();
    applyInstrumentProfile(state.instrumentProfileId, false);
    rebuildModalGrid();
  applyLanguage(state.lang);
    showToast(tMelo(state.lang, "linkRestored"), 2600);
  });

  // === ONDA M2: RELEASE IOS AUDIO SESSION ON HIDE/FREEZE ===
  function suspendAllActiveAudio({ releaseMic = false } = {}) {
    try { phraseSim.stop(); } catch {}
    try { dyadSynth.stop(); } catch {}
    try { synth.panicStop(); } catch {}
    try { if (takeRecorder.isRecording()) takeRecorder.stopRecording(); } catch {}
    try { wakeLock?.setActive?.(false); } catch {}
    try { wakeLock?.release?.(); } catch {}
    if (releaseMic) {
      try { stopPitchListening(); } catch {}
      try { if (typeof setMicSessionActive === "function") setMicSessionActive(false); } catch {}
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      suspendAllActiveAudio({ releaseMic: true });
    }
  });
  window.addEventListener("freeze", () => {
    suspendAllActiveAudio({ releaseMic: true });
  });

  // Guardas de segurança em fase de captura para uploads .scl e .sayrpack
  const sclInputEl = document.getElementById("input-import-scl");
  sclInputEl?.addEventListener("change", (ev) => {
    const inp = /** @type {HTMLInputElement} */ (ev.currentTarget);
    const verdict = validateImportedFile(inp.files?.[0], { allowedExts: [".scl", ".txt"], maxBytes: MAX_SCL_BYTES });
    if (!verdict.ok) {
      ev.stopImmediatePropagation();
      inp.value = "";
      showToast(verdict.reason, 2800);
    }
  }, { capture: true });

  const packInputEl = document.getElementById("input-import-pack");
  packInputEl?.addEventListener("change", (ev) => {
    const inp = /** @type {HTMLInputElement} */ (ev.currentTarget);
    const verdict = validateImportedFile(inp.files?.[0], { allowedExts: [".sayrpack", ".oudpack", ".json"], maxBytes: MAX_PACK_BYTES });
    if (!verdict.ok) {
      ev.stopImmediatePropagation();
      inp.value = "";
      showToast(verdict.reason, 2800);
    }
  }, { capture: true });

  window.addEventListener("pagehide", () => {
    suspendAllActiveAudio({ releaseMic: true });
    try { takeRecorder.dispose(); } catch {}
  });
}

// =========================================================================
// BOOTSTRAP
// =========================================================================
function init() {
  const restoredFromLink = restoreFromLocationHash();
  els.selectMode.value = state.mode;
  els.selectJinsFilter.value = state.jinsFilter;
  els.selectTolerance.value = String(state.toleranceCents);
  canvasCtrl.setToleranceCents(state.toleranceCents);
  callLock.setToleranceCents(state.toleranceCents);
  populateThemeAndLangSelects();
  applyTheme(state.themeId);
  populateEntitySelect();
  populateRootSelect();
  populateTemperamentSelects();

  els.inputA4.value = String(state.a4Hz);
  els.selectBassBias.value = getBassSubHarmonicBias();

  populateRegionalPresets();
  populateInstrumentSelect();
  applyInstrumentProfile(state.instrumentProfileId, false);
  bindEvents();
  rebuildModalGrid();
  cmdPalette = createCommandPalette({
    backdropEl: els.cmdPaletteBackdrop,
    inputEl: els.cmdPaletteInput,
    listEl: els.cmdPaletteList,
    getCommands: buildPaletteCommands,
    getEmptyText: () => tMelo(state.lang, "cmdEmpty")
  });
  guideModal = createGuideModalView({
    backdropEl: els.guideModalBackdrop,
    searchInputEl: els.guideSearchInput,
    navEl: els.guideChapterNav,
    bodyEl: els.guideChapterBody,
    closeBtnEl: els.btnGuideClose,
    getLang: () => state.lang,
    onAction: handleGuideAction
  });
  applyLanguage(state.lang);
  populateEdoSelect();
  renderPracticeHistory();
  setDrawerOpen(false);
  if (restoredFromLink) {
    showToast(tMelo(state.lang, "linkRestored"), 2600);
  }
  listAudioInputDevices().then(populateAudioDevices).catch(() => {});
  const meloCalibSlot = document.getElementById("melo-audio-calib-slot");
  if (meloCalibSlot) {
    mountAudioCalibrationPanel(meloCalibSlot, {
      lang: state.lang || "pt",
      showRoomControl: true,
      getCaptureConfig: getCaptureSignalConfig,
      setCaptureConfig: setCaptureSignalConfig,
      applyCapturePreset,
      getMasterConfig: () => synth.getMasterSignalConfig(),
      setMasterConfig: (p) => synth.setMasterSignalConfig(p),
      applyMasterPreset: (id) => synth.applyMasterFxPreset(id),
      isListening: isPitchListening,
      calibrateNoiseFloor: calibrateCaptureNoiseFloor,
      onCalibrationResult: (res) => {
        if (els.inputNoiseGate) els.inputNoiseGate.value = String(res.suggestedGate);
        if (els.noiseGateValue) els.noiseGateValue.textContent = Number(res.suggestedGate).toFixed(3);
      },
      onNotify: (msg) => { showToast(msg, 2600); }
    });
  }
  try {
    if (typeof BroadcastChannel === "function") {
      const syncCh = new BroadcastChannel("sayr-audio-labs-sync");
      syncCh.addEventListener("message", (ev) => {
        const msg = ev?.data;
        if (!msg || msg.type !== "SAYR_SYNC_STATE") return;
        let changed = false;
        if (msg.mode === "MAQAM" || msg.mode === "JINS") {
          state.mode = msg.mode;
          els.selectMode.value = state.mode;
          populateEntitySelect();
          changed = true;
        }
        if (typeof msg.entityId === "string" && msg.entityId) {
          const bare = msg.entityId.replace(/^(maqam_|jins_|scale_)/, "");
          const opts = Array.from(els.selectEntity.options);
          const match = opts.find((o) => o.value === msg.entityId || o.value === bare || o.value === "maqam_" + bare);
          if (match) {
            state.entityId = match.value;
            els.selectEntity.value = match.value;
            changed = true;
          }
        }
        if (Number.isFinite(Number(msg.rootQ))) {
          state.rootQ = ((Math.trunc(Number(msg.rootQ)) % 24) + 24) % 24;
          els.selectRoot.value = String(state.rootQ);
          changed = true;
        }
        if (Number.isFinite(Number(msg.a4Hz))) {
          state.a4Hz = setPitchReferenceA4Hz(Number(msg.a4Hz));
          els.inputA4.value = String(state.a4Hz);
          changed = true;
        }
        if (typeof msg.instrumentProfileId === "string" && msg.instrumentProfileId) {
          applyInstrumentProfile(msg.instrumentProfileId, false);
          els.selectInstrument.value = state.instrumentProfileId;
          changed = true;
        }
        if (changed) rebuildModalGrid();
      });
    }
  } catch {}
}

  if ("serviceWorker" in navigator && window.isSecureContext) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

init();


  // Modo Daltonismo (acessibilidade cromática persistida em localStorage)
  const MELO_CB_KEY = "sayr_melo_colorblind_v1";
  let meloColorblind = (() => {
    try { return typeof window !== "undefined" && window.localStorage?.getItem(MELO_CB_KEY) === "1"; } catch { return false; }
  })();
  const applyMeloColorblindDom = () => {
    if (typeof document === "undefined" || !document.body) return;
    document.body.dataset.colorblind = meloColorblind ? "1" : "0";
    const btnCb = document.getElementById("btn-menu-colorblind");
    if (btnCb) {
      btnCb.setAttribute("aria-pressed", String(meloColorblind));
      btnCb.classList.toggle("is-active", meloColorblind);
    }
  };
  applyMeloColorblindDom();
  document.getElementById("btn-menu-colorblind")?.addEventListener("click", () => {
    meloColorblind = !meloColorblind;
    try { window.localStorage?.setItem(MELO_CB_KEY, meloColorblind ? "1" : "0"); } catch {}
    applyMeloColorblindDom();
    if (typeof renderAll === "function") renderAll();
  });

  // Ponte BroadcastChannel live unificada + Sessão Conectada (sayr-core v2.8.0)
  const __syncPill = document.getElementById("melograph-sync-pill");
  const __syncCount = document.getElementById("melograph-sync-count");
  const SYNC_PILL_COPY = {
    pt: (n) => (n === 1 ? "1 estúdio" : n + " estúdios"),
    en: (n) => (n === 1 ? "1 studio" : n + " studios"),
    es: (n) => (n === 1 ? "1 estudio" : n + " estudios"),
    fr: (n) => (n === 1 ? "1 studio" : n + " studios"),
    ar: (n) => (n === 1 ? "استوديو 1" : n + " استوديوهات"),
    tr: (n) => (n === 1 ? "1 stüdyo" : n + " stüdyo")
  };
  let __lastPeerCount = 0;
  const updateMeloSyncPill = (count = __lastPeerCount) => {
    __lastPeerCount = count;
    if (!__syncPill || !__syncCount) return;
    __syncPill.hidden = count <= 0;
    const fmt = SYNC_PILL_COPY[state.lang] || SYNC_PILL_COPY.pt;
    __syncCount.textContent = fmt(count);
  };

  const __meloSyncBridge = createSayrSyncBridge({
    appId: "melograph",
    getSnapshot: () => ({
      themeId: state.themeId,
      archId: document.documentElement?.dataset?.shape || "fluid",
      lang: state.lang || "pt",
      a4Hz: state.a4Hz || 440,
      rootQ: state.rootQ ?? 0,
      entityId: state.entityId,
      mode: state.mode,
      temperamentId: state.temperamentId
    }),
    onPeersChange: (peers) => {
      updateMeloSyncPill(Array.isArray(peers) ? peers.length : 0);
    },
    onLiveNote: (note) => {
      if (!note || typeof onPitchDetection !== "function") return;
      if (note.kind === "on" && Number.isFinite(note.freqHz) && note.freqHz >= 45 && note.freqHz <= 2200) {
        onPitchDetection({ active: true, freqHz: note.freqHz, rawDetectedHz: note.freqHz, rms: 0.35, clarity: 0.99 });
      } else if (note.kind === "off") {
        onPitchDetection({ active: false });
      }
    },
    onPracticeSession: (sess) => {
      if (!sess || typeof state !== "object") return;
      if (sess.entityId && els?.selectEntity) {
        const bare = String(sess.entityId).replace(/^(maqam_|jins_|scale_)/, "");
        const match = Array.from(els.selectEntity.options || []).find((o) => o.value === sess.entityId || o.value === bare || o.value === "maqam_" + bare);
        if (match) {
          state.entityId = match.value;
          els.selectEntity.value = match.value;
        }
      }
      if (Number.isFinite(sess.rootQ)) {
        state.rootQ = sess.rootQ;
        if (els?.selectRoot) els.selectRoot.value = String(state.rootQ);
      }
      if (sess.temperamentId && els?.selectTemperament) {
        const tMatch = Array.from(els.selectTemperament.options || []).find((o) => o.value === sess.temperamentId);
        if (tMatch) {
          state.temperamentId = tMatch.value;
          els.selectTemperament.value = tMatch.value;
        }
      }
      if (typeof rebuildAll === "function") rebuildAll();
    },
    onContextPatch: (patch) => {
      if (!patch || typeof state !== "object" || !state) return;
      let changed = false;
      if (patch.mode && typeof els === "object" && els?.selectMode) {
        state.mode = patch.mode;
        els.selectMode.value = state.mode;
        if (typeof populateEntitySelect === "function") populateEntitySelect();
        changed = true;
      }
      if (patch.entityId && typeof els === "object" && els?.selectEntity) {
        const bare = String(patch.entityId).replace(/^(maqam_|jins_|scale_)/, "");
        const opts = Array.from(els.selectEntity.options || []);
        const match = opts.find((o) => o.value === patch.entityId || o.value === bare || o.value === "maqam_" + bare);
        if (match) {
          state.entityId = match.value;
          els.selectEntity.value = match.value;
          changed = true;
        }
      }
      if (Number.isFinite(patch.rootQ)) {
        state.rootQ = patch.rootQ;
        if (typeof els === "object" && els?.selectRoot) els.selectRoot.value = String(state.rootQ);
        changed = true;
      }
      if (Number.isFinite(patch.a4Hz) && typeof setPitchReferenceA4Hz === "function") {
        state.a4Hz = setPitchReferenceA4Hz(patch.a4Hz);
        if (typeof els === "object" && els?.inputA4) els.inputA4.value = String(state.a4Hz);
        changed = true;
      }
      if (patch.themeId && typeof applyTheme === "function") {
        applyTheme(patch.themeId, patch.archId || undefined);
        changed = true;
      }
      if (patch.lang && typeof applyLanguage === "function") {
        applyLanguage(patch.lang);
        changed = true;
      }
      if (changed && typeof rebuildModalGrid === "function") {
        rebuildModalGrid();
      }
    }
  });
  if (typeof window !== "undefined") {
    window.addEventListener("pointerup", () => {
      if (typeof state === "object" && state) {
        __meloSyncBridge.publishContext({
          themeId: state.themeId,
          archId: document.documentElement?.dataset?.shape || "fluid",
          lang: state.lang || "pt",
          a4Hz: state.a4Hz || 440,
          rootQ: state.rootQ ?? 0,
          entityId: state.entityId,
          mode: state.mode,
          temperamentId: state.temperamentId
        });
      }
    }, { passive: true });
    window.addEventListener("pagehide", () => __meloSyncBridge.close(), { once: true });
  }

// Laboratório de Física Sonora (Sayr Melograph v4.0.0) + Atalho Modo Professor no Menu ⋯
const __meloPhysicsHost = document.getElementById("physics-lab-slot");
const __meloPhysicsLabCtrl = __meloPhysicsHost ? createPhysicsLabView(__meloPhysicsHost, {
  getBaseHz: () => {
    const a4 = Number(state?.a4Hz) || 440;
    const rq = Number(state?.rootQ) || 0;
    return a4 * Math.pow(2, (rq - 18) / 24);
  },
  getA4Hz: () => Number(state?.a4Hz) || 440,
  getRootPc: () => Math.floor((((Number(state?.rootQ) || 0) % 24) + 24) % 24 / 2),
  getScaleCents: () => {
    try {
      const steps = Array.isArray(activeTuning?.stepsCents) ? activeTuning.stepsCents : [];
      return steps.length ? steps : [0, 200, 350, 500, 700, 900, 1050, 1200];
    } catch {
      return [0, 200, 350, 500, 700, 900, 1050, 1200];
    }
  },
  onPlayFreq: (freqHz, label) => {
    if (typeof refSynth?.playTone === "function") refSynth.playTone(freqHz, 0.9);
    else if (typeof refSynth?.playFrequency === "function") refSynth.playFrequency(freqHz, 0.9);
    if (typeof showToast === "function" && label) showToast(label + " · " + freqHz.toFixed(1) + " Hz", 1500);
  }
}) : null;

document.getElementById("btn-menu-teacher")?.addEventListener("click", () => {
  if (els?.settingsPopover) els.settingsPopover.hidden = true;
  if (els?.btnSettingsPopover) els.btnSettingsPopover.setAttribute("aria-expanded", "false");
  const ws = document.getElementById("sayr-workspace");
  const drawerBtn = document.getElementById("btn-drawer-toggle");
  if (ws && ws.classList.contains("is-drawer-closed") && drawerBtn) drawerBtn.click();
  const studioTab = document.getElementById("tab-btn-studio");
  if (studioTab) studioTab.click();
  const assignSec = document.querySelector('[aria-label="Professor / Aluno .sayrpack"]');
  if (assignSec && typeof assignSec.scrollIntoView === "function") {
    assignSec.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
});
if (__meloPhysicsLabCtrl) void __meloPhysicsLabCtrl;

// Onda 4+5 (v2.14.0): Foco no Observatório Acústico com persistência local
{
  const meloFocusKey = "sayr_melo_compact_hud_v1";
  const meloFocusBtn = document.getElementById("btn-observatory-compact");
  const applyMeloFocus = (on) => {
    document.body.classList.toggle("melograph-compact-hud", Boolean(on));
    if (meloFocusBtn) meloFocusBtn.setAttribute("aria-pressed", String(Boolean(on)));
    try { window.localStorage?.setItem(meloFocusKey, on ? "1" : "0"); } catch {}
    window.dispatchEvent(new Event("resize"));
  };
  try { if (window.localStorage?.getItem(meloFocusKey) === "1") applyMeloFocus(true); } catch {}
  meloFocusBtn?.addEventListener("click", () => applyMeloFocus(!document.body.classList.contains("melograph-compact-hud")));
}

// Painel de Stand-By: Linguagem Pedagógica Clara & Paridade 6 Idiomas
{
  const IDLE_SANCTUARY_COPY = {
    pt: {
      heading: "Entonação Viva em Tempo Real",
      desc: "Visualize sua voz ou instrumento em tempo real sobre os graus do Maqam — ou ouça uma frase guiada do Sayr.",
      mic: "Ativar Microfone",
      demo: "Ouvir Demonstração",
      scale: "Tocar Escala",
      hint1: "Clique nos graus à esquerda para referência auditiva",
      hint2: "Espaço: Mic · D: Drone · L: Polar 360°"
    },
    en: {
      heading: "Live Intonation Canvas",
      desc: "Visualize your voice or instrument in real time over the Maqam degrees — or hear a guided Sayr phrase.",
      mic: "Enable Microphone",
      demo: "Play Demo",
      scale: "Play Scale",
      hint1: "Click degrees on the left for pitch reference",
      hint2: "Space: Mic · D: Drone · L: Polar 360°"
    },
    es: {
      heading: "Entonación Viva en Tiempo Real",
      desc: "Visualiza tu voz o instrumento en tiempo real sobre los grados del Maqam — o escucha una frase guiada del Sayr.",
      mic: "Activar Micrófono",
      demo: "Oír Demostración",
      scale: "Tocar Escala",
      hint1: "Pulsa los grados a la izquierda como referencia auditiva",
      hint2: "Espacio: Mic · D: Bordón · L: Polar 360°"
    },
    fr: {
      heading: "Intonation Vivante en Temps Réel",
      desc: "Visualisez votre voix ou instrument en temps réel sur les degrés du Maqam — ou écoutez une phrase guidée du Sayr.",
      mic: "Activer le Micro",
      demo: "Écouter la Démo",
      scale: "Jouer la Gamme",
      hint1: "Cliquez sur les degrés à gauche comme référence auditive",
      hint2: "Espace : Micro · D : Bourdon · L : Polaire 360°"
    },
    ar: {
      heading: "رسم النغمة الحيّ بالزمن الحقيقي",
      desc: "تتبّع صوتك أو آلتك مباشرةً فوق درجات المقام — أو استمع إلى جملة سير إرشادية.",
      mic: "تفعيل الميكروفون",
      demo: "استماع للعرض",
      scale: "عزف السلم",
      hint1: "انقر على الدرجات يساراً للاستماع المرجعي",
      hint2: "مسافة: ميكروفون · D: قرار مستمر · L: قطبي 360°"
    },
    tr: {
      heading: "Gerçek Zamanlı Entonasyon İzleyici",
      desc: "Sesinizi veya enstrümanınızı makam dereceleri üzerinde canlı izleyin — ya da rehberli bir Seyir cümlesi dinleyin.",
      mic: "Mikrofonu Aç",
      demo: "Örneği Dinle",
      scale: "Diziyi Çal",
      hint1: "Referans ses için soldaki derecelere tıklayın",
      hint2: "Boşluk: Mik · D: Dem · L: Kutupsal 360°"
    }
  };

  const idleOverlay = document.getElementById("melograph-idle-overlay");
  const idleBadge = document.getElementById("idle-maqam-badge");
  const btnIdleMic = document.getElementById("btn-idle-mic");
  const btnIdleDemo = document.getElementById("btn-idle-demo");
  initSayrTermPopover({ getLang: () => state.lang });
  const btnIdleMicro = document.getElementById("btn-idle-micro-train");
  if (btnIdleMicro) {
    btnIdleMicro.addEventListener("click", () => {
      if (els.selectCallMode) {
        els.selectCallMode.value = "MICRO_FOCUS";
        els.selectCallMode.dispatchEvent(new Event("change"));
      }
      els.btnCallLock?.click();
      if (!state.micActive) els.btnMic?.click();
      syncIdleSanctuary();
    });
  }
  const btnQuickCompare = document.getElementById("btn-quick-compare-cycle");
  if (btnQuickCompare && els.selectCompare) {
    const compareOrder = ["turkish_53tet", "just_5limit", ""];
    btnQuickCompare.addEventListener("click", () => {
      const cur = els.selectCompare.value || "";
      const next = compareOrder[(compareOrder.indexOf(cur) + 1) % compareOrder.length];
      const hasOpt = Array.from(els.selectCompare.options || []).some((o) => o.value === next);
      els.selectCompare.value = hasOpt ? next : "";
      els.selectCompare.dispatchEvent(new Event("change"));
    });
  }
  const btnIdleScale = document.getElementById("btn-idle-scale");

  const syncIdleI18n = () => {
    const c = IDLE_SANCTUARY_COPY[state.lang] || IDLE_SANCTUARY_COPY.pt;
    const setTxt = (id, v) => { const n = document.getElementById(id); if (n) n.textContent = v; };
    setTxt("idle-heading", c.heading);
    setTxt("idle-desc", c.desc);
    setTxt("idle-cta-mic", c.mic);
    setTxt("idle-cta-demo", c.demo);
    setTxt("idle-cta-scale", c.scale);
    setTxt("idle-hint-1", c.hint1);
    setTxt("idle-hint-2", c.hint2);
    updateMeloSyncPill(__lastPeerCount);
  };

  const syncIdleBadge = () => {
    if (!idleBadge) return;
    const modalTxt = els.modalPillSummary?.textContent?.trim() || "Maqam Rast · C";
    const tuningTxt = els.tuningPillSummary?.textContent?.trim() || "24-TET";
    idleBadge.textContent = modalTxt + " · " + tuningTxt;
  };

  const setIdleVisible = (visible) => {
    if (!idleOverlay) return;
    idleOverlay.hidden = !visible;
  };

  syncIdleBadge();
  syncIdleI18n();

  btnIdleMic?.addEventListener("click", () => {
    setIdleVisible(false);
    els.btnMic?.click();
  });

  btnIdleDemo?.addEventListener("click", () => {
    setIdleVisible(false);
    els.btnMissionDemo?.click();
  });

  btnIdleScale?.addEventListener("click", () => {
    setIdleVisible(false);
    els.btnPlayScale?.click();
  });

  // Oculta automaticamente ao iniciar captura, demo, Call & Lock, gravação ou clique no palco
  [els.btnMic, els.btnMissionDemo, els.btnDossierDemo, els.btnCallLock, els.btnTakeRec, els.btnPlayScale, els.btnAbCompare].forEach((btn) => {
    btn?.addEventListener("click", () => setIdleVisible(false));
  });
  els.canvas?.addEventListener("pointerdown", () => setIdleVisible(false));

  // Reexibe o santuário quando o usuário limpa a sessão sem mic/demo ativos
  els.btnClear?.addEventListener("click", () => {
    canvasCtrl.setReferenceTakeGhost?.(null);
    syncIdleBadge();
    if (!isPitchListening() && !phraseSim.isPlaying()) {
      setIdleVisible(true);
    }
  });

  // Mantém a assinatura modal/afinação e idioma sincronizados no santuário
  [els.selectMode, els.selectEntity, els.selectRoot, els.selectTemperament, els.selectCompare].forEach((sel) => {
    sel?.addEventListener("change", () => window.setTimeout(syncIdleBadge, 0));
  });
  els.selectLang?.addEventListener("change", () => window.setTimeout(syncIdleI18n, 0));
}

applyRuntimeProfileToDom();
