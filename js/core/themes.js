// @ts-check
/**
 * themes.js — 16 Temas Estéticos WCAG AA/AAA (8 Escuros + 8 Claros) — Sayr Audio Labs
 */

export const THEME_STORAGE_KEY = "sayr_melo_theme_v1";

/**
 * @typedef {{
 *   id: string,
 *   name: string,
 *   scheme: "dark" | "light",
 *   bgPrimary: string,
 *   bgPanel: string,
 *   bgElevated: string,
 *   bgControl: string,
 *   textPrimary: string,
 *   textMuted: string,
 *   accentGold: string,
 *   accentMicro: string,
 *   accentCompare: string,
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
    "bgPrimary": "#12100e",
    "bgPanel": "#191512",
    "bgElevated": "#211c17",
    "bgControl": "#2a241e",
    "textPrimary": "#f4ece0",
    "textMuted": "#c2b6a6",
    "accentGold": "#e2b963",
    "accentMicro": "#cca4e8",
    "accentCompare": "#6ec0ff",
    "statusOk": "#5cd69a",
    "statusWarn": "#f0a94d",
    "statusDanger": "#f07575",
    "borderSubtle": "rgba(239, 230, 216, 0.14)",
    "borderStrong": "rgba(239, 230, 216, 0.28)"
  },
  {
    "id": "cairo_night",
    "name": "Cairo",
    "scheme": "dark",
    "bgPrimary": "#0e1217",
    "bgPanel": "#151b22",
    "bgElevated": "#1c242e",
    "bgControl": "#252f3c",
    "textPrimary": "#f0f4f8",
    "textMuted": "#aeb9c7",
    "accentGold": "#f0c45a",
    "accentMicro": "#cf9fe8",
    "accentCompare": "#63c7f2",
    "statusOk": "#54d99f",
    "statusWarn": "#f2b054",
    "statusDanger": "#f27979",
    "borderSubtle": "rgba(225, 236, 248, 0.14)",
    "borderStrong": "rgba(225, 236, 248, 0.28)"
  },
  {
    "id": "istanbul_ebony",
    "name": "Istambul",
    "scheme": "dark",
    "bgPrimary": "#120e12",
    "bgPanel": "#1b141a",
    "bgElevated": "#241b23",
    "bgControl": "#2e232d",
    "textPrimary": "#f5edf2",
    "textMuted": "#c7b5c1",
    "accentGold": "#ebb860",
    "accentMicro": "#d79ee8",
    "accentCompare": "#73c2fb",
    "statusOk": "#5ed69c",
    "statusWarn": "#f0ab51",
    "statusDanger": "#f27482",
    "borderSubtle": "rgba(245, 232, 240, 0.14)",
    "borderStrong": "rgba(245, 232, 240, 0.28)"
  },
  {
    "id": "baghdad_cedar",
    "name": "Bagdá",
    "scheme": "dark",
    "bgPrimary": "#140f0c",
    "bgPanel": "#1d1612",
    "bgElevated": "#261d18",
    "bgControl": "#30251e",
    "textPrimary": "#f6ede4",
    "textMuted": "#cab9a8",
    "accentGold": "#e8b658",
    "accentMicro": "#d4a2e8",
    "accentCompare": "#6cc2f5",
    "statusOk": "#62d699",
    "statusWarn": "#f0a64b",
    "statusDanger": "#f0746c",
    "borderSubtle": "rgba(246, 234, 222, 0.14)",
    "borderStrong": "rgba(246, 234, 222, 0.28)"
  },
  {
    "id": "isfahan_lapis",
    "name": "Isfahan",
    "scheme": "dark",
    "bgPrimary": "#0b1220",
    "bgPanel": "#111b2e",
    "bgElevated": "#17243d",
    "bgControl": "#1f304f",
    "textPrimary": "#eef4ff",
    "textMuted": "#adc0dc",
    "accentGold": "#f0c35e",
    "accentMicro": "#d2a6f5",
    "accentCompare": "#64d2ff",
    "statusOk": "#5ce0a5",
    "statusWarn": "#f5b65b",
    "statusDanger": "#f57c84",
    "borderSubtle": "rgba(218, 234, 255, 0.15)",
    "borderStrong": "rgba(218, 234, 255, 0.30)"
  },
  {
    "id": "aleppo_obsidian",
    "name": "Alepo",
    "scheme": "dark",
    "bgPrimary": "#0d0f10",
    "bgPanel": "#15181a",
    "bgElevated": "#1e2225",
    "bgControl": "#272c30",
    "textPrimary": "#f2f4f5",
    "textMuted": "#b3bdc2",
    "accentGold": "#e6bf67",
    "accentMicro": "#c9a2eb",
    "accentCompare": "#6ec1f5",
    "statusOk": "#5ad69b",
    "statusWarn": "#f0ae54",
    "statusDanger": "#f07878",
    "borderSubtle": "rgba(232, 238, 242, 0.14)",
    "borderStrong": "rgba(232, 238, 242, 0.28)"
  },
  {
    "id": "chiaroscuro",
    "name": "Chiaroscuro",
    "scheme": "dark",
    "bgPrimary": "#090909",
    "bgPanel": "#121212",
    "bgElevated": "#1b1b1b",
    "bgControl": "#262626",
    "textPrimary": "#fafafa",
    "textMuted": "#bdbdbd",
    "accentGold": "#f2c96b",
    "accentMicro": "#d4a8f2",
    "accentCompare": "#70c4ff",
    "statusOk": "#60de9f",
    "statusWarn": "#f5b759",
    "statusDanger": "#f77c7c",
    "borderSubtle": "rgba(255, 255, 255, 0.15)",
    "borderStrong": "rgba(255, 255, 255, 0.30)"
  },
  {
    "id": "samarqand_teal",
    "name": "Samarqand",
    "scheme": "dark",
    "bgPrimary": "#0a1617",
    "bgPanel": "#102123",
    "bgElevated": "#172c2f",
    "bgControl": "#1f393d",
    "textPrimary": "#eaf6f6",
    "textMuted": "#a8c7c7",
    "accentGold": "#ebc265",
    "accentMicro": "#d1a4eb",
    "accentCompare": "#6ed4f7",
    "statusOk": "#5ee0a4",
    "statusWarn": "#f2b257",
    "statusDanger": "#f27c7c",
    "borderSubtle": "rgba(220, 244, 244, 0.15)",
    "borderStrong": "rgba(220, 244, 244, 0.30)"
  },
  {
    "id": "fez_ivory",
    "name": "Fez",
    "scheme": "light",
    "bgPrimary": "#f6f2ea",
    "bgPanel": "#ece6da",
    "bgElevated": "#fdfbf7",
    "bgControl": "#e2dacc",
    "textPrimary": "#1b1612",
    "textMuted": "#52483e",
    "accentGold": "#7d5207",
    "accentMicro": "#6a2d94",
    "accentCompare": "#0f598a",
    "statusOk": "#116943",
    "statusWarn": "#8c4d06",
    "statusDanger": "#a82020",
    "borderSubtle": "rgba(27, 22, 18, 0.15)",
    "borderStrong": "rgba(27, 22, 18, 0.32)"
  },
  {
    "id": "tezhip_parchment",
    "name": "Tezhip",
    "scheme": "light",
    "bgPrimary": "#f7f0e2",
    "bgPanel": "#eee4cf",
    "bgElevated": "#fefaf2",
    "bgControl": "#e5d8be",
    "textPrimary": "#1f170e",
    "textMuted": "#574836",
    "accentGold": "#7a4c04",
    "accentMicro": "#6e2c8f",
    "accentCompare": "#125685",
    "statusOk": "#126940",
    "statusWarn": "#874805",
    "statusDanger": "#a61f24",
    "borderSubtle": "rgba(31, 23, 14, 0.15)",
    "borderStrong": "rgba(31, 23, 14, 0.32)"
  },
  {
    "id": "kufic_linen",
    "name": "Kufic",
    "scheme": "light",
    "bgPrimary": "#f3f4f6",
    "bgPanel": "#e6e9ee",
    "bgElevated": "#ffffff",
    "bgControl": "#dadfe7",
    "textPrimary": "#14181f",
    "textMuted": "#495261",
    "accentGold": "#6e4e0a",
    "accentMicro": "#632c96",
    "accentCompare": "#10568a",
    "statusOk": "#116944",
    "statusWarn": "#8a4a05",
    "statusDanger": "#a82025",
    "borderSubtle": "rgba(20, 24, 31, 0.15)",
    "borderStrong": "rgba(20, 24, 31, 0.30)"
  },
  {
    "id": "andalus_sand",
    "name": "Andalus",
    "scheme": "light",
    "bgPrimary": "#f8f1e7",
    "bgPanel": "#efe4d5",
    "bgElevated": "#fffbf5",
    "bgControl": "#e6d7c3",
    "textPrimary": "#211610",
    "textMuted": "#59463a",
    "accentGold": "#824908",
    "accentMicro": "#702a8c",
    "accentCompare": "#105782",
    "statusOk": "#14663f",
    "statusWarn": "#8c4506",
    "statusDanger": "#a32121",
    "borderSubtle": "rgba(33, 22, 16, 0.15)",
    "borderStrong": "rgba(33, 22, 16, 0.32)"
  },
  {
    "id": "cordoba_stone",
    "name": "Córdoba",
    "scheme": "light",
    "bgPrimary": "#f2f0ec",
    "bgPanel": "#e7e4de",
    "bgElevated": "#fbfaf8",
    "bgControl": "#dcd8d0",
    "textPrimary": "#1a1917",
    "textMuted": "#4f4c47",
    "accentGold": "#73500c",
    "accentMicro": "#662f91",
    "accentCompare": "#145582",
    "statusOk": "#146642",
    "statusWarn": "#874906",
    "statusDanger": "#a62121",
    "borderSubtle": "rgba(26, 25, 23, 0.15)",
    "borderStrong": "rgba(26, 25, 23, 0.32)"
  },
  {
    "id": "nile_papyrus",
    "name": "Nilo",
    "scheme": "light",
    "bgPrimary": "#f2f5f0",
    "bgPanel": "#e5ebe2",
    "bgElevated": "#fafcf9",
    "bgControl": "#d8e2d4",
    "textPrimary": "#141d15",
    "textMuted": "#435446",
    "accentGold": "#695006",
    "accentMicro": "#662e8f",
    "accentCompare": "#0f5980",
    "statusOk": "#10663d",
    "statusWarn": "#854906",
    "statusDanger": "#a32121",
    "borderSubtle": "rgba(20, 29, 21, 0.15)",
    "borderStrong": "rgba(20, 29, 21, 0.32)"
  },
  {
    "id": "levant_marble",
    "name": "Levante",
    "scheme": "light",
    "bgPrimary": "#f5f3f7",
    "bgPanel": "#e9e5ee",
    "bgElevated": "#fcfbfe",
    "bgControl": "#ded8e6",
    "textPrimary": "#1b1521",
    "textMuted": "#50465c",
    "accentGold": "#754e08",
    "accentMicro": "#632896",
    "accentCompare": "#11558a",
    "statusOk": "#126641",
    "statusWarn": "#874805",
    "statusDanger": "#a32028",
    "borderSubtle": "rgba(27, 21, 33, 0.15)",
    "borderStrong": "rgba(27, 21, 33, 0.32)"
  },
  {
    "id": "bosphorus_day",
    "name": "Bósforo",
    "scheme": "light",
    "bgPrimary": "#eff4f8",
    "bgPanel": "#e2ebf2",
    "bgElevated": "#f9fcfe",
    "bgControl": "#d4e1ec",
    "textPrimary": "#101b24",
    "textMuted": "#425464",
    "accentGold": "#754d07",
    "accentMicro": "#642c96",
    "accentCompare": "#0d548c",
    "statusOk": "#0f6642",
    "statusWarn": "#874905",
    "statusDanger": "#a61f26",
    "borderSubtle": "rgba(16, 27, 36, 0.15)",
    "borderStrong": "rgba(16, 27, 36, 0.32)"
  }
]);

/**
 * @param {string} id
 * @returns {SayrTheme}
 */
export function getThemeById(id) {
  return SAYR_THEMES.find((t) => t.id === id) || SAYR_THEMES[0];
}

export function loadSavedThemeId() {
  try {
    const saved = typeof window !== "undefined" ? window.localStorage?.getItem(THEME_STORAGE_KEY) : null;
    if (saved && SAYR_THEMES.some((t) => t.id === saved)) return saved;
  } catch {}
  return SAYR_THEMES[0].id;
}

/**
 * @param {string} id
 */
export function applyThemeToDocument(id) {
  const theme = getThemeById(id);
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = theme.id;
    document.documentElement.dataset.colorScheme = theme.scheme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme.bgPrimary);
  }
  try {
    window.localStorage?.setItem(THEME_STORAGE_KEY, theme.id);
  } catch {}
  return theme;
}
