/* Einstieg der App: verbindet Zustand, Konto-Abgleich und Ansichten und zeichnet zum ersten Mal.
   Aufbau und Regeln stehen in der README unter "Aufbau der Web-App". */
import { EXERCISES } from './data/exercises.js';
import { learnFromHistory } from './model/recovery.js';
import { cloudStatus, startCloudSync } from './state/cloud.js';
import { load, save, saveLocal, state } from './state/store.js';
import { initBodyMap, preselectMuscle, renderBodyMap } from './ui/body-map.js';
import { initDictation } from './ui/dictation.js';
import { renderEnduranceCard } from './ui/endurance-card.js';
import { addDrafts, initEntry, restoreDraft } from './ui/entry.js';
import { initExamples, renderExamples } from './ui/examples.js';
import { initExercises, renderExercises } from './ui/exercises.js';
import { toast } from './ui/feedback.js';
import { initGoals, renderGoals } from './ui/goals.js';
import { initHistory, renderHistory } from './ui/history.js';
import { initNavigation, renderHeader, showCurrentView } from './ui/navigation.js';
import { initOnboarding } from './ui/onboarding.js';
import { initPicker } from './ui/picker.js';
import { initProfile, renderProfile } from './ui/profile.js';
import { setRefresh } from './ui/refresh.js';
import { initSuggestion, renderSuggestion } from './ui/suggestion.js';
import { renderSyncStatus } from './ui/sync-status.js';
import { initWeek, renderWeek } from './ui/week.js';

/** Zeichnet alle Bereiche neu. learnFromHistory muss vor allem laufen, was Erholung anzeigt. */
function renderAll() {
  renderHeader();
  renderExamples();
  learnFromHistory();
  renderExercises();
  renderGoals();
  renderEnduranceCard();
  renderBodyMap();
  renderSuggestion();
  renderWeek();
  renderHistory();
  renderProfile();
}

/** Schrift nicht blockierend nachladen: ohne Internet startet die App sofort mit der Systemschrift. */
function loadFont() {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&display=swap';
  document.head.append(link);
}

try {
  localStorage.removeItem('tagesform.skin'); // Rest einer früheren Design-Auswahl
} catch (e) {}
setTimeout(loadFont, 0);

setRefresh(renderAll);
startCloudSync({ onStatus: renderSyncStatus, notify: toast, onData: renderAll });

initBodyMap();
initPicker();
initEntry();
initExamples(addDrafts);
initDictation();
initSuggestion();
initWeek();
initHistory();
initProfile();
initNavigation();
initGoals();
initExercises();

if (!load()) {
  /* Erststart: ob = 0 heißt, der Start-Flow ist noch offen */
  state.goals = [];
  state.ob = 0;
}
saveLocal();

renderSyncStatus(cloudStatus);
learnFromHistory();
preselectMuscle();
showCurrentView();
renderAll();
restoreDraft();
setInterval(() => {
  if (!document.hidden) renderBodyMap();
}, 60e3);
initOnboarding();

/* tf-bridge.js (klassisches Skript) greift für Meldungen und den Datenimport hierüber auf die App zu */
window.TF_APP = { ST: state, EX: EXERCISES, save, renderAll, toast };
