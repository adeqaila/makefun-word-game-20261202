// The game's rules and state, with no drawing and no browser in it: the word chain,
// the anchor letter, the planks, the score, the lanterns and PRESS ON. step() advances
// one fixed step (the fog's clock); placeWord() judges one typed word and returns what
// happened, so the caller can react without the rules knowing about screens or sound.
// Nothing here allocates after createChain returns, except the chain entries themselves.
import { FOG, LINKS_TO_SHORE, LANTERNS, PLANKS, PRESS_ON, WORD } from './config.js';
import { WORD_SET } from './lexicon.js';
import { wordScore } from './letter-values.js';

export const PLACE_OK = 0;
export const PLACE_TOO_SHORT = 1;
export const PLACE_WRONG_START = 2;
export const PLACE_NOT_WORD = 3;
export const PLACE_USED = 4;

export const REJECT_REASONS = {
  [PLACE_TOO_SHORT]: 'TOO SHORT — a link needs 3 letters',
  [PLACE_WRONG_START]: 'WRONG START — the link must start with',
  [PLACE_NOT_WORD]: 'NOT IN THE LEXICON — no such word here',
  [PLACE_USED]: 'ALREADY USED — every link must be a new word',
};

export function createChain(random, openingAnchor) {
  const state = {
    chain: [],
    used: new Set(),
    anchor: openingAnchor,
    score: 0,
    planks: PLANKS,
    lanterns: LANTERNS,
    pressOn: false,
    fogBehind: FOG.startBehind,
    fogClock: 0,
    elapsed: 0,
    typed: '',
    feedback: '',
    feedbackKind: 'info',
    hintWords: [],
    hintActive: false,
    over: false,
    won: false,
    overReason: '',
    links: 0,
  };

  function reset(anchor) {
    state.chain.length = 0;
    state.used.clear();
    // Anchors are stored lowercase: words in the lexicon are lowercase, and the
    // renderer uppercases the anchor for display. (An uppercase anchor here once
    // rejected every word as WRONG START — this line is the fix.)
    state.anchor = anchor.toLowerCase();
    state.score = 0;
    state.planks = PLANKS;
    state.lanterns = LANTERNS;
    state.pressOn = false;
    state.fogBehind = FOG.startBehind;
    state.fogClock = 0;
    state.elapsed = 0;
    state.typed = '';
    state.feedback = 'Type a word starting with ' + anchor.toUpperCase() + ' — then ENTER to place it.';
    state.feedbackKind = 'info';
    state.hintWords = [];
    state.hintActive = false;
    state.over = false;
    state.won = false;
    state.overReason = '';
    state.links = 0;
  }

  /** One fixed step: the fog's clock. Returns true when the fog just took a step. */
  function step(dt) {
    if (state.over) return false;
    state.elapsed += dt;
    state.fogClock += dt;
    if (state.fogClock < FOG.secondsPerStep) return false;
    state.fogClock -= FOG.secondsPerStep;
    state.fogBehind -= 1;
    if (state.fogBehind <= 0) {
      state.fogBehind = 0;
      state.over = true;
      state.won = false;
      state.overReason = 'THE FOG TOOK YOU';
      state.feedback = 'The fog closed the last step. The far shore was so close.';
      state.feedbackKind = 'bad';
      return true;
    }
    state.feedback = 'THE FOG creeps a step closer — ' + state.fogBehind + ' steps behind you now.';
    state.feedbackKind = 'warn';
    return true;
  }

  /** Seconds until the fog's next step (for the HUD countdown). */
  function secondsToFogStep() {
    return Math.max(0, FOG.secondsPerStep - state.fogClock);
  }

  function validate(word) {
    if (word.length < WORD.minLength) return PLACE_TOO_SHORT;
    if (word[0] !== state.anchor) return PLACE_WRONG_START;
    if (!WORD_SET.has(word)) return PLACE_NOT_WORD;
    if (state.used.has(word)) return PLACE_USED;
    return PLACE_OK;
  }

  /**
   * Judge one typed word. `fromHint` plays a lantern word at half points.
   * Returns { ok, code, points } — points is the score gained (0 on a miss).
   */
  function placeWord(rawWord, fromHint) {
    if (state.over) return { ok: false, code: PLACE_OK, points: 0 };
    const word = rawWord.toLowerCase();
    const code = validate(word);
    if (code !== PLACE_OK) {
      const plankCost = state.pressOn ? PRESS_ON.plankCost : 1;
      const surge = state.pressOn ? PRESS_ON.fogSurge : FOG.surgePerMiss;
      state.planks -= plankCost;
      state.fogBehind -= surge;
      state.typed = '';
      state.hintActive = false;
      state.pressOn = false;
      const reason = code === PLACE_WRONG_START
        ? REJECT_REASONS[code] + ' ' + state.anchor.toUpperCase()
        : REJECT_REASONS[code];
      state.feedback = reason + '  ·  −' + plankCost + ' PLANK' + (plankCost > 1 ? 'S' : '') +
        '  ·  FOG +' + surge;
      state.feedbackKind = 'bad';
      if (state.planks <= 0) {
        state.planks = 0;
        state.over = true;
        state.won = false;
        state.overReason = 'THE BRIDGE COLLAPSED';
        state.feedback = 'The last plank snapped. The chain falls into the fog.';
      } else if (state.fogBehind <= 0) {
        state.fogBehind = 0;
        state.over = true;
        state.won = false;
        state.overReason = 'THE FOG TOOK YOU';
        state.feedback = 'The fog surged over the bridge and swallowed the last link.';
      }
      return { ok: false, code, points: 0 };
    }
    let points = wordScore(word);
    if (state.pressOn) points *= PRESS_ON.scoreTimes;
    if (fromHint) points = Math.max(1, Math.floor(points * 0.5));
    state.chain.push({ word, points, pressOn: state.pressOn, hint: fromHint });
    state.used.add(word);
    state.score += points;
    state.links += 1;
    state.anchor = word[word.length - 1];
    state.fogBehind = Math.min(FOG.maxBehind, state.fogBehind + FOG.pushbackPerWord);
    state.typed = '';
    state.hintActive = false;
    const wasPressOn = state.pressOn;
    state.pressOn = false;
    if (state.links >= LINKS_TO_SHORE) {
      state.over = true;
      state.won = true;
      state.overReason = 'FAR SHORE REACHED';
      state.feedback = word.toUpperCase() + ' lands the last link! +' + points + ' — YOU MADE IT ACROSS.';
      state.feedbackKind = 'good';
    } else {
      state.feedback = 'CHAIN HOLDS!  ' + word.toUpperCase() + ' +' + points +
        (wasPressOn ? '  (PRESS ON ×2)' : '') + (fromHint ? '  (lantern word, half points)' : '') +
        '  ·  next link starts with ' + state.anchor.toUpperCase() +
        '  ·  fog pushed back 1 step';
      state.feedbackKind = 'good';
    }
    return { ok: true, code: PLACE_OK, points };
  }

  /** Spend a lantern: reveal 3 valid words for the anchor. Returns them, or []. */
  function useLantern() {
    if (state.over || state.lanterns <= 0 || state.hintActive) return [];
    const candidates = [];
    for (const word of WORD_SET) {
      if (word[0] === state.anchor && !state.used.has(word)) candidates.push(word);
    }
    if (candidates.length === 0) return [];
    const shown = [];
    const seen = new Set();
    let guard = 0;
    while (shown.length < 3 && guard < 200) {
      guard += 1;
      const word = candidates[Math.floor(random() * candidates.length)];
      if (!seen.has(word)) {
        seen.add(word);
        shown.push(word);
      }
    }
    state.lanterns -= 1;
    state.hintWords = shown;
    state.hintActive = true;
    state.feedback = 'LANTERN LIT — pick a word below to play it at half points, or type your own.';
    state.feedbackKind = 'info';
    return shown;
  }

  reset(openingAnchor);
  return { state, reset, step, secondsToFogStep, validate, placeWord, useLantern };
}
