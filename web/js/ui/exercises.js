/* Bereich Übungen: Geräte, Muskelgruppen und einzelne Übungen an- und abwählen. */
import { $ } from '../lib/dom.js';
import { AREAS, AREA_SETS } from '../data/muscles.js';
import {
  EQUIPMENT,
  EQUIPMENT_OF,
  EXERCISES,
  EXERCISE_GROUPS,
  EXERCISE_IDS_BY_NAME,
  EXERCISE_LIST,
  exerciseGroup,
} from '../data/exercises.js';
import { save, state } from '../state/store.js';
import { ui } from '../state/ui-state.js';
import {
  areaOfExercise,
  findSubstitute,
  isAreaOff,
  isDeselected,
  isUnavailable,
  mainMusclesText,
} from '../model/availability.js';
import { refreshAll } from './refresh.js';
import { toast } from './feedback.js';
import { exerciseIcon } from './icons.js';

export function renderExercises() {
  const all = EXERCISE_LIST.map((x) => x[0]);
  const on = all.filter((id) => !isUnavailable(id)).length;
  $('xCount').textContent = `${on} von ${all.length} verfügbar`;
  $('eqChips').innerHTML = Object.entries(EQUIPMENT)
    .map(([k, [l, d]]) => {
      const ids = all.filter((id) => EQUIPMENT_OF[id] === k);
      return `<button class="chip" type="button" data-eq="${k}" aria-pressed="${ids.every((id) => !isDeselected(id))}" style="display:inline-flex;align-items:center;gap:6px"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>${l}</button>`;
    })
    .join('');
  const ac = (k, l, on, attr) => `<button class="chip" type="button" ${attr}="${k}" aria-pressed="${on}">${l}</button>`;
  $('maChips').innerHTML =
    Object.entries(AREA_SETS)
      .map(([k, [l, as]]) =>
        ac(
          k,
          l,
          as.some((a) => !isAreaOff(a)),
          'data-mac',
        ),
      )
      .join('') +
    Object.entries(AREAS)
      .map(([k, [l]]) => ac(k, l, !isAreaOff(k), 'data-ma'))
      .join('');
  $('xList').innerHTML = Object.entries(EXERCISE_GROUPS)
    .map(([g, [l]]) => {
      const ids = EXERCISE_IDS_BY_NAME.filter((id) => exerciseGroup(id) === g);
      return `<div class="xsec"><h3>${l}</h3><div class="xgrid">${ids
        .map((id) => {
          const off = isUnavailable(id);
          const a = off ? findSubstitute(id) : null;
          return `<button type="button" class="xc${off ? ' off' : ''}" role="switch" aria-checked="${!off}" data-x="${id}">${exerciseIcon(id)}<span class="nm"><b>${EXERCISES[id].n}</b><small>${EQUIPMENT[EQUIPMENT_OF[id]][0]} · ${mainMusclesText(id)}</small>${off ? `<small>${isAreaOff(areaOfExercise(id)) ? `Muskelgruppe ${AREAS[areaOfExercise(id)][0]} abgewählt` : a ? `Ersatz: <span class="alt">${a.n}</span>` : 'Kein passender Ersatz verfügbar'}</small>` : ''}</span><span class="sw2" aria-hidden="true"></span></button>`;
        })
        .join('')}</div></div>`;
    })
    .join('');
}

/** Einmal beim Start aufrufen: hängt die Klick- und Eingabe-Handler an. */
export function initExercises() {
  $('v-uebungen').addEventListener('click', (e) => {
    const x = e.target.closest('[data-x]');
    const q = e.target.closest('[data-eq]');
    const ma = e.target.closest('[data-ma],[data-mac]');
    if (ma) {
      const as = ma.dataset.ma ? [ma.dataset.ma] : AREA_SETS[ma.dataset.mac][1];
      const allOn = as.some((a) => !isAreaOff(a));
      for (const a of as) {
        if (allOn) state.off['m:' + a] = true;
        else delete state.off['m:' + a];
      }
      save();
      ui.forcedGroup = null;
      refreshAll();
      toast(
        `${ma.dataset.ma ? AREAS[ma.dataset.ma][0] : AREA_SETS[ma.dataset.mac][0]} ${allOn ? 'abgewählt, dafür gibt es keine Vorschläge mehr' : 'wieder aktiv'}`,
      );
      return;
    }
    if (x && isAreaOff(areaOfExercise(x.dataset.x))) {
      toast(`Die Muskelgruppe ${AREAS[areaOfExercise(x.dataset.x)][0]} ist abgewählt. Wähl sie oben wieder an.`);
      return;
    }
    if (x) {
      const id = x.dataset.x;
      if (isUnavailable(id)) delete state.off[id];
      else state.off[id] = true;
      save();
      refreshAll();
      const a = isUnavailable(id) ? findSubstitute(id) : null;
      toast(
        isUnavailable(id)
          ? `${EXERCISES[id].n} abgewählt${a ? ', Ersatz: ' + a.n : ''}`
          : `${EXERCISES[id].n} wieder verfügbar`,
      );
      return;
    }
    if (q) {
      const k = q.dataset.eq;
      const ids = EXERCISE_LIST.map((r) => r[0]).filter((id) => EQUIPMENT_OF[id] === k);
      const allOn = ids.every((id) => !isDeselected(id));
      for (const id of ids) {
        if (allOn) state.off[id] = true;
        else delete state.off[id];
      }
      save();
      refreshAll();
      toast(
        `${EQUIPMENT[k][0]}: ${ids.length} ${ids.length === 1 ? 'Übung' : 'Übungen'} ${allOn ? 'abgewählt' : 'verfügbar'}`,
      );
    }
  });
}
