import { midiMpeBridge } from "./midiMpeBridge.js";
// @ts-check
import { createMasterOutputRack, loadSavedSignalChainState, saveSignalChainState, normalizeMasterConfig } from "./audioSignalChain.js";
/**
 * referenceSynth.js — Drone Contínuo (Qarar / Ghammaz) & Gerador de Nota Alvo Microtonal
 * Zero dependências externas, seguro contra cliques e com panicStop atômico.
 */

export function createReferenceSynth() {
  /** @type {AudioContext | null} */
  let ctx = null;
  /** @type {GainNode | null} */
  let masterGain = null;
  let masterSignalRack = null;
  let masterSignalConfig = loadSavedSignalChainState().master;
  /** @type {GainNode | null} */
  let droneGain = null;
  /** @type {Array<{ osc: OscillatorNode, gain: GainNode }>} */
  let droneVoices = [];
  /** @type {Set<OscillatorNode>} */
  const activeToneOscs = new Set();
  /** @type {any[]} */
  let compTimers = [];

  let droneActive = false;
  let droneVolume = 0.22;
  let includeGhammaz = false;
  let currentRootHz = 130.81;
  let currentGhammazHz = 196.0;

  function ensureContext() {
    if (typeof window === "undefined") return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.85;
      masterSignalRack = createMasterOutputRack(ctx, masterSignalConfig, { includeRoom: true, includeLimiter: true });
      masterGain.connect(masterSignalRack.input);
      masterSignalRack.output.connect(ctx.destination);
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function stopDroneNodesImmediate() {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (droneGain) {
      try {
        droneGain.gain.cancelScheduledValues(now);
        droneGain.gain.setTargetAtTime(0.0001, now, 0.03);
      } catch {}
    }
    const oldVoices = droneVoices;
    droneVoices = [];
    oldVoices.forEach(({ osc }) => {
      try {
        osc.stop(now + 0.14);
      } catch {}
    });
    droneActive = false;
  }

  /**
   * Inicia ou atualiza o Drone contínuo (tônica + opcionalmente Ghammaz/5ª).
   * @param {number} rootHz
   * @param {number} [ghammazHz]
   */
  function startDrone(rootHz, ghammazHz) {
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain) return false;
    if (Number.isFinite(rootHz) && rootHz > 40) currentRootHz = rootHz;
    if (Number.isFinite(ghammazHz) && ghammazHz > 40) currentGhammazHz = ghammazHz;

    stopDroneNodesImmediate();

    const now = audioCtx.currentTime;
    droneGain = audioCtx.createGain();
    droneGain.gain.setValueAtTime(0.0001, now);
    droneGain.gain.linearRampToValueAtTime(droneVolume, now + 0.25);

    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(620, now);
    filter.Q.setValueAtTime(0.8, now);

    droneGain.connect(filter);
    filter.connect(masterGain);

    const specs = [
      { freq: currentRootHz, type: /** @type {OscillatorType} */ ("sawtooth"), level: 0.42 },
      { freq: currentRootHz * 0.5, type: /** @type {OscillatorType} */ ("triangle"), level: 0.38 }
    ];
    if (includeGhammaz) {
      specs.push({ freq: currentGhammazHz, type: /** @type {OscillatorType} */ ("triangle"), level: 0.24 });
    }

    droneVoices = specs.map((sp) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = sp.type;
      osc.frequency.setValueAtTime(sp.freq, now);
      g.gain.setValueAtTime(sp.level, now);
      osc.connect(g);
      g.connect(droneGain);
      osc.start(now);
      return { osc, gain: g };
    });

    droneActive = true;
    return true;
  }

  /**
   * Atualiza frequências suavemente sem reiniciar o Drone.
   * @param {number} rootHz
   * @param {number} [ghammazHz]
   */
  function updateDroneFrequencies(rootHz, ghammazHz) {
    if (Number.isFinite(rootHz) && rootHz > 40) currentRootHz = rootHz;
    if (Number.isFinite(ghammazHz) && ghammazHz > 40) currentGhammazHz = ghammazHz;
    if (!droneActive || !ctx || !droneVoices.length) return;
    const now = ctx.currentTime;
    if (droneVoices[0]) droneVoices[0].osc.frequency.setTargetAtTime(currentRootHz, now, 0.04);
    if (droneVoices[1]) droneVoices[1].osc.frequency.setTargetAtTime(currentRootHz * 0.5, now, 0.04);
    if (droneVoices[2]) droneVoices[2].osc.frequency.setTargetAtTime(currentGhammazHz, now, 0.04);
  }

  /**
   * Toca uma referência limpa da nota microtonal alvo (senoide + leve 2º harmônico).
   * @param {number} freqHz
   * @param {number} [durationMs=1100]
   */
  function playTargetFrequency(freqHz, durationMs = 1100, opts = {}) {
    if (!Number.isFinite(freqHz) || freqHz < 45 || freqHz > 2400) return;
    if (!opts?.fromMidiIn && midiMpeBridge.connected && midiMpeBridge.selectedOutputId) {
      midiMpeBridge.sendNoteFreq(freqHz, { durationSec: durationMs / 1000, velocity: 0.74 });
    }
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain) return;

    const now = audioCtx.currentTime;
    const durSec = Math.max(0.25, Math.min(4, durationMs / 1000));

    const env = audioCtx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.28, now + 0.035);
    env.gain.exponentialRampToValueAtTime(0.18, now + durSec * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
    env.connect(masterGain);

    const osc1 = audioCtx.createOscillator();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freqHz, now);

    const osc2 = audioCtx.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freqHz * 2, now);
    const g2 = audioCtx.createGain();
    g2.gain.setValueAtTime(0.12, now);

    osc1.connect(env);
    osc2.connect(g2);
    g2.connect(env);

    activeToneOscs.add(osc1);
    activeToneOscs.add(osc2);

    const cleanup = () => {
      activeToneOscs.delete(osc1);
      activeToneOscs.delete(osc2);
      try { env.disconnect(); } catch {}
    };
    osc1.onended = cleanup;

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durSec + 0.04);
    osc2.stop(now + durSec + 0.04);
  }

  function cancelComparison() {
    compTimers.forEach((id) => {
      try { clearTimeout(id); } catch {}
    });
    compTimers = [];
  }

  /**
   * Toca sequência auditiva comparativa A/B:
   * (Tônica -> Grau no Sistema A) pausa breve (Tônica -> Grau no Sistema B).
   * @param {number} rootHz
   * @param {number} hzA
   * @param {number} hzB
   * @param {(phase: "A" | "B" | "DONE") => void} [onPhase]
   */
  function playComparisonSequence(rootHz, hzA, hzB, onPhase) {
    cancelComparison();
    if (!Number.isFinite(rootHz) || !Number.isFinite(hzA) || !Number.isFinite(hzB)) return false;
    const sched = (fn, ms) => {
      const id = setTimeout(() => { fn(); }, ms);
      compTimers.push(id);
    };
    onPhase?.("A");
    playTargetFrequency(rootHz, 520);
    sched(() => playTargetFrequency(hzA, 920), 560);
    sched(() => {
      onPhase?.("B");
      playTargetFrequency(rootHz, 520);
    }, 1780);
    sched(() => playTargetFrequency(hzB, 920), 2340);
    sched(() => {
      compTimers = [];
      onPhase?.("DONE");
    }, 3400);
    return true;
  }

  /**
   * Toca uma sequência de frequências (preview da escala/temperamento ativo).
   * @param {number[]} freqsHz
   * @param {{ stepMs?: number, onStep?: (index: number) => void, onDone?: () => void }} [opts={}]
   */
  function playScaleSequence(freqsHz, opts = {}) {
    cancelComparison();
    if (!Array.isArray(freqsHz) || !freqsHz.length) return false;
    const stepMs = Math.max(220, Math.min(900, Number(opts.stepMs) || 390));
    freqsHz.forEach((hz, idx) => {
      const id = setTimeout(() => {
        opts.onStep?.(idx);
        playTargetFrequency(hz, Math.round(stepMs * 0.92));
      }, idx * stepMs);
      compTimers.push(id);
    });
    const endId = setTimeout(() => {
      compTimers = [];
      opts.onDone?.();
    }, freqsHz.length * stepMs + 140);
    compTimers.push(endId);
    return true;
  }

  function panicStop() {
    cancelComparison();
    stopDroneNodesImmediate();
    if (!ctx) return;
    const now = ctx.currentTime;
    activeToneOscs.forEach((osc) => {
      try { osc.stop(now + 0.01); } catch {}
    });
    activeToneOscs.clear();
  }

  if (!midiMpeBridge.onInputNote) {
    midiMpeBridge.onInputNote = (ev) => {
      if (midiMpeBridge.inputThruAudio && Number.isFinite(ev?.freqHz)) {
        playTargetFrequency(ev.freqHz, 850, { fromMidiIn: true });
      }
    };
  }

  return {
    startDrone,
    stopDrone: stopDroneNodesImmediate,
    toggleDrone: (rootHz, ghammazHz) => {
      if (droneActive) {
        stopDroneNodesImmediate();
        return false;
      }
      return startDrone(rootHz, ghammazHz);
    },
    updateDroneFrequencies,
    setIncludeGhammaz: (enabled) => {
      includeGhammaz = Boolean(enabled);
      if (droneActive) startDrone(currentRootHz, currentGhammazHz);
    },
    setDroneVolume: (vol) => {
      const v = Math.max(0.02, Math.min(0.6, Number(vol) || 0.22));
      droneVolume = v;
      if (droneGain && ctx && droneActive) {
        droneGain.gain.setTargetAtTime(v, ctx.currentTime, 0.04);
      }
    },
    playTargetFrequency,
    playComparisonSequence,
    playScaleSequence,
    cancelComparison,
    setMasterSignalConfig(patch = {}) {
      masterSignalConfig = normalizeMasterConfig(patch, masterSignalConfig);
      if (masterSignalRack) masterSignalRack.applyConfig(masterSignalConfig);
      const saved = loadSavedSignalChainState();
      saveSignalChainState({ capture: saved.capture, master: masterSignalConfig }, { broadcast: true });
      return { ...masterSignalConfig };
    },
    getMasterSignalConfig() {
      return { ...masterSignalConfig };
    },
    applyMasterFxPreset(presetId) {
      if (masterSignalRack) {
        masterSignalConfig = masterSignalRack.applyPreset(presetId);
      } else {
        masterSignalConfig = normalizeMasterConfig({ presetId }, masterSignalConfig);
      }
      const saved = loadSavedSignalChainState();
      saveSignalChainState({ capture: saved.capture, master: masterSignalConfig }, { broadcast: true });
      return { ...masterSignalConfig };
    },
    panicStop,
    isDroneActive: () => droneActive
  };
}
