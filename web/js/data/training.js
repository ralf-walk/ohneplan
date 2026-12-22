/* Stammdaten: Gefühl, RIR, Ausdauerarten, Sportarten, Erfahrung und Trainingsziele. */

/** Wie stark ein Satz nach Gefühl zählt, wenn keine RIR angegeben ist. */
export const FEEL_FACTOR = { leicht: 0.75, normal: 1, schwer: 1.25 };

export const FEEL_LABEL = { leicht: 'Leicht', normal: 'Normal', schwer: 'Schwer' };

/** Wie stark ein Satz bei 0, 1, 2, 3, 4+ Wiederholungen in Reserve zählt. */
export const RIR_FACTOR = [1.3, 1.2, 1.05, 1, 0.85];

export const feelFromRir = (r) => (r == null ? null : r <= 1 ? 'schwer' : r >= 4 ? 'leicht' : 'normal');

/** Ausdauerarten: l/L = kurzer/langer Name, k = Belastung der Muskeln, s = Belastung für Kreislauf und Nerven, w = Gewicht in der Wochenbilanz */
export const INTENSITIES = {
  locker: { l: 'Grundlage', L: 'Grundlagenausdauer', k: 0.5, s: 0.3, w: 0.6 },
  lang: { l: 'Lang', L: 'Lange Einheit', k: 0.6, s: 0.5, w: 0.8 },
  tempo: { l: 'Schwelle', L: 'Schwellentraining', k: 0.9, s: 0.8, w: 1 },
  intervall: { l: 'Intervall', L: 'Intervalle', k: 1.4, s: 1.5, w: 1.4 },
};

/* Ausdauersportarten: Tempo-Anzeige, Wochenziel an Einheiten */
export const SPORTS = {
  lauf: { n: 'Laufen', e: 'Lauf', t: 3 },
  rad: { n: 'Radfahren', e: 'Radeinheit', t: 2 },
  schwimm: { n: 'Schwimmen', e: 'Schwimmeinheit', t: 2 },
};

/** Erfahrung: f = Faktor auf die Erholungszeit, v = Faktor auf das Wochenvolumen, l = Name */
export const EXPERIENCE = {
  neu: { f: 1.2, v: 0.6, l: 'Unter 1 Jahr' },
  fort: { f: 1, v: 1, l: '1 bis 3 Jahre' },
  erf: { f: 0.9, v: 1.1, l: 'Über 3 Jahre' },
};

/** Schwerpunkt: r = Zielbereich in Sätzen pro Muskel und Woche, l = Name */
export const TRAINING_FOCUS = {
  aufbau: { r: [10, 20], l: 'Muskelaufbau' },
  kraft: { r: [6, 12], l: 'Kraft' },
  balance: { r: [8, 16], l: 'Ausgewogen fit' },
};
