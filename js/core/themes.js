// @ts-check
/**
 * themes.js v2.5 — 16 Temas Matéricos Sóbrios WCAG AA/AAA × 4 Arquiteturas Estruturais de Forma
 */

export const THEME_STORAGE_KEY = "sayr_melo_theme_v1";
export const THEME_PALETTE_STORAGE_KEY = "sayr_theme_palette_v1";

/**
 * @typedef {"pill_liquid" | "chamfer_architectural" | "arch_editorial" | "monolith_swiss"} SayrShapeSystem
 *
 * @typedef {{
 *   id: string,
 *   name: string,
 *   scheme: "dark" | "light",
 *   shape: SayrShapeSystem,
 *   motifId: string,
 *   material: "wood" | "lacquer" | "ceramic" | "stone" | "vellum" | "linen" | "obsidian",
 *   subtitlePt: string,
 *   subtitleEn: string,
 *   bgPrimary: string,
 *   bgPanel: string,
 *   bgElevated: string,
 *   bgControl: string,
 *   textPrimary: string,
 *   textMuted: string,
 *   accentGold: string,
 *   accentMicro: string,
 *   accentCompare: string,
 *   ambientA: string,
 *   ambientB: string,
 *   statusOk: string,
 *   statusWarn: string,
 *   statusDanger: string,
 *   borderSubtle: string,
 *   borderStrong: string
 * }} SayrTheme
 */

