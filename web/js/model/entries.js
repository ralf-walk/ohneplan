/* Rechnen mit einzelnen Einträgen: Sätze, bewegtes Gewicht, geschätztes Maximum, Pace. */
import { formatNumber, formatPace } from '../lib/format.js';
import { BODYWEIGHT_SHARE, EXERCISES } from '../data/exercises.js';
import { FEEL_FACTOR, INTENSITIES, RIR_FACTOR } from '../data/training.js';
import { state } from '../state/store.js';

/** Wie anstrengend war der Eintrag? RIR hat Vorrang vor dem Gefühl. */
export const effortFactor = (e) =>
  e.rir != null && !isNaN(e.rir) ? RIR_FACTOR[Math.min(4, Math.max(0, e.rir))] : FEEL_FACTOR[e.feel] || 1;

export const entryPace = (e) => (e.km > 0 && e.min > 0 ? formatPace(e.ex, e.min / e.km) : '');

export const isCardio = (e) => EXERCISES[e.ex] && EXERCISES[e.ex].cardio;

/** Sätze eines Eintrags; Ausdauer wird in Sätze umgerechnet (12 Minuten = 1 Satz mal Intensität). */
export const setCount = (e) =>
  isCardio(e) ? ((e.min || 0) / 12) * (INTENSITIES[e.int] || INTENSITIES.locker).w : e.sets || 0;

export const bodyWeight = () => (+state.profile.bw > 0 ? +state.profile.bw : 0);

/** Bewegtes Gewicht in kg, bei Körpergewichtsübungen inklusive Körperanteil. */
export const movedWeight = (e) =>
  isCardio(e) ? 0 : (+e.kg || 0) + (BODYWEIGHT_SHARE[e.ex] ? bodyWeight() * BODYWEIGHT_SHARE[e.ex] : 0);

export const formatLoad = (e) =>
  BODYWEIGHT_SHARE[e.ex]
    ? e.kg > 0
      ? `Körpergewicht + ${formatNumber(e.kg)} kg`
      : 'Körpergewicht'
    : `${formatNumber(e.kg)} kg`;

/** Geschätztes Maximum für eine Wiederholung (Epley-Formel). */
export const oneRepMax = (e) => {
  const l = movedWeight(e);
  return l > 0 && e.reps ? l * (1 + Math.min(e.reps, 12) / 30) : 0;
};
