/* Bereich Verlauf: Einheiten je Tag, Kennzahlen und Bestwerte. */
import { DAY, dayKey, formatDay, formatDuration, formatNumber, formatTime } from '../lib/format.js';
import { $ } from '../lib/dom.js';
import { MUSCLES, MUSCLE_GROUPS } from '../data/muscles.js';
import { EXERCISES, TIMED, weightMode } from '../data/exercises.js';
import { FEEL_LABEL, INTENSITIES } from '../data/training.js';
import { save, state } from '../state/store.js';
import { bodyWeight, entryPace, formatLoad, isCardio, movedWeight, oneRepMax } from '../model/entries.js';
import { refreshAll } from './refresh.js';
import { toast } from './feedback.js';

const openGroups = new Set();

const FOUR_WEEKS = 28 * DAY;

/* "3 × 8 Wdh. · 60 kg", bei Halteübungen Sekunden, bei Körpergewichtsübungen nur das Zusatzgewicht */
function setText(e) {
  const { bw } = EXERCISES[e.ex];
  let weight = '';
  if (weightMode(e.ex) !== 'none') {
    if (e.kg) weight = `${bw ? ' · KG + ' : ' · '}${formatNumber(e.kg)} kg`;
    else if (bw) weight = ' · Körpergew.';
  }
  return `${e.sets > 1 ? e.sets + ' × ' : ''}${e.reps}${TIMED.has(e.ex) ? ' s' : ' Wdh.'}${weight}`;
}

function effortText(e) {
  if (e.rir != null) return `${e.rir} RIR`;
  return e.feel !== 'normal' ? FEEL_LABEL[e.feel] : '';
}

function cardioRow(e) {
  const details = [formatTime(e.t), (INTENSITIES[e.int] || INTENSITIES.locker).l];
  if (e.max) details.push('Maximalpuls');
  if (effortText(e)) details.push(effortText(e));
  const distance = e.km ? `${e.km.toLocaleString('de-DE')} km · ` : '';
  const pace = e.km ? `<small> · ${entryPace(e)}</small>` : '';
  return `<div class="er">
    <span><b>${EXERCISES[e.ex].n}</b><small>${details.join(' · ')}</small></span>
    <span class="wv">${distance}${formatDuration(e.min)}${pace}</span>
    <button class="x" type="button" data-id="${e.id}" aria-label="Eintrag löschen">×</button>
  </div>`;
}

function setRow(e, number) {
  const range = e.sets > 1 ? `–${number + e.sets - 1}` : '';
  const effort = effortText(e) ? ` <small style="display:inline">· ${effortText(e)}</small>` : '';
  return `<div class="er esub">
    <span><span class="small mute">Satz ${number}${range}</span><small style="display:inline"> · ${formatTime(e.t)}</small></span>
    <span class="wv">${setText(e)}${effort}</span>
    <button class="x" type="button" data-id="${e.id}" aria-label="Satz ${number} löschen">×</button>
  </div>`;
}

/* Alle Sätze einer Kraftübung an einem Tag: eine Zeile, zum Aufklappen */
function strengthGroup(entries) {
  const sorted = [...entries].sort((a, b) => a.t - b.t);
  const { t, ex } = entries[0];
  const key = dayKey(t) + '|' + ex;
  const open = openGroups.has(key);
  let count = 0;
  const rows = sorted.map((e) => {
    const row = setRow(e, count + 1);
    count += e.sets || 1;
    return row;
  });
  return `<div class="hg${open ? ' open' : ''}">
    <button class="hgh" type="button" data-hk="${key}" aria-expanded="${open}">
      <b>${EXERCISES[ex].n}</b><span class="mute">${count} ${count === 1 ? 'Satz' : 'Sätze'}</span><i aria-hidden="true">›</i>
    </button>
    ${open ? `<div class="hgs">${rows.join('')}</div>` : ''}
  </div>`;
}

/* Trainierte Bereiche eines Eintrags, z. B. "Oberkörper drücken" */
function trainedGroups(e) {
  if (isCardio(e)) return ['Ausdauer'];
  return Object.entries(EXERCISES[e.ex].mu)
    .filter(([, share]) => share === 1)
    .map(([m]) => MUSCLE_GROUPS[MUSCLES[m][2]]);
}

