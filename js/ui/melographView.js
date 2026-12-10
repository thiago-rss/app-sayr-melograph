import { toolT } from "../core/i18nToolsLocales.js";
// @ts-check
import { uiIcon } from "./icons.js";
/**
 * Melógrafo Guiado & Raio-X de Taqsim (Etapa 3)
 * Analisa a performance em tempo real via detector YIN ou Zahfa/Hazza,
 * sobrepõe o trilho fantasma do Sayr/escala ativa, monta o Heatmap 24-TET
 * e gera diagnóstico automático de tendência de afinação por grau e Jins.
 */

import { showToast } from "./toastView.js";
import { formatMmSs, sanitizeCsvCell } from "../core/uiRuntime.js";

/**
 * Formata amostras capturadas do Melógrafo em CSV (UTF-8) para análise externa.
 * @param {Array<{ ts: number, pcq: number, label: string, cents: number, status: string, freqHz: number }>} samplesList
 */
export function formatMelographCsv(samplesList) {
  const rows = ["index,elapsed_ms,note_24tet,pcq,freq_hz,cents_off,status"];
  const list = Array.isArray(samplesList) ? samplesList : [];
  const t0 = list.length ? list[0].ts : 0;
  list.forEach((s, idx) => {
    const elapsed = Math.max(0, Math.round((Number(s.ts) || t0) - t0));
    const hz = Number.isFinite(s.freqHz) ? Number(s.freqHz).toFixed(2) : "0.00";
    const cents = Number.isFinite(s.cents) ? Number(s.cents).toFixed(1) : "0.0";
    const lbl = sanitizeCsvCell(String(s.label || ""));
    const statusCell = sanitizeCsvCell(String(s.status || "CLOSE"));
    const pcqCell = Number.isFinite(Number(s.pcq)) ? Math.trunc(Number(s.pcq)) : 0;
    rows.push(`${idx + 1},${elapsed},${lbl},${pcqCell},${hz},${cents},${statusCell}`);
  });
  return rows.join("\n");
}

/**
 * Constrói o trilho fantasma (ghost track) do Sayr ou da escala/Jins ativo
 * para guiar visualmente a afinação no Melógrafo.
 *
 * @param {any} activeStruct
 * @param {Array<{ flat?: string, micro?: boolean }>} pitchClasses24
 * @param {number} [sayrPhraseIndex=0]
 * @returns {{
 *   source: "SAYR" | "SCALE",
 *   entityName: string,
 *   steps: Array<{
 *     stepIndex: number,
 *     offsetQ: number,
 *     pcq: number,
 *     label: string,
 *     degree: string,
 *     micro: boolean,
 *     jinsRole: "LOWER" | "UPPER" | "GHAMMAZ",
 *     idealCentsDev: number
 *   }>
 * }}
 */
/**
 * Escolhe o primeiro MIME de áudio suportado pelo MediaRecorder (Chrome, Firefox, Safari/iOS).
 * @param {(mime: string) => boolean} [isTypeSupportedFn]
 * @returns {{ mimeType: string, ext: string }}
 */
export function pickSupportedAudioMimeType(isTypeSupportedFn) {
  const checker = typeof isTypeSupportedFn === "function"
    ? isTypeSupportedFn
    : (typeof MediaRecorder !== "undefined" && typeof MediaRecorder.isTypeSupported === "function"
      ? (m) => MediaRecorder.isTypeSupported(m)
      : () => false);
  const candidates = [
    { mimeType: "audio/webm;codecs=opus", ext: "webm" },
    { mimeType: "audio/webm", ext: "webm" },
    { mimeType: "audio/mp4;codecs=mp4a.40.2", ext: "m4a" },
    { mimeType: "audio/mp4", ext: "m4a" },
    { mimeType: "audio/ogg;codecs=opus", ext: "ogg" }
  ];
  for (const c of candidates) {
    try {
      if (checker(c.mimeType)) return c;
    } catch {
      // Ignora
    }
  }
  return { mimeType: "", ext: "webm" };
}

/**
 * Calcula a posição sincronizada da agulha (playhead) sobre as amostras do Melógrafo.
 * @param {number} currentTimeSec
 * @param {number} durationSec
 * @param {Array<{ ts: number, label: string, cents: number, status?: string }>} samplesList
 */
export function computeMelographPlayhead(currentTimeSec, durationSec, samplesList) {
  const dur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  const cur = Number.isFinite(currentTimeSec) && currentTimeSec >= 0 ? currentTimeSec : 0;
  const ratio = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0;
  const list = Array.isArray(samplesList) ? samplesList : [];
  if (!list.length) {
    return { ratio, elapsedMs: Math.round(cur * 1000), activeSampleIndex: -1, activeSample: null };
  }
  const idx = Math.min(list.length - 1, Math.max(0, Math.round(ratio * (list.length - 1))));
  return {
    ratio,
    elapsedMs: Math.round(cur * 1000),
    activeSampleIndex: idx,
    activeSample: list[idx] || null
  };
}

