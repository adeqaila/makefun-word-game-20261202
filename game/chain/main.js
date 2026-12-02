// Boot and the one loop: input is read every frame, the rules advance in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: how-to, play, paused and game over.
//
// ?seed=N fixes the opening anchor and the lantern picks. ?shot=howto|play|cover|end
// (with &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, OPENING_ANCHORS, STEP } from './config.js';
import { createRandom, pick } from './random.js';
import { createChain } from './chain-rules.js';
import { ACTION_CONFIRM, ACTION_HINT, ACTION_PAUSE, ACTION_PRESS_ON, createInput } from './input.js';
import { createRenderer, SCREEN_HOWTO, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, getButtons } from './render.js';
import { stageShot } from '../shots/director.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
// Fixed stars for the sky, drawn from the same seed so every load looks the same.
const stars = [];
for (let i = 0; i < 120; i += 1) stars.push(Math.floor(random() * 1280), Math.floor(random() * 720));
const openingAnchor = pick(random, OPENING_ANCHORS.split(''));
const chain = createChain(random, openingAnchor);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, chain, random, seed);
  let painted = 0;
  function paint() {
    renderer.draw(chain.state, scene.screen, scene.best, chain.secondsToFogStep(), stars);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, getButtons);
  let screen = SCREEN_HOWTO;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each word.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    chain.reset(pick(random, OPENING_ANCHORS.split('')));
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Place 7 words to reach the far shore. The fog is ' + chain.state.fogBehind + ' steps behind.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (chain.state.score > best) {
      best = chain.state.score;
      saveBest(best);
    }
    announce(chain.state.won
      ? 'Far shore reached. Score ' + chain.state.score + '. Best ' + best + '.'
      : chain.state.overReason + '. Score ' + chain.state.score + '. Best ' + best + '.');
  }

  function placeTyped(fromHint) {
    if (screen !== SCREEN_PLAY || chain.state.over) return;
    const word = fromHint ?? chain.state.typed;
    if (word === '') return;
    const result = chain.placeWord(word, Boolean(fromHint));
    announce(result.ok
      ? chain.state.feedback
      : chain.state.feedback);
    if (chain.state.over) endGame();
  }

  input.setHandlers({
    onType(letter) {
      if (screen !== SCREEN_PLAY || chain.state.over) return;
      if (chain.state.hintActive) chain.state.hintActive = false;
      if (chain.state.typed.length < 7) chain.state.typed += letter;
    },
    onBackspace() {
      if (screen !== SCREEN_PLAY) return;
      chain.state.typed = chain.state.typed.slice(0, -1);
    },
    onPlace(fromHint) {
      placeTyped(fromHint);
    },
  });

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_HOWTO || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PLAY) placeTyped();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_HINT && screen === SCREEN_PLAY && !chain.state.over) {
      if (chain.state.hintActive) {
        chain.state.hintActive = false;
        chain.state.feedback = 'Lantern put away — type your own word.';
        chain.state.feedbackKind = 'info';
      } else {
        chain.useLantern();
      }
      announce(chain.state.feedback);
    }
    if (actions & ACTION_PRESS_ON && screen === SCREEN_PLAY && !chain.state.over) {
      chain.state.pressOn = !chain.state.pressOn;
      chain.state.feedback = chain.state.pressOn
        ? 'PRESS ON ×2 — next word scores double, but a miss costs 2 PLANKS + FOG +2.'
        : 'BANK IT — normal score, normal risk.';
      chain.state.feedbackKind = 'info';
      announce(chain.state.feedback);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        chain.step(STEP);
        accumulator -= STEP;
        if (chain.state.over) {
          endGame();
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(chain.state, screen, best, chain.secondsToFogStep(), stars);
  }

  // Leaving the tab pauses a running game rather than letting the fog close unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Chainlight. Press Space or click to cross the bridge.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
