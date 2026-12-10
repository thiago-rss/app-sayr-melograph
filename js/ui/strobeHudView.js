// @ts-check
import { formatSignedNumber } from "../core/tuningComparator.js";

/**
 * strobeHudView.js — HUD Estroboscópico ±4¢ (24-TET / 53-TET) com blindagem RTL
 */

/**
 * @param {HTMLElement} containerEl
 */
export function createStrobeHudView(containerEl) {
  containerEl.replaceChildren();
  containerEl.classList.add("sayr-strobe-hud");

  const noteBlock = document.createElement("div");
  noteBlock.className = "sayr-hud-note";

  const noteLabelEl = document.createElement("strong");
  noteLabelEl.className = "sayr-hud-note-main";
  noteLabelEl.textContent = "—";

  const degreeMetaEl = document.createElement("span");
  degreeMetaEl.className = "sayr-hud-degree-meta";
  degreeMetaEl.textContent = "—";

  noteBlock.append(noteLabelEl, degreeMetaEl);

  // Barra estroboscópica blindada em LTR (esquerda = baixo / direita = alto)
  const meterWrap = document.createElement("div");
  meterWrap.className = "sayr-hud-meter-wrap";
  meterWrap.dir = "ltr";

  const trackEl = document.createElement("div");
  trackEl.className = "sayr-hud-track";

  const centerZoneEl = document.createElement("div");
  centerZoneEl.className = "sayr-hud-center-zone";

  const needleEl = document.createElement("div");
  needleEl.className = "sayr-hud-needle";

  trackEl.append(centerZoneEl, needleEl);
  meterWrap.append(trackEl);

  // Leituras numéricas técnicas blindadas em LTR
  const readoutsEl = document.createElement("div");
  readoutsEl.className = "sayr-hud-readouts";
  readoutsEl.dir = "ltr";

  const centsEl = document.createElement("span");
  centsEl.className = "sayr-hud-cents";
  centsEl.textContent = "0.0¢";

  const komasEl = document.createElement("span");
  komasEl.className = "sayr-hud-komas";
  komasEl.textContent = "0.00 H";

  const hzEl = document.createElement("span");
  hzEl.className = "sayr-hud-hz";
  hzEl.textContent = "— Hz";

  readoutsEl.append(centsEl, komasEl, hzEl);
  containerEl.append(noteBlock, meterWrap, readoutsEl);

  /**
   * @param {ReturnType<import("../core/tuningComparator.js").evaluatePitchAgainstGrid> | null} sample
   * @param {{ showKomas?: boolean, strobeLockCents?: number }} [opts={}]
   */
  function update(sample, opts = {}) {
    const showKomas = Boolean(opts.showKomas);
    const lockCents = Number.isFinite(opts.strobeLockCents) ? Number(opts.strobeLockCents) : 4;
    komasEl.hidden = !showKomas;

    if (!sample) {
      containerEl.dataset.state = "idle";
      noteLabelEl.textContent = "—";
      degreeMetaEl.textContent = "—";
      centsEl.textContent = "0.0¢";
      komasEl.textContent = "0.00 H";
      hzEl.textContent = "— Hz";
      needleEl.style.setProperty("--needle-pct", "50%");
      return;
    }

    const absCents = Math.abs(sample.cents);
    const state = absCents <= lockCents
      ? "locked"
      : (sample.status === "IN_TUNE" ? "in-tune" : (sample.status === "CLOSE" ? "close" : "out"));
    containerEl.dataset.state = state;

    noteLabelEl.textContent = sample.label;
    const arabicSuffix = sample.degree?.arabicName ? ` · ${sample.degree.arabicName}` : "";
    degreeMetaEl.textContent = `${sample.degree?.degree || "—"}º${arabicSuffix}`;

    centsEl.textContent = `${formatSignedNumber(sample.cents, 1)}¢`;
    komasEl.textContent = `${formatSignedNumber(sample.komasOff, 2)} H`;
    hzEl.textContent = `${sample.freqHz.toFixed(1)} Hz`;

    const clamped = Math.max(-50, Math.min(50, sample.cents));
    const pct = 50 + clamped;
    needleEl.style.setProperty("--needle-pct", `${pct.toFixed(2)}%`);
  }

  return {
    update,
    reset: () => update(null)
  };
}