export function buildGuidedGhostTrack(activeStruct, pitchClasses24, sayrPhraseIndex = 0) {
  const pcs = Array.isArray(pitchClasses24) ? pitchClasses24 : [];
  if (!activeStruct || !Array.isArray(activeStruct.intervals) || activeStruct.intervals.length === 0) {
    return { source: "SCALE", entityName: "", steps: [] };
  }

  const entity = activeStruct.entity || {};
  const rootQ = ((Math.round(Number(activeStruct.effectiveRootQ || 0)) % 24) + 24) % 24;
  const ghammazQ = Array.isArray(activeStruct.ghammazOffsets) && Number.isFinite(activeStruct.ghammazOffsets[0])
    ? Number(activeStruct.ghammazOffsets[0])
    : 14;
  const centsMap = activeStruct.centsMap || {};

  const degByMod = new Map();
  activeStruct.intervals.forEach((intQ, idx) => {
    const modQ = ((Math.round(Number(intQ)) % 24) + 24) % 24;
    if (!degByMod.has(modQ)) {
      degByMod.set(modQ, String(activeStruct.degrees?.[idx] ?? idx + 1));
    }
  });

  // Tenta extrair frase do Sayr do Maqam ativo; cai para os intervalos da escala caso não exista
  let rawOffsets = null;
  let source = /** @type {"SAYR" | "SCALE"} */ ("SCALE");
  const phrases = Array.isArray(entity.sayr_phrases) ? entity.sayr_phrases : null;
  if (phrases && phrases.length > 0) {
    const phrase = phrases[Math.max(0, Math.min(phrases.length - 1, sayrPhraseIndex))] || phrases[0];
    const seq = Array.isArray(phrase?.steps_q)
      ? phrase.steps_q
      : (Array.isArray(phrase?.offsets_q) ? phrase.offsets_q : (Array.isArray(phrase) ? phrase : null));
    if (seq && seq.length >= 2) {
      rawOffsets = seq;
      source = "SAYR";
    }
  } else if (Array.isArray(entity.sayr_q) && entity.sayr_q.length >= 2) {
    rawOffsets = entity.sayr_q;
    source = "SAYR";
  }

  if (!rawOffsets) {
    rawOffsets = activeStruct.intervals.slice(0, 10);
  }

  const steps = rawOffsets.slice(0, 14).map((rawQ, idx) => {
    const offsetQ = Number(rawQ) || 0;
    const modQ = ((Math.round(offsetQ) % 24) + 24) % 24;
    const pcq = ((rootQ + modQ) % 24 + 24) % 24;
    const pc = pcs[pcq] || {};
    const jinsRole = modQ === ((Math.round(ghammazQ) % 24) + 24) % 24
      ? "GHAMMAZ"
      : (offsetQ <= ghammazQ ? "LOWER" : "UPPER");
    const idealCentsDev = Number(centsMap[offsetQ] ?? centsMap[modQ] ?? 0) || 0;
    return {
      stepIndex: idx,
      offsetQ,
      pcq,
      label: pc.flat || String(pcq),
      degree: degByMod.get(modQ) || String(idx + 1),
      micro: Boolean(pc.micro),
      jinsRole,
      idealCentsDev
    };
  });

  return {
    source,
    entityName: String(entity.name_pt || entity.name || entity.id || ""),
    steps
  };
}

/**
 * Calcula relatório automático de tendência de afinação por grau e por Jins (Base vs. Superior).
 *
 * @param {Map<number, { count: number, sumCents: number, inTuneCount: number, label: string, micro: boolean }> | Array<[number, any]>} heatMapSource
 * @param {any} activeStruct
 * @param {Array<{ flat?: string, micro?: boolean }>} pitchClasses24
 */
export function computeMelographDiagnosis(heatMapSource, activeStruct, pitchClasses24) {
  const entries = heatMapSource instanceof Map
    ? Array.from(heatMapSource.entries())
    : (Array.isArray(heatMapSource) ? heatMapSource : []);

  if (!entries.length) {
    return {
      hasData: false,
      totalDegrees: 0,
      microAvgAbsCents: null,
      fixedAvgAbsCents: null,
      lowerAvgAbsCents: null,
      upperAvgAbsCents: null,
      driftBias: "BALANCED",
      worstDegree: null,
      degrees: []
    };
  }

  const pcs = Array.isArray(pitchClasses24) ? pitchClasses24 : [];
  const rootQ = ((Math.round(Number(activeStruct?.effectiveRootQ || 0)) % 24) + 24) % 24;
  const ghammazQ = Array.isArray(activeStruct?.ghammazOffsets) && Number.isFinite(activeStruct.ghammazOffsets[0])
    ? Number(activeStruct.ghammazOffsets[0])
    : 14;
  const intervals = Array.isArray(activeStruct?.intervals) ? activeStruct.intervals : [];
  const degreesList = Array.isArray(activeStruct?.degrees) ? activeStruct.degrees : [];

  const degreeMetaByPcq = new Map();
  intervals.forEach((intQ, idx) => {
    const modQ = ((Math.round(Number(intQ)) % 24) + 24) % 24;
    const pcq = ((rootQ + modQ) % 24 + 24) % 24;
    if (!degreeMetaByPcq.has(pcq)) {
      degreeMetaByPcq.set(pcq, {
        degree: String(degreesList[idx] ?? idx + 1),
        jinsBucket: Number(intQ) <= ghammazQ ? "LOWER" : "UPPER"
      });
    }
  });

  let microWeightedSum = 0;
  let microCount = 0;
  let fixedWeightedSum = 0;
  let fixedCount = 0;
  let lowerWeightedSum = 0;
  let lowerCount = 0;
  let upperWeightedSum = 0;
  let upperCount = 0;
  let signedSum = 0;
  let totalCount = 0;

  const degrees = entries.map(([pcq, info]) => {
    const count = Math.max(1, Number(info.count || 0));
    const avgCents = Number((Number(info.sumCents || 0) / count).toFixed(1));
    const absAvg = Math.abs(avgCents);
    const pc = pcs[pcq] || {};
    const micro = Boolean(info.micro ?? pc.micro);
    const meta = degreeMetaByPcq.get(pcq) || { degree: "—", jinsBucket: "LOWER" };
    const status = absAvg <= 8 ? "LOCKED" : (avgCents > 8 ? "SHARP" : "FLAT");

    signedSum += Number(info.sumCents || 0);
    totalCount += count;
    if (micro) {
      microWeightedSum += absAvg * count;
      microCount += count;
    } else {
      fixedWeightedSum += absAvg * count;
      fixedCount += count;
    }
    if (meta.jinsBucket === "UPPER") {
      upperWeightedSum += absAvg * count;
      upperCount += count;
    } else {
      lowerWeightedSum += absAvg * count;
      lowerCount += count;
    }

    return {
      pcq,
      label: info.label || pc.flat || String(pcq),
      degree: meta.degree,
      jinsBucket: meta.jinsBucket,
      micro,
      count,
      avgCents,
      absAvgCents: Number(absAvg.toFixed(1)),
      inTunePct: Math.round((Number(info.inTuneCount || 0) / count) * 100),
      status
    };
  });

  degrees.sort((a, b) => b.absAvgCents - a.absAvgCents || b.count - a.count);
  const globalSignedAvg = totalCount > 0 ? signedSum / totalCount : 0;
  const driftBias = Math.abs(globalSignedAvg) <= 5 ? "BALANCED" : (globalSignedAvg > 5 ? "SHARP" : "FLAT");
  const worstDegree = degrees.find(d => d.status !== "LOCKED") || degrees[0] || null;

  return {
    hasData: true,
    totalDegrees: degrees.length,
    microAvgAbsCents: microCount > 0 ? Number((microWeightedSum / microCount).toFixed(1)) : null,
    fixedAvgAbsCents: fixedCount > 0 ? Number((fixedWeightedSum / fixedCount).toFixed(1)) : null,
    lowerAvgAbsCents: lowerCount > 0 ? Number((lowerWeightedSum / lowerCount).toFixed(1)) : null,
    upperAvgAbsCents: upperCount > 0 ? Number((upperWeightedSum / upperCount).toFixed(1)) : null,
    driftBias,
    worstDegree,
    degrees
  };
}

