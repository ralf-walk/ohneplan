/* HTML der Vorschau-Karten unter der Eingabe: je Übung eine Karte mit einer Zeile pro Satz.
   Die data-Attribute wertet ui/entry.js aus: data-i = Nummer in ui.draftItems, data-k = Feld. */
import { formatDuration } from '../lib/format.js';
import { MUSCLES } from '../data/muscles.js';
import { EXERCISES, EXERCISE_GROUPS, TIMED, exerciseGroup, weightMode } from '../data/exercises.js';
import { FEEL_LABEL, INTENSITIES } from '../data/training.js';
import { state } from '../state/store.js';
import { ui } from '../state/ui-state.js';
import { entryPace, oneRepMax } from '../model/entries.js';
import { isUnavailable } from '../model/availability.js';
import { pickerButton } from './picker.js';

const FIELD_LABEL = { sets: 'Sätze', reps: 'Wiederholungen', kg: 'Kilo' };
const WEIGHT_LABEL = { kg: 'Kilo', bw: 'Zusatz-kg', none: '' };

/** Fasst Sätze derselben Kraftübung zu einer Karte zusammen. Liefert Listen von Nummern in ui.draftItems. */
export function groupItems() {
  const groups = [];
  ui.draftItems.forEach((item, i) => {
    const isStrength = item.ex && !EXERCISES[item.ex].cardio;
    const group = isStrength ? groups.find((g) => ui.draftItems[g[0]].ex === item.ex) : null;
    if (group) group.push(i);
    else groups.push([i]);
  });
  return groups;
}

function musclesText(id) {
  if (!id) return 'Übung nicht erkannt, bitte auswählen.';
  return Object.entries(EXERCISES[id].mu)
    .sort((a, b) => b[1] - a[1])
    .map(([m, share]) => (share >= 1 ? `<b>${MUSCLES[m][0]}</b>` : MUSCLES[m][0]))
    .join(' · ');
}

function newBestNote(item) {
  if (!item.ex) return '';
  const max = oneRepMax(item);
  if (!max) return '';
  const previous = Math.max(0, ...state.entries.filter((e) => e.ex === item.ex).map(oneRepMax));
  return previous && max > previous + 0.01 ? '<span class="best">Neuer Bestwert</span>' : '';
}

/* Zahlenfeld einer Satz-Zeile. Angenommene Werte (guess) werden orange umrandet. */
function numberInput(item, field, value, placeholder = '') {
  const isKg = field === 'kg';
  return `<input data-k="${field}" type="number" inputmode="${isKg ? 'decimal' : 'numeric'}"
    ${isKg ? 'step="0.5" min="0"' : 'min="1"'} value="${value ?? ''}" placeholder="${placeholder}"
    aria-label="${FIELD_LABEL[field]}" class="${item.guess.includes(field) ? 'guess' : ''}">`;
}

function weightInput(item) {
  switch (weightMode(item.ex)) {
    case 'none':
      return '<span class="op"></span><span class="op">–</span>';
    case 'bw':
      return `<span class="op">+</span>${numberInput(item, 'kg', item.kg || null, '0')}`;
    default:
      return `<span class="op">mit</span>${numberInput(item, 'kg', item.kg, 'kg')}`;
  }
}

function rirSelect(item) {
  const options = [0, 1, 2, 3, 4].map((rir) => {
    const selected = item.rir != null && Math.min(4, item.rir) === rir;
    return `<option value="${rir}"${selected ? ' selected' : ''}>${rir === 4 ? '4+' : rir}</option>`;
  });
  return `<select data-k="rir" aria-label="Reps in Reserve"><option value="">–</option>${options.join('')}</select>`;
}

/* multi = die Karte hat mehrere Zeilen, withSets = Spalte "Sätze" anzeigen */
function setRow(i, number, { multi, withSets, cardFlashes }) {
  const item = ui.draftItems[i];
  const flash = item.flash && !cardFlashes;
  return `<div class="prow${multi ? ' multi' : ''}${withSets ? '' : ' nos'}${flash ? ' flash' : ''}" data-i="${i}">
    ${multi ? `<span class="sn">${number}</span>` : ''}
    ${withSets ? `${numberInput(item, 'sets', item.sets)}<span class="op">×</span>` : ''}
    ${numberInput(item, 'reps', item.reps)}
    ${weightInput(item)}
    ${rirSelect(item)}
    ${multi ? `<button class="x" type="button" data-del="${i}" aria-label="Satz ${number} entfernen">×</button>` : ''}
  </div>`;
}

