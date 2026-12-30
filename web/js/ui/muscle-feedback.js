/* Kurze Animation nach dem Speichern: zeigt auf der Körpergrafik, welche Muskeln gerade trainiert wurden.
   Läuft auf einem eigenen SVG über der Grafik (.fx) und räumt sich danach selbst weg.
   Bewusst ohne animierte Filter, die machen Handys träge: Weichzeichner bleiben statisch, nur ihre Deckkraft ändert sich. */
import { EXERCISES } from '../data/exercises.js';

const SVG = 'http://www.w3.org/2000/svg';
const HOT = '#fff3d6';

const make = (name, attrs, parent) => {
  const el = document.createElementNS(SVG, name);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  parent.append(el);
  return el;
};

/** Muskeln der Einträge mit ihrem größten Anteil, ohne Kleinstanteile. */
function trainedShares(entries) {
  const shares = {};
  for (const e of entries) {
    for (const [m, share] of Object.entries(EXERCISES[e.ex].mu)) {
      if (share >= 0.2) shares[m] = Math.max(shares[m] || 0, share);
    }
  }
  return shares;
}

/** Legt über eine Körperseite ein leeres SVG mit gleichem Ausschnitt. */
function overlay(figure, extraClass) {
  return make('svg', { class: 'fx ' + extraClass, viewBox: '28 0 144 404', 'aria-hidden': 'true' }, figure);
}

/** Kopie einer Muskelfläche. Die Spiegelung sitzt außen auf der Gruppe, damit die Fläche selbst animiert werden kann. */
function copyOf(path, parent, attrs) {
  const mirror = path.getAttribute('transform');
  const g = make('g', mirror ? { transform: mirror } : {}, parent);
  return make('path', { d: path.getAttribute('d'), ...attrs }, g);
}

/** Muskel glüht auf wie heißes Eisen und kühlt auf seine neue Farbe ab. Hauptmuskeln (Anteil ab 0,8) stärker und zuerst. */
function glowUp({ parts, figure }) {
  const glow = overlay(figure, 'fxglow');
  figure.insertBefore(glow, figure.querySelector('.fx'));
  const id = 'fxb' + figure.querySelector('svg').id;
  make(
    'feGaussianBlur',
    { stdDeviation: 6 },
    make('filter', { id, x: '-40%', y: '-40%', width: '180%', height: '180%' }, make('defs', {}, glow)),
  );
  const blurred = make('g', { filter: `url(#${id})` }, glow);
  for (const { path, main } of parts) {
    copyOf(path, blurred, {
      fill: '#ff7a1a',
      stroke: '#ff7a1a',
      'stroke-width': main ? 13 : 5,
      opacity: main ? 1 : 0.6,
    });
  }
  return [
    glow.animate(
      [
        { opacity: 0, easing: 'ease-out' },
        { opacity: 1, offset: 0.2 },
        { opacity: 0.85, offset: 0.4, easing: 'ease-in-out' },
        { opacity: 0 },
      ],
      { duration: 1900, fill: 'both' },
    ),
    ...parts.map(({ el, from, to, main, delay }) =>
      el.animate(
        [
          { fill: from, stroke: 'var(--panel)', easing: 'ease-out' },
          { fill: main ? HOT : '#ffc36b', stroke: main ? '#fff' : '#ffc36b', offset: 0.2 },
          { fill: main ? '#ffb347' : '#f59a3c', stroke: '#ffb347', offset: 0.5 },
          { fill: to, stroke: 'var(--panel)' },
        ],
        { duration: 1750, delay, fill: 'both' },
      ),
    ),
  ];
}

/** Wartet, bis die Körpergrafik zu sehen ist und nicht mehr gescrollt wird, höchstens zwei Sekunden. */
function settled(el) {
  return new Promise((done) => {
    const start = performance.now();
    let last = null;
    let still = 0;
    const check = (now) => {
      const { top, bottom } = el.getBoundingClientRect();
      still = top === last && bottom > 0 && top < innerHeight * 0.6 ? still + 1 : 0;
      last = top;
      if (still > 5 || now - start > 2000) done();
      else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
}

/**
 * Vor dem Speichern der neuen Einträge aufrufen: hält die bisherigen Farben fest, damit man den Wechsel auch nach dem
 * Scrollen noch sieht. Gibt eine Funktion zurück, die nach dem Neuzeichnen die Animation abspielt.
 */
export function prepareMuscleFeedback(entries) {
  const shares = trainedShares(entries);
  const figs = document.querySelector('.figs');
  const paths = [...figs.querySelectorAll('.mu')].filter((p) => shares[p.dataset.m]);
  const before = new Map(paths.map((p) => [p, p.style.fill]));

  return async () => {
    for (const old of figs.querySelectorAll('.fx')) old.remove();
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const sides = [...figs.querySelectorAll('figure')].map((figure) => {
      const top = overlay(figure, '');
      const parts = paths
        .filter((p) => figure.contains(p))
        .map((path) => {
          const main = shares[path.dataset.m] >= 0.8;
          const el = copyOf(path, top, { class: 'fxm' });
          el.style.fill = before.get(path);
          return { path, el, main, from: before.get(path), to: path.style.fill, delay: main ? 0 : 160 };
        })
        .sort((a, b) => a.main - b.main);
      return { figure, parts };
    });
    const layers = () => sides.flatMap(({ figure }) => [...figure.querySelectorAll('.fx')]);
    const mine = layers();
    await settled(figs);
    if (mine.some((l) => !l.isConnected)) return; // inzwischen wurde schon der nächste Eintrag gespeichert
    const running = sides
      .filter((s) => s.parts.length)
      .flatMap((s) =>
        calm
          ? s.parts.map(({ el, from, to }) =>
              el.animate(
                [
                  { fill: from, stroke: '#fff' },
                  { fill: to, stroke: '#fff', offset: 0.7 },
                  { fill: to, stroke: 'var(--panel)' },
                ],
                { duration: 1600, fill: 'both' },
              ),
            )
          : glowUp(s),
      );
    const all = layers();
    await Promise.allSettled(running.map((a) => a.finished));
    for (const l of all) l.remove();
  };
}
