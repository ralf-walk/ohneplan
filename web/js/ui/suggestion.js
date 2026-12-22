/* Karte "Empfehlung für heute": KI-Coach, sonst ein einfacher Vorschlag nach festen Regeln. */
import { dayKey, daysAgo, escapeHtml, formatDay, formatTime } from '../lib/format.js';
import { $ } from '../lib/dom.js';
import { MUSCLE_GROUPS } from '../data/muscles.js';
import { EXERCISES } from '../data/exercises.js';
import { INTENSITIES, SPORTS } from '../data/training.js';
import { STORAGE_KEY, state } from '../state/store.js';
import { ui } from '../state/ui-state.js';
import { isUnavailable } from '../model/availability.js';
import { goalProgress } from '../model/goals.js';
import { formatByIntensity } from '../model/endurance.js';
import { suggestByRules } from '../model/rule-suggestion.js';
import { exerciseIdByName } from '../model/parser.js';
import { buildPrompt } from '../model/coach-prompt.js';
import { hint } from './feedback.js';
import { exerciseIcon } from './icons.js';
import { parseInput } from './entry.js';

function renderEnduranceSuggestion(pl, chips, ai) {
  const s = pl.s;
  const sp = pl.sp;
  const gr = s.goal ? goalProgress(s.goal) : null;
  let w = `Letzte 7 Tage: ${s.n7} von ${s.tgt} ${s.tgt === 1 && !s.goal ? 'Einheit (ohne Ziel reicht eine)' : 'Einheiten'}${s.km7 ? ` mit ${s.km7.toLocaleString('de-DE', { maximumFractionDigits: 1 })} km` : ''}${s.n7 ? ` (${formatByIntensity(s.by)})` : ''}. `;
  w += s.last
    ? `Letzte Einheit ${daysAgo(s.dLast)}` + (s.lastHard ? `, letzte intensive ${daysAgo(s.dHard)}. ` : '. ')
    : '';
  w += pl.r;
  if (gr) {
    w += ` Ziel ${escapeHtml(gr.t.replace(SPORTS[sp].n + ': ', ''))}: ${gr.val === '–' ? 'noch keine Prognose' : 'Prognose ' + gr.val + ' min'}.`;
  }
  $('sugg').innerHTML =
    `${cardHead(`${SPORTS[sp].n}: ${INTENSITIES[pl.type].L}`, 'nach einfachen Regeln')}<p class="why"><b>Warum:</b> ${w}</p>${chips}
  <ul class="sl">${pl.items.map((it) => `<li><button class="sx" type="button" data-fill="${escapeHtml(it.f)}">${exerciseIcon(sp)}<span style="flex:1"><b>${escapeHtml(it.n)}</b><small>${escapeHtml(it.d)}</small></span><span class="add">+ Eintragen</span></button></li>`).join('')}</ul>
  <p class="note">${ai} Tempi sind aus deinem Ziel${s.goal ? '' : ' bzw. deiner letzten Einheit'} geschätzt. Trainier, wonach dir heute ist, die App trägt es einfach ein.</p>`;
}

/* Knöpfe zum Wechseln der Muskelgruppe oder Ausdauersportart */
function groupChips({ groups, sports }, selected) {
  const chip = (value, label) =>
    `<button class="chip" type="button" data-g="${value}" aria-pressed="${value === selected}">${label}</button>`;
  const chips = [
    ...groups.map((g) => chip(g.id, MUSCLE_GROUPS[g.id])),
    ...sports.filter((p) => !isUnavailable(p.sp)).map((p) => chip('sp:' + p.sp, SPORTS[p.sp].n)),
  ];
  return `<div class="chips" role="group" aria-label="Andere Muskelgruppe oder Ausdauer">${chips.join('')}</div>`;
}

const exerciseRow = ({ id, reason }) => `<li><button class="sx" type="button" data-ex="${id}">${exerciseIcon(id)}
    <span style="flex:1"><b>${EXERCISES[id].n}</b><small>${reason}</small></span>
    <span class="add">+ Eintragen</span></button></li>`;

