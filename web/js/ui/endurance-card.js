/* Karte "Ausdauer" im Bereich Fortschritt. */
import { formatDay } from '../lib/format.js';
import { $ } from '../lib/dom.js';
import { SPORTS } from '../data/training.js';
import { enduranceStats, formatByIntensity, relevantSports } from '../model/endurance.js';

export function renderEnduranceCard() {
  const now = Date.now();
  const rel = relevantSports(now);
  $('endc').innerHTML =
    `<h2>Ausdauer · letzte 7 Tage</h2>` +
    (rel.length
      ? rel
          .map((sp) => {
            const s = enduranceStats(sp, now);
            const p = Math.min(1, s.n7 / s.tgt);
            return `<div class="goal"><div class="row between" style="flex-wrap:nowrap"><b>${SPORTS[sp].n}</b><span class="wv"><b class="num" style="font-size:20px">${s.n7}</b> <small>von ${s.tgt} ${s.goal ? 'Einheiten (bei Ziel)' : 'Einheit'}</small></span></div>
    <div class="gbar" role="progressbar" aria-valuenow="${Math.round(p * 100)}" aria-valuemin="0" aria-valuemax="100" aria-label="${SPORTS[sp].n} letzte 7 Tage"><i style="width:${Math.max(2, p * 100)}%;${p >= 1 ? 'background:var(--ok)' : ''}"></i></div>
    <p class="small mute">${s.n7 ? `${s.km7 ? s.km7.toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' km · ' : ''}${Math.round(s.min7)} min · ${formatByIntensity(s.by)}` : 'In den letzten 7 Tagen noch nichts.'}${s.lastHard ? ` · Letzte intensive Einheit: ${formatDay(s.lastHard.t)}` : ''}</p></div>`;
          })
          .join('') +
        `<p class="note">Gezählt werden immer die letzten 7 Tage, nicht die Kalenderwoche. Mit Ziel plant die App ${SPORTS.lauf.t} Läufe oder ${SPORTS.rad.t} Rad- bzw. Schwimmeinheiten pro Woche, davon höchstens eine bis zwei intensive.</p>`
      : '<p class="small mute" style="margin-top:6px">Noch keine Läufe, Radeinheiten oder Schwimmeinheiten. Trag eine ein oder leg ein Ausdauerziel an, dann taucht sie hier und in den Empfehlungen auf.</p>');
}
