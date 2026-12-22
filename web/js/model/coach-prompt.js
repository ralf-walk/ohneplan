/* Baut aus den Trainingsdaten die Anfrage an den KI-Coach. */
import { HOUR, formatDuration, formatNumber, formatTime } from '../lib/format.js';
import { MUSCLES, MUSCLE_GROUPS } from '../data/muscles.js';
import { EXERCISES, EXERCISE_LIST, TIMED } from '../data/exercises.js';
import { EXPERIENCE, FEEL_LABEL, INTENSITIES, SPORTS, TRAINING_FOCUS } from '../data/training.js';
import { state } from '../state/store.js';
import { bodyWeight, isCardio } from './entries.js';
import { isMissingInGym, isMuscleOff, isUnavailable } from './availability.js';
import { goalProgress } from './goals.js';
import { fatigue, hoursUntilFit, learnedFactor, learnedReason, systemicLoad } from './recovery.js';
import { lastEntryFor, weeklySets, weeklyTarget } from './weekly.js';
import { enduranceStats, formatByIntensity, relevantSports } from './endurance.js';

const describeEntry = (e) =>
  isCardio(e)
    ? `${EXERCISES[e.ex].n} ${e.km ? e.km.toLocaleString('de-DE') + ' km, ' : ''}${formatDuration(e.min)} min, ${(INTENSITIES[e.int] || INTENSITIES.locker).l}${e.max ? ', Maximalpuls' : ''}`
    : `${EXERCISES[e.ex].n} ${e.sets}x${e.reps}${TIMED.has(e.ex) ? ' Sekunden' : ''}${e.kg ? ' mit ' + formatNumber(e.kg) + ' kg' : ''}${e.rir != null ? ', ' + e.rir + ' Wiederholungen in Reserve (RIR)' : ''}`;

