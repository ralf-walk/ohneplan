/* Kopfzeile und Wechsel zwischen den Bereichen über den Hash in der Adresse. */
import { $ } from '../lib/dom.js';
import { state } from '../state/store.js';

export function showCurrentView() {
  const v = ['heute', 'fortschritt', 'verlauf', 'uebungen', 'profil'].includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : 'heute';
  for (const s of document.querySelectorAll('.view')) s.classList.toggle('on', s.id === 'v-' + v);
  for (const a of $('nav').children) {
    (a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + v),
      a.getAttribute('href') === '#' + v && a.setAttribute('aria-current', 'page'));
  }
}

export function renderHeader() {
  $('today').textContent =
    new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) +
    (state.demo ? ' · mit Beispieldaten' : '');
}

/** Einmal beim Start aufrufen: hängt die Klick- und Eingabe-Handler an. */
export function initNavigation() {
  window.addEventListener('hashchange', () => {
    showCurrentView();
    window.scrollTo(0, 0);
  });
}
