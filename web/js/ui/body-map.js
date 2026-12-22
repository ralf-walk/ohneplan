/* Körpergrafik auf "Heute": Einfärbung nach Erholung oder Bilanz, Legende und Muskel-Details. */
import { HOUR, escapeHtml, formatDay, formatNumber, formatTime } from '../lib/format.js';
import { $ } from '../lib/dom.js';
import { MUSCLES } from '../data/muscles.js';
import { EXERCISES, EXERCISE_LIST } from '../data/exercises.js';
import { save, state } from '../state/store.js';
import { ui } from '../state/ui-state.js';
import { isMuscleOff, isUnavailable } from '../model/availability.js';
import {
  fatigue,
  fatigueStatus,
  hoursUntilFit,
  learnedFactor,
  learnedReason,
  recentHardCardio,
  systemicLoad,
} from '../model/recovery.js';
import { goalBoost, lastEntryFor, weeklySets, weeklyStatus, weeklyTarget } from '../model/weekly.js';
import { exerciseIcon } from './icons.js';
import { BACK_MUSCLES, FRONT_MUSCLES, figureSvg } from './body-shapes.js';

const HEAT_STOPS = [
  [0, [244, 196, 48]],
  [50, [240, 138, 45]],
  [90, [220, 59, 42]],
];

/** Farbe der Restbelastung von Gelb nach Rot. */
function fatigueColor(f) {
  if (f < 1.5) return 'var(--rest)';
  let c = HEAT_STOPS[2][1];
  for (let i = 0; i < 2; i++) {
    const [a, ca] = HEAT_STOPS[i];
    const [b, cb] = HEAT_STOPS[i + 1];
    if (f <= b) {
      const k = Math.max(0, (f - a) / (b - a));
      c = ca.map((v, j) => Math.round(v + (cb[j] - v) * k));
      break;
    }
  }
  return `color-mix(in oklab, rgb(${c}) ${Math.round(Math.min(1, 0.25 + f / 40) * 100)}%, var(--rest))`;
}

/** Farbe der 7-Tage-Bilanz: blau = zu wenig, grün = im Ziel, rot = zu viel. */
function weeklyColor(m, w) {
  const [lo, hi] = weeklyTarget(m);
  if (w < lo) return `color-mix(in oklab, var(--under) ${Math.round(30 + 70 * (1 - w / lo))}%, var(--rest))`;
  if (w > hi) {
    return `color-mix(in oklab, var(--over) ${Math.round(Math.min(100, 60 + ((w - hi) / hi) * 160))}%, var(--rest))`;
  }
  return 'color-mix(in oklab, var(--ok) 75%, var(--rest))';
}

let musclePaths = [];
let drawnSex = null;

function drawFigures() {
  if (drawnSex === (state.profile.sex || '') && musclePaths.length) return;
  drawnSex = state.profile.sex || '';
  const glo = (svg, gl, id) => {
    const g = svg.querySelector('.ovs');
    gl.innerHTML = `<defs><filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.2"/></filter></defs><g filter="url(#${id})">${g ? g.innerHTML : ''}</g>`;
    if (g) g.remove();
  };
  $('front').innerHTML =
    '<defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="5" fill="var(--ok)"/></pattern></defs>' +
    figureSvg(FRONT_MUSCLES, 0);
  $('back').innerHTML = figureSvg(BACK_MUSCLES, 1);
  glo($('front'), $('frontG'), 'gbF');
  glo($('back'), $('backG'), 'gbB');
  musclePaths = [...document.querySelectorAll('.mu')];
}

const markIcon = (x) => `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">${x}</svg>`;

