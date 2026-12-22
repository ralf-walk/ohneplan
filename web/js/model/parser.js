/* Versteht gesprochene oder getippte Trainings, z. B. "Bankdrücken 3 mal 5 mit 75 Kilo". */
import { normalize } from '../lib/format.js';
import { EXERCISES, EXERCISE_LIST, TIMED } from '../data/exercises.js';
import { feelFromRir } from '../data/training.js';

const ALIASES = EXERCISE_LIST.flatMap(([id, , , al]) =>
  al.split('|').map((a) => ({ a: normalize(a).trim(), id })),
).sort((x, y) => y.a.length - x.a.length);

const NUMBER_WORDS = {
  ein: 1,
  eins: 1,
  eine: 1,
  einen: 1,
  zwei: 2,
  drei: 3,
  vier: 4,
  fuenf: 5,
  sechs: 6,
  sieben: 7,
  acht: 8,
  neun: 9,
  zehn: 10,
  elf: 11,
  zwoelf: 12,
  dreizehn: 13,
  vierzehn: 14,
  fuenfzehn: 15,
  sechzehn: 16,
  achtzehn: 18,
  zwanzig: 20,
  dreissig: 30,
  vierzig: 40,
  fuenfzig: 50,
  sechzig: 60,
  siebzig: 70,
  achtzig: 80,
  neunzig: 90,
  hundert: 100,
};

/** Alle Übungsnamen im Text mit Position. Längere Namen gewinnen gegen kürzere. */
function findExercises(c) {
  const hits = [];
  for (const { a, id } of ALIASES) {
    let i = c.indexOf(a);
    while (i >= 0) {
      const end = i + a.length;
      if (!/[a-z]/.test(c[i - 1] || ' ') && !hits.some((h) => i < h.end && end > h.pos)) {
        hits.push({ pos: i, end, id, a });
      }
      i = c.indexOf(a, i + 1);
    }
  }
  const iw = (h) => /^(intervall|tempo|sprints|hiit|schwellen|grundlagen|langer lauf|long)/.test(h.a);
  const card = hits.filter((h) => EXERCISES[h.id].cardio);
  const out = card.length > 1 ? hits.filter((h) => !(iw(h) && card.some((o) => o !== h && !iw(o)))) : hits;
  return out
    .filter((h, k, arr) => !(EXERCISES[h.id].cardio && arr.some((o, j) => j < k && o.id === h.id)))
    .sort((x, y) => x.pos - y.pos);
}

/** Distanz, Zeit und Intensität aus einem Textstück. guess nennt angenommene Werte. */
function parseCardio(seg, id) {
  const e = { ex: id, km: null, min: null, int: 'locker', max: false, feel: 'normal', guess: [] };
  let s = ' ' + seg + ' ';
  let m;
  if ((m = s.match(/(\d+)\s*(?:x|×|mal)\s*(\d+)\s*(?:m|meter)\b/))) {
    e.km = (+m[1] * +m[2]) / 1000;
    s = s.replace(m[0], ' ');
  } else if ((m = s.match(/(\d+(?:\.\d+)?)\s*(?:km|kilometer)\b/))) {
    e.km = +m[1];
    s = s.replace(m[0], ' ');
  } else if ((m = s.match(/(\d+)\s*(?:m|meter)\b/))) {
    e.km = +m[1] / 1000;
    s = s.replace(m[0], ' ');
  }
  if ((m = s.match(/(\d+):(\d{2})(?::(\d{2}))?/))) {
    e.min = m[3] ? +m[1] * 60 + +m[2] + +m[3] / 60 : +m[1] + +m[2] / 60;
    s = s.replace(m[0], ' ');
  } else {
    let mi = 0;
    let f = 0;
    if ((m = s.match(/(\d+(?:\.\d+)?)\s*(?:std|stunden|stunde|h)\b/))) {
      mi += +m[1] * 60;
      f = 1;
      s = s.replace(m[0], ' ');
    }
    if ((m = s.match(/(\d+(?:\.\d+)?)\s*(?:min|minuten|minute)\b/))) {
      mi += +m[1];
      f = 1;
      s = s.replace(m[0], ' ');
    }
    if ((m = s.match(/(\d+)\s*(?:sek|sekunden|s)\b/))) {
      mi += +m[1] / 60;
      f = 1;
      s = s.replace(m[0], ' ');
    }
    if (f) e.min = mi;
  }
  if (e.min == null) {
    const r = s.match(/\d+(?:\.\d+)?/);
    if (r) e.min = +r[0];
  }
  if (/intervall|sprint|hiit/.test(s)) e.int = 'intervall';
  else if (/tempo|zuegig|schnell|wettkampf|schwelle/.test(s)) e.int = 'tempo';
  else if (
    /lang(?:er|en|e)? ?(?:lauf|runde|tour|einheit)|long ?run|\blang\b|lange strecke/.test(s) ||
    (id === 'lauf' && e.km >= 15) ||
    (id === 'rad' && e.km >= 80)
  ) {
    e.int = 'lang';
  }
  if (
    /maximalpuls|max(?:imal)? ?puls|maxpuls|vollgas|am anschlag|puls am limit|all out|hoher puls|hohem puls/.test(s)
  ) {
    e.max = true;
  }
  if (/\b(schwer|hart|anstrengend|zaeh|muehsam|platt|kaempf)/.test(s)) e.feel = 'schwer';
  else if (/\b(leicht|easy|einfach)\b/.test(s)) e.feel = 'leicht';
  if (e.min == null) {
    e.min = e.km ? e.km * 6 : 30;
    e.guess.push('min');
  }
  return e;
}