function renderRuleSuggestion() {
  const suggestion = suggestByRules(ui.forcedGroup);
  const { endurance, strength } = suggestion;
  let note = '';
  if (!coach) {
    note = aiError
      ? escapeHtml(aiError) + ' Das ist der einfache Vorschlag ohne KI.'
      : 'Einfacher Vorschlag ohne KI. Für den KI-Coach melde dich an.';
  }
  if (endurance) {
    renderEnduranceSuggestion(endurance, groupChips(suggestion, 'sp:' + endurance.sp), note);
    return;
  }
  if (!strength) {
    $('sugg').innerHTML = `${cardHead('Nichts ausgewählt', 'nach einfachen Regeln')}
      <p class="why">Alle Muskelgruppen sind unter „Übungen“ abgewählt. Wähl dort wieder etwas an, dann gibt es Vorschläge.</p>`;
    return;
  }
  const rows =
    strength.exercises.map(exerciseRow).join('') ||
    '<li class="small mute">Für diese Gruppe sind die Muskeln gerade noch zu belastet.</li>';
  $('sugg').innerHTML = `${cardHead(MUSCLE_GROUPS[strength.group], 'nach einfachen Regeln')}
    <p class="why"><b>Warum:</b> ${strength.reason}</p>
    ${groupChips(suggestion, strength.group)}
    ${strength.legWarning ? `<p class="small" style="margin-top:10px;color:var(--h3)">${strength.legWarning}</p>` : ''}
    <ul class="sl">${rows}</ul>
    <p class="note">${note} Trainier, wonach dir heute ist, die App trägt es einfach ein.</p>`;
}

let coach = null;
let aiResult = null;
let aiBusy = false;
let aiError = '';
let failedKey = null;
let aiTimer = null;
let wish = '';

function connectCoach(n) {
  if (window.claude && window.claude.use) {
    window.claude.use('sample').then(
      (x) => {
        if (x) {
          coach = x;
          renderSuggestion();
        }
      },
      () => {},
    );
  } else if (n < 20) setTimeout(() => connectCoach(n + 1), 300);
}

/** Kennzeichnet den Datenstand. Ändert er sich, ist der letzte KI-Vorschlag veraltet. */
function suggestionKey() {
  const d = new Date();
  return JSON.stringify([
    state.entries.map((e) => e.id),
    state.profile,
    state.goals,
    state.adj,
    state.off,
    wish,
    dayKey(Date.now()),
    Math.floor(d.getHours() / 4),
  ]);
}

async function fetchSuggestion() {
  if (!coach || aiBusy) return;
  const key = suggestionKey();
  aiBusy = true;
  aiError = '';
  renderSuggestion();
  try {
    let v;
    const prompt = buildPrompt(wish);
    try {
      v = await coach.json(prompt, { modelTier: 'default' });
    } catch (e) {
      if (e && e.code) throw e;
      const r = await coach(prompt, { modelTier: 'default' });
      const t = r.text || '';
      v = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
    }
    if (!v || !Array.isArray(v.uebungen)) throw { message: 'format' };
    aiResult = { key, v, at: Date.now() };
    try {
      localStorage.setItem(STORAGE_KEY + '.coach', JSON.stringify(aiResult));
    } catch (e) {}
  } catch (e) {
    failedKey = key;
    if (e && e.code === 'not_granted') {
      coach = null;
      aiError = 'KI-Coach nicht freigegeben.';
    } else {
      aiError =
        e && e.code === 'rate_limited'
          ? 'Gerade zu viele Anfragen an den KI-Coach.'
          : 'KI-Coach gerade nicht erreichbar.';
    }
  }
  aiBusy = false;
  renderSuggestion();
}

const wishForm = () =>
  coach
    ? `<form class="inrow" id="wishF" style="margin-top:16px"><input id="wish" aria-label="Wunsch für heute" placeholder="Wie fühlst du dich? z. B. nur 30 Minuten, Knie zwickt" value="${escapeHtml(wish)}" style="flex:1;min-height:48px;border-radius:12px;border:1.5px solid var(--line);background:var(--bg);padding:0 14px;font-size:16px"><button class="btn dark" type="submit">Neu vorschlagen</button></form>`
    : '';

const cardHead = (t, src) =>
  `<div class="shead"><span class="sbadge"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7.1L12 17.3 5.8 21l1.6-7.1L2 9.2l7.1-.6z"/></svg>Empfehlung für heute</span><span class="small mute">${src}</span></div><h2 class="stitle">${t}</h2>`;

