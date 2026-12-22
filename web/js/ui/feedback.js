/* Rückmeldungen an den Nutzer: Meldung am unteren Rand und Hinweiszeile unter der Eingabe. */
import { $ } from '../lib/dom.js';

/** Hinweiszeile unter dem Eingabefeld. */
export const hint = (t) => {
  $('hint').textContent = t;
};

let toastTimer;

/** Meldung am unteren Rand, optional mit Knopf (z. B. "Rückgängig"). */
export function toast(msg, act, fn) {
  $('tMsg').textContent = msg;
  const b = $('tAct');
  b.style.display = act ? '' : 'none';
  b.textContent = act || '';
  b.onclick = () => {
    fn && fn();
    $('toast').classList.remove('on');
  };
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 6000);
}
