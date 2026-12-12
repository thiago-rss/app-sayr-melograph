// @ts-check
/**
 * instrumentProfiles.js — Perfis Acústicos Multi-Instrumento e Voz (Frente 2)
 */

export const INSTRUMENT_PROFILE_STORAGE_KEY = "sayr_melo_instrument_profile_v1";

/**
 * @typedef {{
 *   id: string,
 *   namePt: string,
 *   nameEn: string,
 *   minHz: number,
 *   maxHz: number,
 *   baseOctave: number,
 *   bassBias: "BALANCED" | "BASS_BOOST" | "STRICT_TREBLE",
 *   suggestedGate: number,
 *   rangeLabel: string
 * }} InstrumentProfile
 */

/** @type {readonly InstrumentProfile[]} */
export const INSTRUMENT_PROFILES = Object.freeze([
  {
    id: "oud",
    namePt: "Oud (Padrão)",
    nameEn: "Oud (Default)",
    minHz: 52,
    maxHz: 780,
    baseOctave: 3,
    bassBias: "BASS_BOOST",
    suggestedGate: 0.008,
    rangeLabel: "C2–G5"
  },
  {
    id: "guitar",
    namePt: "Guitarra / Baixo Modal (6/7/8c)",
    nameEn: "Modal Guitar / Bass (6/7/8-str)",
    minHz: 41,
    maxHz: 1320,
    baseOctave: 3,
    bassBias: "BALANCED",
    suggestedGate: 0.008,
    rangeLabel: "E1–E6"
  },
  {
    id: "cello",
    namePt: "Cello / Baixo Acústico",
    nameEn: "Cello / Acoustic Bass",
    minHz: 55,
    maxHz: 680,
    baseOctave: 2,
    bassBias: "BASS_BOOST",
    suggestedGate: 0.007,
    rangeLabel: "C2–E5"
  },
  {
    id: "voice_low",
    namePt: "Voz Grave (Barítono / Contralto)",
    nameEn: "Low Voice (Baritone / Alto)",
    minHz: 75,
    maxHz: 660,
    baseOctave: 3,
    bassBias: "BALANCED",
    suggestedGate: 0.010,
    rangeLabel: "D2–E5"
  },
  {
    id: "voice_high",
    namePt: "Voz Aguda (Tenor / Soprano)",
    nameEn: "High Voice (Tenor / Soprano)",
    minHz: 125,
    maxHz: 1180,
    baseOctave: 4,
    bassBias: "STRICT_TREBLE",
    suggestedGate: 0.010,
    rangeLabel: "C3–D6"
  },
  {
    id: "violin_kamancheh",
    namePt: "Violino / Kamancheh",
    nameEn: "Violin / Kamancheh",
    minHz: 175,
    maxHz: 1480,
    baseOctave: 4,
    bassBias: "STRICT_TREBLE",
    suggestedGate: 0.008,
    rangeLabel: "F3–F#6"
  },
  {
    id: "ney",
    namePt: "Ney / Sopro",
    nameEn: "Ney / Wind",
    minHz: 230,
    maxHz: 1600,
    baseOctave: 4,
    bassBias: "STRICT_TREBLE",
    suggestedGate: 0.009,
    rangeLabel: "B3–G6"
  }
]);

/**
 * @param {string} id
 * @returns {InstrumentProfile}
 */
export function getInstrumentProfileById(id) {
  return INSTRUMENT_PROFILES.find((p) => p.id === id) || INSTRUMENT_PROFILES[0];
}

/**
 * @returns {string}
 */
export function loadSavedInstrumentProfileId() {
  try {
    const saved = typeof window !== "undefined"
      ? window.localStorage?.getItem(INSTRUMENT_PROFILE_STORAGE_KEY)
      : null;
    if (saved && INSTRUMENT_PROFILES.some((p) => p.id === saved)) return saved;
  } catch {
    // modo privado
  }
  return INSTRUMENT_PROFILES[0].id;
}

/**
 * @param {string} id
 * @returns {string}
 */
export function saveInstrumentProfileId(id) {
  const valid = getInstrumentProfileById(id).id;
  try {
    window.localStorage?.setItem(INSTRUMENT_PROFILE_STORAGE_KEY, valid);
  } catch {
    // modo privado
  }
  return valid;
}
