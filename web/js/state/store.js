/* Dauerhafter App-Zustand und lokale Speicherung. Der Schlüssel tagesform.v1 darf nicht geändert werden, sonst verlieren Nutzer ihre Daten. */

export const STORAGE_KEY = 'tagesform.v1';

/** Alles, was gespeichert wird. entries: { id, t: Zeitpunkt in ms, ex: Übungs-id, sets, reps, kg, feel, rir } oder bei Ausdauer { id, t, ex, km, min, int, max, feel }. */
export const state = { profile: { age: 38, exp: 'fort', goal: 'balance' }, entries: [], adj: {}, goals: [], off: {} };

export function saveLocal() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {}
}

let afterSave = () => {};

/** Meldet an, was nach jedem Speichern passieren soll (Abgleich mit dem Konto). */
export function onSave(fn) {
  afterSave = fn;
}

/** Nach jeder Änderung an state aufrufen: speichert lokal und stößt den Abgleich mit dem Konto an. */
export function save() {
  saveLocal();
  afterSave();
}

/** Lädt den gespeicherten Zustand. false = noch nichts gespeichert, also Erststart. */
export function load() {
  try {
    const r = localStorage.getItem(STORAGE_KEY);
    if (r) {
      const d = JSON.parse(r);
      if (d && Array.isArray(d.entries)) {
        Object.assign(state, d);
        if (!Array.isArray(state.goals)) state.goals = defaultGoals();
        if (!state.off || typeof state.off !== 'object') state.off = {};
        removeDemoData();
        return true;
      }
    }
  } catch (e) {}
  return false;
}

let nextId = Date.now();

/** Neue eindeutige id mit Präfix, z. B. "e" für Einträge und "g" für Ziele. */
export const newId = (p) => p + nextId++;

/* Beispieldaten entfernen: Einträge mit d-IDs stammen aus der Demo */
export function removeDemoData() {
  state.entries = state.entries.filter((e) => !String(e.id).startsWith('d'));
  if (state.demo) {
    state.demo = false;
    state.adj = {};
  }
}

const defaultGoals = () => [
  { id: newId('g'), type: 'kraft', ex: 'bank', kg: 100 },
  { id: newId('g'), type: 'lauf', km: 5, min: 20 },
];