/** @type {readonly SayrTheme[]} */
export const SAYR_THEMES = Object.freeze([
  {
    "id": "damascus_oud",
    "name": "Damasco",
    "scheme": "dark",
    "shape": "pill_liquid",
    "motifId": "sadaf_octagram",
    "material": "wood",
    "subtitlePt": "Nogueira · Fluido",
    "subtitleEn": "Walnut · Liquid",
    "bgPrimary": "#110e0b",
    "bgPanel": "#191511",
    "bgElevated": "#211c17",
    "bgControl": "#2b241e",
    "textPrimary": "#f2eadf",
    "textMuted": "#bfb3a3",
    "accentGold": "#dfb86c",
    "accentMicro": "#c8a3de",
    "accentCompare": "#7bb8de",
    "ambientA": "#2a2016",
    "ambientB": "#1c171c",
    "statusOk": "#5bc994",
    "statusWarn": "#e3a452",
    "statusDanger": "#e07575",
    "borderSubtle": "rgba(242, 234, 223, 0.12)",
    "borderStrong": "rgba(223, 184, 108, 0.34)"
  },
  {
    "id": "cairo_night",
    "name": "Cairo",
    "scheme": "dark",
    "shape": "pill_liquid",
    "motifId": "cairo_shamsa",
    "material": "lacquer",
    "subtitlePt": "Índigo · Fluido",
    "subtitleEn": "Indigo · Liquid",
    "bgPrimary": "#0b1017",
    "bgPanel": "#121923",
    "bgElevated": "#182230",
    "bgControl": "#202d3f",
    "textPrimary": "#edf2f7",
    "textMuted": "#a8b7c9",
    "accentGold": "#e3bc6b",
    "accentMicro": "#c9a3de",
    "accentCompare": "#73bfe3",
    "ambientA": "#162436",
    "ambientB": "#1e1a14",
    "statusOk": "#57cf98",
    "statusWarn": "#e6aa57",
    "statusDanger": "#e37878",
    "borderSubtle": "rgba(220, 234, 248, 0.12)",
    "borderStrong": "rgba(227, 188, 107, 0.34)"
  },
  {
    "id": "istanbul_ebony",
    "name": "Istambul",
    "scheme": "dark",
    "shape": "arch_editorial",
    "motifId": "istanbul_tulip",
    "material": "lacquer",
    "subtitlePt": "Laca · Editorial",
    "subtitleEn": "Lacquer · Editorial",
    "bgPrimary": "#140d10",
    "bgPanel": "#1d1317",
    "bgElevated": "#26191e",
    "bgControl": "#312027",
    "textPrimary": "#f5ecee",
    "textMuted": "#c9b2b9",
    "accentGold": "#e3b96d",
    "accentMicro": "#dda1bc",
    "accentCompare": "#80bddc",
    "ambientA": "#2b161d",
    "ambientB": "#211b14",
    "statusOk": "#5dce98",
    "statusWarn": "#e6a855",
    "statusDanger": "#e87b88",
    "borderSubtle": "rgba(245, 228, 234, 0.13)",
    "borderStrong": "rgba(227, 185, 109, 0.35)"
  },
  {
    "id": "baghdad_cedar",
    "name": "Bagdá",
    "scheme": "dark",
    "shape": "chamfer_architectural",
    "motifId": "baghdad_astrolabe",
    "material": "wood",
    "subtitlePt": "Astrolábio · Facetado",
    "subtitleEn": "Astrolabe · Chamfered",
    "bgPrimary": "#130f0b",
    "bgPanel": "#1c1610",
    "bgElevated": "#251d16",
    "bgControl": "#30261d",
    "textPrimary": "#f4ece2",
    "textMuted": "#c7b5a3",
    "accentGold": "#e6ae5c",
    "accentMicro": "#d1a0b6",
    "accentCompare": "#7abed4",
    "ambientA": "#2b1d12",
    "ambientB": "#152124",
    "statusOk": "#5fce96",
    "statusWarn": "#e6a450",
    "statusDanger": "#e37770",
    "borderSubtle": "rgba(244, 232, 218, 0.13)",
    "borderStrong": "rgba(230, 174, 92, 0.36)"
  },
  {
    "id": "isfahan_lapis",
    "name": "Isfahan",
    "scheme": "dark",
    "shape": "chamfer_architectural",
    "motifId": "isfahan_girih",
    "material": "ceramic",
    "subtitlePt": "Girih · Facetado",
    "subtitleEn": "Girih · Chamfered",
    "bgPrimary": "#0c121e",
    "bgPanel": "#131c2e",
    "bgElevated": "#1a263d",
    "bgControl": "#22314f",
    "textPrimary": "#edf2fa",
    "textMuted": "#aabbd4",
    "accentGold": "#e3bf6e",
    "accentMicro": "#bea6e6",
    "accentCompare": "#6bc9c4",
    "ambientA": "#162745",
    "ambientB": "#10292c",
    "statusOk": "#5bd19d",
    "statusWarn": "#e6ad5a",
    "statusDanger": "#e67c84",
    "borderSubtle": "rgba(218, 230, 250, 0.14)",
    "borderStrong": "rgba(107, 201, 196, 0.36)"
  },
  {
    "id": "aleppo_obsidian",
    "name": "Alepo",
    "scheme": "dark",
    "shape": "monolith_swiss",
    "motifId": "aleppo_hexagram",
    "material": "stone",
    "subtitlePt": "Basalto · Monolito",
    "subtitleEn": "Basalt · Monolith",
    "bgPrimary": "#0f1215",
    "bgPanel": "#171b20",
    "bgElevated": "#1f252c",
    "bgControl": "#293038",
    "textPrimary": "#eff3f6",
    "textMuted": "#aeb9c4",
    "accentGold": "#dcc07b",
    "accentMicro": "#b8a8e0",
    "accentCompare": "#7dc0e3",
    "ambientA": "#1c242c",
    "ambientB": "#1d1b16",
    "statusOk": "#58cf98",
    "statusWarn": "#e3aa56",
    "statusDanger": "#e37878",
    "borderSubtle": "rgba(226, 236, 245, 0.12)",
    "borderStrong": "rgba(220, 192, 123, 0.34)"
  },
  {
    "id": "chiaroscuro",
    "name": "Chiaroscuro",
    "scheme": "dark",
    "shape": "monolith_swiss",
    "motifId": "chiaroscuro_aperture",
    "material": "obsidian",
    "subtitlePt": "Galeria · Monolito",
    "subtitleEn": "Gallery · Monolith",
    "bgPrimary": "#080808",
    "bgPanel": "#111111",
    "bgElevated": "#1a1a1a",
    "bgControl": "#242424",
    "textPrimary": "#f5f5f5",
    "textMuted": "#b5b5b5",
    "accentGold": "#e5c87a",
    "accentMicro": "#ccaee6",
    "accentCompare": "#82bfe8",
    "ambientA": "#1a1a1a",
    "ambientB": "#121212",
    "statusOk": "#5cd69a",
    "statusWarn": "#e8b058",
    "statusDanger": "#e87a7a",
    "borderSubtle": "rgba(255, 255, 255, 0.13)",
    "borderStrong": "rgba(229, 200, 122, 0.38)"
  },
  {
    "id": "samarqand_teal",
    "name": "Samarqand",
    "scheme": "dark",
    "shape": "chamfer_architectural",
    "motifId": "samarqand_mosaic",
    "material": "ceramic",
    "subtitlePt": "Registan · Facetado",
    "subtitleEn": "Registan · Chamfered",
    "bgPrimary": "#0a1517",
    "bgPanel": "#112023",
    "bgElevated": "#172b2f",
    "bgControl": "#1f383d",
    "textPrimary": "#eaf4f4",
    "textMuted": "#a3bebe",
    "accentGold": "#e3bc6d",
    "accentMicro": "#c9a6e0",
    "accentCompare": "#70cfe0",
    "ambientA": "#122e33",
    "ambientB": "#211c12",
    "statusOk": "#5bd49e",
    "statusWarn": "#e6ae5a",
    "statusDanger": "#e67c7c",
    "borderSubtle": "rgba(214, 240, 240, 0.14)",
    "borderStrong": "rgba(112, 207, 224, 0.36)"
  },
  {
    "id": "fez_ivory",
    "name": "Fez",
    "scheme": "light",
    "shape": "chamfer_architectural",
    "motifId": "fez_zellige",
    "material": "ceramic",
    "subtitlePt": "Zellige · Facetado",
    "subtitleEn": "Zellige · Chamfered",
    "bgPrimary": "#f2ede4",
    "bgPanel": "#e8e1d5",
    "bgElevated": "#f9f6f0",
    "bgControl": "#dcd3c3",
    "textPrimary": "#1c1712",
    "textMuted": "#52493f",
    "accentGold": "#7c4d0e",
    "accentMicro": "#652e8a",
    "accentCompare": "#165285",
    "ambientA": "#e6dccb",
    "ambientB": "#dce3eb",
    "statusOk": "#136641",
    "statusWarn": "#854a0a",
    "statusDanger": "#9e2424",
    "borderSubtle": "rgba(28, 23, 18, 0.14)",
    "borderStrong": "rgba(124, 77, 14, 0.38)"
  },
  {
    "id": "tezhip_parchment",
    "name": "Tezhip",
    "scheme": "light",
    "shape": "arch_editorial",
    "motifId": "tezhip_shamsa",
    "material": "vellum",
    "subtitlePt": "Pergaminho · Editorial",
    "subtitleEn": "Vellum · Editorial",
    "bgPrimary": "#f2eadc",
    "bgPanel": "#e7ddc9",
    "bgElevated": "#faf5eb",
    "bgControl": "#dbd0b8",
    "textPrimary": "#21180e",
    "textMuted": "#574835",
    "accentGold": "#7e490a",
    "accentMicro": "#702a73",
    "accentCompare": "#175080",
    "ambientA": "#e6d8be",
    "ambientB": "#e8d6d2",
    "statusOk": "#14663f",
    "statusWarn": "#82480a",
    "statusDanger": "#9e2328",
    "borderSubtle": "rgba(33, 24, 14, 0.15)",
    "borderStrong": "rgba(126, 73, 10, 0.40)"
  },
  {
    "id": "kufic_linen",
    "name": "Kufic",
    "scheme": "light",
    "shape": "monolith_swiss",
    "motifId": "kufic_maze",
    "material": "linen",
    "subtitlePt": "Linho · Monolito",
    "subtitleEn": "Linen · Monolith",
    "bgPrimary": "#f1f2f4",
    "bgPanel": "#e6e8ec",
    "bgElevated": "#fafafa",
    "bgControl": "#d8dce3",
    "textPrimary": "#14171c",
    "textMuted": "#4a515c",
    "accentGold": "#6e4b10",
    "accentMicro": "#58308c",
    "accentCompare": "#145082",
    "ambientA": "#e2e5ea",
    "ambientB": "#eae7e1",
    "statusOk": "#136643",
    "statusWarn": "#82490a",
    "statusDanger": "#9e2328",
    "borderSubtle": "rgba(20, 23, 28, 0.15)",
    "borderStrong": "rgba(20, 23, 28, 0.34)"
  },
  {
    "id": "andalus_sand",
    "name": "Andalus",
    "scheme": "light",
    "shape": "arch_editorial",
    "motifId": "andalus_arch",
    "material": "stone",
    "subtitlePt": "Alhambra · Editorial",
    "subtitleEn": "Alhambra · Editorial",
    "bgPrimary": "#f3eae2",
    "bgPanel": "#e8dcd1",
    "bgElevated": "#fbf6f1",
    "bgControl": "#dbccbe",
    "textPrimary": "#221610",
    "textMuted": "#59463b",
    "accentGold": "#854312",
    "accentMicro": "#732c70",
    "accentCompare": "#16537d",
    "ambientA": "#e8d5c6",
    "ambientB": "#e8dec8",
    "statusOk": "#15633e",
    "statusWarn": "#85450a",
    "statusDanger": "#9c2424",
    "borderSubtle": "rgba(34, 22, 16, 0.15)",
    "borderStrong": "rgba(133, 67, 18, 0.38)"
  },
  {
    "id": "cordoba_stone",
    "name": "Córdoba",
    "scheme": "light",
    "shape": "arch_editorial",
    "motifId": "cordoba_ribs",
    "material": "stone",
    "subtitlePt": "Calcário · Editorial",
    "subtitleEn": "Limestone · Editorial",
    "bgPrimary": "#eeece7",
    "bgPanel": "#e3e0d8",
    "bgElevated": "#f7f6f2",
    "bgControl": "#d6d2c7",
    "textPrimary": "#1c1a17",
    "textMuted": "#504c45",
    "accentGold": "#754a12",
    "accentMicro": "#663182",
    "accentCompare": "#174e7c",
    "ambientA": "#e3ddd3",
    "ambientB": "#e3d9d6",
    "statusOk": "#156341",
    "statusWarn": "#82480a",
    "statusDanger": "#9e2424",
    "borderSubtle": "rgba(28, 26, 23, 0.15)",
    "borderStrong": "rgba(117, 74, 18, 0.36)"
  },
  {
    "id": "nile_papyrus",
    "name": "Nilo",
    "scheme": "light",
    "shape": "pill_liquid",
    "motifId": "nile_lotus",
    "material": "vellum",
    "subtitlePt": "Papiro · Fluido",
    "subtitleEn": "Papyrus · Liquid",
    "bgPrimary": "#edf2ec",
    "bgPanel": "#e0e8df",
    "bgElevated": "#f7faf6",
    "bgControl": "#d2ddd0",
    "textPrimary": "#141e16",
    "textMuted": "#425446",
    "accentGold": "#6b4d0e",
    "accentMicro": "#613085",
    "accentCompare": "#14547a",
    "ambientA": "#d8e5d8",
    "ambientB": "#e6e2d3",
    "statusOk": "#12633c",
    "statusWarn": "#80480a",
    "statusDanger": "#9c2424",
    "borderSubtle": "rgba(20, 30, 22, 0.14)",
    "borderStrong": "rgba(18, 99, 60, 0.36)"
  },
  {
    "id": "levant_marble",
    "name": "Levante",
    "scheme": "light",
    "shape": "monolith_swiss",
    "motifId": "levant_ablaq",
    "material": "stone",
    "subtitlePt": "Mármore · Monolito",
    "subtitleEn": "Marble · Monolith",
    "bgPrimary": "#f2eef2",
    "bgPanel": "#e7e1e7",
    "bgElevated": "#faf8fa",
    "bgControl": "#dad2da",
    "textPrimary": "#1e161e",
    "textMuted": "#534653",
    "accentGold": "#754910",
    "accentMicro": "#69298a",
    "accentCompare": "#174e82",
    "ambientA": "#e5dce5",
    "ambientB": "#e6e0d8",
    "statusOk": "#146340",
    "statusWarn": "#82480a",
    "statusDanger": "#9c232b",
    "borderSubtle": "rgba(30, 22, 30, 0.14)",
    "borderStrong": "rgba(105, 41, 138, 0.36)"
  },
  {
    "id": "bosphorus_day",
    "name": "Bósforo",
    "scheme": "light",
    "shape": "pill_liquid",
    "motifId": "bosphorus_compass",
    "material": "ceramic",
    "subtitlePt": "Porcelana · Fluido",
    "subtitleEn": "Porcelain · Liquid",
    "bgPrimary": "#ecf1f6",
    "bgPanel": "#dfe7ef",
    "bgElevated": "#f7fafc",
    "bgControl": "#d0dce8",
    "textPrimary": "#121c26",
    "textMuted": "#415263",
    "accentGold": "#734a0e",
    "accentMicro": "#5b2f8f",
    "accentCompare": "#125088",
    "ambientA": "#d7e3ef",
    "ambientB": "#e6e2d5",
    "statusOk": "#126341",
    "statusWarn": "#82480a",
    "statusDanger": "#9e2229",
    "borderSubtle": "rgba(18, 28, 38, 0.14)",
    "borderStrong": "rgba(18, 80, 136, 0.36)"
  }
]);

