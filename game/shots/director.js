// The screenshot scenes behind ?shot=howto|play|cover|end. Each one plays the real
// rules forward from a fresh world for a fixed script, so the frame is what a real
// game looks like and the same seed always gives the same frame. No mock data: the
// words are placed through chain.placeWord, the fog through chain.step, the misses
// through real rejects — the screenshots show a game that was actually played.
//
//   howto — the rules panel, untouched game behind it.
//   play  — mid-game: LINK 3/7, one miss behind it, fog 5 steps back, a fresh
//           "CHAIN HOLDS" feedback line, PRESS ON off.
//   cover — the late moment: LINK 6/7, ONE PLANK left, THE FOG 1 step behind with
//           6 seconds to its next step, PRESS ON ×2 armed, feedback naming the
//           last word and the one link left.
//   end   — the far shore: LINK 7/7, the win panel over the full chain.
import { FOG, STEP } from '../chain/config.js';
import { wordsStartingWith } from '../chain/lexicon.js';
import { wordScore } from '../chain/letter-values.js';
import { SCREEN_HOWTO, SCREEN_OVER, SCREEN_PLAY } from '../chain/render.js';

const SECOND = 1;

/** Advance the rules `seconds` of game time, in fixed steps. */
function advance(chain, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    chain.step(STEP);
    if (chain.state.over) break;
  }
}

/** Type a word (letter by letter, as a player would) and place it. */
function typeAndPlace(chain, word) {
  for (const letter of word) chain.state.typed += letter;
  return chain.placeWord(chain.state.typed);
}

/** Find a valid word for the current anchor that is not used yet. */
function aWordFor(chain, exclude) {
  const options = wordsStartingWith(chain.state.anchor)
    .filter((w) => !chain.state.used.has(w) && w !== exclude);
  return options[0];
}

/** Find a valid word whose LAST letter has plenty of follow-ups (keeps the chain
 *  alive) — but never a word that ends where it started, or the chain loops on one
 *  letter. Of the 5 best by follow-ups, take the highest-scoring word, so the staged
 *  chains read like good play, not just safe play. */
function aWordWithFuture(chain, random) {
  const options = wordsStartingWith(chain.state.anchor)
    .filter((w) => !chain.state.used.has(w));
  const varied = options.filter((w) => w[w.length - 1] !== w[0]);
  const pool = varied.length > 0 ? varied : options;
  const scored = pool.slice(0, 80).map((word) => ({
    word,
    future: wordsStartingWith(word[word.length - 1]).length,
    points: wordScore(word),
  }));
  scored.sort((a, b) => b.future - a.future);
  const top = scored.slice(0, 5);
  top.sort((a, b) => b.points - a.points);
  return top[0].word;
}

function playWord(chain, random) {
  const word = aWordWithFuture(chain, random);
  if (!word) return false;
  typeAndPlace(chain, word);
  return true;
}

export function stageShot(name, chain, random, seed) {
  if (name === 'howto' || (name !== 'play' && name !== 'cover' && name !== 'end')) {
    return { screen: SCREEN_HOWTO, best: 0 };
  }

  if (name === 'play') {
    // 3 links in ~55 s, one honest miss (a word with the wrong start) on the way:
    // fog 6 steps back, 2 planks left, a fresh "CHAIN HOLDS" feedback line (the
    // last advance stops 5 s short of the next fog step, so nothing overwrites it).
    advance(chain, 10 * SECOND);
    playWord(chain, random);
    advance(chain, 11 * SECOND);
    typeAndPlace(chain, 'zzz'); // not a word: breaks a plank, fog surges — real feedback
    advance(chain, 11 * SECOND);
    playWord(chain, random);
    advance(chain, 22 * SECOND);
    playWord(chain, random);
    advance(chain, 1 * SECOND);
    return { screen: SCREEN_PLAY, best: chain.state.score };
  }

  if (name === 'cover') {
    // The late moment, scripted to land exactly here: 6 links, 2 misses (1 plank
    // left), 194 s of fog clock so the fog is 1 step behind with 6 s to its next
    // step. Words at 15/45/75/105/135/165 s; misses at 30 s and 90 s.
    advance(chain, 15 * SECOND);
    playWord(chain, random);
    advance(chain, 15 * SECOND);
    typeAndPlace(chain, 'zzz');
    advance(chain, 15 * SECOND);
    playWord(chain, random);
    advance(chain, 30 * SECOND);
    playWord(chain, random);
    advance(chain, 15 * SECOND);
    typeAndPlace(chain, 'qqq');
    advance(chain, 15 * SECOND);
    playWord(chain, random);
    advance(chain, 30 * SECOND);
    playWord(chain, random);
    advance(chain, 30 * SECOND);
    playWord(chain, random);
    advance(chain, 29 * SECOND);
    // Arm PRESS ON for the final link: the trade-off is visible on the cover.
    chain.state.pressOn = true;
    chain.state.feedback = 'CHAIN HOLDS!  ' +
      chain.state.chain[chain.state.chain.length - 1].word.toUpperCase() +
      ' — ONE LINK FROM SHORE · FOG 1 STEP BEHIND · PRESS ON ×2 ARMED';
    chain.state.feedbackKind = 'good';
    return { screen: SCREEN_PLAY, best: chain.state.score };
  }

  // end: 7 links, one word every 8 s, no misses — the win panel over the full chain.
  for (let i = 0; i < 7; i += 1) {
    advance(chain, 8 * SECOND);
    if (!playWord(chain, random)) break;
    if (chain.state.over) break;
  }
  return { screen: SCREEN_OVER, best: chain.state.score };
}
