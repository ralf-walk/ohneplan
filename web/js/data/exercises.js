/* Stammdaten: Übungen, ihre Muskeln, Namen zum Erkennen und Geräte. Neue Übungen kommen in EXERCISE_LIST und EQUIPMENT_OF. */
import { MUSCLES } from './muscles.js';

/** [id, Name, { Muskel: Anteil 0 bis 1 }, Namen zum Erkennen (mit | getrennt), Körpergewicht?, Ausdauer?]. Die id steckt in gespeicherten Einträgen und darf sich nie ändern. */
export const EXERCISE_LIST = [
  [
    'bank',
    'Bankdrücken',
    { brust: 1, schulter_v: 0.5, trizeps: 0.5 },
    'bankdrücken|bankdrucken|bankdruck|bench press|bench|flachbank|bank',
  ],
  [
    'khbank',
    'Kurzhantel-Bankdrücken',
    { brust: 1, schulter_v: 0.5, trizeps: 0.4 },
    'kurzhantel bankdrücken|kurzhantelbankdrücken|kh bankdrücken|kurzhantel bank',
  ],
  [
    'schraeg',
    'Schrägbankdrücken',
    { brust: 1, schulter_v: 0.7, trizeps: 0.4 },
    'schrägbankdrücken|schrägbank|schraegbank|kurzhantel schrägbank|kurzhantel schrägbankdrücken|incline',
  ],
  [
    'liege',
    'Liegestütze',
    { brust: 1, trizeps: 0.5, schulter_v: 0.4, bauch: 0.2 },
    'liegestütze|liegestützen|liegestütz|push ups|pushups|push-ups',
    1,
  ],
  ['dips', 'Dips', { trizeps: 1, brust: 0.7, schulter_v: 0.4 }, 'dips|dip', 1],
  ['fly', 'Butterfly', { brust: 1, schulter_v: 0.3 }, 'butterfly|fliegende|flys|cable fly|kabel fly|kabelzug fly'],
  [
    'ohp',
    'Schulterdrücken',
    { schulter_v: 1, schulter_s: 0.5, trizeps: 0.5, trapez: 0.2 },
    'schulterdrücken|military press|overhead press|nackendrücken|überkopfdrücken',
  ],
  ['seit', 'Seitheben', { schulter_s: 1, trapez: 0.3 }, 'seitheben|seitliches heben|lateral raises|lateral raise'],
  ['face', 'Face Pulls', { schulter_h: 1, trapez: 0.5, bizeps: 0.2 }, 'face pulls|face pull|facepulls|facepull'],
  ['revfly', 'Reverse Butterfly', { schulter_h: 1, trapez: 0.4 }, 'reverse butterfly|reverse fly|reverse flys'],
  [
    'klimm',
    'Klimmzüge',
    { lat: 1, bizeps: 0.6, schulter_h: 0.3, unterarme: 0.3 },
    'klimmzüge|klimmzug|klimmzügen|pull ups|pullups|klimmzuege',
    1,
  ],
  [
    'latz',
    'Latziehen',
    { lat: 1, bizeps: 0.5, schulter_h: 0.3 },
    'latziehen|lat ziehen|latzug|lat pulldown|latzugmaschine',
  ],
  [
    'rudern',
    'Langhantelrudern',
    { lat: 0.8, trapez: 0.7, schulter_h: 0.5, bizeps: 0.4, unterer_ruecken: 0.4 },
    'langhantelrudern|langhantel rudern|vorgebeugtes rudern|rudern',
  ],
  [
    'kabelr',
    'Kabelrudern',
    { lat: 0.8, trapez: 0.6, schulter_h: 0.4, bizeps: 0.4 },
    'kabelrudern|kabel rudern|rudern am kabel|sitzendes rudern',
  ],
  [
    'khr',
    'Kurzhantelrudern',
    { lat: 0.9, trapez: 0.5, bizeps: 0.4, schulter_h: 0.4 },
    'kurzhantelrudern|kurzhantel rudern|einarmiges rudern|kh rudern',
  ],
  ['shrugs', 'Shrugs', { trapez: 1, unterarme: 0.3 }, 'shrugs|schulterheben|schulter heben'],
  [
    'kreuz',
    'Kreuzheben',
    { unterer_ruecken: 1, gesaess: 0.8, beinbeuger: 0.7, trapez: 0.5, unterarme: 0.5, quadrizeps: 0.4, lat: 0.3 },
    'kreuzheben|deadlift|deadlifts',
  ],
  [
    'rdl',
    'Rumänisches Kreuzheben',
    { beinbeuger: 1, gesaess: 0.8, unterer_ruecken: 0.6, unterarme: 0.3 },
    'rumänisches kreuzheben|rumänisches|rdl|gestrecktes kreuzheben|romanian deadlift',
  ],
  [
    'squat',
    'Kniebeugen',
    { quadrizeps: 1, gesaess: 0.8, unterer_ruecken: 0.3, beinbeuger: 0.2, bauch: 0.2 },
    'kniebeugen|kniebeuge|squats|squat',
  ],
  ['presse', 'Beinpresse', { quadrizeps: 1, gesaess: 0.5 }, 'beinpresse|leg press'],
  [
    'ausfall',
    'Ausfallschritte',
    { quadrizeps: 0.9, gesaess: 0.8, beinbeuger: 0.3 },
    'ausfallschritte|ausfallschritt|lunges|split squats|bulgarian split squats',
    1,
  ],
  ['strecker', 'Beinstrecker', { quadrizeps: 1 }, 'beinstrecker|leg extension|leg extensions'],
  ['beuger', 'Beinbeuger', { beinbeuger: 1, waden: 0.2 }, 'beinbeuger|beincurls|bein curls|leg curls|leg curl'],
  [
    'goblet',
    'Goblet Squat',
    { quadrizeps: 1, gesaess: 0.7, bauch: 0.2 },
    'goblet squat|goblet squats|goblet kniebeuge|kurzhantel kniebeugen',
  ],
  [
    'khohp',
    'Kurzhantel-Schulterdrücken',
    { schulter_v: 1, schulter_s: 0.5, trizeps: 0.4 },
    'kurzhantel schulterdrücken|kh schulterdrücken|arnold press',
  ],
  ['hip', 'Hip Thrust', { gesaess: 1, beinbeuger: 0.4 }, 'hip thrusts|hip thrust|hipthrust|glute bridge'],
  ['waden', 'Wadenheben', { waden: 1 }, 'wadenheben|waden heben|calf raises|wadenpresse'],
  [
    'curl',
    'Bizepscurls',
    { bizeps: 1, unterarme: 0.4 },
    'bizepscurls|bizeps curls|bizepscurl|langhantelcurls|kurzhantelcurls|curls|curl',
  ],
  ['hammer', 'Hammercurls', { bizeps: 0.7, unterarme: 0.8 }, 'hammercurls|hammer curls|hammercurl'],
  [
    'trizdr',
    'Trizepsdrücken am Kabel',
    { trizeps: 1 },
    'trizepsdrücken|trizeps drücken|pushdowns|pushdown|trizeps kabel|trizepsziehen',
  ],
  ['french', 'French Press', { trizeps: 1 }, 'french press|stirndrücken|skull crusher|skullcrusher'],
  ['crunch', 'Crunches', { bauch: 1, obliques: 0.3 }, 'crunches|crunch|sit ups|situps|sit-ups', 1],
  [
    'crunchm',
    'Crunch-Maschine',
    { bauch: 1, obliques: 0.2 },
    'crunch maschine|crunchmaschine|crunch-maschine|crunch maschiene|crunchmaschiene|bauchmaschine|bauch maschine|bauchmaschiene|bauchmachine|bauchmaschinen|ab crunch|abdominal crunch|bauchpresse',
  ],
  [
    'abwheel',
    'Ab-Wheel-Rollout',
    { bauch: 1, lat: 0.3, unterer_ruecken: 0.3, schulter_v: 0.2 },
    'ab wheel rollouts|ab wheel rollout|ab wheel|abwheel|ab roller|bauchroller|bauchrad|rollouts|rollout',
    1,
  ],
  [
    'plank',
    'Plank',
    { bauch: 1, obliques: 0.4, unterer_ruecken: 0.3, schulter_v: 0.2 },
    'plank|planks|unterarmstuetz|unterarm stuetz|planke',
    1,
  ],
  [
    'splank',
    'Side Plank',
    { obliques: 1, bauch: 0.4, schulter_s: 0.2 },
    'side plank|side planks|seitstuetz|seitlicher unterarmstuetz|seitliche plank',
    1,
  ],
  [
    'splankleg',
    'Side Plank mit Beinheben',
    { obliques: 1, gesaess: 0.5, bauch: 0.3, schulter_s: 0.2 },
    'side plank with leg lift|side plank with leg lifts|side plank mit leg lift|side plank mit beinheben|side plank leg lift|seitstuetz mit beinheben|seitstuetz mit bein heben',
    1,
  ],
  [
    'bicycle',
    'Bicycle Crunches',
    { obliques: 1, bauch: 0.8 },
    'bicycle crunches|bicycle crunch|bicycles|bicycle|fahrrad crunches|fahrradcrunches|fahrrad crunch|radfahrer crunches|crunches fahrrad',
    1,
  ],
  ['beinheben', 'Beinheben hängend', { bauch: 1, obliques: 0.4 }, 'beinheben|hanging leg raises|leg raises', 1],
  ['russian', 'Russian Twists', { obliques: 1, bauch: 0.5 }, 'russian twists|russian twist', 1],
  [
    'hyper',
    'Hyperextensions',
    { unterer_ruecken: 1, gesaess: 0.5, beinbeuger: 0.3 },
    'hyperextensions|hyperextension|rückenstrecker',
    1,
  ],
  [
    'lauf',
    'Laufen',
    { quadrizeps: 0.6, waden: 0.8, beinbeuger: 0.4, gesaess: 0.4 },
    'laufen|gelaufen|lauf|lauftraining|grundlagenlauf|schwellenlauf|schwellen lauf|langer lauf|long run|longrun|joggen|gejoggt|jogging|dauerlauf|laufband|tempolauf|tempo lauf|intervalltraining|intervalle|intervallen|intervall|intervalllauf|sprints|hiit',
    1,
    1,
  ],
  [
    'rad',
    'Radfahren',
    { quadrizeps: 0.8, gesaess: 0.4, waden: 0.3 },
    'radfahren|rad gefahren|fahrrad|rennrad|spinning|ergometer|radtour|radeln|geradelt',
    1,
    1,
  ],
  [
    'schwimm',
    'Schwimmen',
    { lat: 0.7, schulter_v: 0.5, schulter_s: 0.3, trizeps: 0.3, bauch: 0.3, quadrizeps: 0.2 },
    'schwimmen|geschwommen|schwimmtraining|kraulen|gekrault|brustschwimmen|bahnen geschwommen',
    1,
    1,
  ],
];

