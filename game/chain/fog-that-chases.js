// THE FOG, the game's named threat: what it is, where it is, and what beats it.
// Kept as plain words (not code the player never sees) so the renderer and the
// how-to panel quote the same lines the rules use.
export const FOG_STORY = {
  name: 'THE FOG',
  // What the fog does, in one line the HUD can show.
  threat: 'It creeps 1 step closer every 20 seconds — and surges on every wrong word.',
  // What beats it, in one line the trade-off panel can show.
  counter: 'Every good word pushes it back 1 step. Long words with rare letters buy the most time.',
  // The three ways a run ends, as the end screen quotes them.
  endings: {
    win: 'FAR SHORE REACHED — 7 links, and the fog never touched you.',
    planks: 'THE BRIDGE COLLAPSED — the planks ran out before the far shore.',
    fog: 'THE FOG TOOK YOU — it closed the last step while you were thinking.',
  },
};

/** The trade-off the player makes before every word, with its costs spelled out. */
export const TRADE_OFF = {
  pressOn: {
    title: 'PRESS ON ×2',
    line1: 'Next word scores DOUBLE',
    line2: 'But a miss costs 2 PLANKS + FOG +2',
  },
  bankIt: {
    title: 'BANK IT',
    line1: 'Normal score, normal risk',
    line2: 'A miss costs 1 PLANK + FOG +1',
  },
};

/** One-line answers to "what beats the fog", shown beside the fog meter. */
export function fogAdvice(fogBehind, planks) {
  if (fogBehind <= 1) return 'FOG AT YOUR HEELS — place any word NOW, even a short one.';
  if (planks <= 1) return 'LAST PLANK — BANK IT. Do not PRESS ON with 1 plank left.';
  if (fogBehind <= 3) return 'FOG CLOSING — long words push it back further than short ones.';
  return 'FOG FAR — PRESS ON is cheap now: double points, same fog.';
}
