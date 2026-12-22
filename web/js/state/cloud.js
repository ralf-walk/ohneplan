/* Abgleich mit dem Konto in Firestore: users/<uid> für Einstellungen, users/<uid>/entries/<id> je Eintrag. Kennt die Oberfläche nur über hooks. */
import { EXERCISES } from '../data/exercises.js';
import { onSave, removeDemoData, saveLocal, state } from './store.js';

/* von main.js gesetzt: Status anzeigen, Meldung zeigen, nach neuen Daten neu zeichnen */
const hooks = { onStatus() {}, notify() {}, onData() {} };

let cloud = null;
let userId = null;

export let cloudStatus = 'local';

let savedSettings = null;
let syncedIds = new Set();
let slowTimer = null;
let pendingWrites = 0;
let writeQueue = Promise.resolve();
let merged = false;
let settingsSnap = null;
let entriesSnap = null;
let lastSignature = '';

const settingsBody = () => ({
  profile: state.profile,
  goals: state.goals,
  adj: state.adj,
  off: state.off || {},
  demo: !!state.demo,
  v2: !!state.v2,
});

const entryBody = (e) => {
  const o = {};
  for (const k of ['t', 'ex', 'sets', 'reps', 'kg', 'feel', 'km', 'min', 'int', 'max', 'rir']) {
    if (e[k] !== undefined && e[k] !== null) o[k] = e[k];
  }
  return o;
};

const settingsRef = () => cloud.doc(`users/${userId}`);

const entriesRef = () => settingsRef().collection('entries');

function onCloudError(err) {
  const c = err && err.code;
  if (c === 'quota_exceeded') hooks.notify('Der Speicher im Konto ist voll. Lösch alte Einträge.');
  cloudStatus = c === 'unavailable' || c === 'resource_exhausted' ? 'err' : merged ? 'err' : 'local';
  hooks.onStatus(cloudStatus);
}

async function initCloud() {
  let n = 0;
  while (!(window.claude && window.claude.use) && n++ < 20) await new Promise((r) => setTimeout(r, 300));
  if (!(window.claude && window.claude.use)) {
    hooks.onStatus(cloudStatus);
    return;
  }
  let db = null;
  let user = null;
  try {
    [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
  } catch (e) {}
  const id = user ? await user.id().catch(() => null) : null;
  if (!db || !id) {
    hooks.onStatus(cloudStatus);
    return;
  }
  cloud = db;
  userId = id;
  cloudStatus = 'sync';
  hooks.onStatus(cloudStatus);
  slowTimer = setTimeout(() => {
    if (!merged) {
      cloudStatus = 'slow';
      hooks.onStatus(cloudStatus);
    }
  }, 10000);
  try {
    settingsRef().onSnapshot((x) => {
      settingsSnap = x;
      onSnapshots();
    }, onCloudError);
    entriesRef().onSnapshot((x) => {
      entriesSnap = x;
      onSnapshots();
    }, onCloudError);
  } catch (e) {
    onCloudError(e);
  }
}

/** Verarbeitet neue Daten aus dem Konto. Beim ersten Mal werden lokale und Konto-Daten zusammengeführt. */
function onSnapshots() {
  if (!settingsSnap || !entriesSnap || pendingWrites) return;
  if (!merged) {
    if (settingsSnap.metadata.fromCache || entriesSnap.metadata.fromCache) {
      return;
    } /* erst die bestätigte Antwort zählt */
    merged = true;
    clearTimeout(slowTimer);
    const empty = !settingsSnap.exists && entriesSnap.empty;
    const cloudIds = new Set(entriesSnap.docs.map((d) => d.id));
    const known = new Set(state.known || []);
    if (empty) {
      syncedIds = new Set();
      savedSettings = null;
    } else {
      /* lokal neu (nie im Konto gesehen) bleibt und wird hochgeladen; Beispieldaten nicht in ein volles Konto mischen */
      const extra = state.entries.filter(
        (e) => !cloudIds.has(e.id) && !known.has(e.id) && !String(e.id).startsWith('d'),
      );
      applyCloud();
      state.entries.push(...extra);
      removeDemoData();
    }
    cloudStatus = 'ok';
    hooks.onStatus(cloudStatus);
    saveLocal();
    push();
    hooks.onData();
    hooks.notify(empty ? 'Deine Daten werden jetzt in deinem Konto gespeichert' : 'Mit deinem Konto abgeglichen');
    return;
  }
  const sig = JSON.stringify([entriesSnap.docs.map((d) => d.id), settingsSnap.exists ? settingsSnap.data() : null]);
  if (sig === lastSignature) return;
  applyCloud();
  saveLocal();
  hooks.onData();
}

function applyCloud() {
  state.entries = entriesSnap.docs
    .map((d) => ({ id: d.id, ...JSON.parse(JSON.stringify(d.data() || {})) }))
    .filter((e) => EXERCISES[e.ex] && typeof e.t === 'number');
  syncedIds = new Set(entriesSnap.docs.map((d) => d.id));
  if (settingsSnap.exists) {
    const d = JSON.parse(JSON.stringify(settingsSnap.data() || {}));
    if (d.profile) state.profile = d.profile;
    state.goals = Array.isArray(d.goals) ? d.goals : [];
    state.adj = d.adj || {};
    state.off = d.off || {};
    state.demo = !!d.demo;
    state.v2 = !!d.v2;
    savedSettings = JSON.stringify(settingsBody());
  }
  state.known = [...syncedIds];
  lastSignature = JSON.stringify([entriesSnap.docs.map((d) => d.id), settingsSnap.exists ? settingsSnap.data() : null]);
}

/** Schreibt Unterschiede zwischen lokalem Stand und Konto, streng nacheinander. */
function push() {
  if (!cloud || !merged || cloudStatus === 'local') return;
  pendingWrites++;
  writeQueue = writeQueue
    .then(async () => {
      const js = JSON.stringify(settingsBody());
      if (js !== savedSettings) {
        await settingsRef().set(JSON.parse(js));
        savedSettings = js;
      }
      const now = new Set(state.entries.map((e) => e.id));
      for (const e of [...state.entries]) {
        if (!syncedIds.has(e.id)) {
          await entriesRef().doc(e.id).set(entryBody(e));
          syncedIds.add(e.id);
        }
      }
      for (const id of [...syncedIds]) {
        if (!now.has(id)) {
          await entriesRef().doc(id).delete();
          syncedIds.delete(id);
        }
      }
      state.known = [...syncedIds];
      saveLocal();
      if (cloudStatus !== 'ok') {
        cloudStatus = 'ok';
        hooks.onStatus(cloudStatus);
      }
    })
    .catch(onCloudError)
    .finally(() => {
      pendingWrites--;
      if (!pendingWrites) {
        lastSignature = '';
        onSnapshots();
      }
    });
}

/** Startet den Abgleich und schreibt ab jetzt jede gespeicherte Änderung ins Konto. */
export function startCloudSync(h) {
  Object.assign(hooks, h);
  onSave(push);
  initCloud();
  addEventListener('tf-signin', () => {
    if (!cloud) initCloud();
  });
}