/** Übungen nach id: { id, n: Name, mu: Muskelanteile, bw: Körpergewicht, cardio } */
export const EXERCISES = {};

/** Halteübungen: "reps" sind hier Sekunden. */
export const TIMED = new Set(['plank', 'splank', 'splankleg']);

/** Übungen ganz ohne Kilofeld. */
const WITHOUT_WEIGHT = new Set(['bicycle', 'abwheel', 'plank', 'splank', 'splankleg']);

export const weightMode = (id) =>
  !id || !EXERCISES[id] ? 'kg' : WITHOUT_WEIGHT.has(id) ? 'none' : EXERCISES[id].bw ? 'bw' : 'kg';

for (const [id, n, mu, , bw, c] of EXERCISE_LIST) EXERCISES[id] = { id, n, mu, bw: !!bw, cardio: !!c };

/* Anteil des Körpergewichts, der bei Körpergewichtsübungen bewegt wird (Faustwerte) */
export const BODYWEIGHT_SHARE = { klimm: 1, dips: 1, liege: 0.65, hyper: 0.5, beinheben: 0.3 };

export const EXERCISE_IDS_BY_NAME = EXERCISE_LIST.map((x) => x[0]).sort((a, b) =>
  EXERCISES[a].n.localeCompare(EXERCISES[b].n, 'de'),
);

