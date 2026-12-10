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
import {
  INSTRUMENT_PROFILES,
  getInstrumentProfileById,
  loadSavedInstrumentProfileId,
  saveInstrumentProfileId
} from "./core/instrumentProfiles.js";
import { createExpressiveAnalyzer } from "./core/expressiveAnalyzer.js";
import { createTakeRecorder } from "./audio/takeRecorder.js";
import {
  SAYR_THEMES,
  loadSavedThemeId,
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
import { getExperimentalSclById, getContextualTip } from "./core/learningGuide.js";
import { buildSayrPack, parseSayrPack } from "./core/sayrPack.js";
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
  drawerOpen: true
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
  selectLang: /** @type {HTMLSelectElement} */ (document.getElementById("select-lang")),
  btnShareLink: /** @type {HTMLButtonElement} */ (document.getElementById("btn-share-link")),
  btnCmdK: /** @type {HTMLButtonElement} */ (document.getElementById("btn-cmd-k")),
  cmdPaletteBackdrop: /** @type {HTMLElement} */ (document.getElementById("cmd-palette-backdrop")),
  cmdPaletteInput: /** @type {HTMLInputElement} */ (document.getElementById("cmd-palette-input")),
  cmdPaletteList: /** @type {HTMLElement} */ (document.getElementById("cmd-palette-list")),
  btnGuide: /** @type {HTMLButtonElement} */ (document.getElementById("btn-guide")),
  btnSettingsPopover: /** @type {HTMLButtonElement} */ (document.getElementById("btn-settings-popover")),
  settingsPopover: /** @type {HTMLElement} */ (document.getElementById("settings-popover")),
  btnOpenOud: /** @type {HTMLButtonElement} */ (document.getElementById("btn-open-oud")),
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
let lastDiagRenderTs = 0;
let toastTimer = 0;

const synth = createReferenceSynth();
const expressive = createExpressiveAnalyzer();
const strobeHud = createStrobeHudView(els.strobeHud);
const canvasCtrl = createMelographCanvasController(els.canvas, {
  windowSeconds: state.windowSeconds,
  toleranceCents: state.toleranceCents,
  onTakeSeek: (ratio) => {
    takeRecorder.seekToRatio(ratio);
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
    els.btnTakeRec.textContent = rec ? "■ Parar Take" : "● Gravar Take";
    if (rec) {
      updateStagePill("GRAVANDO TAKE · Áudio + curva de pitch sincronizados");
    }
  },
  onTakeReady: (info) => {
    canvasCtrl.setFrozen(false);
    els.btnFreeze.classList.remove("is-active");
    els.btnFreeze.setAttribute("aria-pressed", "false");
    els.btnFreeze.textContent = "Congelar";
    canvasCtrl.setTakeReview({
      samples: info.samples,
      startTs: info.startTs,
      endTs: info.endTs,
      playheadRatio: 0,
      loopA: null,
      loopB: null,
      loopEnabled: false
    });
    els.takeReplayBar.hidden = false;
    window.setTimeout(() => canvasCtrl.resize(), 30);
    updateStagePill("TAKE PRONTO (" + formatMmSs(info.durationSec) + ") · Clique na curva para navegar ou marque A–B");
    showToast("Take gravado (" + info.samples.length + " amostras · " + formatMmSs(info.durationSec) + ").");
  },
  onPlayheadUpdate: (info) => {
    canvasCtrl.updateTakePlayhead(info.ratio);
    els.btnTakePlay.textContent = info.playing ? "⏸ Pausar" : "▶ Reproduzir";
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
  const map = [
    { id: "analysis", btn: els.tabBtnAnalysis, panel: els.tabPanelAnalysis },
    { id: "tuning", btn: els.tabBtnTuning, panel: els.tabPanelTuning },
    { id: "studio", btn: els.tabBtnStudio, panel: els.tabPanelStudio }
  ];
  map.forEach((item) => {
    const active = item.id === tabId;
    item.btn.classList.toggle("is-active", active);
    item.btn.setAttribute("aria-selected", String(active));
    item.panel.hidden = !active;
  });
}

function setSettingsPopoverOpen(open) {
  const next = Boolean(open);
  els.settingsPopover.hidden = !next;
  els.btnSettingsPopover.setAttribute("aria-expanded", String(next));
  els.btnSettingsPopover.classList.toggle("is-active", next);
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
    els.progressMetaText.textContent = "Conclua um Call & Lock ou clique em Registrar para acompanhar sua evolução.";
    return;
  }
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
  SAYR_THEMES.forEach((th) => {
    const opt = document.createElement("option");
    opt.value = th.id;
    opt.textContent = (th.scheme === "dark" ? "☾ " : "☀ ") + th.name;
    els.selectTheme.appendChild(opt);
  });
  els.selectTheme.value = state.themeId;

  els.selectLang.replaceChildren();
  SUPPORTED_LANGS.forEach((lg) => {
    const opt = document.createElement("option");
    opt.value = lg.id;
    opt.textContent = lg.label;
    els.selectLang.appendChild(opt);
  });
  els.selectLang.value = state.lang;
}

function applyTheme(themeId) {
  const applied = applyThemeToDocument(themeId);
  state.themeId = applied.id;
  els.selectTheme.value = applied.id;
  canvasCtrl.refreshTheme();
}

function applyLanguage(lang) {
  state.lang = applyLangToDocument(lang);
  els.selectLang.value = state.lang;
  els.btnMicLabel.textContent = isPitchListening() ? tMelo(state.lang, "btnStop") : tMelo(state.lang, "btnListen");
  els.btnDrone.textContent = tMelo(state.lang, "btnDrone");
  els.btnFreeze.textContent = canvasCtrl.isFrozen() ? tMelo(state.lang, "btnResume") : tMelo(state.lang, "btnFreeze");
  els.btnGhost.textContent = tMelo(state.lang, "btnGhost");
  els.btnCallLock.textContent = tMelo(state.lang, "btnCallLock");
  els.btnBlindLock.textContent = tMelo(state.lang, "btnBlind");
  els.btnPlayTarget.textContent = tMelo(state.lang, "btnPlayTarget");
  els.btnAbCompare.textContent = tMelo(state.lang, "btnAbCompare");
  els.btnHistogram.textContent = tMelo(state.lang, "btnHistogram");
  els.btnClear.textContent = tMelo(state.lang, "btnClear");
  els.btnTakeRec.textContent = takeRecorder.isRecording() ? tMelo(state.lang, "btnStopTake") : tMelo(state.lang, "btnRecTake");
  els.btnApplyPreset.textContent = tMelo(state.lang, "btnApply");
  els.btnResetOffsets.textContent = tMelo(state.lang, "btnReset");
  els.btnExportScl.textContent = tMelo(state.lang, "btnExportScl");
  updateContextTip();
  guideModal?.refresh();
}

function copyShareableLink() {
  const hash = encodeSessionHash(state);
  els.btnShareLink.dataset.lastHash = hash;
  const fullUrl = window.location.origin + window.location.pathname + hash;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    navigator.clipboard.writeText(fullUrl).catch(() => {});
  }
  showToast(tMelo(state.lang, "linkCopied"), 2600);
  return fullUrl;
}

function restoreFromLocationHash() {
  const decoded = decodeSessionHash(window.location.hash);
  if (!decoded) return false;
  state.mode = decoded.mode;
  if (decoded.entityId) state.entityId = decoded.entityId;
  if (decoded.rootQ !== null) state.rootQ = decoded.rootQ;
  state.jinsFilter = decoded.jinsFilter;
  if (decoded.temperamentId) state.temperamentId = decoded.temperamentId;
  if (decoded.compareTemperamentId !== undefined) state.compareTemperamentId = decoded.compareTemperamentId;
  if (decoded.a4Hz !== null) state.a4Hz = setPitchReferenceA4Hz(decoded.a4Hz);
  if (decoded.instrumentProfileId) state.instrumentProfileId = decoded.instrumentProfileId;
  if (decoded.toleranceCents !== null) state.toleranceCents = decoded.toleranceCents;
  if (decoded.themeId) state.themeId = decoded.themeId;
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
      label: (th.scheme === "dark" ? "☾ " : "☀ ") + th.name,
      keywords: "theme tema " + th.scheme + " " + th.id,
      run: () => applyTheme(th.id)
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
    els.exprVibratoMeta.textContent = "Hazza " + clsMap[vib.classification];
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
    const metaEl = document.createElement("span");
    metaEl.textContent = `${actionMap[deg.adviceCode]} · σ ${deg.stdDevCents}¢`;

    const centsEl = document.createElement("span");
    centsEl.dir = "ltr";
    centsEl.textContent = `${formatSignedNumber(deg.avgCents, 1)}¢`;

    row.append(noteEl, metaEl, centsEl);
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
    state.drawerOpen = !state.drawerOpen;
    els.workspace.classList.toggle("is-drawer-closed", !state.drawerOpen);
    els.btnDrawerToggle.setAttribute("aria-expanded", String(state.drawerOpen));
    window.setTimeout(() => canvasCtrl.resize(), 40);
  });

  els.btnFreeze.addEventListener("click", () => {
    const next = !canvasCtrl.isFrozen();
    canvasCtrl.setFrozen(next);
    els.btnFreeze.classList.toggle("is-active", next);
    els.btnFreeze.setAttribute("aria-pressed", String(next));
    els.btnFreeze.textContent = next ? "Retomar" : "Congelar";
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
      els.btnFreeze.textContent = "Congelar";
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
      els.btnFreeze.textContent = "Congelar";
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
    els.btnTakeRec.textContent = "● Gravar Take";
    window.setTimeout(() => canvasCtrl.resize(), 30);
    els.btnFreeze.classList.remove("is-active");
    els.btnFreeze.setAttribute("aria-pressed", "false");
    els.btnFreeze.textContent = "Congelar";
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

  els.selectTheme.addEventListener("change", () => {
    applyTheme(els.selectTheme.value);
  });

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

  els.btnSettingsPopover.addEventListener("click", (ev) => {
    ev.stopPropagation();
    setSettingsPopoverOpen(els.settingsPopover.hidden);
  });

  document.addEventListener("click", (ev) => {
    if (!els.settingsPopover.hidden && !els.settingsPopover.contains(/** @type {Node} */ (ev.target)) && ev.target !== els.btnSettingsPopover) {
      setSettingsPopoverOpen(false);
    }
  });

  els.tabBtnAnalysis.addEventListener("click", () => setActiveDrawerTab("analysis"));
  els.tabBtnTuning.addEventListener("click", () => setActiveDrawerTab("tuning"));
  els.tabBtnStudio.addEventListener("click", () => setActiveDrawerTab("studio"));

  els.btnOpenOud.addEventListener("click", () => {
    const targetUrl = OUD_VISUALIZER_URL + encodeSessionHash(state);
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  });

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
    showToast("Pacote .sayrpack carregado: " + pack.title, 2800);
  });

  els.btnPlayScale.addEventListener("click", () => {
    playActiveScalePreview();
  });

  els.btnZenMode.addEventListener("click", () => {
    toggleZenMode();
  });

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

  window.addEventListener("pagehide", () => {
    wakeLock.setActive(false);
    takeRecorder.dispose();
    synth.panicStop();
    stopPitchListening();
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
  if (restoredFromLink) {
    showToast(tMelo(state.lang, "linkRestored"), 2600);
  }
  listAudioInputDevices().then(populateAudioDevices).catch(() => {});
}

  if ("serviceWorker" in navigator && window.isSecureContext) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

init();
