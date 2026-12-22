/* Zeichnung der Körperfigur als SVG: Umrisse, Muskelflächen und Körperform je Geschlecht. */
import { MUSCLES } from '../data/muscles.js';
import { state } from '../state/store.js';

const SILHOUETTE = [
  ['M89 48 L111 48 L113 68 L87 68 Z', 1],
  ['M72 70 L128 70 C137 76 137 96 133 112 L127 160 L125 194 L75 194 L73 160 L67 112 C63 96 63 76 72 70 Z', 1],
  ['M75 188 L125 188 L127 214 L100 222 L73 214 Z', 1],
  ['M66 76 C53 80 46 92 46 108 L46 146 L38 200 L52 204 L60 154 L66 112 Z'],
  ['M74 206 L100 214 L98 300 L95 312 L93 384 L80 384 L75 312 L72 300 C68 266 68 236 74 206 Z'],
  ['M78 382 L94 382 L96 396 L70 398 C70 390 74 386 78 382 Z'],
];

export const FRONT_MUSCLES = [
  ['schulter_s', 'M72 71 C60 71 50 79 47 96 L53 100 C55 88 62 80 72 76 Z'],
  ['schulter_v', 'M73 76 C63 80 56 88 53 100 C55 106 59 108 62 106 C64 96 68 88 77 82 Z'],
  ['trapez', 'M90 58 C86 64 80 68 73 71 L92 73 Z'],
  ['brust', 'M99 76 L78 76 C70 82 66 94 68 108 C76 118 90 118 99 114 Z'],
  ['bizeps', 'M55 108 C50 116 48 130 50 146 C54 150 60 150 62 146 C64 132 64 118 62 108 Z'],
  ['unterarme', 'M49 152 C43 166 40 184 39 199 L50 202 C54 186 59 170 61 152 Z'],
  ['obliques', 'M86 120 L71 116 C69 138 71 164 76 186 L87 190 Z'],
  ['bauch', 'M89 118 L111 118 L112 188 C108 196 92 196 88 188 Z', 1],
  ['quadrizeps', 'M76 212 C70 236 70 266 76 294 C82 300 92 300 97 292 C99 266 99 238 98 218 Z'],
  ['waden', 'M77 316 C73 334 74 356 78 372 L84 372 C82 352 82 332 85 316 Z'],
];

export const BACK_MUSCLES = [
  ['schulter_s', 'M74 70 C60 70 50 80 47 96 L52 100 C55 86 62 78 74 74 Z'],
  ['schulter_h', 'M74 74 C62 78 55 86 52 100 C58 104 66 100 72 92 C74 86 78 80 83 77 Z'],
  ['lat', 'M90 86 C80 92 72 100 70 112 C72 134 80 152 94 166 L99 160 L99 134 Z'],
  ['unterer_ruecken', 'M93 146 L100 134 L107 146 L114 192 L86 192 Z', 1],
  ['trapez', 'M100 54 L88 64 L74 71 C82 77 90 84 94 96 L100 130 L106 96 C110 84 118 77 126 71 L112 64 Z', 1],
  ['trizeps', 'M56 104 C50 114 48 130 50 146 C54 150 60 150 62 146 C64 130 64 114 62 104 Z'],
  ['unterarme', 'M49 152 C43 166 40 184 39 199 L50 202 C54 186 59 170 61 152 Z'],
  ['gesaess', 'M99 196 L80 196 C72 204 72 224 80 234 C88 240 96 238 99 232 Z'],
  ['beinbeuger', 'M78 240 C72 258 72 280 78 296 C84 300 92 300 97 294 C98 278 98 258 97 240 Z'],
  ['waden', 'M77 312 C71 326 72 346 78 360 C84 366 92 362 94 350 C96 336 95 322 93 312 Z'],
];

const MIRROR = 'transform="matrix(-1 0 0 1 200 0)"';

/* Körperform je Geschlecht: Breitenfaktor über die Höhe (y), zwischen den Stützstellen linear */
const BODY_SHAPE = {
  m: [
    [40, 1.06],
    [70, 1.22],
    [110, 1.2],
    [150, 1.1],
    [190, 1.03],
    [230, 1.04],
    [300, 1.06],
    [404, 1.05],
  ],
  w: [
    [40, 0.96],
    [70, 0.9],
    [110, 0.92],
    [155, 0.85],
    [180, 0.9],
    [210, 1.12],
    [245, 1.1],
    [300, 1.02],
    [404, 0.98],
  ],
};

function widthFactorAt(y) {
  const sh = BODY_SHAPE[state.profile.sex];
  if (!sh) return 1;
  if (y <= sh[0][0]) return sh[0][1];
  for (let i = 1; i < sh.length; i++) {
    const [y1, k1] = sh[i];
    if (y <= y1) {
      const [y0, k0] = sh[i - 1];
      return k0 + ((k1 - k0) * (y - y0)) / (y1 - y0);
    }
  }
  return sh[sh.length - 1][1];
}

const warpX = (x, y) => +(100 + (x - 100) * widthFactorAt(y)).toFixed(2);

const warpPath = (d) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${warpX(+x, +y)} ${y}`);

/** SVG-Inhalt einer Körperseite. */
export function figureSvg(list, back) {
  let h = `<ellipse class="sk" cx="100" cy="30" rx="${state.profile.sex === 'w' ? 17 : 18}" ry="22"/>`;
  for (const [d0, c] of SILHOUETTE) {
    const d = warpPath(d0);
    h += `<path class="sk" d="${d}"/>`;
    if (!c) h += `<path class="sk" d="${d}" ${MIRROR}/>`;
  }
  const hx = warpX(43, 212);
  h += `<ellipse class="sk" cx="${hx}" cy="212" rx="7" ry="10"/><ellipse class="sk" cx="${200 - hx}" cy="212" rx="7" ry="10"/>`;
  const ctr = (d) => {
    const n = d.match(/-?\d+(?:\.\d+)?/g).map(Number);
    const xs = n.filter((_, i) => i % 2 === 0);
    const ys = n.filter((_, i) => i % 2 === 1);
    return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  };
  let tk = '';
  let ov = '';
  for (const [m, d0, c] of list) {
    const d = warpPath(d0);
    const t = `<title>${MUSCLES[m][0]}</title>`;
    const [cx, cy] = ctr(d);
    {
      tk += `<g class="tick" data-tm="${m}" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})"><circle r="5.2"/><path d="M-2.4 0.1 L-0.6 1.9 L2.6 -1.7"/></g>`;
      if (!c) {
        tk += `<g class="tick" data-tm="${m}" transform="translate(${(200 - cx).toFixed(1)} ${cy.toFixed(1)})"><circle r="5.2"/><path d="M-2.4 0.1 L-0.6 1.9 L2.6 -1.7"/></g>`;
      }
    }
    h += `<path class="mu" data-m="${m}" d="${d}">${t}</path>`;
    if (!c) h += `<path class="mu" data-m="${m}" d="${d}" ${MIRROR}>${t}</path>`;
    ov +=
      `<path class="ov" data-tm="${m}" d="${d}"/>` + (c ? '' : `<path class="ov" data-tm="${m}" d="${d}" ${MIRROR}/>`);
  }
  h += back
    ? '<path class="deco" d="M100 136 L100 192"/>'
    : `<path class="deco" d="${warpPath('M100 119 L100 194 M89 141 L111 141 M89 164 L111 164')}"/>`;
  h += `<g class="ovs">${ov}</g><g class="ticks">${tk}</g>`;
  return h;
}
