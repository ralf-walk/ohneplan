/* Erholungsmodell: Belastung je Muskel, Gesamtbelastung und das Lernen aus dem Verlauf. Alles Faustwerte, keine Messung. */
import { HOUR, dayKey, weekdayName } from '../lib/format.js';
import { MUSCLES } from '../data/muscles.js';
import { EXERCISES } from '../data/exercises.js';
import { EXPERIENCE, INTENSITIES } from '../data/training.js';
import { state } from '../state/store.js';
import { effortFactor, isCardio, movedWeight } from './entries.js';

/** Aus dem Verlauf gelernt: Faktor auf die Erholungszeit je Muskel, über 1 = langsamer. */
export let learnedFactor = {};

/** Begründung zu learnedFactor in einem Satz. */
export let learnedReason = {};

const stimulusCache = new WeakMap();

function cardioLoad(e) {
  return (e.min || 0) * (INTENSITIES[e.int] || INTENSITIES.locker).k * (e.max ? 1.15 : 1) * effortFactor(e);
}

/** Belastung eines Eintrags je Muskel. */
function stimulus(e) {
  let o = stimulusCache.get(e);
  if (o) return o;
  o = {};
  const x = EXERCISES[e.ex];
  if (x) {
    if (x.cardio) {
      const b = cardioLoad(e);
      for (const m in x.mu) o[m] = b * x.mu[m];
    } else {
      const rf = e.reps && e.reps <= 5 ? 1.1 : e.reps >= 15 ? 0.9 : 1;
      for (const m in x.mu) o[m] = (e.sets || 0) * x.mu[m] * 10 * effortFactor(e) * rf;
    }
  }
  stimulusCache.set(e, o);
  return o;
}

/** Erholungszeit eines Muskels in Stunden, angepasst an Alter, Erfahrung und Gelerntes. */
function recoveryHours(m) {
  const p = state.profile;
  const a = +p.age || 35;
  const af = a < 25 ? 0.95 : 1 + Math.max(0, a - 30) * 0.012;
  return MUSCLES[m][1] * af * (EXPERIENCE[p.exp] || EXPERIENCE.fort).f * (learnedFactor[m] || 1);
}

/* Gesamtbelastung: Kreislauf und Nervensystem, baut sich in ca. 2 Tagen ab */
export function systemicLoad(at) {
  let f = 0;
  for (const e of state.entries) {
    if (e.t > at) continue;
    const s = isCardio(e)
      ? (e.min || 0) * (INTENSITIES[e.int] || INTENSITIES.locker).s * (e.max ? 1.15 : 1) * effortFactor(e)
      : (e.sets || 0) * 1.2 * effortFactor(e);
    const r = 1 - (at - e.t) / (48 * HOUR);
    if (r > 0) f += s * r ** 1.3;
  }
  return Math.min(100, f);
}

/* harte Ausdauer (Intervalle oder Maximalpuls) in den letzten 36 Stunden */
export function recentHardCardio(at) {
  let b = null;
  for (const e of state.entries) {
    if (isCardio(e) && (e.int === 'intervall' || e.max) && e.t <= at && at - e.t < 36 * HOUR && (!b || e.t > b.t)) {
      b = e;
    }
  }
  return b;
}