/** Sätze, Wiederholungen, Gewicht und RIR aus einem Textstück. guess nennt angenommene Werte. */
function parseStrength(seg, id) {
  if (id && EXERCISES[id].cardio) return parseCardio(seg, id);
  const e = { ex: id, sets: null, reps: null, kg: null, feel: 'normal', guess: [] };
  let s = ' ' + seg + ' ';
  let m;
  const cut = (x) => {
    s = s.replace(x, ' ');
  };
  if (TIMED.has(id)) {
    s = s
      .replace(/(\d+):(\d{2})/g, (x, a, b) => ` ${+a * 60 + +b} sek `)
      .replace(/(\d+(?:\.\d+)?)\s*(?:min|minuten|minute)\b/g, (x, a) => ` ${Math.round(+a * 60)} sek `)
      .replace(/(\d+)\s*(?:sek|sekunden|sekunde|s)\b/g, ' $1 wdh ');
  }
  if (
    (m = s.match(
      /\b(?:rir|rer)\s*(\d+)\b|\b(\d+)\s*(?:rir|rer)\b|\b(\d+)\s*(?:(?:wiederholungen|wiederholung|wdh|reps|rep)\s*)?(?:in (?:der )?reserve|auf reserve|im tank|uebrig|in der hinterhand)\b|\b(\d+)\s*(?:(?:wiederholungen|wiederholung|wdh|reps|rep)\s*)?(?:haetten|waeren|haette|waere) (?:noch )?(?:gegangen|drin)\b|\b(?:haetten|waeren|haette|waere) noch (\d+)\s*(?:(?:wiederholungen|wiederholung|wdh|reps|rep)\s*)?(?:gegangen|drin)\b/,
    ))
  ) {
    e.rir = Math.min(10, +(m[1] || m[2] || m[3] || m[4] || m[5]));
    cut(m[0]);
  } else if (
    (m = s.match(
      /\b(?:bis zum muskelversagen|bis zum versagen|bis versagen|zum versagen|ans versagen|failure|nichts mehr im tank|keine (?:wiederholung|wdh|rep|reps) mehr (?:drin|gegangen|im tank))\b/,
    ))
  ) {
    e.rir = 0;
    cut(m[0]);
  }
  if ((m = s.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilogramm|kilo)\b/))) {
    e.kg = +m[1];
    cut(m[0]);
  }
  if ((m = s.match(/(\d+)\s*(?:x|×|mal)\s*(\d+)(?!\s*(?:\.\d)?\s*(?:kg|kilo))/))) {
    e.sets = +m[1];
    e.reps = +m[2];
    cut(m[0]);
  }
  if (e.sets == null && (m = s.match(/(\d+)\s*(?:saetzen|saetze|satz|sets|serien|durchgaenge|runden)\b/))) {
    e.sets = +m[1];
    cut(m[0]);
  }
  if (e.reps == null && (m = s.match(/(\d+)\s*(?:wiederholungen|wiederholung|wdh|wh|reps|rep|mal)\b/))) {
    e.reps = +m[1];
    cut(m[0]);
  }
  if (e.kg == null && (m = s.match(/(?:\bmit|\bbei|@|\bzu|\bauf) ?(\d+(?:\.\d+)?)\b/))) {
    e.kg = +m[1];
    cut(m[0]);
  }
  for (const n of (s.match(/\d+(?:\.\d+)?/g) || []).map(Number)) {
    if (e.kg == null && (n > 30 || n % 1)) e.kg = n;
    else if (e.reps == null) e.reps = n;
    else if (e.sets == null) e.sets = n;
    else if (e.kg == null) e.kg = n;
  }
  if (/\b(schwer|hart|anstrengend|zaeh|muehsam|am limit|platt|kaempf)/.test(s)) e.feel = 'schwer';
  else if (/\b(leicht|locker|easy|einfach)\b/.test(s)) e.feel = 'leicht';
  e.feelW = e.feel;
  if (e.rir != null) e.feel = feelFromRir(e.rir);
  if (e.sets == null && /\d+\s*(?:wdh|wiederholungen|wiederholung|reps|rep)?\s*(?:bei|@|à)\s*\d/.test(seg)) e.sets = 1;
  if (e.sets == null) {
    e.sets = TIMED.has(id) ? 1 : 3;
    e.guess.push('sets');
  }
  if (e.reps == null) {
    e.reps = TIMED.has(id) ? 60 : 8;
    e.guess.push('reps');
  }
  if (e.kg == null) {
    if (id && EXERCISES[id].bw) e.kg = 0;
    else e.guess.push('kg');
  }
  return e;
}

