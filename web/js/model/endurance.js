/* Ausdauer: Bilanz der letzten 7 Tage und regelbasierter Plan für die nächste Einheit. */
import { DAY, formatDuration, formatPace } from '../lib/format.js';
import { MUSCLES } from '../data/muscles.js';
import { INTENSITIES, SPORTS } from '../data/training.js';
import { state } from '../state/store.js';
import { isUnavailable } from './availability.js';
import { fatigue, systemicLoad } from './recovery.js';

const isHard = (e) => e.int === 'intervall' || e.int === 'tempo' || e.max;

const enduranceGoal = (sp) => (state.goals || []).filter((g) => g.type === 'lauf' && (g.sport || 'lauf') === sp).pop();

/** Sportarten mit Ziel oder mit Einheiten in den letzten 4 Wochen. */
export function relevantSports(now) {
  const s = new Set((state.goals || []).filter((g) => g.type === 'lauf').map((g) => g.sport || 'lauf'));
  for (const e of state.entries) if (SPORTS[e.ex] && e.t > now - 28 * DAY) s.add(e.ex);
  return Object.keys(SPORTS).filter((k) => s.has(k));
}

export function enduranceStats(sp, now) {
  const es = state.entries.filter((e) => e.ex === sp && e.t <= now).sort((a, b) => b.t - a.t);
  const w = es.filter((e) => e.t > now - 7 * DAY);
  const by = {};
  for (const e of w) {
    const k = INTENSITIES[e.int] ? e.int : 'locker';
    by[k] = (by[k] || 0) + 1;
  }
  const hard = es.find(isHard);
  const goal = enduranceGoal(sp);
  return {
    sp,
    goal,
    n7: w.length,
    km7: w.reduce((a, e) => a + (e.km || 0), 0),
    min7: w.reduce((a, e) => a + (e.min || 0), 0),
    by,
    hard7: w.filter(isHard).length,
    last: es[0],
    lastHard: hard,
    dLast: es[0] ? (now - es[0].t) / DAY : 99,
    dHard: hard ? (now - hard.t) / DAY : 99,
    lang14: es.some((e) => e.int === 'lang' && e.t > now - 14 * DAY),
    tgt: goal ? SPORTS[sp].t : 1,
  };
}

export const formatByIntensity = (by) =>
  Object.keys(INTENSITIES)
    .filter((k) => by[k])
    .map((k) => `${by[k]} × ${INTENSITIES[k].l}`)
    .join(', ');