function triggerTextDownload(content, mime, filename) {
  if (typeof document === "undefined" || typeof Blob === "undefined") return;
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
 * @param {any} deps
 */
export function createMelographController(deps) {
  let panelVisible = false;
  let recording = false;
  let showGhostTrack = true;
  let startedAt = 0;
  let lastRecordTs = 0;
  /** @type {MediaRecorder | null} */
  let mediaRecorder = null;
  /** @type {Blob[]} */
  let recordedChunks = [];
  /** @type {Blob | null} */
  let audioBlob = null;
  let audioUrl = "";
  let audioExt = "webm";
  let audioDurationSec = 0;
  let audioStartedAt = 0;
  /** @type {HTMLAudioElement | null} */
  let audioEl = null;
  let isPlayingAudio = false;
  let playbackRate = 1.0;
  let playheadRatio = 0;
  /** @type {number | null} */
  let playheadRafId = null;
  /** @type {number | null} */
  let pendingStreamPollId = null;

  // formatMmSs importado de ../core/uiRuntime.js

  function stopPlayheadLoop() {
    if (playheadRafId !== null && typeof window !== "undefined") {
      window.cancelAnimationFrame(playheadRafId);
      playheadRafId = null;
    }
  }

  function clearPendingStreamPoll() {
    if (pendingStreamPollId !== null && typeof window !== "undefined") {
      window.clearInterval(pendingStreamPollId);
      pendingStreamPollId = null;
    }
  }

  function stopAudioReplay() {
    stopPlayheadLoop();
    if (audioEl) {
      try {
        audioEl.pause();
      } catch {}
    }
    isPlayingAudio = false;
  }

  function disposeRecordedAudio() {
    stopAudioReplay();
    clearPendingStreamPoll();
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      try { mediaRecorder.stop(); } catch {}
    }
    mediaRecorder = null;
    recordedChunks = [];
    audioBlob = null;
    audioDurationSec = 0;
    playheadRatio = 0;
    if (audioEl) {
      try { audioEl.src = ""; } catch {}
      audioEl = null;
    }
    if (audioUrl && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
      try { URL.revokeObjectURL(audioUrl); } catch {}
    }
    audioUrl = "";
  }

  function updatePlayheadDomOnly() {
    if (typeof document === "undefined") return;
    const bar = document.getElementById("sa-melograph-bar");
    if (!bar) return;
    const w = 380;
    const padX = 16;
    const innerW = w - padX * 2;
    const x = padX + Math.max(0, Math.min(1, playheadRatio)) * innerW;

    const line = bar.querySelector('[data-melo-playhead="1"]');
    if (line) {
      line.setAttribute("x1", x.toFixed(1));
      line.setAttribute("x2", x.toFixed(1));
    }

    const slice = samples.slice(-64);
    const curSec = audioEl ? (audioEl.currentTime || 0) : (playheadRatio * audioDurationSec);
    const durSec = (audioEl && Number.isFinite(audioEl.duration) && audioEl.duration > 0) ? audioEl.duration : audioDurationSec;
    const info = computeMelographPlayhead(curSec, durSec, slice);

    const dot = bar.querySelector('[data-melo-playhead-dot="1"]');
    if (dot && info.activeSample) {
      const clampedC = Math.max(-50, Math.min(50, info.activeSample.cents));
      const y = 34 - (clampedC / 50) * (68 * 0.42);
      dot.setAttribute("cx", x.toFixed(1));
      dot.setAttribute("cy", y.toFixed(1));
      dot.setAttribute("opacity", "1");
    }

    const readout = bar.querySelector("#sa-melo-replay-readout");
    if (readout) {
      const sampleTxt = info.activeSample
        ? ` · <strong>${info.activeSample.label}</strong> (${info.activeSample.cents > 0 ? "+" : ""}${info.activeSample.cents}¢)`
        : "";
      readout.innerHTML = `${formatMmSs(curSec)} / ${formatMmSs(durSec)}${sampleTxt}`;
    }
  }

  function tickPlayheadLoop() {
    if (!isPlayingAudio || !audioEl) {
      stopPlayheadLoop();
      return;
    }
    const dur = Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : audioDurationSec;
    playheadRatio = dur > 0 ? Math.max(0, Math.min(1, (audioEl.currentTime || 0) / dur)) : 0;
    updatePlayheadDomOnly();
    playheadRafId = window.requestAnimationFrame(tickPlayheadLoop);
  }

  function startAudioCaptureFromStream(stream) {
    if (!stream || typeof MediaRecorder === "undefined") return false;
    if (mediaRecorder && mediaRecorder.state === "recording") return true;
    try {
      const picked = pickSupportedAudioMimeType();
      audioExt = picked.ext || "webm";
      const opts = picked.mimeType ? { mimeType: picked.mimeType } : undefined;
      recordedChunks = [];
      mediaRecorder = opts ? new MediaRecorder(stream, opts) : new MediaRecorder(stream);
      audioStartedAt = Date.now();
      mediaRecorder.ondataavailable = (ev) => {
        if (ev?.data && ev.data.size > 0) recordedChunks.push(ev.data);
      };
      mediaRecorder.onstop = () => {
        if (!recordedChunks.length) return;
        const mime = (mediaRecorder && mediaRecorder.mimeType) || picked.mimeType || "audio/webm";
        audioBlob = new Blob(recordedChunks, { type: mime });
        audioDurationSec = Math.max(0.4, (Date.now() - audioStartedAt) / 1000);
        if (audioUrl && typeof URL !== "undefined") {
          try { URL.revokeObjectURL(audioUrl); } catch {}
        }
        audioUrl = typeof URL !== "undefined" ? URL.createObjectURL(audioBlob) : "";
        if (typeof Audio !== "undefined" && audioUrl) {
          audioEl = new Audio(audioUrl);
          audioEl.playbackRate = playbackRate;
          audioEl.addEventListener("loadedmetadata", () => {
            if (audioEl && Number.isFinite(audioEl.duration) && audioEl.duration > 0 && audioEl.duration !== Infinity) {
              audioDurationSec = audioEl.duration;
            }
            updatePlayheadDomOnly();
          });
          audioEl.addEventListener("ended", () => {
            isPlayingAudio = false;
            playheadRatio = 0;
            stopPlayheadLoop();
            renderMelographBar();
          });
        }
        renderMelographBar();
        showToast(toolT(getLang(), "meloReplayReadyToast"), { type: "info", icon: "melograph", durationMs: 2200 });
      };
      mediaRecorder.start(250);
      return true;
    } catch {
      mediaRecorder = null;
      return false;
    }
  }

  function tryAttachAudioRecorder() {
    clearPendingStreamPoll();
    const direct = deps.getInputMediaStream?.();
    if (direct && startAudioCaptureFromStream(direct)) return;
    let attempts = 0;
    if (typeof window !== "undefined") {
      pendingStreamPollId = window.setInterval(() => {
        attempts += 1;
        if (!recording || attempts > 16) {
          clearPendingStreamPoll();
          return;
        }
        const st = deps.getInputMediaStream?.();
        if (st && startAudioCaptureFromStream(st)) {
          clearPendingStreamPoll();
        }
      }, 180);
    }
  }

  function stopAudioCapture() {
    clearPendingStreamPoll();
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      try { mediaRecorder.stop(); } catch {}
    }
  }

  function toggleAudioReplay() {
    if (!audioUrl || !audioEl) {
      showToast(toolT(getLang(), "meloReplayNoAudioToast"), { type: "warn", durationMs: 2000 });
      return;
    }
    if (isPlayingAudio) {
      stopAudioReplay();
      renderMelographBar();
      return;
    }
    try {
      audioEl.playbackRate = playbackRate;
      const dur = Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : audioDurationSec;
      if (playheadRatio > 0 && playheadRatio < 0.99 && dur > 0) {
        audioEl.currentTime = playheadRatio * dur;
      } else {
        audioEl.currentTime = 0;
      }
      audioEl.play().then(() => {
        isPlayingAudio = true;
        renderMelographBar();
        tickPlayheadLoop();
      }).catch(() => {});
    } catch {}
  }

  function setReplayRate(nextRate) {
    const r = Number(nextRate);
    if (!Number.isFinite(r) || r <= 0) return;
    playbackRate = r;
    if (audioEl) audioEl.playbackRate = playbackRate;
    renderMelographBar();
  }

  function seekReplayToRatio(ratio) {
    const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
    playheadRatio = clamped;
    if (audioEl) {
      const dur = Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : audioDurationSec;
      if (dur > 0) {
        try { audioEl.currentTime = clamped * dur; } catch {}
      }
    }
    updatePlayheadDomOnly();
  }

  function downloadRecordedAudio() {
    if (!audioBlob || !audioUrl) {
      showToast(toolT(getLang(), "meloReplayNoAudioToast"), { type: "warn", durationMs: 1800 });
      return;
    }
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    const a = document.createElement("a");
    a.href = audioUrl;
    a.download = `oud-melograph-${stamp}.${audioExt || "webm"}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(toolT(getLang(), "meloAudioDlToast"), { type: "success", icon: "melograph", durationMs: 1800 });
  }

  /** @type {{ ts: number, pcq: number, label: string, cents: number, status: string, freqHz: number }[]} */
  let samples = [];
  /** @type {Map<number, { count: number, sumCents: number, inTuneCount: number, label: string, micro: boolean }>} */
  const heatMap = new Map();

  const getLang = () => deps.getState?.()?.lang || "pt";

  function getActiveStructSafe() {
    try {
      const st = deps.getState?.();
      if (st && typeof deps.getActiveStructure === "function") {
        return deps.getActiveStructure(st);
      }
    } catch {
      // Ignora se estrutura não estiver disponível
    }
    return null;
  }

  function resetSession() {
    samples = [];
    heatMap.clear();
    startedAt = Date.now();
    lastRecordTs = 0;
  }

  function revealMelographBar() {
    if (typeof document === "undefined") return;
    const bar = document.getElementById("sa-melograph-bar");
    if (!bar || bar.hidden) return;
    bar.classList.remove("is-opening");
    void bar.offsetWidth;
    bar.classList.add("is-opening");
    const rect = bar.getBoundingClientRect();
    const outOfView = rect.top < 0 || rect.bottom > (window.innerHeight || 900);
    if (outOfView && typeof bar.scrollIntoView === "function") {
      bar.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function openPanel() {
    panelVisible = true;
    renderMelographBar();
    revealMelographBar();
    deps.onPanelToggle?.(true);
  }
  function closePanel() {
    panelVisible = false;
    if (recording) {
      recording = false;
      stopAudioCapture();
    }
    stopAudioReplay();
    renderMelographBar();
    deps.onPanelToggle?.(false);
  }
  function togglePanel() {
    panelVisible = !panelVisible;
    if (!panelVisible && recording) {
      recording = false;
      stopAudioCapture();
    }
    if (!panelVisible) stopAudioReplay();
    renderMelographBar();
    if (panelVisible) {
      revealMelographBar();
      showToast(
        toolT(getLang(), "meloOpenedToast"),
        { type: "info", icon: "melograph", durationMs: 1800 }
      );
    }
    deps.onPanelToggle?.(panelVisible);
  }

  function toggleGhostTrack() {
    showGhostTrack = !showGhostTrack;
    renderMelographBar();
  }

  function toggleRecording() {
    if (!recording) panelVisible = true;
    if (!recording) {
      disposeRecordedAudio();
      recording = true;
      resetSession();
      const micOn = Boolean(deps.isPitchListening?.());
      if (!micOn && typeof deps.onOpenLivePitch === "function") {
        deps.onOpenLivePitch();
      }
      tryAttachAudioRecorder();
      renderMelographBar();
      showToast(
        toolT(getLang(), "meloRecStartToast"),
        { type: "success", icon: "melograph", durationMs: 1900 }
      );
    } else {
      recording = false;
      stopAudioCapture();
      renderMelographBar();
      const total = samples.length;
      showToast(
        toolT(getLang(), "meloRecStopToast", { total }),
        { type: "info", icon: "■", durationMs: 2000 }
      );
    }
  }

  function exportCsv() {
    if (!samples.length) {
      showToast(toolT(getLang(), "meloNeedRecToast"), { type: "warn", durationMs: 1800 });
      return;
    }
    const csv = formatMelographCsv(samples);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    triggerTextDownload(csv, "text/csv;charset=utf-8", `oud-melograph-${stamp}.csv`);
    showToast(toolT(getLang(), "meloCsvToast"), { type: "success", icon: "", durationMs: 1800 });
  }

  function exportJson() {
    if (!samples.length) {
      showToast(toolT(getLang(), "meloNeedRecToast"), { type: "warn", durationMs: 1800 });
      return;
    }
    const st = deps.getState?.() || {};
    const pcs = deps.getPitchClasses24?.() || [];
    const activeStruct = getActiveStructSafe();
    const ghostTrack = buildGuidedGhostTrack(activeStruct, pcs, st.sayrPhraseIndex || 0);
    const diagnosis = computeMelographDiagnosis(heatMap, activeStruct, pcs);
    const inTuneHits = samples.filter((s) => s.status === "IN_TUNE").length;
    const payload = {
      exportedAt: new Date().toISOString(),
      a4Hz: deps.getA4Hz?.() || 440,
      session: { mode: st.mode, entityId: st.entityId, rootQ: st.rootQ, tuningId: st.tuningId },
      summary: {
        totalSamples: samples.length,
        inTunePct: Math.round((inTuneHits / samples.length) * 100),
        meanAbsCents: Number((samples.reduce((acc, s) => acc + Math.abs(s.cents), 0) / samples.length).toFixed(2))
      },
      ghostTrack,
      diagnosis,
      heatmap: Array.from(heatMap.entries()).map(([pcq, info]) => ({
        pcq,
        label: info.label,
        micro: info.micro,
        count: info.count,
        avgCents: Number((info.sumCents / Math.max(1, info.count)).toFixed(2)),
        inTuneCount: info.inTuneCount
      })),
      samples
    };
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    triggerTextDownload(JSON.stringify(payload, null, 2), "application/json;charset=utf-8", `oud-melograph-${stamp}.json`);
    showToast(toolT(getLang(), "meloJsonToast"), { type: "success", icon: "", durationMs: 1800 });
  }

  function clearSession() {
    recording = false;
    disposeRecordedAudio();
    resetSession();
    renderMelographBar();
    showToast(toolT(getLang(), "meloClearedToast"), { type: "info", durationMs: 1400 });
  }

  /**
   * @param {any} detection
   */
  function onLiveDetection(detection) {
    const isZahfaSource = detection?.source === "ZAHFA";
    if (!detection || !detection.active) return;
    if (!recording && !(isZahfaSource && panelVisible)) return;
    if (detection.status === "OUT_OF_SCALE") return;

    const now = Date.now();
    const minInterval = isZahfaSource ? 65 : 110;
    if (now - lastRecordTs < minInterval) return;
    lastRecordTs = now;

    const pcs = deps.getPitchClasses24?.() || [];
    const pcqRaw = Number.isFinite(detection.pitchClassQ)
      ? Number(detection.pitchClassQ)
      : (Number.isFinite(detection.absQ) ? ((Number(detection.absQ) % 24) + 24) % 24 : 0);
    const pcq = ((Math.round(pcqRaw) % 24) + 24) % 24;
    const pcObj = pcs[pcq] || {};
    const label = detection.noteName || pcObj.flat || String(pcq);
    const cents = Number.isFinite(detection.centsOff)
      ? Number(detection.centsOff)
      : (Number.isFinite(detection.cents) ? Number(detection.cents) : 0);
    const freqHz = Number.isFinite(detection.freqHz) ? Number(detection.freqHz) : 0;

    samples.push({
      ts: now,
      pcq,
      label,
      cents: Math.round(cents * 10) / 10,
      status: detection.status || "CLOSE",
      freqHz
    });
    if (samples.length > 240) {
      samples = samples.slice(-240);
    }

    const prev = heatMap.get(pcq) || {
      count: 0,
      sumCents: 0,
      inTuneCount: 0,
      label,
      micro: Boolean(pcObj.micro)
    };
    prev.count += 1;
    prev.sumCents += cents;
    if (detection.status === "IN_TUNE") prev.inTuneCount += 1;
    prev.label = label;
    prev.micro = Boolean(pcObj.micro);
    heatMap.set(pcq, prev);

    renderMelographBar();
  }

  /**
   * Constrói o SVG do Melógrafo com faixa de tolerância ±8¢, trilho fantasma do Sayr e curva real.
   * @param {ReturnType<typeof buildGuidedGhostTrack>} ghostTrack
   */
  function buildSparklineSvg(ghostTrack) {
    const w = 380;
    const h = 68;
    const midY = h / 2;
    const padX = 16;
    const innerW = w - padX * 2;
    const bandHalfH = (8 / 50) * (h * 0.42);

    // Trilho fantasma do Sayr/escala ativa
    let ghostSvg = "";
    if (showGhostTrack && ghostTrack.steps.length >= 2) {
      const steps = ghostTrack.steps;
      const minOff = Math.min(...steps.map(s => s.offsetQ));
      const maxOff = Math.max(...steps.map(s => s.offsetQ));
      const spanOff = Math.max(1, maxOff - minOff);
      const pts = steps.map((st, idx) => {
        const x = padX + (idx / Math.max(1, steps.length - 1)) * innerW;
        // Projeta a silhueta melódica do Sayr discretamente dentro do gráfico
        const norm = (st.offsetQ - minOff) / spanOff;
        const y = h - 14 - norm * (h - 28);
        return { x, y, st };
      });
      const poly = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
      const nodes = pts.map(p => {
        const col = p.st.micro ? "#c49be0" : (p.st.jinsRole === "GHAMMAZ" ? "#f3c969" : "rgba(226,185,99,0.72)");
        return `
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.st.micro ? "3.2" : "2.5"}" fill="${col}" opacity="0.72" />
          <text x="${p.x.toFixed(1)}" y="${Math.max(9.5, p.y - 5.5).toFixed(1)}" text-anchor="middle" fill="${col}" font-size="7.6" font-weight="700" opacity="0.78">${p.st.label}</text>
        `;
      }).join("");
      ghostSvg = `
        <g data-melo-ghost="1">
          <polyline fill="none" stroke="rgba(196,155,224,0.42)" stroke-width="1.6" stroke-dasharray="4,3" points="${poly}" />
          ${nodes}
        </g>
      `;
    }

    // Curva real de cents tocados
    let liveSvg = "";
    if (samples.length >= 2) {
      const slice = samples.slice(-64);
      const stepX = innerW / Math.max(1, slice.length - 1);
      const pts = slice.map((s, idx) => {
        const clampedC = Math.max(-50, Math.min(50, s.cents));
        const x = padX + idx * stepX;
        const y = midY - (clampedC / 50) * (h * 0.42);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      });
      liveSvg = `<polyline data-melo-live="1" fill="none" stroke="#e2b963" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" points="${pts.join(" ")}" />`;
    }

    const emptyHint = samples.length < 2
      ? `<text x="${(w / 2).toFixed(1)}" y="${(h - 4).toFixed(1)}" text-anchor="middle" fill="rgba(239,230,216,0.58)" font-size="8.2" font-weight="600">${toolT(getLang(), "meloEmptySvgHint")}</text>`
      : "";

    const hasAudio = Boolean(audioUrl && !recording);
    const phX = padX + Math.max(0, Math.min(1, playheadRatio)) * innerW;
    const playheadSvg = hasAudio
      ? `
        <line data-melo-playhead="1" x1="${phX.toFixed(1)}" y1="2" x2="${phX.toFixed(1)}" y2="${(h - 2).toFixed(1)}" stroke="#f6d57a" stroke-width="1.6" opacity="0.92" />
        <circle data-melo-playhead-dot="1" cx="${phX.toFixed(1)}" cy="${midY.toFixed(1)}" r="3.4" fill="#f6d57a" stroke="#18120c" stroke-width="1" opacity="${samples.length ? "1" : "0"}" />
      `
      : "";

    return `
      <svg class="sa-melo-svg ${hasAudio ? "is-seekable" : ""}" data-melo-seekable="${hasAudio ? "1" : "0"}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
        <rect x="0" y="${(midY - bandHalfH).toFixed(1)}" width="${w}" height="${(bandHalfH * 2).toFixed(1)}" fill="rgba(92, 214, 154, 0.11)" />
        <line x1="0" y1="${midY}" x2="${w}" y2="${midY}" stroke="rgba(226,185,99,0.34)" stroke-dasharray="3,3" stroke-width="1" />
        ${ghostSvg}
        ${liveSvg}
        ${playheadSvg}
        ${emptyHint}
      </svg>
    `;
  }

  /**
   * Monta o cartão de diagnóstico automático por Grau e Jins.
   * @param {ReturnType<typeof computeMelographDiagnosis>} diag
   */
  function buildDiagnosisHtml(diag) {
    if (!diag || !diag.hasData) return "";
    const lg = getLang();
    const parts = [];

    if (diag.microAvgAbsCents !== null) {
      parts.push(`${toolT(lg, "meloDiagMicro")}: <strong>±${diag.microAvgAbsCents}¢</strong>`);
    }
    if (diag.lowerAvgAbsCents !== null) {
      parts.push(`${toolT(lg, "meloDiagLower")}: <strong>±${diag.lowerAvgAbsCents}¢</strong>`);
    }
    if (diag.upperAvgAbsCents !== null) {
      parts.push(`${toolT(lg, "meloDiagUpper")}: <strong>±${diag.upperAvgAbsCents}¢</strong>`);
    }

    let focusHtml = "";
    if (diag.worstDegree) {
      const w = diag.worstDegree;
      const signed = w.avgCents > 0 ? `+${w.avgCents}¢` : `${w.avgCents}¢`;
      const trendTxt = w.status === "LOCKED"
        ? toolT(lg, "meloTrendLocked")
        : (w.status === "SHARP" ? toolT(lg, "meloTrendSharp") : toolT(lg, "meloTrendFlat"));
      const cls = w.status === "LOCKED" ? "is-ok" : "is-warn";
      focusHtml = `<span class="sa-melo-diag-focus ${cls}">${toolT(lg, "meloFocusLabel")}: <strong>${w.label}</strong> (${w.degree}º · ${signed} ${trendTxt})</span>`;
    }

    return `
      <div id="sa-melo-diagnosis" class="sa-melo-diagnosis" data-drift-bias="${diag.driftBias}">
        <span class="sa-melo-diag-title">${uiIcon("target", { size: 12 })} ${toolT(lg, "meloDiagTitle")}</span>
        <span class="sa-melo-diag-stats">${parts.join(" · ")}</span>
        ${focusHtml}
      </div>
    `;
  }

  function buildHeatmapChipsHtml(diag) {
    if (!diag || !diag.hasData) return "";
    const lg = getLang();
    return diag.degrees.slice(0, 8).map((d) => {
      const signed = d.avgCents > 0 ? `+${d.avgCents}¢` : `${d.avgCents}¢`;
      const microCls = d.micro ? "is-micro" : "";
      const arrow = d.status === "SHARP" ? "▲" : (d.status === "FLAT" ? "▼" : "●");
      const jinsTag = d.jinsBucket === "UPPER" ? toolT(lg, "meloUpShort") : toolT(lg, "meloLowShort");
      return `<span class="sa-heat-chip ${microCls}" title="${toolT(lg, "meloDegWord")} ${d.degree} · ${jinsTag} · ${toolT(lg, "meloHitsWord")}: ${d.count} · ${toolT(lg, "meloAvgWord")}: ${signed}">
        <strong>${d.label}</strong> <small>${arrow} ${signed} (${d.count}×)</small>
      </span>`;
    }).join("");
  }

  function renderMelographBar() {
    if (typeof document === "undefined") return;
    const host =
      document.querySelector(".neck-showcase") ||
      document.querySelector(".fretboard-panel") ||
      document.querySelector("main");
    if (!host) return;

    const stageAnchor = host.querySelector(".svg-stage-container");
    let bar = document.getElementById("sa-melograph-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "sa-melograph-bar";
      bar.className = "sa-melograph-bar";
    }
    if (stageAnchor && stageAnchor.parentElement === host) {
      if (bar.parentElement !== host || bar.nextElementSibling !== stageAnchor) {
        host.insertBefore(bar, stageAnchor);
      }
    } else if (bar.parentElement !== host) {
      host.prepend(bar);
    }
    if (!panelVisible && !recording) {
      bar.hidden = true;
      bar.innerHTML = "";
      return;
    }
    bar.hidden = false;

    const lg = getLang();
    const st = deps.getState?.() || {};
    const pcs = deps.getPitchClasses24?.() || [];
    const activeStruct = getActiveStructSafe();
    const ghostTrack = buildGuidedGhostTrack(activeStruct, pcs, st.sayrPhraseIndex || 0);
    const diagnosis = computeMelographDiagnosis(heatMap, activeStruct, pcs);

    const elapsedSec = recording && startedAt ? Math.max(1, Math.round((Date.now() - startedAt) / 1000)) : 0;
    const totalHits = samples.length;
    const inTuneHits = samples.filter((s) => s.status === "IN_TUNE").length;
    const accPct = totalHits > 0 ? Math.round((inTuneHits / totalHits) * 100) : 0;
    const avgAbsCents = totalHits > 0
      ? (samples.reduce((acc, s) => acc + Math.abs(s.cents), 0) / totalHits).toFixed(1)
      : "0.0";

    bar.innerHTML = `
      <div class="sa-melo-header">
        <div class="sa-melo-title-group">
          <span class="sa-toolbar-label">${uiIcon("melograph", { size: 14 })} ${toolT(lg, "meloTitle")}</span>
          <span class="sa-melo-metrics">
            ${toolT(lg, "meloSamples")}: <strong>${totalHits}</strong> ·
            ${toolT(lg, "meloInTune")}: <strong>${accPct}%</strong> ·
            ${toolT(lg, "meloAvgOffset")}: <strong>${avgAbsCents}¢</strong>
            ${recording ? ` · <strong>${elapsedSec}s</strong>` : ""}
          </span>
        </div>
        <div class="sa-melo-actions">
          <button type="button" id="sa-btn-melo-ghost" class="sa-mini-chip ${showGhostTrack ? "is-active" : ""}" title="${toolT(lg, "meloSayrGuideTitle")}">${uiIcon("target", { size: 13 })} ${toolT(lg, "meloSayrGuideBtn")}</button>
          ${!deps.isPitchListening?.() ? `<button type="button" id="sa-btn-melo-mic" class="sa-mini-chip" title="${toolT(lg, "meloMicTitle")}">${uiIcon("mic", { size: 13 })} ${toolT(lg, "meloMicBtn")}</button>` : ""}
          <button type="button" id="sa-btn-melo-rec" class="sa-mini-chip ${recording ? "is-active" : ""}">
            ${recording ? toolT(lg, "meloStopXray") : toolT(lg, "meloRecXray")}
          </button>
          <button type="button" id="sa-btn-melo-csv" class="sa-mini-chip" title="${toolT(lg, "meloCsvTitle")}">${uiIcon("download", { size: 14 })} CSV</button>
          <button type="button" id="sa-btn-melo-json" class="sa-mini-chip" title="${toolT(lg, "meloJsonTitle")}">${uiIcon("download", { size: 14 })} JSON</button>
          <button type="button" id="sa-btn-melo-clear" class="sa-mini-chip" title="${toolT(lg, "meloClearTitle")}">${uiIcon("trash", { size: 14 })}</button>
          <button type="button" id="sa-btn-melo-hide" class="sa-mini-chip" title="${toolT(lg, "meloCloseTitle")}">✕</button>
        </div>
      </div>

      <div class="sa-melo-body">
        ${buildSparklineSvg(ghostTrack)}
        ${audioUrl && !recording ? `
          <div class="sa-melo-replay-strip" id="sa-melo-replay-strip">
            <button type="button" id="sa-btn-melo-play" class="sa-mini-chip ${isPlayingAudio ? "is-active" : ""}">
              ${isPlayingAudio ? `${uiIcon("pause", { size: 12 })} ${toolT(lg, "meloReplayPause")}` : `${uiIcon("play", { size: 12 })} ${toolT(lg, "meloReplayPlay")}`}
            </button>
            <div class="sa-melo-rate-group" role="group" aria-label="Replay speed">
              ${[0.5, 0.75, 1.0].map((r) => `<button type="button" class="sa-mini-chip ${Math.abs(playbackRate - r) < 0.01 ? "is-active" : ""}" data-melo-rate="${r}">${r}×</button>`).join("")}
            </div>
            <span id="sa-melo-replay-readout" class="sa-melo-replay-readout">${formatMmSs(playheadRatio * audioDurationSec)} / ${formatMmSs(audioDurationSec)}</span>
            <span class="sa-melo-seek-hint">${toolT(lg, "meloReplaySeekHint")}</span>
            <button type="button" id="sa-btn-melo-dl-audio" class="sa-mini-chip" title="${toolT(lg, "meloReplayAudioTitle")}">${uiIcon("download", { size: 13 })} ${toolT(lg, "meloReplayAudioBtn")}</button>
          </div>
        ` : ""}
        ${buildDiagnosisHtml(diagnosis)}
        <div class="sa-melo-heatmap">${buildHeatmapChipsHtml(diagnosis)}</div>
      </div>
    `;

    bar.querySelector("#sa-btn-melo-ghost")?.addEventListener("click", toggleGhostTrack);
    bar.querySelector("#sa-btn-melo-mic")?.addEventListener("click", () => { deps.onOpenLivePitch?.(); window.setTimeout(renderMelographBar, 250); });
    bar.querySelector("#sa-btn-melo-rec")?.addEventListener("click", toggleRecording);
    bar.querySelector("#sa-btn-melo-csv")?.addEventListener("click", exportCsv);
    bar.querySelector("#sa-btn-melo-json")?.addEventListener("click", exportJson);
    bar.querySelector("#sa-btn-melo-clear")?.addEventListener("click", clearSession);
    bar.querySelector("#sa-btn-melo-hide")?.addEventListener("click", closePanel);
    bar.querySelector("#sa-btn-melo-play")?.addEventListener("click", toggleAudioReplay);
    bar.querySelector("#sa-btn-melo-dl-audio")?.addEventListener("click", downloadRecordedAudio);
    bar.querySelectorAll("[data-melo-rate]").forEach((btn) => {
      btn.addEventListener("click", () => setReplayRate(btn.getAttribute("data-melo-rate")));
    });
    const svgEl = bar.querySelector('svg[data-melo-seekable="1"]');
    if (svgEl) {
      svgEl.addEventListener("click", (ev) => {
        const rect = svgEl.getBoundingClientRect();
        if (!rect.width) return;
        const relX = (/** @type {MouseEvent} */ (ev).clientX - rect.left) / rect.width;
        // Compensa margem padX = 16 em viewBox 380
        const ratio = (relX * 380 - 16) / (380 - 32);
        seekReplayToRatio(ratio);
      });
    }
    if (audioUrl && !recording) updatePlayheadDomOnly();
  }

  renderMelographBar();

  return {
    renderMelographBar,
    onLiveDetection,
    toggleRecording,
    toggleGhostTrack,
    openPanel,
    closePanel,
    togglePanel,
    isPanelVisible: () => panelVisible,
    toggleAudioReplay,
    stopAudioReplay,
    hasRecordedAudio: () => Boolean(audioUrl),
    clearSession,
    exportCsv,
    exportJson
  };
}
