/* Welche Übungen und Muskelgruppen sind abgewählt, und was ist ein passender Ersatz? */
import { AREAS, MUSCLES } from '../data/muscles.js';
import { EXERCISES } from '../data/exercises.js';
import { state } from '../state/store.js';

const areaOfMuscle = (m) => Object.keys(AREAS).find((a) => AREAS[a][1].includes(m));

export const areaOfExercise = (id) => {
  const x = EXERCISES[id];
  if (!x) return null;
  if (x.cardio) return 'cardio';
  const pm = Object.entries(x.mu).sort((a, b) => b[1] - a[1])[0];
  return pm ? areaOfMuscle(pm[0]) : null;
};

export const isAreaOff = (a) => !!(a && state.off && state.off['m:' + a]);

export const isMuscleOff = (m) => isAreaOff(areaOfMuscle(m));

/** Diese Übung wurde einzeln oder über ihr Gerät abgewählt. */
export const isDeselected = (id) => !!(state.off && state.off[id]);

/** Nicht vorschlagen: Übung oder ihre Muskelgruppe ist abgewählt. */
export const isUnavailable = (id) => isDeselected(id) || isAreaOff(areaOfExercise(id));

/** Nur im Studio nicht vorhanden, die Muskelgruppe ist aber aktiv. Dann ist ein Ersatz sinnvoll. */
export const isMissingInGym = (id) => isDeselected(id) && !isAreaOff(areaOfExercise(id));

export const mainMusclesText = (id) =>
  Object.entries(EXERCISES[id].mu)
    .filter(([, v]) => v >= 0.5)
    .sort((a, b) => b[1] - a[1])
    .map(([m]) => MUSCLES[m][0])
    .join(', ');

/** Verfügbare Übung mit den ähnlichsten Muskeln (Kosinus-Ähnlichkeit) oder null. */
export function findSubstitute(id) {
  const x = EXERCISES[id];
  if (isAreaOff(areaOfExercise(id))) return null;
  let best = null;
  let bs = 0;
  for (const y of Object.values(EXERCISES)) {
    if (y.id === id || isUnavailable(y.id) || y.cardio !== x.cardio) continue;
    let d = 0;
    let a = 0;
    let b = 0;
    for (const m in MUSCLES) {
      const p = x.mu[m] || 0;
      const q = y.mu[m] || 0;
      d += p * q;
      a += p * p;
      b += q * q;
    }
    const sc = d / Math.sqrt(a * b || 1);
    if (sc > bs) {
      bs = sc;
      best = y;
    }
  }
  return bs > 0.5 ? best : null;
}