function dayHtml(entries) {
  const groups = [...new Set(entries.flatMap(trainedGroups))];
  /* Ausdauer bleibt einzeln, Kraftübungen werden je Übung zusammengefasst */
  const rows = new Map();
  for (const e of entries) {
    const key = isCardio(e) ? e : e.ex;
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key).push(e);
  }
  const html = [...rows.values()].map((list) => (isCardio(list[0]) ? cardioRow(list[0]) : strengthGroup(list)));
  return `<div style="margin-top:18px">
    <div class="row between"><h3>${formatDay(entries[0].t)}</h3><span class="small mute">${groups.join(' · ')}</span></div>
    ${html.join('')}
  </div>`;
}

function renderDays(entries) {
  const days = new Map();
  for (const e of entries) {
    const key = dayKey(e.t);
    if (!days.has(key)) days.set(key, []);
    days.get(key).push(e);
  }
  $('days').innerHTML =
    [...days.values()].map(dayHtml).join('') ||
    '<p class="mute" style="margin-top:12px">Noch nichts eingetragen. Sprich oder tipp dein erstes Training unter „Heute“ ein.</p>';
}

function renderKpis(entries) {
  const recent = entries.filter((e) => e.t > Date.now() - FOUR_WEEKS);
  const sum = (value) => recent.reduce((total, e) => total + value(e), 0);
  const tons = sum((e) => (e.sets || 0) * (e.reps || 0) * movedWeight(e)) / 1000;
  const kpis = [
    [new Set(recent.map((e) => dayKey(e.t))).size, 'Trainingstage'],
    [sum((e) => e.sets || 0), 'Sätze'],
    [`${tons.toLocaleString('de-DE', { maximumFractionDigits: 1 })} t`, 'bewegtes Gewicht'],
    [`${Math.round(sum((e) => (isCardio(e) && e.km) || 0))} km`, 'Ausdauer'],
  ];
  $('kpis').innerHTML = kpis
    .map(([value, label]) => `<div class="stat"><b>${value}</b><span>${label}</span></div>`)
    .join('');
}

function bestRow({ max, e }) {
  const relative = bodyWeight()
    ? ` · ${(max / bodyWeight()).toLocaleString('de-DE', { maximumFractionDigits: 2 })} × Körpergewicht`
    : '';
  return `<div class="er" style="grid-template-columns:minmax(0,1fr) auto">
    <span><b>${EXERCISES[e.ex].n}</b><small>${e.sets} × ${e.reps} mit ${formatLoad(e)}, ${formatDay(e.t)}${relative}</small></span>
    <span class="wv num" style="font-size:20px">${Math.round(max)} kg</span>
  </div>`;
}

function renderBests(entries) {
  const best = {};
  for (const e of entries) {
    const max = oneRepMax(e);
    if (max && (!best[e.ex] || max > best[e.ex].max)) best[e.ex] = { max, e };
  }
  $('bests').innerHTML =
    Object.values(best)
      .sort((a, b) => b.max - a.max)
      .slice(0, 6)
      .map(bestRow)
      .join('') || '<p class="mute small">Noch keine Gewichte eingetragen.</p>';
}

export function renderHistory() {
  const entries = [...state.entries].sort((a, b) => b.t - a.t);
  renderDays(entries);
  renderKpis(entries);
  renderBests(entries);
}

/** Einmal beim Start aufrufen: hängt die Klick- und Eingabe-Handler an. */
export function initHistory() {
  $('days').addEventListener('click', (e) => {
    const h = e.target.closest('[data-hk]');
    if (h) {
      const k = h.dataset.hk;
      openGroups.has(k) ? openGroups.delete(k) : openGroups.add(k);
      renderHistory();
      return;
    }
    const b = e.target.closest('[data-id]');
    if (!b) return;
    const i = state.entries.findIndex((x) => x.id === b.dataset.id);
    if (i < 0) return;
    const [gone] = state.entries.splice(i, 1);
    save();
    refreshAll();
    toast(`${EXERCISES[gone.ex].n} gelöscht`, 'Rückgängig', () => {
      state.entries.push(gone);
      save();
      refreshAll();
    });
  });
}