/**
 * @param {string} id
 * @returns {SayrTheme}
 */
export const SHAPE_STORAGE_KEY = "sayr_arch_shape_v1";

export const ARCHITECTURES = Object.freeze([
  Object.freeze({ id: "fluid", meloShape: "pill_liquid", labelPt: "Fluido", labelEn: "Fluid" }),
  Object.freeze({ id: "faceted", meloShape: "chamfer_architectural", labelPt: "Facetado", labelEn: "Faceted" }),
  Object.freeze({ id: "editorial", meloShape: "arch_editorial", labelPt: "Editorial", labelEn: "Editorial" }),
  Object.freeze({ id: "monolith", meloShape: "monolith_swiss", labelPt: "Monolito", labelEn: "Monolith" })
]);

const CANONICAL_TO_MELO_SHAPE = Object.freeze({
  fluid: "pill_liquid",
  faceted: "chamfer_architectural",
  editorial: "arch_editorial",
  monolith: "monolith_swiss",
  pill_liquid: "pill_liquid",
  chamfer_architectural: "chamfer_architectural",
  arch_editorial: "arch_editorial",
  monolith_swiss: "monolith_swiss"
});

const MELO_TO_CANONICAL_SHAPE = Object.freeze({
  pill_liquid: "fluid",
  chamfer_architectural: "faceted",
  arch_editorial: "editorial",
  monolith_swiss: "monolith",
  fluid: "fluid",
  faceted: "faceted",
  editorial: "editorial",
  monolith: "monolith"
});

