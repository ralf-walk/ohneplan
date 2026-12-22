/* Stammdaten: Muskeln, Muskelgruppen und die abwählbaren Bereiche. */

/** id: [Name, Erholungszeit in Stunden (Basis), Gruppe aus MUSCLE_GROUPS] */
export const MUSCLES = {
  brust: ['Brust', 60, 'push'],
  schulter_v: ['Vordere Schulter', 48, 'push'],
  schulter_s: ['Seitliche Schulter', 42, 'push'],
  trizeps: ['Trizeps', 48, 'push'],
  lat: ['Latissimus', 60, 'pull'],
  trapez: ['Trapez', 48, 'pull'],
  schulter_h: ['Hintere Schulter', 42, 'pull'],
  bizeps: ['Bizeps', 48, 'pull'],
  unterarme: ['Unterarme', 36, 'pull'],
  quadrizeps: ['Oberschenkel vorn', 72, 'beine'],
  beinbeuger: ['Oberschenkel hinten', 72, 'beine'],
  gesaess: ['Gesäß', 72, 'beine'],
  waden: ['Waden', 40, 'beine'],
  bauch: ['Bauch', 36, 'rumpf'],
  obliques: ['Seitlicher Bauch', 36, 'rumpf'],
  unterer_ruecken: ['Unterer Rücken', 72, 'rumpf'],
};

export const MUSCLE_GROUPS = {
  beine: 'Unterkörper',
  push: 'Oberkörper drücken',
  pull: 'Oberkörper ziehen',
  rumpf: 'Rumpf',
};

/** Kleine Muskeln brauchen weniger direkte Sätze pro Woche: Faktor auf den Zielbereich. */
export const TARGET_FACTOR = {
  unterarme: 0.5,
  obliques: 0.6,
  trapez: 0.7,
  schulter_v: 0.6,
  waden: 0.8,
  unterer_ruecken: 0.6,
  schulter_s: 0.8,
  schulter_h: 0.8,
};

/** Bereiche, die man bei "Übungen" abwählen kann: id: [Name, Muskeln]. In state.off als "m:<id>". */
export const AREAS = {
  brust: ['Brust', ['brust']],
  schultern: ['Schultern', ['schulter_v', 'schulter_s', 'schulter_h']],
  ruecken: ['Rücken', ['lat', 'trapez']],
  arme: ['Arme', ['bizeps', 'trizeps', 'unterarme']],
  bauch: ['Rumpf', ['bauch', 'obliques', 'unterer_ruecken']],
  oberschenkel: ['Oberschenkel & Gesäß', ['quadrizeps', 'beinbeuger', 'gesaess']],
  waden: ['Waden', ['waden']],
  cardio: ['Ausdauer', []],
};

/** Sammelknöpfe für mehrere Bereiche: id: [Name, Bereiche] */
export const AREA_SETS = {
  oben: ['Ganzer Oberkörper', ['brust', 'schultern', 'ruecken', 'arme']],
  beine: ['Ganze Beine', ['oberschenkel', 'waden']],
};
