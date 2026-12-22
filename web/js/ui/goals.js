/* Karte "Deine Ziele" mit Formular. Der Start-Flow leiht sich dieselbe Karte. */
import { escapeHtml, formatDuration, parseMinutes } from '../lib/format.js';
import { $ } from '../lib/dom.js';
import { EXERCISES } from '../data/exercises.js';
import { SPORTS } from '../data/training.js';
import { newId, save, state } from '../state/store.js';
import { ui } from '../state/ui-state.js';
import { goalProgress } from '../model/goals.js';
import { refreshAll } from './refresh.js';
import { toast } from './feedback.js';
import { closePicker, openPicker, pickerButton } from './picker.js';
import { renderSuggestion } from './suggestion.js';

export function renderGoals() {
  const gs = state.goals || [];
  $('goals').innerHTML =
    `<div class="row between"><h2>Deine Ziele</h2>${ui.goalForm ? '' : '<button class="btn" type="button" data-gadd="1">+ Ziel</button>'}</div>
  <div style="margin-top:6px">${
    gs
      .map((g) => {
        const r = goalProgress(g);
        return `<div class="goal"><div class="row between" style="flex-wrap:nowrap"><b>${escapeHtml(r.t)}</b><span class="row" style="flex-wrap:nowrap;gap:4px"><span class="wv"><b class="num" style="font-size:20px">${r.val}</b> <small>${r.lab}</small></span><button class="x" type="button" data-gedit="${g.id}" aria-label="Ziel bearbeiten" style="border:0;background:none;width:40px;height:40px;font-size:17px;cursor:pointer;color:var(--mute)">✎</button><button class="x" type="button" data-gdel="${g.id}" aria-label="Ziel löschen" style="border:0;background:none;width:40px;height:40px;font-size:20px;cursor:pointer;color:var(--mute)">×</button></span></div>
    <div class="gbar" role="progressbar" aria-valuenow="${Math.round(r.p * 100)}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(r.t)}"><i style="width:${Math.max(2, r.p * 100)}%;${r.done ? 'background:var(--ok)' : ''}"></i></div>
    <p class="small mute">${Math.round(r.p * 100)} % · ${escapeHtml(r.sub)}</p></div>`;
      })
      .join('') ||
    (ui.goalForm
      ? ''
      : '<p class="small mute">Noch keine Ziele. Leg zum Beispiel „100 kg Bankdrücken“ oder „5 km unter 20 Minuten“ an.</p>')
  }</div>
  ${
    ui.goalForm
      ? `<div class="gform"><div class="seg" role="group" aria-label="Art des Ziels"><button type="button" data-gtype="kraft" aria-pressed="${ui.goalForm.type === 'kraft'}">Kraft</button><button type="button" data-gtype="lauf" aria-pressed="${ui.goalForm.type === 'lauf'}">Ausdauer</button></div>
    ${
      ui.goalForm.type === 'kraft'
        ? `<div class="fields"><div style="grid-column:1/-1"><span class="small mute">Übung</span>${pickerButton(`data-gpick="1" id="g-ex"`, ui.goalForm.ex || 'bank')}</div><label>Zielgewicht (kg, 1 Wdh.)<input id="g-kg" type="number" inputmode="decimal" step="2.5" min="1" placeholder="100" value="${ui.goalForm.kg ?? ''}"></label></div>`
        : `<div class="seg" role="group" aria-label="Sportart">${Object.keys(SPORTS)
            .map(
              (k) =>
                `<button type="button" data-gsport="${k}" aria-pressed="${(ui.goalForm.sport || 'lauf') === k}">${SPORTS[k].n}</button>`,
            )
            .join(
              '',
            )}</div><div class="fields"><label>Distanz (km)<input id="g-km" type="number" inputmode="decimal" step="0.1" min="0.1" placeholder="${{ lauf: 5, rad: 40, schwimm: 1 }[ui.goalForm.sport || 'lauf']}" value="${ui.goalForm.km ?? ''}"></label><label>Zielzeit (min:sek)<input id="g-time" inputmode="decimal" placeholder="${{ lauf: '20:00', rad: '1:20:00', schwimm: '25:00' }[ui.goalForm.sport || 'lauf']}" value="${ui.goalForm.min ? formatDuration(ui.goalForm.min) : ''}"></label></div>`
    }
    <div class="row"><button class="btn" type="button" data-gcancel="1">Abbrechen</button><button class="btn pri" type="button" data-gsave="1">${ui.goalForm.edit ? 'Änderung speichern' : 'Ziel speichern'}</button><span class="small" id="gErr" style="color:var(--over)"></span></div></div>`
      : ''
  }`;
}

