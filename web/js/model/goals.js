/* Fortschritt der persönlichen Ziele (Kraft und Ausdauer). */
import { formatDay, formatDuration, formatNumber } from '../lib/format.js';
import { EXERCISES } from '../data/exercises.js';
import { SPORTS } from '../data/training.js';
import { state } from '../state/store.js';
import { bodyWeight, formatLoad, oneRepMax } from './entries.js';

/** Stand eines Ziels: t = Titel, p = Fortschritt 0 bis 1, done, val = Wert, lab = Bezeichnung, sub = Erklärung. */
export function goalProgress(g) {
  if (g.type === 'kraft') {
    let b = null;
    for (const e of state.entries) {
      if (e.ex === g.ex) {
        const v = oneRepMax(e);
        if (v && (!b || v > b.v)) b = { v, e };
      }
    }
    const cur = b ? b.v : 0;
    return {
      t: `${EXERCISES[g.ex] ? EXERCISES[g.ex].n : 'Übung'} ${formatNumber(g.kg)} kg`,
      p: Math.min(1, cur / g.kg),
      done: cur >= g.kg,
      val: b ? `${Math.round(cur)} kg` : '–',
      lab: 'geschätztes Maximum',
      sub: b
        ? cur >= g.kg
          ? 'Geschafft!'
          : `Noch ${Math.round(g.kg - cur)} kg. Geschätzt aus ${b.e.sets} × ${b.e.reps} mit ${formatLoad(b.e)} (${formatDay(b.e.t)}).${bodyWeight() ? ` Ziel = ${(g.kg / bodyWeight()).toLocaleString('de-DE', { maximumFractionDigits: 2 })} × Körpergewicht.` : ''}`
        : 'Noch kein Eintrag mit Gewicht für diese Übung.',
    };
  }
  const sp = g.sport || 'lauf';
  const mk = sp === 'schwimm' ? 0.2 : 1;
  let b = null;
  for (const e of state.entries) {
    if (e.ex === sp && e.km >= mk && e.min && e.int !== 'intervall') {
      const pr = e.min * Math.pow(g.km / e.km, 1.06);
      if (!b || pr < b.pr) b = { pr, e };
    }
  }
  return {
    sp,
    t: `${SPORTS[sp].n}: ${g.km.toLocaleString('de-DE')} km unter ${formatDuration(g.min)} min`,
    p: b ? Math.min(1, g.min / b.pr) : 0,
    done: b && b.pr <= g.min,
    val: b ? formatDuration(b.pr) : '–',
    lab: 'Prognose',
    sub: b
      ? b.pr <= g.min
        ? 'Geschafft!'
        : `Noch ${formatDuration(b.pr - g.min)} min schneller. Prognose aus ${b.e.km.toLocaleString('de-DE')} km in ${formatDuration(b.e.min)} (${formatDay(b.e.t)}).`
      : `Noch keine ${SPORTS[sp].e} mit Distanz eingetragen.`,
  };
}
