/* Bereich Profil. */
import { escapeHtml } from '../lib/format.js';
import { $ } from '../lib/dom.js';
import { MUSCLES } from '../data/muscles.js';
import { EXPERIENCE, TRAINING_FOCUS } from '../data/training.js';
import { save, state } from '../state/store.js';
import { ui } from '../state/ui-state.js';
import { learnedFactor, learnedReason } from '../model/recovery.js';
import { refreshAll } from './refresh.js';
import { toast } from './feedback.js';

export function renderProfile() {
  const p = state.profile;
  $('age').value = p.age;
  $('bw').value = p.bw || '';
  $('sex').innerHTML = [
    ['', 'Keine Angabe'],
    ['m', 'Männlich'],
    ['w', 'Weiblich'],
  ]
    .map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${(p.sex || '') === k}">${l}</button>`)
    .join('');
  $('exp').innerHTML = Object.entries(EXPERIENCE)
    .map(([k, v]) => `<button type="button" data-v="${k}" aria-pressed="${p.exp === k}">${v.l}</button>`)
    .join('');
  $('goal').innerHTML = Object.entries(TRAINING_FOCUS)
    .map(([k, v]) => `<button type="button" data-v="${k}" aria-pressed="${p.goal === k}">${v.l}</button>`)
    .join('');
  $('adjs').innerHTML =
    '<p class="small mute">Noch nichts gelernt. Wenn ein Training trotz Pause schwer fällt (wenig Reps in Reserve) oder trotz Restbelastung leicht, passt die App die Erholungszeit des Muskels an.</p>';
  const au = Object.entries(learnedFactor).filter(([, v]) => Math.abs(v - 1) > 0.02);
  if (au.length) {
    $('adjs').innerHTML = au
      .map(
        ([m, v]) =>
          `<div class="adj"><span>${MUSCLES[m][0]}: ${v > 1 ? '+' : ''}${Math.round((v - 1) * 100)} % Erholungszeit<br><small class="mute">gelernt: ${escapeHtml(learnedReason[m] || '')}</small></span></div>`,
      )
      .join('');
  }
}

let wipeArmed = 0;

/** Einmal beim Start aufrufen: hängt die Klick- und Eingabe-Handler an. */
export function initProfile() {
  $('bw').addEventListener('change', (e) => {
    const v = +String(e.target.value).replace(',', '.');
    if (!e.target.value) {
      delete state.profile.bw;
      save();
      refreshAll();
    } else if (v >= 30 && v <= 250) {
      state.profile.bw = Math.round(v * 2) / 2;
      save();
      refreshAll();
    }
  });
  $('age').addEventListener('change', (e) => {
    const v = Math.round(+e.target.value);
    if (v >= 14 && v <= 90) {
      state.profile.age = v;
      save();
      refreshAll();
    }
  });
  for (const k of ['sex', 'exp', 'goal']) {
    $(k).addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      state.profile[k] = b.dataset.v;
      save();
      refreshAll();
    });
  }
  $('adjs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-reset]');
    if (!b) return;
    delete state.adj[b.dataset.reset];
    save();
    refreshAll();
  });
  $('wipe').addEventListener('click', (e) => {
    if (!wipeArmed) {
      wipeArmed = 1;
      e.target.textContent = 'Wirklich alles löschen?';
      setTimeout(() => {
        wipeArmed = 0;
        e.target.textContent = 'Alles löschen';
      }, 4000);
      return;
    }
    const old = JSON.stringify(state);
    state.entries = [];
    state.adj = {};
    state.demo = false;
    save();
    ui.selectedMuscle = null;
    wipeArmed = 0;
    e.target.textContent = 'Alles löschen';
    refreshAll();
    toast('Alle Einträge gelöscht', 'Rückgängig', () => {
      Object.assign(state, JSON.parse(old));
      save();
      refreshAll();
    });
  });
}