const GOAL_MARKS = {
  haken: [
    'Haken',
    markIcon(
      '<circle cx="8" cy="8" r="6" fill="var(--ok)"/><path d="M5 8.2l2 2 4-4.4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    ),
  ],
  puls: ['Puls', markIcon('<rect x="2" y="2" width="12" height="12" rx="4" class="mkpuls"/>')],
  kontur: [
    'Kontur',
    markIcon(
      '<rect x="2.5" y="2.5" width="11" height="11" rx="4" fill="var(--rest)" stroke="var(--ok)" stroke-width="2.4"/>',
    ),
  ],
  schraffur: [
    'Schraffur',
    markIcon(
      '<defs><pattern id="hatchL" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.6" height="4" fill="var(--ok)"/></pattern></defs><rect x="2" y="2" width="12" height="12" rx="4" fill="var(--rest)"/><rect x="2" y="2" width="12" height="12" rx="4" fill="url(#hatchL)"/>',
    ),
  ],
  glow: [
    'Leuchten',
    markIcon(
      '<rect x="4" y="4" width="8" height="8" rx="3" fill="var(--rest)" stroke="var(--ok)" stroke-width="1.2" style="filter:drop-shadow(0 0 2.5px var(--ok))"/>',
    ),
  ],
};

/** Zeichnet Körpergrafik, Legende, Gesamtbelastung und Details neu. */
export function renderBodyMap() {
  drawFigures();
  const at = Date.now() + ui.hourOffset * HOUR;
  const now = Date.now();
  const v = {};
  for (const m in MUSCLES) v[m] = ui.mode === 'rec' ? fatigue(m, at) : weeklySets(m, now);
  for (const p of musclePaths) {
    const m = p.dataset.m;
    p.style.fill = ui.mode === 'rec' ? fatigueColor(v[m]) : weeklyColor(m, v[m]);
    p.classList.toggle('sel', m === ui.selectedMuscle);
    p.classList.toggle('pv', ui.previewMuscles.has(m));
  }
  const done = new Set(Object.keys(MUSCLES).filter((m) => !isMuscleOff(m) && weeklySets(m, now) >= weeklyTarget(m)[0]));
  for (const t of document.querySelectorAll('.tick,.ov')) t.classList.toggle('on', done.has(t.dataset.tm));
  const mk = 'glow';
  document.querySelector('.figs').dataset.mark = mk;
  for (const p of musclePaths) {
    p.style.setProperty('--f', p.style.fill);
    p.classList.toggle('done', done.has(p.dataset.m));
  }
  $('scrub').style.display = ui.mode === 'rec' ? '' : 'none';
  $('tLabel').textContent = ui.hourOffset
    ? `${formatDay(at)}, ${new Date(at).getHours()} Uhr (+${ui.hourOffset} Std.)`
    : 'Jetzt';
  $('legend').innerHTML =
    ui.mode === 'rec'
      ? `<span>erholt</span><span class="ramp"></span><span>stark belastet</span><span class="sw">${GOAL_MARKS[mk][1]}7-Tage-Ziel erreicht</span>`
      : '<span class="sw"><i style="background:var(--under)"></i>zu wenig</span><span class="sw"><i style="background:var(--ok)"></i>im Ziel</span><span class="sw"><i style="background:var(--over)"></i>zu viel</span>';
  const sl = systemicLoad(at);
  const hr = recentHardCardio(at);
  $('sys').innerHTML =
    ui.mode === 'rec'
      ? `<div class="row between small"><span>Gesamtbelastung (Kreislauf und Nerven)</span><b>${Math.round(sl)} %</b></div><div class="wt"><i class="fill" style="width:${Math.max(1.5, sl)}%;background:${fatigueColor(sl)}"></i></div>${hr ? `<p class="small" style="color:var(--h3)">${formatDay(hr.t)} ${hr.int === 'intervall' ? 'Intervalle' : 'harter Lauf'}${hr.max ? ' mit Maximalpuls' : ''}. Das fließt in den Vorschlag ein.</p>` : ''}`
      : '';
  renderMuscleDetail();
}

function renderMuscleDetail() {
  const el = $('detail');
  if (!ui.selectedMuscle) {
    el.innerHTML =
      '<p class="mute small">Tippe auf einen Muskel, um zu sehen, wie belastet er ist und wann er wieder fit ist.</p>';
    return;
  }
  const now = Date.now();
  const at = now + ui.hourOffset * HOUR;
  const f = fatigue(ui.selectedMuscle, at);
  const [st, c] = fatigueStatus(f);
  const w = weeklySets(ui.selectedMuscle, now);
  const [lo, hi] = weeklyTarget(ui.selectedMuscle);
  const [ws, wc] = weeklyStatus(ui.selectedMuscle, w);
  const l = lastEntryFor(ui.selectedMuscle);
  const h = hoursUntilFit(ui.selectedMuscle, at);
  const fitT = at + h * HOUR;
  const fit =
    f < 15
      ? '<b>jetzt</b><span>wieder fit</span>'
      : `<b>${h < 24 ? 'ca. ' + h + ' Std.' : formatDay(fitT)}</b><span>wieder fit${h < 24 ? '' : ', ca. ' + new Date(fitT).getHours() + ' Uhr'}</span>`;
  el.innerHTML = `<div class="row between"><h3>${MUSCLES[ui.selectedMuscle][0]}</h3><span class="pill" style="background:color-mix(in oklab,${c} 30%,var(--bg))">${st}${ui.hourOffset ? ' (Vorschau)' : ''}</span></div>
  <div class="stats"><div class="stat"><b>${Math.round(f)} %</b><span>Belastung</span></div><div class="stat">${fit}</div><div class="stat"><b>${formatNumber(w)} Sätze</b><span style="color:${wc}">${ws} (Ziel ${lo} bis ${hi}${goalBoost(ui.selectedMuscle).n.length ? `, +${Math.round((goalBoost(ui.selectedMuscle).f - 1) * 100)} % wegen Ziel ${goalBoost(ui.selectedMuscle).n.join(' und ')}` : ''})</span></div></div>
  <p class="small mute">${l ? `Zuletzt: ${EXERCISES[l.ex].n}, ${formatDay(l.t)} ${formatTime(l.t)}` : 'In deinem Verlauf noch nicht trainiert.'}</p>
  ${learnedFactor[ui.selectedMuscle] && Math.abs(learnedFactor[ui.selectedMuscle] - 1) > 0.02 ? `<p class="small"><b>Aus deinem Verlauf gelernt:</b> ${MUSCLES[ui.selectedMuscle][0]} erholt sich bei dir ca. ${Math.round(Math.abs(learnedFactor[ui.selectedMuscle] - 1) * 100)} % ${learnedFactor[ui.selectedMuscle] > 1 ? 'langsamer' : 'schneller'}. ${escapeHtml(learnedReason[ui.selectedMuscle] || '')}.</p>` : ''}
  ${(() => {
    const xs = EXERCISE_LIST.map((x) => EXERCISES[x[0]])
      .filter((x) => !isUnavailable(x.id) && (x.mu[ui.selectedMuscle] || 0) >= 0.3)
      .sort((a, b) => b.mu[ui.selectedMuscle] - a.mu[ui.selectedMuscle] || a.n.localeCompare(b.n));
    return `<div class="dex"><span class="small"><b>Übungen dafür</b> <span class="mute">(nur aktivierte, Hauptmuskel zuerst)</span></span><div class="chips">${xs.map((x) => `<button class="chip dx" type="button" data-dex="${x.id}" title="${x.mu[ui.selectedMuscle] >= 1 ? 'Hauptmuskel' : 'hilft mit'}">${exerciseIcon(x.id)}<span>${x.n}</span>${x.mu[ui.selectedMuscle] < 1 ? '<small class="mute">mit</small>' : ''}</button>`).join('') || '<span class="small mute">Keine aktivierte Übung trifft diesen Muskel. Schau unter „Übungen“.</span>'}</div></div>`;
  })()}`;
}

/** Wählt beim Start den am stärksten belasteten Muskel aus. */
export function preselectMuscle() {
  let mx = 0;
  for (const m in MUSCLES) {
    const f = fatigue(m, Date.now());
    if (f > mx) {
      mx = f;
      ui.selectedMuscle = m;
    }
  }
  if (mx < 15) ui.selectedMuscle = null;
}

/** Einmal beim Start aufrufen: hängt die Klick- und Eingabe-Handler an. */
export function initBodyMap() {
  drawFigures();
  $('legend').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mark]');
    if (!b) return;
    state.profile.mark = b.dataset.mark;
    save();
    renderBodyMap();
  });
  for (const sv of [$('front'), $('back')]) {
    sv.addEventListener('click', (e) => {
      const p = e.target.closest('.mu');
      if (!p) return;
      ui.selectedMuscle = p.dataset.m;
      renderBodyMap();
    });
  }
  $('mode').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    ui.mode = b.dataset.mode;
    for (const x of $('mode').children) x.setAttribute('aria-pressed', x === b);
    renderBodyMap();
  });
  $('t').addEventListener('input', (e) => {
    ui.hourOffset = +e.target.value;
    renderBodyMap();
  });
}