/* Mehrere Sätze mit eigenen Wdh./Gewichten: "1 satz 13 wdh bei 60, 2s 11 bei 65, 3s 9 bei 65" */
function parseMultipleSets(seg, id) {
  if (id && EXERCISES[id].cardio) return null;
  const IDX =
    /(?:^|\s)(?:(?:im|beim|der|den|die)\s+)?(?:satz\s*\d+|\d+\s*(?:\.\s*|ter\s+|er\s+)?(?:satz|s)\b|\d+\s*\.(?!\d)|(?:erste|zweite|dritte|vierte|fuenfte|sechste|siebte)[nrs]?\s*satz)\s*:?/;
  const RK =
    /(?:(\d+)\s*(?:x|×|mal)\s*)?(\d+)\s*(?:wdh|wiederholungen|wiederholung|reps|rep|wh)?\s*(?:bei|mit|a|à|@|zu|auf|je)\s*(\d+(?:\.\d+)?)\s*(?:kg|kilo|kilogramm)?(?![\d.])/;
  const KR =
    /(\d+(?:\.\d+)?)\s*(?:kg|kilo|kilogramm)\s*(?:x|×|mal|fuer|a|à)?\s*(\d+)\s*(?:wdh|wiederholungen|wiederholung|reps|rep|mal)\b/;
  const whole = parseStrength(seg, id);
  const sets = [];
  for (const raw of seg.split(/,|;|\bund\b|\.(?!\d)/)) {
    const pc = ' ' + raw.replace(IDX, ' ') + ' ';
    let m = pc.match(RK);
    let r;
    if (m) r = { sets: m[1] ? +m[1] : 1, reps: +m[2], kg: +m[3] };
    else if ((m = pc.match(KR))) r = { sets: 1, reps: +m[2], kg: +m[1] };
    else continue;
    const b = parseStrength(raw, id);
    sets.push({
      ...whole,
      ...r,
      rir: b.rir != null ? b.rir : whole.rir,
      feel: b.rir != null || b.feelW !== 'normal' ? b.feel : whole.feel,
      guess: [],
    });
  }
  return sets.length >= 2 ? sets : null;
}

const parseSegment = (seg, id) => parseMultipleSets(seg, id) || [parseStrength(seg, id)];

/** Zerlegt den ganzen Text in einzelne Übungen und liefert je Übung (oder Satz) einen Entwurf. */
export function parseTraining(text) {
  let s = ' ' + normalize(text) + ' ';
  s = s
    .replace(/(\d+) ?(?:komma|,) ?(\d+)(?= ?(?:kg|kilo))/g, '$1.$2')
    .replace(/(\d+),(\d)/g, '$1.$2')
    .replace(/(\d+) komma (\d+)/g, '$1.$2');
  s = s.replace(
    /\b(ein|zwei|drei|vier|fuenf|sechs|sieben|acht|neun)und(zwanzig|dreissig|vierzig|fuenfzig|sechzig|siebzig|achtzig|neunzig)\b/g,
    (x, a, b) => NUMBER_WORDS[a] + NUMBER_WORDS[b],
  );
  s = s.replace(/\b[a-z]+\b/g, (w) => (w in NUMBER_WORDS ? String(NUMBER_WORDS[w]) : w));
  const out = [];
  for (const c of s.split(/\n|;|\bund dann\b|\bdanach\b|\bdann\b|\bausserdem\b|\bund noch\b/)) {
    const hits = findExercises(c);
    if (!hits.length) {
      if (/\d/.test(c)) out.push(...parseSegment(c, null));
      continue;
    }
    let start = 0;
    hits.forEach((h, i) => {
      let end = c.length;
      if (i < hits.length - 1) {
        const btw = c.slice(h.end, hits[i + 1].pos);
        const k = Math.max(btw.lastIndexOf(','), btw.lastIndexOf(' und '), btw.lastIndexOf('. '));
        end = k >= 0 ? h.end + k : hits[i + 1].pos;
      }
      out.push(...parseSegment(c.slice(start, end), h.id));
      start = end;
    });
  }
  return out;
}

/** Übungs-id zu einem Namen, z. B. aus der Antwort des KI-Coachs. */
export function exerciseIdByName(n) {
  const k = normalize(n).trim();
  for (const id in EXERCISES) if (normalize(EXERCISES[id].n).trim() === k) return id;
  const h = findExercises(' ' + k + ' ');
  return h.length ? h[0].id : null;
}
