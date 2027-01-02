/* Training eintragen: Eingabefeld, Vorschau bearbeiten und speichern. Das HTML der Karten steht in entry-card.js. */
import { HOUR, parseMinutes } from '../lib/format.js';
import { $ } from '../lib/dom.js';
import { EXERCISES } from '../data/exercises.js';
import { feelFromRir } from '../data/training.js';
import { STORAGE_KEY, newId, save, state } from '../state/store.js';
import { ui } from '../state/ui-state.js';
import { entryPace } from '../model/entries.js';
import { parseTraining } from '../model/parser.js';
import { refreshAll } from './refresh.js';
import { hint, toast } from './feedback.js';
import { closePicker, openPicker } from './picker.js';
import { renderBodyMap } from './body-map.js';
import { prepareMuscleFeedback } from './muscle-feedback.js';
import { cardHtml, footerHtml, groupItems } from './entry-card.js';
import { renderExamples } from './examples.js';

function renderPreview() {
  ui.previewMuscles = new Set();
  for (const { ex } of ui.draftItems) {
    if (!ex) continue;
    for (const [m, share] of Object.entries(EXERCISES[ex].mu)) if (share >= 0.5) ui.previewMuscles.add(m);
  }
  if (ui.draftItems.length) {
    const groups = groupItems();
    const many = groups.length > 1;
    $('preview').innerHTML = groups.map((g) => cardHtml(g, many)).join('') + footerHtml(many);
  } else {
    $('preview').innerHTML = '';
  }
  saveDraft();
  renderBodyMap();
}

function assignExercise(it, id) {
  it.ex = id;
  if (EXERCISES[id].cardio) {
    it.int = it.int || 'locker';
    if (it.min == null) {
      it.min = 30;
      it.guess.push('min');
    }
  } else {
    if (it.sets == null) it.sets = 3;
    if (it.reps == null) it.reps = 8;
  }
  if (EXERCISES[id].bw && it.kg == null) {
    it.kg = 0;
    it.guess = it.guess.filter((g) => g !== 'kg');
  }
  renderPreview();
}

function saveDraft() {
  try {
    const k = ui.draftItems.filter((i) => i.kept).map(({ flash, ...i }) => i);
    const q = $('q').value;
    if (k.length || q.trim()) {
      localStorage.setItem(STORAGE_KEY + '.draft', JSON.stringify({ items: k, q, at: Date.now() }));
    } else localStorage.removeItem(STORAGE_KEY + '.draft');
  } catch (e) {}
}

/** Sobald man eine Karte bearbeitet, bleibt sie auch bei neuer Eingabe stehen. */
const keepEditedItems = (e) => {
  if (e && e.type === 'click' && (!e.target.closest('button') || e.target.closest('#discard'))) return;
  if (ui.draftItems.some((i) => !i.kept)) {
    for (const i of ui.draftItems) i.kept = 1;
    $('q').value = '';
  }
};

/** Speichert alle Karten oder nur die mit den Nummern ix. */
function saveItems(ix) {
  const sub = ix ? ix.map((i) => ui.draftItems[i]).filter(Boolean) : ui.draftItems;
  if (!sub.length || !sub.every((it) => it.ex)) return;
  const rest = ui.draftItems.filter((it) => !sub.includes(it));
  const w = $('when').value;
  const n = new Date();
  const t0 =
    w === 'y'
      ? new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1, 19).getTime()
      : w === 'm'
        ? new Date(n.getFullYear(), n.getMonth(), n.getDate(), 8).getTime()
        : Date.now() - +w * HOUR;
  const added = sub.map((it, i) => {
    const b = { id: newId('e'), t: t0 - (sub.length - 1 - i) * 8 * 60e3, ex: it.ex, feel: it.feel };
    return EXERCISES[it.ex].cardio
      ? { ...b, km: it.km, min: Math.max(1, it.min || 30), int: it.int || 'locker', max: !!it.max }
      : {
          ...b,
          sets: Math.max(1, it.sets || 1),
          reps: Math.max(1, it.reps || 1),
          kg: it.kg,
          ...(it.rir != null ? { rir: it.rir } : {}),
        };
  });
  const showTrained = prepareMuscleFeedback(added);
  state.entries.push(...added);
  save();
  const first = added[0];
  ui.selectedMuscle = Object.entries(EXERCISES[first.ex].mu).sort((a, b) => b[1] - a[1])[0][0];
  for (const r of rest) r.kept = 1;
  ui.draftItems = rest;
  $('q').value = '';
  ui.mode = 'rec';
  ui.hourOffset = 0;
  $('t').value = 0;
  for (const x of $('mode').children) x.setAttribute('aria-pressed', x.dataset.mode === 'rec');
  renderPreview();
  refreshAll();
  if (matchMedia('(max-width:899px)').matches) {
    $('bodycard').scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth',
    });
  }
  showTrained();
  const nx = new Set(added.map((a) => a.ex)).size;
  toast(
    nx > 1
      ? `${nx} Übungen gespeichert`
      : `${EXERCISES[first.ex].n} gespeichert${added.length > 1 ? ` (${added.length} Einträge)` : ''}`,
    'Rückgängig',
    () => {
      const ids = new Set(added.map((a) => a.id));
      state.entries = state.entries.filter((e) => !ids.has(e.id));
      save();
      refreshAll();
    },
  );
}

