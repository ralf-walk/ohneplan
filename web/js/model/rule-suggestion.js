/* Einfacher Vorschlag ohne KI: erholte Muskeln mit langer Pause oder zu wenig Sätzen zuerst.
   Liefert nur Daten und Texte, die Anzeige steht in ui/suggestion.js. */
import { DAY, formatDay, formatNumber } from '../lib/format.js';
import { MUSCLES, MUSCLE_GROUPS } from '../data/muscles.js';
import { EXERCISES, EXERCISE_LIST } from '../data/exercises.js';
import { SPORTS } from '../data/training.js';
import { state } from '../state/store.js';
import { isMuscleOff, isUnavailable } from './availability.js';
import { planEndurance, relevantSports } from './endurance.js';
import { fatigue, recentHardCardio } from './recovery.js';
import { lastEntryFor, weeklySets, weeklyTarget } from './weekly.js';

const NEVER = 99; // Tage seit dem letzten Training, wenn es noch keins gab
const MAX_EXERCISES = 4;

/* Je Muskel: Belastung, Sätze in 7 Tagen, unteres Ziel, Tage Pause und daraus der Bedarf (need) */
function muscleNeeds(now, hardCardio) {
  const needs = {};
  for (const m in MUSCLES) {
    const load = fatigue(m, now);
    const sets = weeklySets(m, now);
    const [min] = weeklyTarget(m);
    const last = lastEntryFor(m, 1);
    const days = last ? (now - last.t) / DAY : NEVER;
    let need = 0;
    if (load <= 55 && !isMuscleOff(m)) {
      const missing = Math.max(0, (min - sets) / min);
      const pause = (Math.min(days, 10) / 10) * 0.6;
      const legsTired = hardCardio && MUSCLES[m][2] === 'beine' ? 0.15 : 1;
      need = (1 - load / 100) * (missing + pause + 0.05) * legsTired;
    }
    needs[m] = { load, sets, min, days, need };
  }
  return needs;
}

/* Muskelgruppen nach Bedarf, abgewählte Muskeln zählen nicht mit */
function rankGroups(needs) {
  return Object.keys(MUSCLE_GROUPS)
    .map((id) => {
      const muscles = Object.keys(MUSCLES).filter((m) => MUSCLES[m][2] === id && !isMuscleOff(m));
      return { id, muscles, score: muscles.reduce((sum, m) => sum + needs[m].need, 0) / muscles.length };
    })
    .filter((g) => g.muscles.length)
    .sort((a, b) => b.score - a.score);
}

/* Bis zu 4 Übungen für die Gruppe: möglichst verschiedene Hauptmuskeln, Übungen mit Kraftziel bevorzugt */
function pickExercises(groupId, needs, goalByExercise) {
  const candidates = EXERCISE_LIST.map((row) => EXERCISES[row[0]])
    .filter((x) => {
      const shares = Object.entries(x.mu);
      return (
        !isUnavailable(x.id) &&
        shares.some(([m, share]) => share === 1 && MUSCLES[m][2] === groupId) &&
        shares.every(([m, share]) => share < 0.5 || needs[m].load < 60)
      );
    })
    .map((x) => {
      const shares = Object.entries(x.mu);
      const benefit = shares.reduce((sum, [m, share]) => sum + share * needs[m].need, 0);
      return {
        id: x.id,
        score: benefit + (goalByExercise[x.id] ? 0.25 : 0),
        mainMuscle: shares.find(([, share]) => share === 1)[0],
      };
    })
    .sort((a, b) => b.score - a.score);

  const picked = [];
  const usedMuscles = new Set();
  for (const c of candidates) {
    if (picked.length < MAX_EXERCISES && !usedMuscles.has(c.mainMuscle)) {
      picked.push(c);
      usedMuscles.add(c.mainMuscle);
    }
  }
  for (const c of candidates) {
    if (picked.length < MAX_EXERCISES && !picked.includes(c)) picked.push(c);
  }
  return picked;
}