/** Lernen aus dem Verlauf: Fiel eine Übung schwer, obwohl der Muskel laut Modell kaum belastet war, oder sank die Leistung, erholt sich dieser Muskel offenbar langsamer. Fiel sie leicht trotz Restbelastung, schneller. Setzt learnedFactor und learnedReason. */
export function learnFromHistory() {
  /* Lernen nur zwischen verschiedenen Trainingstagen: Sätze derselben Einheit (gleicher Tag) werden zu einer Sitzung zusammengefasst.
     RIR zählt über die Leistung (Gewicht, Wdh. plus Reserve), nicht als "fiel schwer": bewusst bis ans Limit ist kein Erholungsproblem. */
  learnedFactor = {};
  learnedReason = {};
  const es = [...state.entries].filter((e) => EXERCISES[e.ex]).sort((a, b) => a.t - b.t);
  const S = [];
  const by = {};
  for (const e of es) {
    const k = e.ex + '|' + dayKey(e.t);
    let x = by[k];
    if (!x) {
      x = by[k] = { ex: e.ex, t: e.t, day: dayKey(e.t), hard: 0, easy: 0, best: 0 };
      S.push(x);
    }
    if (e.rir == null && e.feel === 'schwer') x.hard = 1;
    if (e.rir == null && e.feel === 'leicht') x.easy = 1;
    const l = movedWeight(e);
    if (l > 0 && e.reps) {
      x.best = Math.max(x.best, l * (1 + Math.min(e.reps + (e.rir != null ? Math.min(e.rir, 5) : 2), 15) / 30));
    }
  }
  for (const ss of S) {
    const x = EXERCISES[ss.ex];
    const feel = ss.hard ? 'schwer' : ss.easy ? 'leicht' : 'normal';
    let prev = null;
    if (!x.cardio) {
      for (const p of S) {
        if (p.t >= ss.t) break;
        if (p.ex === ss.ex && p.day !== ss.day && ss.t - p.t < 21 * 24 * HOUR) prev = p;
      }
    }
    const drop = prev && prev.best && ss.best ? (prev.best - ss.best) / prev.best : 0;
    for (const [m, v] of Object.entries(x.mu)) {
      if (v < 0.5) continue;
      const res = fatigue(m, ss.t - 1, ss.day);
      const a = learnedFactor[m] || 1;
      let k = 0;
      let why = '';
      let lp = null;
      let ls = null;
      for (const p of es) {
        if (p.t >= ss.t) break;
        if (dayKey(p.t) === ss.day) continue;
        if ((EXERCISES[p.ex].mu[m] || 0) >= 0.5) lp = p;
        if (p.ex === ss.ex) ls = p;
      }
      if (ls && ss.t - ls.t < 96 * HOUR) lp = ls;
      const rec = lp && ss.t - lp.t < 96 * HOUR;
      const dd = lp ? Math.max(1, Math.round((ss.t - lp.t) / (24 * HOUR))) : 0;
      if (feel === 'schwer' && rec) {
        k = 0.06 + res / 400;
        why = `${x.n} am ${weekdayName(ss.t)} fiel schwer, ${dd === 1 ? '1 Tag' : dd + ' Tage'} nach ${EXERCISES[lp.ex].n}. ${MUSCLES[m][0]} war laut Schätzung ${res < 20 ? 'schon fast erholt' : 'noch ' + Math.round(res) + ' % belastet'}`;
      } else if (drop > 0.02 && rec) {
        k = 0.04 + drop;
        why = `${x.n} am ${weekdayName(ss.t)} lief schwächer als am ${weekdayName(prev.t)}`;
      } else if (feel === 'leicht' && res >= 25) {
        k = -0.06;
        why = `${x.n} am ${weekdayName(ss.t)} fiel leicht trotz Restbelastung`;
      } else if (drop < -0.02 && res >= 20) {
        k = -0.04;
        why = `${x.n} am ${weekdayName(ss.t)} lief besser als erwartet`;
      }
      if (k) {
        learnedFactor[m] = Math.min(1.45, Math.max(0.75, a * (1 + k * v)));
        learnedReason[m] = why;
      }
    }
  }
}

/** Restbelastung eines Muskels zum Zeitpunkt at, 0 bis 100. skipDay lässt einen Tag aus (dayKey). */
export function fatigue(m, at, skipDay) {
  let f = 0;
  const T = recoveryHours(m);
  for (const e of state.entries) {
    if (e.t > at || (skipDay && dayKey(e.t) === skipDay)) continue;
    const s = stimulus(e)[m];
    if (!s) continue;
    const r = 1 - (at - e.t) / (T * (0.75 + Math.min(s, 60) / 120) * HOUR);
    if (r > 0) f += s * r ** 1.3;
  }
  return Math.min(100, f);
}

/** Stunden, bis ein Muskel wieder fit ist (Belastung unter 15). */
export function hoursUntilFit(m, at) {
  for (let h = 0; h <= 240; h += 1) {
    if (fatigue(m, at + h * HOUR) < 15) return h;
  }
  return 240;
}

/** Bewertung der Belastung: [Text, Farbe]. */
export function fatigueStatus(f) {
  return f < 15
    ? ['erholt', 'var(--ok)']
    : f < 45
      ? ['erholt sich', 'var(--h1)']
      : f < 75
        ? ['belastet', 'var(--h2)']
        : ['stark belastet', 'var(--h3)'];
}