/** Geräte: id: [Name, SVG-Pfad des Icons] */
export const EQUIPMENT = {
  langhantel: ['Langhantel', 'M2 12h20M5 7v10M8 8.5v7M19 7v10M16 8.5v7'],
  kurzhantel: ['Kurzhantel', 'M8 12h8M5 8v8M8 9v6M19 8v8M16 9v6'],
  kabel: ['Kabelzug', 'M12 4a2 2 0 1 0 0 .01M12 6v10M8 16h8M9 19h6M5 3v18M19 3v18'],
  maschine: ['Maschine', 'M4 21V3h4v18M4 7h4M8 12h8M14 9h6v6h-6zM4 21h16'],
  stange: ['Klimmzugstange', 'M3 4h18M8 4l1.5 5h5L16 4M12 9v6M9 21l3-6 3 6'],
  dip: ['Dipstation', 'M4 9h6M14 9h6M6 9v12M18 9v12M12 4v0M12 5a1.5 1.5 0 1 0 0 .01'],
  koerper: ['Körpergewicht', 'M12 3a2 2 0 1 0 0 .01M12 6v8M7 9l5 2 5-2M9 21l3-7 3 7'],
  lauf: ['Laufen', 'M14 4a2 2 0 1 0 0 .01M6 20l4-5 3 2 1-5 4 3M10 15l2-6 3 1'],
  rad: ['Rad', 'M6 17a3 3 0 1 0 0 .01M18 17a3 3 0 1 0 0 .01M6 17l4-7h5l3 7M10 10l2 7M13 6h3'],
  schwimm: [
    'Schwimmbad',
    'M2 17c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2M2 21c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2M16 5a2 2 0 1 0 0 .01M5 12l6-4 4 4',
  ],
};