/** Trainingsdaten für den KI-Coach, ohne Name und E-Mail. */
function coachData(wish) {
  const now = Date.now();
  const p = state.profile;
  return {
    jetzt: new Date().toLocaleString('de-DE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    }),
    profil: {
      alter: p.age,
      geschlecht: { m: 'männlich', w: 'weiblich' }[p.sex] || 'keine Angabe',
      koerpergewicht_kg: bodyWeight() || 'nicht angegeben',
      erfahrung: (EXPERIENCE[p.exp] || EXPERIENCE.fort).l,
      ziel: (TRAINING_FOCUS[p.goal] || TRAINING_FOCUS.balance).l,
    },
    wunsch_heute: wish || 'keiner angegeben',
    ziele: (state.goals || []).map((g) => {
      const r = goalProgress(g);
      return { ziel: r.t, stand: r.val + ' (' + r.lab + ')', fortschritt_prozent: Math.round(r.p * 100) };
    }),
    ausdauer: relevantSports(now).map((sp) => {
      const x = enduranceStats(sp, now);
      return {
        sport: SPORTS[sp].n,
        verfuegbar: !isUnavailable(sp),
        einheiten_letzte_7_tage: x.n7,
        wochenziel_einheiten: x.goal ? x.tgt : 'kein Ziel',
        km_letzte_7_tage: Math.round(x.km7 * 10) / 10,
        minuten_letzte_7_tage: Math.round(x.min7),
        nach_art: formatByIntensity(x.by) || 'keine',
        tage_seit_letzter_einheit: x.last ? Math.floor(x.dLast) : 'nie',
        tage_seit_intensiver_einheit: x.lastHard ? Math.floor(x.dHard) : 'nie',
        lange_einheit_letzte_14_tage: x.lang14,
      };
    }),
    gesamtbelastung_kreislauf_nerven_prozent: Math.round(systemicLoad(now)),
    muskeln_abgewaehlt:
      Object.keys(MUSCLES)
        .filter(isMuscleOff)
        .map((m) => MUSCLES[m][0])
        .join(', ') || 'keine',
    muskeln: Object.keys(MUSCLES)
      .filter((m) => !isMuscleOff(m))
      .map((m) => {
        const l = lastEntryFor(m, 1);
        const [lo, hi] = weeklyTarget(m);
        const f = fatigue(m, now);
        return {
          muskel: MUSCLES[m][0],
          gruppe: MUSCLE_GROUPS[MUSCLES[m][2]],
          restbelastung_prozent: Math.round(f),
          wieder_fit_in_stunden: f < 15 ? 0 : hoursUntilFit(m, now),
          saetze_letzte_7_tage: Math.round(weeklySets(m, now) * 2) / 2,
          zielbereich_saetze: lo + '-' + hi,
          tage_seit_krafttraining: l ? Math.floor((now - l.t) / (24 * HOUR)) : 'nie',
          erholung_gelernt:
            learnedFactor[m] && Math.abs(learnedFactor[m] - 1) > 0.01
              ? `${Math.round((learnedFactor[m] - 1) * 100)} % (${learnedReason[m] || ''})`
              : 'normal',
        };
      }),
    verlauf_14_tage: [...state.entries]
      .filter((e) => e.t > now - 14 * 24 * HOUR && EXERCISES[e.ex])
      .sort((a, b) => a.t - b.t)
      .map(
        (e) =>
          `${new Date(e.t).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })} ${formatTime(e.t)}: ${describeEntry(e)}${e.feel !== 'normal' && e.rir == null ? ' (fühlte sich ' + FEEL_LABEL[e.feel].toLowerCase() + ' an)' : ''}`,
      ),
  };
}

export function buildPrompt(wish) {
  return `Du bist der Trainings-Coach der App „Ohne Plan“. Die App hat keinen festen Trainingsplan: Der Nutzer trainiert nach Körpergefühl und trägt erst danach ein, was er geschafft hat. Entscheide selbst, was als Nächstes am sinnvollsten ist, und begründe kurz.
Berücksichtige alles, was die Daten hergeben: Restbelastung und Erholung je Muskel, Gesamtbelastung von Kreislauf und Nervensystem, Ausdauereinheiten und ihre Intensität, Wochenbilanz gegenüber dem Zielbereich, wie lange Muskelgruppen nicht trainiert wurden, Ziele und ihren Fortschritt, Alter und Erfahrung, die aus dem Verlauf gelernte Erholung und den Wunsch für heute. Ein Ruhetag, Mobilität oder lockere Ausdauer sind gültige Vorschläge. Verfolge Kraft- und Ausdauerziele gemeinsam. Bei einem Ausdauerziel (Laufen, Radfahren oder Schwimmen) sind etwa 2 bis 3 Einheiten pro Woche sinnvoll, davon höchstens 1 bis 2 intensive (Intervalle oder Schwelle), der Rest Grundlagenausdauer, gelegentlich eine lange ruhige Einheit. Lege harte Ausdauer nicht direkt neben schweres Beintraining (beim Schwimmen entsprechend Rücken und Schultern). Eine Ausdauereinheit kann der ganze Vorschlag sein oder zu Kraftübungen dazukommen. Gib sie als Übung "Laufen", "Radfahren" oder "Schwimmen" an: bei "saetze" 1, bei "wdh" Dauer und Art, z. B. "45 Minuten Intervall", "40 Minuten locker", "50 Minuten Schwelle" oder "70 Minuten lang", bei "gewicht" den Ablauf mit Tempo, z. B. "6 × 800 m in 4:00 /km". Leite Gewichte aus dem Verlauf ab; RIR (Wiederholungen in Reserve) zeigt, wie nah am Limit ein Satz war, und hilft dir dabei. Gib bei Kraftübungen gern eine Ziel-RIR an, z. B. \"8-10, 2 RIR\". Die Belastungswerte sind Schätzungen eines einfachen Modells.
Muskeln unter "muskeln_abgewaehlt" hat der Nutzer bewusst abgewählt (zum Beispiel wegen einer Verletzung): Schlage dafür nichts vor, auch keinen Ersatz, und erwähne sie höchstens kurz. Wähle Übungen nur aus dieser Liste der im Studio verfügbaren Übungen und schreibe die Namen exakt so: ${EXERCISE_LIST.filter(
    (x) => !isUnavailable(x[0]),
  )
    .map((x) => x[1])
    .join(', ')}.${
    EXERCISE_LIST.some((x) => isMissingInGym(x[0]))
      ? ` Nicht verfügbar sind: ${EXERCISE_LIST.filter((x) => isMissingInGym(x[0]))
          .map((x) => x[1])
          .join(
            ', ',
          )}. Schlage diese nie vor, sondern nimm eine verfügbare Übung, die dieselben Muskeln trifft, und sag im Feld "warum" kurz, wofür sie Ersatz ist.`
      : ''
  }
Antworte nur mit JSON in genau diesem Format, ohne weiteren Text:
{"fokus":"Titel, höchstens 4 Wörter","begruendung":"2 bis 3 kurze Sätze in Du-Form","uebungen":[{"name":"Übungsname aus der Liste","saetze":3,"wdh":"6-8 oder 30 min","gewicht":"z. B. ca. 80 kg, Körpergewicht oder locker","warum":"ein kurzer Satz"}],"meiden":["Muskel oder Übung"],"tipp":"ein kurzer Satz"}
Gib 2 bis 5 Übungen an. Bei Plank-Übungen ist "wdh" die Haltedauer in Sekunden, z. B. "45 s", bei Übungen ohne Gewicht lass "gewicht" leer. Sprache: Deutsch.

Daten:
${JSON.stringify(coachData(wish))}`;
}