let inputTimer;

/** Liest das Eingabefeld und zeigt das Erkannte als Karten. Bestätigte Karten bleiben stehen. */
export function parseInput() {
  const v = $('q').value.trim();
  ui.draftItems = ui.draftItems.filter((i) => i.kept).concat(v ? parseTraining(v) : []);
  renderPreview();
}

/** Bestätigt neue Entwürfe: Karten bleiben stehen, leuchten kurz auf, das Eingabefeld wird frei. */
function confirmDrafts(nw) {
  for (const i of nw) {
    i.kept = 1;
    i.flash = 1;
  }
  $('q').value = '';
  renderExamples();
  renderPreview();
  for (const i of nw) delete i.flash;
  hint('Übernommen. Du kannst direkt die nächste Übung eingeben oder unten speichern.');
  const f = $('preview').querySelector('.flash');
  if (f) {
    f.scrollIntoView({
      block: 'nearest',
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth',
    });
  }
}

/** Hängt fertige Entwürfe (z. B. aus dem Verlauf) an die Vorschau an. */
export function addDrafts(items) {
  clearTimeout(inputTimer);
  ui.draftItems.push(...items);
  confirmDrafts(items);
}

/** Holt noch nicht gespeicherte Eingaben zurück (bis 3 Tage alt). */
export function restoreDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(STORAGE_KEY + '.draft') || 'null');
    if (d && Date.now() - d.at < 3 * 24 * HOUR) {
      ui.draftItems = (d.items || [])
        .filter((i) => (i && EXERCISES[i.ex]) || (i && !i.ex))
        .map((i) => ({ ...i, guess: i.guess || [], kept: 1 }));
      $('q').value = d.q || '';
      parseInput();
      if (ui.draftItems.length) hint('Deine noch nicht gespeicherten Eingaben sind wieder da.');
    }
  } catch (e) {}
}