function strengthFields(group, cardFlashes) {
  const id = ui.draftItems[group[0]].ex;
  const multi = group.length > 1;
  const withSets = !multi || group.some((i) => ui.draftItems[i].sets > 1);
  return `<div class="phead${multi ? ' multi' : ''}${withSets ? '' : ' nos'}">
      ${multi ? '<span>Satz</span>' : ''}
      ${withSets ? '<span>Sätze</span><span></span>' : ''}
      <span>${TIMED.has(id) ? 'Sek.' : 'Wdh.'}</span><span></span>
      <span>${WEIGHT_LABEL[weightMode(id)]}</span>
      <span>RIR</span>
      ${multi ? '<span></span>' : ''}
    </div>
    ${group.map((i, n) => setRow(i, n + 1, { multi, withSets, cardFlashes })).join('')}
    <button class="addset" type="button" data-addset="${group[group.length - 1]}">+ Satz</button>`;
}

function cardioFields(i) {
  const item = ui.draftItems[i];
  const intensities = Object.keys(INTENSITIES).map(
    (k) => `<button type="button" data-int="${k}" aria-pressed="${item.int === k}">${INTENSITIES[k].l}</button>`,
  );
  const feelings = Object.keys(FEEL_LABEL).map(
    (k) => `<button type="button" data-feel="${k}" aria-pressed="${item.feel === k}">${FEEL_LABEL[k]}</button>`,
  );
  return `<div class="fields">
      <label>Kilometer<input id="p-km-${i}" data-k="km" type="number" inputmode="decimal" step="0.1" min="0"
        value="${item.km ?? ''}" placeholder="optional"></label>
      <label>Zeit (min:sek)<input id="p-m-${i}" data-k="min" inputmode="decimal"
        value="${formatDuration(item.min)}" class="${item.guess.includes('min') ? 'guess' : ''}"></label>
      <label>Pace<input data-pace value="${entryPace(item) || '–'}" disabled tabindex="-1"></label>
    </div>
    <div class="row">
      <div class="seg" role="group" aria-label="Intensität">${intensities.join('')}</div>
      <button type="button" class="chip" data-max="1" aria-pressed="${!!item.max}">Maximalpuls</button>
    </div>
    <div class="seg" role="group" aria-label="Gefühl">${feelings.join('')}</div>`;
}

/* Knöpfe je Karte, nur wenn mehrere Übungen gleichzeitig in der Vorschau stehen */
function cardActions(group) {
  const ids = group.join(',');
  const canSave = group.every((i) => ui.draftItems[i].ex);
  return `<div class="row pcact">
      <button class="btn" type="button" data-del="${ids}">Verwerfen</button>
      <button class="btn pri" type="button" data-saveg="${ids}"${canSave ? '' : ' disabled style="opacity:.5"'}>Übung speichern</button>
    </div>`;
}

export function cardHtml(group, withActions) {
  const first = group[0];
  const id = ui.draftItems[first].ex;
  const isCardio = id && EXERCISES[id].cardio;
  const cardFlashes = group.every((i) => ui.draftItems[i].flash);
  const color = id ? EXERCISE_GROUPS[exerciseGroup(id)][1] : 'var(--mute)';
  const ids = group.join(',');
  const best = group.map((i) => newBestNote(ui.draftItems[i])).find(Boolean) || '';
  const off = id && isUnavailable(id) ? ' · <span style="color:var(--h2)">im Studio abgewählt</span>' : '';
  return `<div class="pc${cardFlashes ? ' flash' : ''}" style="--gc:${color}" data-g="${ids}"${isCardio ? ` data-i="${first}"` : ''}>
    <div class="row between" style="flex-wrap:nowrap">
      ${pickerButton(`data-pick="${ids}"`, id)}
      <button class="x" type="button" data-del="${ids}" aria-label="Übung entfernen">×</button>
    </div>
    ${isCardio ? cardioFields(first) : strengthFields(group, cardFlashes)}
    <div class="mus">${musclesText(id)} ${best}${off}</div>
    ${withActions ? cardActions(group) : ''}
  </div>`;
}

/* Hinweis, Zeitpunkt und Knöpfe für alle Karten zusammen */
export function footerHtml(many) {
  const canSave = ui.draftItems.every((item) => item.ex);
  const hasGuess = ui.draftItems.some((item) => item.guess.length);
  return `${hasGuess ? '<p class="small mute">Orange umrandet heißt: nicht verstanden, Wert angenommen. Bitte kurz prüfen.</p>' : ''}
  <div class="row">
    <label class="field" style="margin:0;flex:1;min-width:10em">
      <select id="when" aria-label="Wann">
        <option value="0">Gerade eben</option>
        <option value="1">Vor 1 Stunde</option>
        <option value="3">Vor 3 Stunden</option>
        ${new Date().getHours() >= 10 ? '<option value="m">Heute Morgen</option>' : ''}
        <option value="y">Gestern Abend</option>
      </select>
    </label>
    <button class="btn" type="button" id="discard">${many ? 'Alles verwerfen' : 'Verwerfen'}</button>
    <button class="btn pri" type="button" id="saveBtn"${canSave ? '' : ' disabled style="opacity:.5"'}>${many ? 'Alles speichern' : 'Übung speichern'}</button>
  </div>`;
}