/** @param {string | null | undefined} shapeId */
export function normalizeShapeId(shapeId) {
  const key = String(shapeId || "").trim();
  if (!key) return null;
  return Object.prototype.hasOwnProperty.call(CANONICAL_TO_MELO_SHAPE, key)
    ? CANONICAL_TO_MELO_SHAPE[/** @type {keyof typeof CANONICAL_TO_MELO_SHAPE} */ (key)]
    : null;
}

/** @param {string | null | undefined} shapeId */
export function toCanonicalArchId(shapeId) {
  const key = String(shapeId || "").trim();
  if (!key) return "fluid";
  return Object.prototype.hasOwnProperty.call(MELO_TO_CANONICAL_SHAPE, key)
    ? MELO_TO_CANONICAL_SHAPE[/** @type {keyof typeof MELO_TO_CANONICAL_SHAPE} */ (key)]
    : "fluid";
}

export function loadSavedShapeOverride() {
  try {
    const saved = typeof window !== "undefined" ? window.localStorage?.getItem(SHAPE_STORAGE_KEY) : null;
    return normalizeShapeId(saved);
  } catch {}
  return null;
}

/** @param {string | null | undefined} shapeId */
export function saveShapeOverride(shapeId) {
  const norm = normalizeShapeId(shapeId);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      if (norm) window.localStorage.setItem(SHAPE_STORAGE_KEY, toCanonicalArchId(norm));
      else window.localStorage.removeItem(SHAPE_STORAGE_KEY);
    }
  } catch {}
  return norm;
}

