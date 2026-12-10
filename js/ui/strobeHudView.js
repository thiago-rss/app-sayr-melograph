// @ts-check
import { formatSignedNumber } from "../core/tuningComparator.js";

/**
 * strobeHudView.js v2.7 — Estrobo Óptico (±4¢) + Medidor de Batimento Acústico (Hz) & Consonância
 */

/**
 * @param {HTMLElement} containerEl
 */
export function createStrobeHudView(containerEl) {
  containerEl.replaceChildren();
  containerEl.classList.add("sayr-strobe-hud");
  containerEl.dataset.state = "idle";

  let strobePhasePx = 0;

  // Bloco Esquerdo: Nota + Grau + Direção Corretiva
  const noteBlock = document.createElement("div");
  noteBlock.className = "sayr-hud-note";

  const noteLabelEl = document.createElement("strong");
  noteLabelEl.className = "sayr-hud-note-main";
  noteLabelEl.textContent = "—";

  const noteMetaStack = document.createElement("div");
  noteMetaStack.className = "sayr-hud-note-stack";

  const degreeMetaEl = document.createElement("span");
  degreeMetaEl.className = "sayr-hud-degree-meta";
  degreeMetaEl.textContent = "Pronto para ouvir";

  const dirBadgeEl = document.createElement("span");
  dirBadgeEl.className = "sayr-hud-dir-badge";
  dirBadgeEl.textContent = "PRONTO";

  noteMetaStack.append(degreeMetaEl, dirBadgeEl);
  noteBlock.append(noteLabelEl, noteMetaStack);

  // Bloco Central: Trilho Estroboscópico Óptico + Agulha + Régua Graduada (blindado LTR)
  const meterWrap = document.createElement("div");
  meterWrap.className = "sayr-hud-meter-wrap";
  meterWrap.dir = "ltr";

  const trackEl = document.createElement("div");
  trackEl.className = "sayr-hud-track";
  trackEl.dataset.strobeTrack = "1";

  const strobeBandEl = document.createElement("div");
  strobeBandEl.className = "sayr-hud-strobe-band";

  const centerZoneEl = document.createElement("div");
  centerZoneEl.className = "sayr-hud-center-zone";

  const centerTickEl = document.createElement("div");
  centerTickEl.className = "sayr-hud-center-tick";

  const needleEl = document.createElement("div");
  needleEl.className = "sayr-hud-needle";

  trackEl.append(strobeBandEl, centerZoneEl, centerTickEl, needleEl);

  const scaleEl = document.createElement("div");
  scaleEl.className = "sayr-hud-scale";
  ["-50", "-25", "0¢", "+25", "+50"].forEach((txt, idx) => {
    const sp = document.createElement("span");
    if (idx === 2) sp.className = "is-zero";
    sp.textContent = txt;
    scaleEl.appendChild(sp);
  });

  meterWrap.append(trackEl, scaleEl);

  // Bloco Direito: Telemetria (cents, komas H, Batimento Acústico Hz, Frequência) em LTR
  const readoutsEl = document.createElement("div");
  readoutsEl.className = "sayr-hud-readouts";
  readoutsEl.dir = "ltr";

  const centsEl = document.createElement("span");
  centsEl.className = "sayr-hud-pill sayr-hud-cents";
  centsEl.textContent = "0.0¢";

  const beatEl = document.createElement("span");
  beatEl.className = "sayr-hud-pill sayr-hud-beat";
  beatEl.dataset.consonance = "idle";
  beatEl.title = "Razão justa mais próxima e batimento acústico (Hz)";
  beatEl.hidden = true;

  const beatDotEl = document.createElement("span");
  beatDotEl.className = "sayr-beat-dot";
  const beatTextEl = document.createElement("span");
  beatTextEl.textContent = "—";
  beatEl.append(beatDotEl, beatTextEl);

  const komasEl = document.createElement("span");
  komasEl.className = "sayr-hud-pill sayr-hud-komas";
  komasEl.textContent = "0.00 H";

  const hzEl = document.createElement("span");
  hzEl.className = "sayr-hud-pill sayr-hud-hz";
  hzEl.textContent = "— Hz";

  readoutsEl.append(centsEl, beatEl, komasEl, hzEl);
  containerEl.append(noteBlock, meterWrap, readoutsEl);

  /**
   * @param {any | null} sample
   * @param {{
   *   showKomas?: boolean,
   *   strobeLockCents?: number,
   *   beatInfo?: ReturnType<import("../core/acousticBeatEngine.js").analyzeHarmonicBeating> | null
   * }} [opts={}]
   */
  function update(sample, opts = {}) {
    const showKomas = Boolean(opts.showKomas);
    const lockCents = Number.isFinite(opts.strobeLockCents) ? Number(opts.strobeLockCents) : 4;
    komasEl.hidden = !showKomas;

    if (!sample) {
      containerEl.dataset.state = "idle";
      noteLabelEl.textContent = "—";
      degreeMetaEl.textContent = "Pronto para ouvir";
      dirBadgeEl.textContent = "PRONTO";
      centsEl.textContent = "0.0¢";
      komasEl.textContent = "0.00 H";
      hzEl.textContent = "— Hz";
      beatEl.hidden = true;
      beatEl.dataset.consonance = "idle";
      needleEl.style.setProperty("--needle-pct", "50%");
      return;
    }

    const absCents = Math.abs(sample.cents);
    const state = absCents <= lockCents
      ? "locked"
      : (sample.status === "IN_TUNE" ? "in-tune" : (sample.status === "CLOSE" ? "close" : "out"));
    containerEl.dataset.state = state;

    noteLabelEl.textContent = sample.label;
    const arabicSuffix = sample.degree?.arabicName ? (" · " + sample.degree.arabicName) : "";
    degreeMetaEl.textContent = (sample.degree?.degree || "—") + "º" + arabicSuffix;

    if (absCents <= lockCents) {
      dirBadgeEl.textContent = "CRAVADO";
    } else if (sample.cents < 0) {
      dirBadgeEl.textContent = "BAIXO · SUBIR";
    } else {
      dirBadgeEl.textContent = "ALTO · DESCER";
    }

    centsEl.textContent = formatSignedNumber(sample.cents, 1) + "¢";
    komasEl.textContent = formatSignedNumber(sample.komasOff, 2) + " H";
    const targetTxt = Number.isFinite(sample.targetHz) ? (" / " + sample.targetHz.toFixed(1)) : "";
    hzEl.textContent = sample.freqHz.toFixed(1) + targetTxt + " Hz";

    if (opts.beatInfo) {
      const b = opts.beatInfo;
      beatEl.hidden = false;
      beatEl.dataset.consonance = b.consonance;
      beatTextEl.textContent = b.consonance === "PURE"
        ? (b.ratioLabel + " · PURO")
        : (b.ratioLabel + " · " + b.beatHz.toFixed(1) + "Hz");
      const periodSec = b.consonance === "PURE" ? 0 : Math.max(0.18, Math.min(2.4, 1 / Math.max(0.4, b.beatHz)));
      beatDotEl.style.setProperty("--beat-dur", periodSec ? (periodSec.toFixed(2) + "s") : "0s");
    } else {
      beatEl.hidden = true;
    }

    const clamped = Math.max(-50, Math.min(50, sample.cents));
    const pct = 50 + clamped;
    needleEl.style.setProperty("--needle-pct", pct.toFixed(2) + "%");

    if (absCents > lockCents) {
      strobePhasePx = (strobePhasePx + clamped * 0.42 + 480) % 48;
      strobeBandEl.style.setProperty("--strobe-pos", strobePhasePx.toFixed(1) + "px");
    }
  }

  return {
    update,
    reset: () => update(null)
  };
}
