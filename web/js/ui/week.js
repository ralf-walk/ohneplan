/* Karte "Letzte 7 Tage": Sätze je Muskel gegenüber dem Zielbereich. */
import { formatNumber } from '../lib/format.js';
import { $ } from '../lib/dom.js';
import { MUSCLES } from '../data/muscles.js';
import { ui } from '../state/ui-state.js';
import { isMuscleOff } from '../model/availability.js';
import { goalBoost, weeklySets, weeklyTarget } from '../model/weekly.js';
import { renderBodyMap } from './body-map.js';

export function renderWeek() {
  const now = Date.now();
  const rows = Object.keys(MUSCLES)
    .map((m) => {
      const w = weeklySets(m, now);
      const [lo, hi] = weeklyTarget(m);
      const r = w < lo ? (lo - w) / lo : w > hi ? (w - hi) / hi + 1 : -1;
      return { m, w, lo, hi, r, o: isMuscleOff(m) ? 3 : w < lo ? 1 : w > hi ? 0 : 2 };
    })
    .sort((a, b) => a.o - b.o || b.r - a.r);
  const over = rows.filter((r) => r.o === 0).map((r) => MUSCLES[r.m][0]);
  const under = rows.filter((r) => r.o === 1).map((r) => MUSCLES[r.m][0]);
  $('wSum').innerHTML =
    (over.length ? `<b style="color:var(--over)">Zu viel:</b> ${over.join(', ')}. ` : '') +
      (under.length ? `<b style="color:var(--under)">Zu wenig:</b> ${under.join(', ')}.` : '') ||
    'Alle Muskeln liegen im Zielbereich.';
  $('wRows').innerHTML = rows
    .map((r) => {
      const sc = Math.max(r.hi * 1.4, r.w);
      return `<button class="wr" type="button" data-m="${r.m}"><span>${r.o === 2 ? '<b style="color:var(--ok)" aria-label="im Ziel">✓</b> ' : r.o === 0 ? '<b style="color:var(--over)" aria-label="zu viel">!</b> ' : ''}${MUSCLES[r.m][0]}</span><span class="wt"><i class="band" style="left:${(r.lo / sc) * 100}%;width:${((r.hi - r.lo) / sc) * 100}%"></i><i class="fill" style="width:${Math.max(1.5, (r.w / sc) * 100)}%;background:${r.o === 3 ? 'var(--line)' : r.o === 1 ? 'var(--under)' : r.o === 0 ? 'var(--over)' : 'var(--ok)'}"></i></span><span class="wv">${formatNumber(r.w)} <small>${r.o === 3 ? 'abgewählt' : `/ ${r.lo}–${r.hi}${goalBoost(r.m).n.length ? ' ★' : ''}`}</small></span></button>`;
    })
    .join('');
}

/** Einmal beim Start aufrufen: hängt die Klick- und Eingabe-Handler an. */
export function initWeek() {
  $('wRows').addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    ui.selectedMuscle = b.dataset.m;
    ui.mode = 'week';
    for (const x of $('mode').children) x.setAttribute('aria-pressed', x.dataset.mode === 'week');
    renderBodyMap();
    location.hash = 'heute';
    setTimeout(() => $('bodycard').scrollIntoView({ block: 'start' }), 150);
  });
}