/**
 * @param {string} id
 * @returns {SayrTheme}
 */
export function getThemeById(id) {
  return SAYR_THEMES.find((t) => t.id === id) || SAYR_THEMES[0];
}

export function loadSavedThemeId() {
  try {
    const saved = typeof window !== "undefined" ? (window.localStorage?.getItem(THEME_PALETTE_STORAGE_KEY) || window.localStorage?.getItem(THEME_STORAGE_KEY)) : null;
    if (saved && SAYR_THEMES.some((t) => t.id === saved)) return saved;
  } catch {}
  return SAYR_THEMES[0].id;
}

/**
 * @param {string} id
 * @param {string | null} [shapeOverride=null]
 */
export function applyThemeToDocument(id, shapeOverride = null) {
  const theme = getThemeById(id);
  const effectiveShape = normalizeShapeId(shapeOverride) || theme.shape;
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = theme.id;
    document.documentElement.dataset.colorScheme = theme.scheme;
    document.documentElement.dataset.shape = effectiveShape;
    document.documentElement.dataset.motif = theme.motifId;
    document.documentElement.dataset.material = theme.material;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme.bgPrimary);
  }
  try {
    window.localStorage?.setItem(THEME_STORAGE_KEY, theme.id);
    window.localStorage?.setItem(THEME_PALETTE_STORAGE_KEY, theme.id);
  } catch {}
  return theme;
}

export const THEMES = SAYR_THEMES;
