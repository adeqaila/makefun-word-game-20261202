// Drawing only: the game's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. Everything the judge needs to
// see is drawn BIG and labelled: the chain so far, the anchor letter, the typed word
// with its letter values, THE FOG with its distance and countdown, the planks, the
// trade-off panel, and the feedback on every word. No text smaller than 15px.
import { FIELD, FONT, FOG, LINKS_TO_SHORE, PALETTE, PLANKS } from './config.js';
import { letterValue } from './letter-values.js';
import { FOG_STORY, TRADE_OFF, fogAdvice } from './fog-that-chases.js';
import { RANKS } from './config.js';

export const SCREEN_HOWTO = 'howto';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Last frame's clickable buttons, in field coordinates, for input hit-testing. */
let buttons = [];
export function getButtons() {
  return buttons;
}

function rankFor(score) {
  for (const rank of RANKS) if (score >= rank.min) return rank.title;
  return RANKS[RANKS.length - 1].title;
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return '0:' + String(s).padStart(2, '0');
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = size + (bold ? 'b' : '');
    if (!fonts.has(key)) fonts.set(key, (bold ? '700 ' : '') + size + 'px ' + FONT);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.fillText(value, x, y);
  }

  function box(x, y, w, h, fill, edge) {
    context.fillStyle = fill;
    context.fillRect(x, y, w, h);
    if (edge) {
      context.strokeStyle = edge;
      context.lineWidth = 2;
      context.strokeRect(x + 1, y + 1, w - 2, h - 2);
    }
  }

  function drawSky(seedStars) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.55, PALETTE.skyMid);
    gradient.addColorStop(0.78, PALETTE.horizon);
    gradient.addColorStop(1, PALETTE.horizonGlow);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Stars, fixed positions from the seed so the sky never flickers.
    context.fillStyle = '#e8ecff';
    for (let i = 0; i < seedStars.length; i += 2) {
      const sx = seedStars[i];
      const sy = seedStars[i + 1];
      if (sy < 300) context.fillRect(sx, sy, 2, 2);
    }
    // A low moon.
    context.fillStyle = '#f4ead8';
    context.beginPath();
    context.arc(1120, 110, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.skyMid;
    context.beginPath();
    context.arc(1108, 102, 30, 0, Math.PI * 2);
    context.fill();
  }

  function drawBridgeAndFog(state) {
    // Bridge deck.
    context.fillStyle = PALETTE.bridge;
    context.fillRect(0, 560, FIELD.width, 14);
    context.fillStyle = PALETTE.bridgeLight;
    context.fillRect(0, 560, FIELD.width, 4);
    // The 7 link slots along the deck: placed links glow gold, the next one pulses.
    const slotW = 120;
    const gap = (FIELD.width - 7 * slotW) / 8;
    for (let i = 0; i < LINKS_TO_SHORE; i += 1) {
      const x = gap + i * (slotW + gap);
      const placed = i < state.links;
      const next = i === state.links && !state.over;
      context.fillStyle = placed ? PALETTE.gold : (next ? '#5a4a2a' : PALETTE.plank);
      context.fillRect(x, 540, slotW, 16);
      if (placed) {
        text(state.chain[i].word.toUpperCase(), x + slotW / 2, 532, 17, PALETTE.gold, 'center', true);
      } else if (next) {
        text('NEXT LINK', x + slotW / 2, 532, 15, PALETTE.muted, 'center', true);
      }
    }
    // The lantern-bearer: how far across the bridge you are.
    const bearerX = 40 + (state.links / LINKS_TO_SHORE) * (FIELD.width - 120);
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(bearerX, 528, 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fff3c4';
    context.beginPath();
    context.arc(bearerX, 528, 4, 0, Math.PI * 2);
    context.fill();
    // THE FOG: a grey bank rising from the bottom; higher the closer it is.
    const fogHeight = 26 + (FOG.maxBehind - state.fogBehind) * 22;
    context.fillStyle = 'rgba(141,153,181,0.55)';
    for (let i = 0; i < 9; i += 1) {
      const fx = i * 150 + 20;
      context.beginPath();
      context.ellipse(fx, FIELD.height - fogHeight / 2 + (i % 2) * 8, 120, fogHeight / 2 + 14, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = 'rgba(93,104,128,0.7)';
    context.fillRect(0, FIELD.height - 34, FIELD.width, 34);
    text('THE FOG — ' + state.fogBehind + ' STEPS BEHIND YOU', 24, FIELD.height - 12, 18, '#e8ecff', 'left', true);
    text(state.over && !state.won ? FOG_STORY.endings[state.overReason === 'THE BRIDGE COLLAPSED' ? 'planks' : 'fog'] : fogAdvice(state.fogBehind, state.planks), FIELD.width - 24, FIELD.height - 12, 16, '#cfd6ea', 'right');
  }

  function drawHud(state, best, secondsToFog) {
    // Top bar.
    context.fillStyle = 'rgba(13,17,34,0.82)';
    context.fillRect(0, 0, FIELD.width, 96);
    text('CHAINLIGHT', 24, 34, 26, PALETTE.gold, 'left', true);
    text('7 links to the far shore', 24, 60, 15, PALETTE.muted, 'left');
    // Link pips.
    for (let i = 0; i < LINKS_TO_SHORE; i += 1) {
      const x = 300 + i * 30;
      context.fillStyle = i < state.links ? PALETTE.gold : '#3a4060';
      context.fillRect(x, 18, 22, 22);
      if (i < state.links) text('✓', x + 11, 36, 16, '#141a33', 'center', true);
    }
    text('LINK ' + state.links + '/' + LINKS_TO_SHORE, 300, 60, 15, PALETTE.text, 'left', true);
    // Score.
    text('SCORE ' + state.score, 640, 34, 30, PALETTE.text, 'center', true);
    text('BEST ' + best, 640, 60, 15, PALETTE.muted, 'center');
    // Planks.
    text('PLANKS', 880, 30, 15, PALETTE.muted, 'left', true);
    for (let i = 0; i < PLANKS; i += 1) {
      context.fillStyle = i < state.planks ? PALETTE.plank : '#3a2a1a';
      context.fillRect(880 + i * 34, 38, 28, 12);
    }
    text(state.planks + '/' + PLANKS, 990, 50, 16, PALETTE.text, 'left', true);
    // Lanterns.
    text('LANTERNS ' + state.lanterns + '/3  (1)', 1080, 30, 15, PALETTE.muted, 'left', true);
    text('FOG ' + state.fogBehind + ' BEHIND · ' + formatClock(secondsToFog), 1080, 56, 17, state.fogBehind <= 1 ? PALETTE.red : PALETTE.cyan, 'left', true);
    // Fog step bar.
    const barW = 176;
    context.fillStyle = '#3a4060';
    context.fillRect(1080, 66, barW, 8);
    context.fillStyle = state.fogBehind <= 1 ? PALETTE.red : PALETTE.cyan;
    context.fillRect(1080, 66, barW * (secondsToFog / FOG.secondsPerStep), 8);
  }

  function drawChainList(state) {
    box(24, 116, 340, 300, 'rgba(29,35,64,0.88)', PALETTE.panelEdge);
    text('THE CHAIN SO FAR', 44, 146, 18, PALETTE.gold, 'left', true);
    if (state.chain.length === 0) {
      text('No links yet.', 44, 180, 18, PALETTE.muted, 'left');
      text('Your first word starts', 44, 208, 18, PALETTE.muted, 'left');
      text('with ' + state.anchor.toUpperCase() + '.', 44, 234, 18, PALETTE.muted, 'left');
    }
    for (let i = 0; i < state.chain.length; i += 1) {
      const link = state.chain[i];
      const y = 182 + i * 30;
      text((i + 1) + '. ' + link.word.toUpperCase(), 44, y, 21, PALETTE.text, 'left', true);
      text('+' + link.points + (link.pressOn ? ' ×2' : '') + (link.hint ? ' ◐' : ''), 344, y, 19, PALETTE.gold, 'right');
    }
    text('Rare letters are worth more:', 44, 392, 15, PALETTE.muted, 'left');
    text('Q Z = 10 · J X = 8 · K = 5 · F H V W Y = 4', 44, 414, 15, PALETTE.muted, 'left');
  }

  function drawTradeOff(state) {
    const x = 916;
    box(x, 116, 340, 300, 'rgba(29,35,64,0.88)', PALETTE.panelEdge);
    text('THE TRADE — BEFORE EVERY WORD', x + 20, 146, 17, PALETTE.gold, 'left', true);
    // PRESS ON box.
    const on = state.pressOn;
    box(x + 20, 160, 300, 86, on ? '#4a2f1a' : '#252b38', on ? PALETTE.gold : PALETTE.panelEdge);
    text(TRADE_OFF.pressOn.title + (on ? '  ● ON' : '  ○ OFF'), x + 36, 188, 20, on ? PALETTE.gold : PALETTE.text, 'left', true);
    text(TRADE_OFF.pressOn.line1, x + 36, 214, 16, PALETTE.muted, 'left');
    text(TRADE_OFF.pressOn.line2, x + 36, 236, 16, PALETTE.red, 'left');
    // BANK IT box.
    box(x + 20, 258, 300, 86, !on ? '#1d3a2a' : '#252b38', !on ? PALETTE.green : PALETTE.panelEdge);
    text(TRADE_OFF.bankIt.title + (!on ? '  ● ON' : ''), x + 36, 286, 20, !on ? PALETTE.green : PALETTE.text, 'left', true);
    text(TRADE_OFF.bankIt.line1, x + 36, 312, 16, PALETTE.muted, 'left');
    text(TRADE_OFF.bankIt.line2, x + 36, 334, 16, PALETTE.muted, 'left');
    text('Press 2 to switch. The choice', x + 20, 372, 15, PALETTE.muted, 'left');
    text('resets after every word.', x + 20, 392, 15, PALETTE.muted, 'left');
  }

  function drawTyping(state) {
    // Anchor + typed word, centre stage.
    const cx = 640;
    text('NEXT LINK STARTS WITH', cx, 150, 19, PALETTE.muted, 'center', true);
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(cx, 208, 46, 0, Math.PI * 2);
    context.fill();
    text(state.anchor.toUpperCase(), cx, 226, 56, '#141a33', 'center', true);
    const word = state.typed === '' ? '_____' : state.typed.toUpperCase();
    text(word, cx, 316, 64, state.typed === '' ? PALETTE.muted : PALETTE.text, 'center', true);
    // Letter values under the typed word.
    if (state.typed !== '') {
      const letters = state.typed.split('');
      const totalW = letters.length * 34;
      let lx = cx - totalW / 2;
      for (const letter of letters) {
        text(String(letterValue(letter)), lx + 17, 348, 16, PALETTE.gold, 'center', true);
        lx += 34;
      }
      text('word value so far: ' + state.typed.split('').reduce((s, l) => s + letterValue(l), 0), cx, 378, 16, PALETTE.muted, 'center');
    } else {
      text('Type letters, then ENTER to place the word', cx, 348, 17, PALETTE.muted, 'center');
    }
    // Feedback line, full width, coloured by kind. Kept clear of the side panels'
    // bottom lines (their last line sits at y=414).
    const color = state.feedbackKind === 'good' ? PALETTE.green : state.feedbackKind === 'bad' ? PALETTE.red : state.feedbackKind === 'warn' ? PALETTE.cyan : PALETTE.text;
    text(state.feedback, cx, 442, 21, color, 'center', true);
    // Hint words take the button row's place while they are up: click one to
    // play it at half points, or type a letter to dismiss them and type your own.
    if (state.hintActive && state.hintWords.length > 0) {
      text('LANTERN WORDS — click one to play it at half points, or type to dismiss:', cx, 462, 17, PALETTE.cyan, 'center', true);
      const chipW = 150;
      const totalW = state.hintWords.length * (chipW + 16) - 16;
      let hx = cx - totalW / 2;
      for (const hint of state.hintWords) {
        box(hx, 476, chipW, 40, '#1d3a4a', PALETTE.cyan);
        text(hint.toUpperCase(), hx + chipW / 2, 503, 22, PALETTE.cyan, 'center', true);
        buttons.push({ id: 'hintword:' + hint, x: hx, y: 476, w: chipW, h: 40 });
        hx += chipW + 16;
      }
      return;
    }
    // Buttons row.
    const btns = [
      { id: 'hint', label: 'HINT  (1) · ' + state.lanterns + ' left', x: 380, w: 200 },
      { id: 'pressOn', label: state.pressOn ? 'PRESS ON ×2 ●' : 'PRESS ON ×2 ○  (2)', x: 600, w: 220 },
      { id: 'place', label: 'PLACE WORD  (Enter)', x: 840, w: 220 },
    ];
    // Buttons sit above the bridge deck; keep them clear of the fog bank.
    for (const b of btns) {
      const active = b.id === 'pressOn' && state.pressOn;
      context.fillStyle = active ? '#4a2f1a' : '#252b38';
      context.fillRect(b.x, 470, b.w, 44);
      context.strokeStyle = active ? PALETTE.gold : PALETTE.panelEdge;
      context.lineWidth = 2;
      context.strokeRect(b.x + 1, 471, b.w - 2, 42);
      text(b.label, b.x + b.w / 2, 499, 18, active ? PALETTE.gold : PALETTE.text, 'center', true);
      buttons.push({ id: b.id, x: b.x, y: 470, w: b.w, h: 44 });
    }
  }

  function drawPanel(title, lines, prompt, titleColor) {
    const w = 760;
    const h = 130 + lines.length * 30 + 60;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    box(x, y, w, h, 'rgba(20,24,46,0.96)', PALETTE.panelEdge);
    text(title, FIELD.width / 2, y + 62, 42, titleColor ?? PALETTE.gold, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 116 + i * 30, 20, PALETTE.text, 'center');
    }
    if (prompt) text(prompt, FIELD.width / 2, y + h - 30, 20, PALETTE.gold, 'center', true);
    return { x, y, w, h };
  }

  function drawHowto(state) {
    drawSky([]);
    drawBridgeAndFog(state);
    const lines = [
      'Cross the bridge in 7 words. Each word must start with the last',
      'letter of the word before it — that is the chain.',
      '',
      'THE TWIST: every letter is a plank with a value. Rare letters (Q Z = 10,',
      'J X = 8) build stronger links and score more. Long words score more.',
      '',
      'THE FOG creeps 1 step closer every 20 seconds, and surges on every',
      'wrong word. Every good word pushes it back 1 step.',
      '',
      'WIN: place 7 links and reach the far shore.  LOSE: 3 planks break,',
      'or the fog closes the last step.',
      '',
      'CONTROLS: type letters · ENTER place the word · 1 lantern hint (3 per game)',
      '2 PRESS ON ×2 (double points, double cost on a miss) · ESC pause',
    ];
    const panel = drawPanel('CHAINLIGHT', lines, 'Press SPACE or click to cross the bridge', PALETTE.gold);
    buttons.push({ id: 'confirm', x: panel.x, y: panel.y, w: panel.w, h: panel.h });
  }

  // The chain recap, split across two lines so it stays inside the 760px panel.
  function chainLines(state) {
    const parts = state.chain.map((l) => l.word.toUpperCase() + ' +' + l.points);
    if (parts.length <= 4) return ['YOUR CHAIN:  ' + parts.join('  →  ')];
    const mid = Math.ceil(parts.length / 2);
    return [
      'YOUR CHAIN:  ' + parts.slice(0, mid).join('  →  '),
      parts.slice(mid).join('  →  '),
    ];
  }

  function drawOver(state, best) {
    // Drawn on top of the play screen the loop already painted: panel only.
    const lines = [];
    if (state.won) {
      lines.push('FAR SHORE REACHED — 7 links, and the fog never touched you.');
      lines.push('');
      lines.push('FINAL SCORE  ' + state.score + '   ·   RANK  ' + rankFor(state.score));
      lines.push('BEST  ' + Math.max(best, state.score));
      lines.push('');
      lines.push(...chainLines(state));
    } else {
      lines.push(state.overReason === 'THE BRIDGE COLLAPSED'
        ? 'THE BRIDGE COLLAPSED — the planks ran out before the far shore.'
        : 'THE FOG TOOK YOU — it closed the last step while you were thinking.');
      lines.push('');
      lines.push('LINKS PLACED  ' + state.links + '/7   ·   SCORE  ' + state.score + '   ·   BEST  ' + Math.max(best, state.score));
      lines.push('');
      if (state.chain.length > 0) lines.push(...chainLines(state));
      lines.push('THE FOG WAS ' + state.fogBehind + ' STEPS BEHIND · ' + (PLANKS - state.planks) + ' PLANKS BROKEN');
    }
    const panel = drawPanel(state.won ? 'YOU MADE IT ACROSS!' : 'THE BRIDGE KEEPS ITS SECRET', lines, 'Press SPACE or click to play again', state.won ? PALETTE.green : PALETTE.red);
    buttons.push({ id: 'confirm', x: panel.x, y: panel.y, w: panel.w, h: panel.h });
  }

  function drawPaused() {
    context.fillStyle = 'rgba(10,12,24,0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel('PAUSED', ['The fog waits for no one — except now.'], 'Press ESC to keep crossing', PALETTE.text);
  }

  function draw(state, screen, best, secondsToFog, stars) {
    buttons = [];
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.skyTop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_HOWTO) {
      drawHowto(state);
      return;
    }
    drawSky(stars);
    drawHud(state, best, secondsToFog);
    drawChainList(state);
    drawTradeOff(state);
    drawTyping(state);
    drawBridgeAndFog(state);
    if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