/** Welches Gerät braucht welche Übung? */
export const EQUIPMENT_OF = {
  crunchm: 'maschine',
  bank: 'langhantel',
  khbank: 'kurzhantel',
  schraeg: 'kurzhantel',
  liege: 'koerper',
  dips: 'dip',
  fly: 'maschine',
  ohp: 'langhantel',
  khohp: 'kurzhantel',
  seit: 'kurzhantel',
  face: 'kabel',
  revfly: 'maschine',
  klimm: 'stange',
  latz: 'kabel',
  rudern: 'langhantel',
  kabelr: 'kabel',
  khr: 'kurzhantel',
  shrugs: 'kurzhantel',
  kreuz: 'langhantel',
  rdl: 'langhantel',
  squat: 'langhantel',
  goblet: 'kurzhantel',
  presse: 'maschine',
  ausfall: 'kurzhantel',
  strecker: 'maschine',
  beuger: 'maschine',
  hip: 'langhantel',
  waden: 'maschine',
  curl: 'kurzhantel',
  hammer: 'kurzhantel',
  trizdr: 'kabel',
  french: 'langhantel',
  crunch: 'koerper',
  bicycle: 'koerper',
  abwheel: 'koerper',
  plank: 'koerper',
  splank: 'koerper',
  splankleg: 'koerper',
  beinheben: 'stange',
  russian: 'koerper',
  hyper: 'maschine',
  lauf: 'lauf',
  rad: 'rad',
  schwimm: 'schwimm',
};

/** Gruppen in Auswahl und Übungsliste: id: [Name, Farbe] */
export const EXERCISE_GROUPS = {
  push: ['Oberkörper drücken', 'var(--h2)'],
  pull: ['Oberkörper ziehen', 'var(--under)'],
  beine: ['Unterkörper', 'var(--ok)'],
  rumpf: ['Rumpf', '#8a5cf6'],
  cardio: ['Ausdauer', '#0ea5b7'],
};

export const exerciseGroup = (id) => {
  const x = EXERCISES[id];
  if (x.cardio) return 'cardio';
  const pm = Object.entries(x.mu).find(([, v]) => v === 1);
  return pm ? MUSCLES[pm[0]][2] : 'rumpf';
};