function exerciseReason({ id, mainMuscle }, needs, goal) {
  const { load, sets, min, days } = needs[mainMuscle];
  const reasons = [];
  if (days >= 4) reasons.push(days >= NEVER ? 'noch nie trainiert' : `${Math.floor(days)} Tage Pause`);
  if (sets < min) reasons.push(`${formatNumber(sets)} von ${min} Sätzen in 7 Tagen`);
  if (load < 15 && !reasons.length) reasons.push('voll erholt');
  else if (load >= 15) reasons.push(`noch ${Math.round(load)} % belastet`);
  const goalText = goal ? ` · dein Ziel: ${formatNumber(goal.kg)} kg` : '';
  return `${MUSCLES[mainMuscle][0]}: ${reasons.join(', ')}${goalText}`;
}

function groupReason(group, needs, hardCardioText, sports) {
  const name = MUSCLE_GROUPS[group.id];
  const pause = Math.min(...group.muscles.map((m) => needs[m].days));
  const below = group.muscles.filter((m) => needs[m].sets < needs[m].min).length;
  const tired = Object.keys(MUSCLES)
    .filter((m) => needs[m].load >= 45)
    .map((m) => MUSCLES[m][0]);

  let text = `${name} ist gut erholt`;
  if (pause >= 4) {
    text = `${name} hatte ${pause >= NEVER ? 'bisher keine Einheit' : Math.floor(pause) + ' Tage Pause'}`;
  }
  if (below) text += ` und ${below === 1 ? 'ein Muskel liegt' : below + ' Muskeln liegen'} unter dem 7-Tage-Ziel`;
  text += '.';
  if (tired.length) text += ` Noch belastet: ${tired.slice(0, 3).join(', ')}.`;
  if (hardCardioText && group.id !== 'beine') text = `${hardCardioText} ${text}`;

  const due = sports.find((p) => !isUnavailable(p.sp) && p.need > 0.6 && !p.tired);
  if (due) {
    const sport = SPORTS[due.sp].n;
    text += ` Auch dran: ${sport} (${due.s.n7} von ${due.s.tgt} in 7 Tagen), tippe unten auf „${sport}“.`;
  }
  return text;
}

/**
 * Vorschlag für heute. forced = vom Nutzer gewählte Gruppe ('push', 'sp:lauf' …) oder null.
 * Ergebnis: groups und sports für die Auswahl, dazu entweder endurance (Ausdauerplan),
 * strength ({ group, reason, legWarning, exercises }) oder keins von beiden, wenn alles abgewählt ist.
 */
export function suggestByRules(forced) {
  const now = Date.now();
  const hardCardio = recentHardCardio(now);
  const needs = muscleNeeds(now, hardCardio);
  const groups = rankGroups(needs);
  const sports = relevantSports(now)
    .map((sp) => planEndurance(sp, now))
    .sort((a, b) => b.need - a.need);
  const result = { groups, sports, endurance: null, strength: null };

  const forcedSport = forced && forced.startsWith('sp:') ? sports.find((p) => 'sp:' + p.sp === forced) : null;
  const best = sports[0];
  const sportIsDue =
    best && !isUnavailable(best.sp) && (!groups.length || (!forced && best.need > groups[0].score * 0.7));
  if (forcedSport || sportIsDue) {
    result.endurance = forcedSport || best;
    return result;
  }

  const group = groups.find((g) => g.id === forced) || groups[0];
  if (!group) return result;

  const goalByExercise = {};
  for (const g of state.goals || []) if (g.type === 'kraft') goalByExercise[g.ex] = g;
  let hardCardioText = '';
  if (hardCardio) {
    const kind = hardCardio.int === 'intervall' ? 'Intervalltraining' : 'harter Lauf';
    const pulse = hardCardio.max ? ' mit Maximalpuls' : '';
    hardCardioText = `${formatDay(hardCardio.t)} ${kind}${pulse}: Beine heute nicht auf Maximalkraft.`;
  }
  result.strength = {
    group: group.id,
    reason: groupReason(group, needs, hardCardioText, sports),
    legWarning:
      hardCardio && group.id === 'beine'
        ? `${hardCardioText} Wenn Beine, dann leicht, mit Reserven oder als Technik.`
        : '',
    exercises: pickExercises(group.id, needs, goalByExercise).map((c) => ({
      id: c.id,
      reason: exerciseReason(c, needs, goalByExercise[c.id]),
    })),
  };
  return result;
}