/** Einmal beim Start aufrufen: hängt die Klick- und Eingabe-Handler an. */
export function initGoals() {
  $('goals').addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.gpick) {
      if ($('pickp')) {
        closePicker();
        return;
      }
      openPicker(
        t.parentNode,
        ui.goalForm.ex || 'bank',
        (id) => {
          const kg = $('g-kg') && $('g-kg').value;
          ui.goalForm.ex = id;
          renderGoals();
          if (kg) $('g-kg').value = kg;
        },
        (id) => !EXERCISES[id].cardio,
      );
      return;
    }
    if (t.dataset.gadd) {
      ui.goalForm = { type: 'kraft' };
      renderGoals();
      return;
    }
    if (t.dataset.gedit) {
      const g = state.goals.find((x) => x.id === t.dataset.gedit);
      if (!g) return;
      ui.goalForm = { ...g, edit: g.id, sport: g.sport || 'lauf' };
      renderGoals();
      return;
    }
    if (t.dataset.gtype) {
      ui.goalForm = { type: t.dataset.gtype, edit: ui.goalForm.edit };
      renderGoals();
      return;
    }
    if (t.dataset.gsport) {
      ui.goalForm.sport = t.dataset.gsport;
      ui.goalForm.km = null;
      ui.goalForm.min = null;
      renderGoals();
      return;
    }
    if (t.dataset.gcancel) {
      ui.goalForm = null;
      renderGoals();
      return;
    }
    if (t.dataset.gdel) {
      const i = state.goals.findIndex((g) => g.id === t.dataset.gdel);
      if (i < 0) return;
      const [g] = state.goals.splice(i, 1);
      save();
      renderGoals();
      renderSuggestion();
      toast('Ziel gelöscht', 'Rückgängig', () => {
        state.goals.splice(i, 0, g);
        save();
        renderGoals();
        renderSuggestion();
      });
      return;
    }
    if (t.dataset.gsave) {
      let g;
      if (ui.goalForm.type === 'kraft') {
        const kg = +String($('g-kg').value).replace(',', '.');
        if (!(kg > 0)) {
          $('gErr').textContent = 'Bitte ein Zielgewicht eingeben.';
          return;
        }
        g = { id: newId('g'), type: 'kraft', ex: ui.goalForm.ex || 'bank', kg };
      } else {
        const km = +String($('g-km').value).replace(',', '.');
        const mi = parseMinutes($('g-time').value);
        if (!(km > 0) || !(mi > 0)) {
          $('gErr').textContent = 'Bitte Distanz und Zeit eingeben, z. B. 5 und 20:00.';
          return;
        }
        g = { id: newId('g'), type: 'lauf', sport: ui.goalForm.sport || 'lauf', km, min: mi };
      }
      const ed = ui.goalForm.edit;
      const ix = ed ? state.goals.findIndex((x) => x.id === ed) : -1;
      if (ix >= 0) {
        g.id = ed;
        state.goals.splice(ix, 1, g);
      } else state.goals.push(g);
      ui.goalForm = null;
      save();
      refreshAll();
      toast(ix >= 0 ? 'Ziel geändert' : 'Ziel gespeichert');
    }
  });
}