export function renderSuggestion() {
  const key = suggestionKey();
  if (aiBusy) {
    $('sugg').innerHTML =
      `${cardHead('Wird gerade erstellt …', 'vom KI-Coach')}<p class="small" style="margin-top:8px">Der KI-Coach schaut sich deine Erholung, deinen Verlauf und deine Ziele an …</p><ul class="sl">${'<li><div class="sx" style="opacity:.45"><span><b>&nbsp;</b><small>&nbsp;</small></span></div></li>'.repeat(3)}</ul>`;
    return;
  }
  if (aiResult && aiResult.key === key && aiResult.v) {
    const v = aiResult.v;
    $('sugg').innerHTML = `${cardHead(escapeHtml(v.fokus || 'Training'), 'vom KI-Coach')}
    <p class="why"><b>Warum:</b> ${escapeHtml(v.begruendung || '')}</p>
    <ul class="sl">${v.uebungen
      .slice(0, 6)
      .map((u) => {
        const id = exerciseIdByName(String(u.name || ''));
        return `<li><button class="sx" type="button" data-ai="${escapeHtml(u.name || '')}" data-s="${escapeHtml(u.saetze || '')}" data-w="${escapeHtml(u.wdh || '')}" ${id ? `data-ex="${id}"` : ''}>${id ? exerciseIcon(id) : ''}<span style="flex:1"><b>${escapeHtml(u.name || '')}</b> <span class="small mute">${escapeHtml([u.saetze ? u.saetze + ' ×' : '', u.wdh || '', u.gewicht ? '· ' + u.gewicht : ''].join(' ').trim())}</span><small>${escapeHtml(u.warum || '')}</small></span><span class="add">+ Eintragen</span></button></li>`;
      })
      .join('')}</ul>
    ${Array.isArray(v.meiden) && v.meiden.length ? `<p class="small" style="margin-top:12px"><b>Heute eher meiden:</b> ${escapeHtml(v.meiden.join(', '))}</p>` : ''}
    ${v.tipp ? `<p class="small mute" style="margin-top:6px">${escapeHtml(v.tipp)}</p>` : ''}
    ${wishForm()}
    <p class="note">Vom KI-Coach erstellt aus deiner Erholung, deinem Verlauf und deinen Zielen (${formatDay(aiResult.at)}, ${formatTime(aiResult.at)}). Nur ein Vorschlag, trainier, wonach dir ist.</p>`;
    return;
  }
  if (coach && failedKey !== key) {
    clearTimeout(aiTimer);
    aiTimer = setTimeout(fetchSuggestion, 900);
    aiBusy = false;
    $('sugg').innerHTML =
      `${cardHead('Wird gerade erstellt …', 'vom KI-Coach')}<p class="small" style="margin-top:8px">Der KI-Coach schaut sich deine Erholung, deinen Verlauf und deine Ziele an …</p>`;
    return;
  }
  renderRuleSuggestion();
  if (coach) $('sugg').insertAdjacentHTML('beforeend', wishForm());
}

/** Einmal beim Start aufrufen: hängt die Klick- und Eingabe-Handler an. */
export function initSuggestion() {
  try {
    aiResult = JSON.parse(localStorage.getItem(STORAGE_KEY + '.coach') || 'null');
  } catch (e) {}
  connectCoach(0);
  addEventListener('tf-signin', () => {
    if (!coach) connectCoach(0);
  });
  $('sugg').addEventListener('submit', (e) => {
    e.preventDefault();
    wish = ($('wish').value || '').trim().slice(0, 300);
    failedKey = null;
    clearTimeout(aiTimer);
    fetchSuggestion();
  });
  $('sugg').addEventListener('click', (e) => {
    const g = e.target.closest('[data-g]');
    if (g) {
      ui.forcedGroup = g.dataset.g;
      renderSuggestion();
      return;
    }
    const fl = e.target.closest('[data-fill]');
    if (fl) {
      $('q').value = fl.dataset.fill;
      parseInput();
      $('q').focus();
      $('entry').scrollIntoView({ block: 'nearest' });
      hint('Passe Zeit, Distanz oder Art an, falls du es anders gemacht hast.');
      return;
    }
    const b = e.target.closest('[data-ex],[data-ai]');
    if (!b) return;
    const n = b.dataset.ex ? EXERCISES[b.dataset.ex].n : b.dataset.ai;
    const st = +b.dataset.s || 3;
    $('q').value =
      b.dataset.ex && EXERCISES[b.dataset.ex].cardio
        ? (n + ' ' + (b.dataset.w || '')).trim() + ' '
        : n + ' ' + st + ' Sätze ';
    parseInput();
    $('q').focus();
    $('entry').scrollIntoView({ block: 'nearest' });
    hint('Ergänze noch Wiederholungen und Gewicht, oder sprich es ein.');
  });
}