/** Einmal beim Start aufrufen: hängt die Klick- und Eingabe-Handler an. */
export function initEntry() {
  $('detail').addEventListener('click', (e) => {
    const b = e.target.closest('[data-dex]');
    if (!b) return;
    const x = EXERCISES[b.dataset.dex];
    $('q').value = x.cardio ? x.n + ' ' : x.n + ' 3 Sätze ';
    parseInput();
    $('q').focus();
    $('entry').scrollIntoView({ block: 'nearest' });
    hint('Ergänze noch Wiederholungen und Gewicht, oder sprich es ein.');
  });
  $('preview').addEventListener('input', (e) => {
    const card = e.target.closest('[data-i]');
    if (!card || !e.target.dataset.k) return;
    const it = ui.draftItems[+card.dataset.i];
    const k = e.target.dataset.k;
    if (k === 'rir') {
      it.rir = e.target.value === '' ? null : +e.target.value;
      it.feel = it.rir != null ? feelFromRir(it.rir) : it.feelW || 'normal';
      return;
    }
    if (k === 'ex') {
      it.ex = e.target.value || null;
      if (it.ex && EXERCISES[it.ex].cardio) {
        it.int = it.int || 'locker';
        if (it.min == null) {
          it.min = 30;
          it.guess.push('min');
        }
      } else if (it.ex) {
        if (it.sets == null) it.sets = 3;
        if (it.reps == null) it.reps = 8;
      }
      if (it.ex && EXERCISES[it.ex].bw && it.kg == null) {
        it.kg = 0;
        it.guess = it.guess.filter((g) => g !== 'kg');
      }
      renderPreview();
      return;
    }
    if (k === 'min') {
      it.min = parseMinutes(e.target.value);
    } else it[k] = e.target.value === '' ? null : +e.target.value;
    const pc = card.querySelector('[data-pace]');
    if (pc) pc.value = entryPace(it) || '–';
    it.guess = it.guess.filter((g) => g !== k);
    e.target.classList.remove('guess');
  });
  $('preview').addEventListener('click', (e) => {
    const pb = e.target.closest('[data-pick]');
    if (pb) {
      if ($('pickp') && pb.nextElementSibling && pb.nextElementSibling.id === 'pickp') {
        closePicker();
        return;
      }
      const ix = pb.dataset.pick.split(',').map(Number);
      openPicker(pb.parentNode, ui.draftItems[ix[0]].ex, (id) => {
        for (const i of ix) ui.draftItems[i].ex = null;
        for (const i of ix) assignExercise(ui.draftItems[i], id);
      });
      return;
    }
    const t = e.target;
    if (t.dataset.del != null) {
      const ds = t.dataset.del
        .split(',')
        .map(Number)
        .sort((a, b) => b - a);
      for (const d of ds) ui.draftItems.splice(d, 1);
      renderPreview();
      return;
    }
    if (t.dataset.addset != null) {
      const k = +t.dataset.addset;
      const src = ui.draftItems[k];
      ui.draftItems.splice(k + 1, 0, { ...src, sets: 1, guess: [], kept: 1 });
      renderPreview();
      const r = $('preview').querySelector(`[data-i="${k + 1}"] [data-k=reps]`);
      if (r) r.focus();
      return;
    }
    if (t.dataset.int) {
      ui.draftItems[+t.closest('[data-i]').dataset.i].int = t.dataset.int;
      for (const b of t.parentNode.children) b.setAttribute('aria-pressed', b === t);
      return;
    }
    if (t.dataset.max) {
      const it = ui.draftItems[+t.closest('[data-i]').dataset.i];
      it.max = !it.max;
      t.setAttribute('aria-pressed', it.max);
      return;
    }
    if (t.dataset.rir != null) {
      const it = ui.draftItems[+t.closest('.pc').dataset.i];
      const v = +t.dataset.rir;
      it.rir = it.rir != null && Math.min(4, it.rir) === v ? null : v;
      it.feel = it.rir != null ? feelFromRir(it.rir) : it.feelW || 'normal';
      for (const b of t.parentNode.children) {
        b.setAttribute('aria-pressed', it.rir != null && +b.dataset.rir === Math.min(4, it.rir));
      }
      return;
    }
    if (t.dataset.feel) {
      ui.draftItems[+t.closest('[data-i]').dataset.i].feel = t.dataset.feel;
      for (const b of t.parentNode.children) b.setAttribute('aria-pressed', b === t);
      return;
    }
    if (t.dataset.saveg) {
      saveItems(t.dataset.saveg.split(',').map(Number));
      return;
    }
    if (t.id === 'discard') {
      ui.draftItems = [];
      $('q').value = '';
      renderPreview();
      renderExamples();
      return;
    }
    if (t.id === 'saveBtn') saveItems();
  });
  $('preview').addEventListener('input', keepEditedItems, true);
  $('preview').addEventListener('click', keepEditedItems, true);
  $('preview').addEventListener('input', () => setTimeout(saveDraft));
  $('q').addEventListener('input', saveDraft);
  $('q').addEventListener('input', () => {
    clearTimeout(inputTimer);
    inputTimer = setTimeout(parseInput, 350);
    renderExamples();
  });
  $('f').addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(inputTimer);
    parseInput();
    const nw = ui.draftItems.filter((i) => !i.kept);
    if (!nw.length) return;
    confirmDrafts(nw);
  });
}
