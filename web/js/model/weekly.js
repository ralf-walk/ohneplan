/* Bilanz der letzten 7 Tage je Muskel (gleitend, kein Reset am Montag) und der Zielbereich dazu. */
import { HOUR } from '../lib/format.js';
import { TARGET_FACTOR } from '../data/muscles.js';
import { EXERCISES } from '../data/exercises.js';
import { EXPERIENCE, TRAINING_FOCUS } from '../data/training.js';
import { state } from '../state/store.js';
import { isCardio, setCount } from './entries.js';
import { goalProgress } from './goals.js';

/** Sätze eines Muskels in den 7 Tagen vor at, Hilfsmuskeln anteilig. */
export function weeklySets(m, at) {
  let w = 0;
  for (const e of state.entries) {
    if (e.t > at || e.t <= at - 7 * 24 * HOUR) continue;
    const v = EXERCISES[e.ex] && EXERCISES[e.ex].mu[m];
    if (v) w += setCount(e) * v;
  }
  return w;
}

/* Kraftziele heben das Wochenziel der beteiligten Muskeln: Hauptmuskel +25 %, Hilfsmuskel (ab 50 %) +12 % */
export function goalBoost(m) {
  let f = 1;
  const n = [];
  for (const g of state.goals || []) {
    if (g.type !== 'kraft' || !EXERCISES[g.ex] || goalProgress(g).done) continue;
    const v = EXERCISES[g.ex].mu[m] || 0;
    const b = v >= 1 ? 1.25 : v >= 0.5 ? 1.12 : 1;
    if (b > 1) {
      n.push(EXERCISES[g.ex].n);
      if (b > f) f = b;
    }
  }
  return { f, n };
}

/** Zielbereich in Sätzen pro 7 Tage: [von, bis]. */
export function weeklyTarget(m) {
  const g = (TRAINING_FOCUS[state.profile.goal] || TRAINING_FOCUS.balance).r;
  const k = (EXPERIENCE[state.profile.exp] || EXPERIENCE.fort).v * (TARGET_FACTOR[m] || 1) * goalBoost(m).f;
  return [Math.max(2, Math.round(g[0] * k)), Math.max(4, Math.round(g[1] * k))];
}

/** Letzter Eintrag, der den Muskel deutlich trainiert hat. so = nur Kraft. */
export function lastEntryFor(m, so) {
  let b = null;
  for (const e of state.entries) {
    if (so && isCardio(e)) continue;
    const v = EXERCISES[e.ex] && EXERCISES[e.ex].mu[m];
    if (v >= 0.5 && (!b || e.t > b.t)) b = e;
  }
  return b;
}

/** Bewertung der Wochensätze: [Text, Farbe]. */
export function weeklyStatus(m, w) {
  const [lo, hi] = weeklyTarget(m);
  return w < lo ? ['zu wenig', 'var(--under)'] : w > hi ? ['zu viel', 'var(--over)'] : ['im Ziel', 'var(--ok)'];
}
