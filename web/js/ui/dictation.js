/* Spracheingabe: nativ in der Android-App, sonst über die Spracherkennung des Browsers. */
import { $ } from '../lib/dom.js';
import { hint } from './feedback.js';
import { parseInput } from './entry.js';

let nativeDictation = null;
let listening = false;
let textBefore = '';
let recognition = null;

function renderMic() {
  $('mic').classList.toggle('on', listening);
  $('mic').setAttribute('aria-label', listening ? 'Spracheingabe beenden' : 'Spracheingabe starten');
  if (listening) {
    hint(
      'Ich höre zu … sag zum Beispiel: „Bankdrücken, drei Sätze, fünf Wiederholungen, 75 Kilo“. Tippe nochmal zum Beenden.',
    );
  }
}

function connectNative(d) {
  if (!d || nativeDictation) return;
  nativeDictation = d;
  d.onPartial(({ text }) => {
    $('q').value = (textBefore + ' ' + text).trim();
  });
  d.onFinal(({ text }) => {
    textBefore = (textBefore + ' ' + text).trim();
    $('q').value = textBefore;
    parseInput();
  });
  d.onState(({ state }) => {
    const was = listening;
    listening = state === 'listening';
    renderMic();
    if (was && !listening) {
      hint('Fertig. Prüf die Karte unten und speichere.');
      parseInput();
    }
  });
}

let attempts = 0;

/** Einmal beim Start aufrufen: hängt die Klick- und Eingabe-Handler an. */
export function initDictation() {
  (function getDict() {
    if (window.claude && window.claude.use) {
      window.claude.use('dictation').then(connectNative, () => {});
    } else if (attempts++ < 20) setTimeout(getDict, 300);
  })();
  $('mic').addEventListener('click', () => {
    if (nativeDictation) {
      if (listening) {
        nativeDictation.stop().catch(() => {});
        return;
      }
      textBefore = $('q').value.trim();
      const p = nativeDictation.start();
      listening = true;
      renderMic();
      Promise.resolve(p).catch((err) => {
        listening = false;
        renderMic();
        hint(
          String(err && (err.code || err.message || err)).includes('not_granted')
            ? 'Mikrofon nicht freigegeben. Tipp einfach ein, das Erkennen funktioniert genauso.'
            : 'Spracheingabe gerade nicht möglich. Tipp einfach ein.',
        );
      });
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      hint('Spracheingabe gibt es in diesem Browser nicht. Tipp den Satz einfach ein, die Erkennung ist dieselbe.');
      return;
    }
    if (listening && recognition) {
      recognition.stop();
      return;
    }
    try {
      recognition = new SR();
      recognition.lang = 'de-DE';
      recognition.interimResults = true;
      recognition.continuous = true;
      textBefore = $('q').value.trim();
      recognition.onresult = (ev) => {
        let t = '';
        for (const r of ev.results) t += r[0].transcript + ' ';
        $('q').value = (textBefore + ' ' + t).trim();
      };
      recognition.onerror = () => {
        hint('Spracheingabe nicht möglich (Mikrofon gesperrt). Tipp einfach ein.');
      };
      recognition.onend = () => {
        listening = false;
        renderMic();
        parseInput();
      };
      recognition.start();
      listening = true;
      renderMic();
    } catch (e) {
      hint('Spracheingabe nicht möglich. Tipp einfach ein.');
    }
  });
}
