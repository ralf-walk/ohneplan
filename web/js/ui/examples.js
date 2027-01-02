/* Vorschläge unter der Eingabe aus dem eigenen Verlauf ("Wie zuletzt?"). */
import { HOUR, dayKey, escapeHtml, formatDuration, normalize } from '../lib/format.js';
import { $ } from '../lib/dom.js';
import { MUSCLES } from '../data/muscles.js';
import { EXERCISES, EXERCISE_LIST, TIMED, weightMode } from '../data/exercises.js';
import { INTENSITIES, feelFromRir } from '../data/training.js';
import { save, state } from '../state/store.js';
import { ui } from '../state/ui-state.js';
import { isUnavailable } from '../model/availability.js';
import { toast } from './feedback.js';

/* Beispiele aus dem eigenen Verlauf: häufigste Übungen der letzten 30 Tage, Werte der letzten Einheit, Spannen kompakt */
const SEARCH_TEXT = {};

for (const [id, n, mu, al] of EXERCISE_LIST) {
  SEARCH_TEXT[id] = normalize(
    n +
      ' ' +
      al.replace(/\|/g, ' ') +
      ' ' +
      Object.entries(mu)
        .filter(([m, v]) => v >= 0.5 && MUSCLES[m])
        .map(([m]) => MUSCLES[m][0])
        .join(' '),
  );
}

const STOP_WORDS = new Set(
  'saetze satz saetzen wdh wiederholungen wiederholung kg kilo kilogramm bei mit und dann rir reserve reps sekunden sek min minuten km mal x'.split(
    ' ',
  ),
);

/** Suchwörter aus der Eingabe ohne Füllwörter, null wenn keine übrig sind. */
function searchWords(q) {
  if (!q) return null;
  const t = normalize(q)
    .replace(/[^a-z ]/g, ' ')
    .split(' ')
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return t.length ? t : null;
}

/** Bis zu 5 Übungen aus dem Verlauf, bei Eingabe nach Treffern sortiert. */
function recentExercises(q) {
  const now = Date.now();
  const days = {};
  const last = {};
  const hs = state.profile.hs || {};
  for (const e of state.entries) {
    if (!EXERCISES[e.ex]) continue;
    if (!last[e.ex] || e.t > last[e.ex]) last[e.ex] = e.t;
    if (e.t < now - 60 * 24 * HOUR) continue;
    const d = dayKey(e.t);
    (days[e.ex] = days[e.ex] || new Set()).add(d);
  }
  let ids = Object.keys(last)
    .filter((id) => !isUnavailable(id) && !(hs[id] && hs[id] >= last[id]))
    .sort((a, b) => last[b] - last[a])
    .slice(0, 30)
    .sort((a, b) => ((days[b] || {}).size || 0) - ((days[a] || {}).size || 0) || last[b] - last[a]);
  const tk = searchWords(q);
  if (tk) {
    const sc = (id) => {
      const hay = SEARCH_TEXT[id] || '';
      return tk.filter((t) => hay.includes(t)).length;
    };
    ids = ids.filter((id) => sc(id) > 0).sort((a, b) => sc(b) - sc(a));
  }
  ids = ids.slice(0, 5);
  return ids.map((id) => ({ id, ...summarizeLastSession(id) }));
}

/** Sätze der letzten Einheit als Entwürfe: eine Zeile, wenn alle gleich waren, sonst eine Zeile je Satz. */
function draftsFromSets(id, sets) {
  const drafts = sets.map((e) => ({
    ex: id,
    sets: 1,
    reps: e.reps || null,
    kg: e.kg ?? null,
    ...(e.rir != null ? { rir: e.rir } : {}),
    feel: feelFromRir(e.rir) || 'normal',
    feelW: 'normal',
    guess: [],
  }));
  const [first] = drafts;
  const same = drafts.every((d) => d.reps === first.reps && (d.kg || 0) === (first.kg || 0) && d.rir === first.rir);
  return same ? [{ ...first, sets: drafts.length }] : drafts;
}

