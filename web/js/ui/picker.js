/* Übungsauswahl mit Icons und Suche. */
import { escapeHtml, normalize } from '../lib/format.js';
import { $ } from '../lib/dom.js';
import { EXERCISES, EXERCISE_GROUPS, EXERCISE_IDS_BY_NAME, EXERCISE_LIST, exerciseGroup } from '../data/exercises.js';
import { isUnavailable, mainMusclesText } from '../model/availability.js';
import { exerciseIcon } from './icons.js';

/* hübsche Übungsauswahl mit Icons und Suche */
let onPicked = null;

/** Öffnet die Übungsauswahl unter anchor und ruft onPick(id) auf. */
export function openPicker(anchor, cur, onPick, filter) {
  closePicker();
  const ids = EXERCISE_IDS_BY_NAME.filter((id) => !filter || filter(id));
  const el = document.createElement('div');
  el.className = 'pickp';
  el.id = 'pickp';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Übung wählen');
  el.innerHTML = `<input class="pq" aria-label="Übung suchen" placeholder="Übung suchen …"><div class="pl">${Object.keys(
    EXERCISE_GROUPS,
  )
    .map((g) => {
      const l = ids.filter((id) => exerciseGroup(id) === g).sort((a, b) => isUnavailable(a) - isUnavailable(b));
      return l.length
        ? `<p class="pg">${EXERCISE_GROUPS[g][0]}</p>` +
            l
              .map(
                (id) =>
                  `<button type="button" class="po${isUnavailable(id) ? ' off' : ''}" data-id="${id}" data-s="${escapeHtml(normalize(EXERCISES[id].n + ' ' + EXERCISE_LIST.find((x) => x[0] === id)[3]))}" aria-pressed="${id === cur}">${exerciseIcon(id)}<span><b>${EXERCISES[id].n}</b><small>${mainMusclesText(id)}${isUnavailable(id) ? ' · im Studio abgewählt' : ''}</small></span></button>`,
              )
              .join('')
        : '';
    })
    .join('')}</div>`;
  anchor.insertAdjacentElement('afterend', el);
  onPicked = onPick;
  const q = el.querySelector('.pq');
  q.addEventListener('input', () => {
    const k = normalize(q.value).trim();
    for (const b of el.querySelectorAll('.po')) b.style.display = !k || b.dataset.s.includes(k) ? '' : 'none';
    for (const h of el.querySelectorAll('.pg')) {
      let n = h.nextElementSibling;
      let vis = false;
      while (n && n.classList.contains('po')) {
        if (n.style.display !== 'none') vis = true;
        n = n.nextElementSibling;
      }
      h.style.display = vis ? '' : 'none';
    }
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('.po');
    if (!b) return;
    e.stopPropagation();
    const cb = onPicked;
    closePicker();
    cb && cb(b.dataset.id);
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closePicker();
      anchor.focus();
    }
  });
  if (!matchMedia('(pointer:coarse)').matches) q.focus();
  el.scrollIntoView({ block: 'nearest' });
}

export function closePicker() {
  const p = $('pickp');
  if (p) p.remove();
  onPicked = null;
}

export const pickerButton = (attr, id) =>
  `<button type="button" class="pick" ${attr} aria-haspopup="dialog">${id ? exerciseIcon(id) + `<span>${EXERCISES[id].n}</span>` : '<span class="ico" style="--gc:var(--mute)">?</span><span>Übung wählen …</span>'}<span class="chev">▾</span></button>`;

/** Einmal beim Start aufrufen: hängt die Klick- und Eingabe-Handler an. */
export function initPicker() {
  document.addEventListener('click', (e) => {
    if ($('pickp') && !e.target.closest('#pickp') && !e.target.closest('[data-pick],[data-gpick]')) closePicker();
  });
}