/** Nächste Ausdauereinheit: need = Dringlichkeit, type = Art, r = Begründung, items = konkrete Vorschläge. */
export function planEndurance(sp, now) {
  const s = enduranceStats(sp, now);
  const ms =
    sp === 'schwimm'
      ? ['lat', 'schulter_v', 'schulter_s']
      : Object.keys(MUSCLES).filter((m) => MUSCLES[m][2] === 'beine');
  const mf = Math.max(0, ...ms.map((m) => fatigue(m, now)));
  const sys = systemicLoad(now);
  let need = Math.max(0, s.tgt - s.n7) / s.tgt + (Math.min(s.dLast, 7) / 7) * 0.8;
  if (!s.goal) need *= 0.5;
  const tired = mf > 55 || sys > 55;
  if (tired) need *= 0.1;
  if (isUnavailable(sp)) need = 0;
  let type;
  let r;
  if (s.dLast >= 7) {
    type = 'locker';
    r =
      s.dLast >= 99 ? 'Ein ruhiger Einstieg zeigt dir, wo du stehst.' : 'Nach der Pause erst ruhig wieder reinkommen.';
  } else if (s.goal && s.dHard >= 3 && mf < 35 && sys < 40 && s.hard7 < 2) {
    type = s.lastHard && s.lastHard.int === 'intervall' ? 'tempo' : 'intervall';
    r =
      type === 'intervall'
        ? `Du bist erholt und ${s.lastHard ? 'die letzte harte Einheit liegt lange genug zurück' : 'hattest zuletzt keine harte Einheit'}. Intervalle bringen dich am schnellsten an dein Zieltempo.`
        : 'Letztes Mal waren es Intervalle, diesmal ein Schwellenreiz für die Tempohärte.';
  } else if (!s.lang14 && s.n7 >= 1 && sys < 45 && mf < 45) {
    type = 'lang';
    r = 'Eine lange, ruhige Einheit fehlt seit zwei Wochen. Sie baut die Grundlage für alles Schnellere.';
  } else {
    type = 'locker';
    r =
      s.hard7 >= 2
        ? 'In den letzten 7 Tagen gab es schon genug harte Einheiten, also heute locker.'
        : s.dHard < 3
          ? 'Die letzte harte Einheit ist noch frisch, heute nur locker.'
          : mf >= 35
            ? 'Die beteiligten Muskeln sind noch etwas belastet, also ruhig bleiben.'
            : 'Ruhige Kilometer machen den Großteil des Trainings aus.';
  }
  if (tired) {
    r = 'Die beteiligten Muskeln oder dein Kreislauf sind noch stark belastet. Wenn überhaupt, dann nur ganz locker.';
  }
  const g = s.goal;
  const gp = g ? g.min / g.km : null;
  let cp = null;
  for (const e of state.entries) {
    if (e.ex === sp && e.km > 0 && e.min > 0 && e.int !== 'intervall' && (!cp || e.t > cp.t)) cp = e;
  }
  const base = gp || (cp ? cp.min / cp.km : null);
  const pt = (f) => (base ? formatPace(sp, base * f) : '');
  const eF = { lauf: 1.22, rad: 1.25, schwimm: 1.15 }[sp];
  const tF = { lauf: 1.05, rad: 1.08, schwimm: 1.04 }[sp];
  const um = (f) => (base ? ` um ${pt(f)}` : '');
  const D = g ? g.km : 5;
  const km = (x) => x.toLocaleString('de-DE', { maximumFractionDigits: 1 });
  const RI =
    D <= 3
      ? [8, 400, 90, 40]
      : D <= 6
        ? [6, 800, 120, 45]
        : D <= 12
          ? [5, 1000 + Math.round((((D - 6) / 6) * 1000) / 500) * 500, 120, 55]
          : D <= 25
            ? [4, 3000, 180, 70]
            : [3, 5000, 240, 85];
  const RT = D <= 6 ? [2, 12, 50] : D <= 12 ? [3, 10, 60] : D <= 25 ? [3, 15, 75] : [2, 25, 85];
  const RL = D <= 6 ? 60 : D <= 12 ? 75 : D <= 25 ? 100 : 140;
  const RE = D <= 12 ? 40 : 50;
  const rep = RI[1] >= 1000 ? km(RI[1] / 1000) + ' km' : RI[1] + ' m';
  const repT = gp ? formatDuration((gp * RI[1]) / 1000) : '';
  const P = {
    lauf: {
      intervall: [
        'Intervalllauf',
        `15 min einlaufen, ${RI[0]} × ${rep}${gp ? ` in ${pt(1)} (dein Zieltempo, also je ${repT} min)` : ' zügig'}, je ${RI[2] / 60 >= 1 ? formatDuration(RI[2] / 60) + ' min' : RI[2] + ' s'} Trabpause, 10 min auslaufen`,
        `Laufen ${RI[3]} Minuten Intervall`,
      ],
      tempo: [
        'Schwellenlauf',
        `10 min einlaufen, ${RT[0]} × ${RT[1]} min${um(tF)}, 3 min locker dazwischen, 10 min auslaufen`,
        `Laufen ${RT[2]} Minuten Schwelle`,
      ],
      locker: [
        'Grundlagenlauf',
        `${RE} min ruhig${um(eF)}, du kannst dich dabei unterhalten`,
        `Laufen ${RE} Minuten locker`,
      ],
      lang: [
        'Langer Lauf',
        `${RL} min gleichmäßig ruhig${um(eF * 1.03)}${g ? ` als Grundlage für deine ${km(D)} km` : ''}`,
        `Laufen ${RL} Minuten lang`,
      ],
    },
    rad: {
      intervall: [
        'Rad-Intervalle',
        `15 min einrollen, 5 × 4 min hart, je 3 min locker, 10 min ausrollen`,
        'Radfahren 60 Minuten Intervall',
      ],
      tempo: [
        'Rad an der Schwelle',
        `2 × 15 min zügig${um(tF)}, dazwischen 5 min locker`,
        'Radfahren 75 Minuten Schwelle',
      ],
      locker: ['Lockere Radeinheit', `75 min ruhig${um(eF)}, gleichmäßig treten`, 'Radfahren 75 Minuten locker'],
      lang: ['Lange Radtour', `2 bis 3 Stunden ruhig${um(eF * 1.05)}`, 'Radfahren 150 Minuten lang'],
    },
    schwimm: {
      intervall: [
        'Schwimm-Intervalle',
        `${D > 1.5 ? '8 × 200 m' : '10 × 100 m'} zügig${gp ? ` (${pt(0.97)})` : ''}, je 20 s Pause, davor und danach locker einschwimmen`,
        'Schwimmen 45 Minuten Intervall',
      ],
      tempo: [
        'Schwimmen an der Schwelle',
        `4 × 300 m gleichmäßig zügig${um(tF)}, je 30 s Pause`,
        'Schwimmen 45 Minuten Schwelle',
      ],
      locker: [
        'Lockeres Schwimmen',
        `40 min ruhig${um(eF)}, auf saubere Technik achten`,
        'Schwimmen 40 Minuten locker',
      ],
      lang: ['Lange Schwimmeinheit', `60 min am Stück ruhig${um(eF * 1.03)}`, 'Schwimmen 60 Minuten lang'],
    },
  }[sp];
  const items = [{ n: P[type][0], d: P[type][1], f: P[type][2], main: 1 }];
  if (type !== 'locker') items.push({ n: 'Lieber locker: ' + P.locker[0], d: P.locker[1], f: P.locker[2] });
  else {
    items.push({
      n: 'Wenig Zeit: kurz und locker',
      d: `25 min ruhig${um(eF)}`,
      f: P.locker[2].replace(/\d+ Minuten/, '25 Minuten'),
    });
  }
  return { sp, s, need, type, r, items, tired };
}