/** Letzte Einheit einer Übung: t = Anzeigetext, dazu bei Kraft items = fertige Entwürfe, bei Ausdauer f = Text für das Eingabefeld. */
function summarizeLastSession(id) {
  const last = {};
  for (const e of state.entries) if (e.ex === id && (!last[id] || e.t > last[id])) last[id] = e.t;
  const rg = (a, b, f = (x) => x) => (a === b ? f(a) : `${f(a)}–${f(b)}`);
  const dn = (x) => x.toLocaleString('de-DE', { maximumFractionDigits: 1 });
  const dot = (x) => String(Math.round(x * 10) / 10);
  {
    const x = EXERCISES[id];
    const dk = dayKey(last[id]);
    const es = state.entries.filter((e) => e.ex === id && dayKey(e.t) === dk).sort((a, b) => a.t - b.t);
    const e0 = es[es.length - 1];
    if (x.cardio) {
      const t = `${x.n}${e0.km ? ' ' + dn(e0.km) + ' km' : ''} in ${formatDuration(e0.min)} · ${(INTENSITIES[e0.int] || INTENSITIES.locker).l}`;
      const f = `${x.n}${e0.km ? ' ' + dot(e0.km) + ' km' : ''} in ${formatDuration(e0.min)}${e0.int === 'intervall' ? ' Intervall' : e0.int === 'tempo' ? ' Schwelle' : e0.int === 'lang' ? ' lang' : ' locker'}`;
      return { t, f };
    }
    const S = [];
    for (const e of es) for (let i = 0; i < Math.max(1, e.sets || 1); i++) S.push(e);
    const items = draftsFromSets(id, S);
    const n = S.length;
    const rs = S.map((e) => e.reps || 0);
    const ks = S.map((e) => +e.kg || 0);
    const r0 = Math.min(...rs);
    const r1 = Math.max(...rs);
    const k0 = Math.min(...ks);
    const k1 = Math.max(...ks);
    const km = weightMode(id);
    if (TIMED.has(id)) return { t: `${x.n} ${n} × ${rg(r0, r1)} s`, items };
    const kgT =
      km === 'none' || k1 === 0
        ? ''
        : km === 'bw'
          ? k0 === 0
            ? ` + bis ${dn(k1)} kg`
            : ` + ${rg(k0, k1, dn)} kg`
          : ` bei ${rg(k0, k1, dn)} kg`;
    const t = `${x.n} ${n} ${n === 1 ? 'Satz' : 'Sätze'}, ${rg(r0, r1)} Wdh.${kgT}`;
    return { t, items };
  }
}

export function renderExamples() {
  const qv = $('q').value;
  const fl = !!searchWords(qv);
  const my = recentExercises(qv);
  $('examples').innerHTML =
    fl && !my.length
      ? '<p class="small mute" style="flex-basis:100%;margin:0">Nichts Passendes in deinem Verlauf.</p>'
      : my.length
        ? '<div class="row between" style="flex-basis:100%;gap:2px 10px"><span class="small mute" style="flex:1;min-width:12em">' +
          (fl
            ? 'Aus deinem Verlauf, passend zur Eingabe:'
            : 'Wie zuletzt? Antippen übernimmt die Werte deiner letzten Einheit.') +
          '</span><button type="button" class="linkbtn" data-hsall="1">Verlauf leeren</button></div>' +
          my
            .map(
              (x) =>
                `<span class="xchip"><button class="chip" type="button" data-fill="${x.id}">${escapeHtml(x.t)}</button><button type="button" class="xdel" data-hs="${x.id}" aria-label="${escapeHtml(EXERCISES[x.id].n)} aus den Vorschlägen entfernen">×</button></span>`,
            )
            .join('')
        : '';
}

/** Einmal beim Start aufrufen: hängt die Klick-Handler an. addDrafts übernimmt fertige Entwürfe in die Vorschau. */
export function initExamples(addDrafts) {
  $('examples').addEventListener('click', (e) => {
    const h = e.target.closest('[data-hs],[data-hsall]');
    if (h) {
      const now = Date.now();
      const hs = (state.profile.hs = state.profile.hs || {});
      const ids = h.dataset.hs ? [h.dataset.hs] : recentExercises($('q').value).map((x) => x.id);
      const old = JSON.stringify(hs);
      for (const id of ids) hs[id] = now;
      save();
      renderExamples();
      toast(ids.length > 1 ? 'Verlauf geleert' : `${EXERCISES[ids[0]].n} entfernt`, 'Rückgängig', () => {
        state.profile.hs = JSON.parse(old);
        save();
        renderExamples();
      });
      return;
    }
    const b = e.target.closest('.chip');
    if (!b) return;
    for (const i of ui.draftItems) i.kept = 1;
    const { items, f } = summarizeLastSession(b.dataset.fill);
    if (items) {
      addDrafts(items);
      return;
    }
    $('q').value = f;
    $('f').requestSubmit();
  });
}
