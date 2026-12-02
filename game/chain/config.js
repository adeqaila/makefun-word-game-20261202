// Every tuning number and colour in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. CHAINLIGHT: cross the bridge in 7 links before THE FOG takes you.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Links (accepted words) needed to reach the far shore. */
export const LINKS_TO_SHORE = 7;

/** Planks: wrong words break one. No planks left and the bridge collapses. */
export const PLANKS = 3;

/** Lanterns: each one reveals 3 valid words for the current anchor letter. */
export const LANTERNS = 3;

/** How far behind you THE FOG starts, in steps; and how far back one accepted
 *  word pushes it (it never goes further back than where it started). */
export const FOG = {
  startBehind: 6,
  maxBehind: 7,
  secondsPerStep: 20,
  surgePerMiss: 1,
  pushbackPerWord: 1,
};

/** A word must be at least this long, and start with the anchor letter. */
export const WORD = { minLength: 3, maxLength: 7 };

/** PRESS ON: the next word scores double, but a miss costs double too. */
export const PRESS_ON = { scoreTimes: 2, plankCost: 2, fogSurge: 2 };

/** Hint words cost half the points when one is played from the lantern panel. */
export const HINT_SCORE_TIMES = 0.5;

/** Rank titles on the far shore, by final score. */
export const RANKS = [
  { min: 220, title: 'LEXICON KEEPER' },
  { min: 160, title: 'CHAINMASTER' },
  { min: 110, title: 'WORDWRIGHT' },
  { min: 0, title: 'APPRENTICE LINKER' },
];

/** Letters the first anchor is drawn from, weighted to common starts. */
export const OPENING_ANCHORS = 'STBCMPLRFDGHNW';

export const PALETTE = {
  skyTop: '#141a33',
  skyMid: '#2a2350',
  horizon: '#b4622d',
  horizonGlow: '#e8a34c',
  fog: '#8d99b5',
  fogDark: '#5d6880',
  bridge: '#4a3423',
  bridgeLight: '#6e4f30',
  plank: '#8a6a42',
  panel: '#1d2340',
  panelEdge: '#4a5480',
  text: '#f4ead8',
  muted: '#a9b0c9',
  gold: '#f2c94c',
  green: '#7ed491',
  red: '#e5534b',
  cyan: '#7fd4e0',
  violet: '#b48ae0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'chainlight.best';
