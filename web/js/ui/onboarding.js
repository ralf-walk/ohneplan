/* Start-Flow beim ersten Öffnen (Profil, Ziele, Studio). Speichert erst lokal, beim Anmelden ins Konto. */
import { escapeHtml, formatDuration, formatNumber } from '../lib/format.js';
import { $ } from '../lib/dom.js';
import { EQUIPMENT, EQUIPMENT_OF, EXERCISES, EXERCISE_LIST } from '../data/exercises.js';
import { SPORTS } from '../data/training.js';
import { save, state } from '../state/store.js';
import { ui } from '../state/ui-state.js';
import { refreshAll } from './refresh.js';
import { closePicker } from './picker.js';
import { renderGoals } from './goals.js';

const flow = { s: 0, p: { sex: '', exp: 'fort', goal: 'balance' }, eq: new Set() };

/* Schritt 2 zeigt dieselbe Ziele-Karte wie Fortschritt: das Element wird kurz in den Start-Flow geholt */
let goalsHome = null;

function returnGoalsCard() {
  const g = $('goals');
  if (goalsHome && g && g.parentNode !== goalsHome[0]) {
    goalsHome[0].insertBefore(g, goalsHome[1]);
    if (ui.goalForm) {
      ui.goalForm = null;
      renderGoals();
    }
  }
}

const FLOW_EQUIPMENT = ['langhantel', 'kurzhantel', 'kabel', 'maschine', 'stange', 'dip', 'lauf', 'rad', 'schwimm'];

const why = (t) => `<p class="obwhy"><b>Wofür?</b>${t}</p>`;

const segment = (k, label, opts, cur) =>
  `<div class="obseg" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button type="button" data-ok="${k}" data-ov="${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`;

const optionalTag = (t) => ` <span class="obopt">(${t})</span>`;

function stepsHtml(n) {
  return `<div class="obtop"><span class="oblbl obmute">Schritt ${n} von 3</span><button type="button" class="oblbl obmute oblink" data-oskip="1">Überspringen</button></div><div class="obbars" aria-hidden="true">${[1, 2, 3].map((i) => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}</div>`;
}

const headHtml = (t, s) => `<div class="obhead"><h1 class="obh" id="obt" tabindex="-1">${t}</h1><p>${s}</p></div>`;

function flowHtml() {
  const p = flow.p;
  if (flow.s === 0) {
    return `<div class="obbrand"><img src="logo-96.png" alt="" width="30" height="30"><span class="oblbl">Ohne Plan</span></div>
  <div class="obhead obhero"><h1 class="obh" id="obt" tabindex="-1">Trainiere<br>ohne Plan.</h1><p>Trag ein, was du geschafft hast. Die App zeigt dir, welche Muskeln frisch sind, und schlägt das nächste Training vor.</p></div>
  <div class="obcard"><span class="oblbl">In 3 kurzen Schritten</span><ol class="obol"><li><b>01</b>Über dich: Alter, Gewicht, Erfahrung</li><li><b>02</b>Deine Ziele</li><li><b>03</b>Dein Studio</li></ol><p class="obwhy">Alles optional, dauert etwa 30 Sekunden. Später änderbar unter Profil und Übungen.</p></div>
  <div class="obfoot"><button type="button" class="obpri" data-onext="1">Los geht's</button>${window.tfAuth && tfAuth.configured ? '<button type="button" class="obsec" data-ologin="1">Ich habe schon ein Konto</button>' : ''}<p class="obwhy" style="text-align:center">Kein Konto nötig. Deine Daten bleiben erst einmal nur auf diesem Gerät.</p></div>`;
  }
  if (flow.s === 1) {
    return (
      stepsHtml(1) +
      headHtml('Über dich', 'Damit Erholung und Vorschläge zu dir passen.') +
      `
  <div class="obgrid2"><label class="obf"><span class="oblbl">Alter</span><input id="ob-age" class="obinp" type="number" inputmode="numeric" min="14" max="90" placeholder="z. B. 38" value="${escapeHtml(p.age ?? '')}"></label><label class="obf"><span class="oblbl">Gewicht (kg)</span><input id="ob-bw" class="obinp" type="number" inputmode="decimal" min="30" max="250" step="0.5" placeholder="z. B. 85" value="${escapeHtml(p.bw ?? '')}"></label></div>
  <div class="obf" style="margin-top:-8px">${why('<span>Alter:</span> Ab 30 erholen sich Muskeln etwas langsamer, danach rechnet die Erholungsanzeige.')}${why('<span>Gewicht:</span> Zählt bei Klimmzügen, Dips und Liegestützen als Last und ergibt deine relative Kraft.')}</div>
  <div class="obf"><span class="oblbl">Geschlecht${optionalTag('optional')}</span>${segment(
    'sex',
    'Geschlecht',
    [
      ['m', 'Männlich'],
      ['w', 'Weiblich'],
      ['', 'Keine Angabe'],
    ],
    p.sex,
  )}${why('Nur für die Körperfigur in der Muskel-Heatmap.')}</div>
  <div class="obf"><span class="oblbl">Trainingserfahrung</span>${segment(
    'exp',
    'Trainingserfahrung',
    [
      ['neu', 'Unter 1 Jahr'],
      ['fort', '1–3 Jahre'],
      ['erf', 'Über 3 Jahre'],
    ],
    p.exp,
  )}${why('Einsteiger brauchen länger Pause und weniger Sätze pro Woche, Erfahrene etwas mehr.')}</div>
  <div class="obfoot"><p class="oberr" id="ob-err" role="alert"></p><button type="button" class="obpri" data-onext="1">Weiter</button></div>`
    );
  }
  if (flow.s === 2) {
    return (
      stepsHtml(2) +
      headHtml('Deine Ziele', 'Wähle, worauf du hinarbeitest.') +
      `
  <div class="obf"><span class="oblbl">Schwerpunkt</span>${segment(
    'goal',
    'Schwerpunkt',
    [
      ['aufbau', 'Muskelaufbau'],
      ['kraft', 'Kraft'],
      ['balance', 'Ausgewogen'],
    ],
    p.goal,
  )}${why('Legt Wiederholungsbereich und Sätze pro Woche fest, die der Coach vorschlägt.')}</div>
  <div id="ob-goalslot"></div>
  ${why('Ziele erscheinen als Fortschrittsbalken. Sie heben das Wochenziel der beteiligten Muskeln, und der KI-Coach plant Tempo und Gewichte darauf hin.')}
  <div class="obfoot"><p class="oberr" id="ob-err" role="alert"></p><button type="button" class="obpri" data-onext="1">Weiter</button></div>`
    );
  }
  if (flow.s === 3) {
    return (
      stepsHtml(3) +
      headHtml('Dein Studio', 'Tipp an, was es bei dir nicht gibt.') +
      `
  <div class="obeq">${FLOW_EQUIPMENT.map((k) => `<button type="button" data-oeq="${k}" aria-pressed="${!flow.eq.has(k)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${EQUIPMENT[k][1]}"/></svg>${EQUIPMENT[k][0]}</button>`).join('')}</div>
  ${why('Vorschläge nutzen nur Geräte, die du hast. Fehlt eins, nimmt die App eine ähnliche Übung für dieselben Muskeln.')}
  <div class="obcard obnote"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8v5M12 16.5v.01M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0"/></svg><p class="obwhy">Verletzt? Einzelne Muskelgruppen kannst du später unter Übungen abwählen.</p></div>
  <div class="obfoot"><button type="button" class="obpri" data-onext="1">Fertig</button></div>`
    );
  }
  const pr = state.profile;
  const gl = state.goals || [];
  const stat = (v, l) => `<div><b>${v}</b><span class="obwhy">${l}</span></div>`;
  return `<div class="obhead obhero"><h1 class="obh" id="obt" tabindex="-1">Bereit.</h1><p>Dein Profil ist auf diesem Gerät gespeichert. Trag jetzt dein erstes Training ein, per Sprache oder Text.</p></div>
  <div class="obcard"><span class="oblbl">Dein Profil</span><div class="obstats">${stat(pr.age || '–', 'Jahre')}${stat(pr.bw ? formatNumber(pr.bw) + ' kg' : '–', 'Gewicht')}${stat({ neu: '< 1 J.', fort: '1–3 J.', erf: '> 3 J.' }[pr.exp] || '–', 'Erfahrung')}</div>
  ${gl.length ? `<div class="obgl">${gl.map((x) => (x.type === 'kraft' ? `<div><span>${escapeHtml(EXERCISES[x.ex] ? EXERCISES[x.ex].n : x.ex)}</span><span class="obmute">Ziel ${formatNumber(x.kg)} kg</span></div>` : `<div><span>${SPORTS[x.sport || 'lauf'].n} ${formatNumber(x.km)} km</span><span class="obmute">unter ${formatDuration(x.min)}</span></div>`)).join('')}</div>` : '<p class="obwhy">Noch keine Ziele. Du kannst sie jederzeit unter Fortschritt anlegen.</p>'}</div>
  ${window.tfAuth && tfAuth.configured ? `<div class="obcard obacc"><span class="oblbl">Konto anlegen${optionalTag('empfohlen')}</span><p class="obwhy" style="color:#c9cbce">Mit Konto sind deine Daten auf allen Geräten gleich und gehen nicht verloren. Der KI-Coach braucht ein Konto.</p><button type="button" class="obsec" data-ologin="1">${tfAuth.inWebView ? 'Anmelden oder Konto erstellen' : 'Mit E-Mail oder Google anmelden'}</button></div>` : ''}
  ${why('Deine Daten kannst nur du lesen. Für Vorschläge bekommt der KI-Coach deine 7-Tage-Bilanz, Profil und Ziele, ohne Name und E-Mail.')}
  <div class="obfoot"><button type="button" class="obpri" data-odone="1">Erstes Training eintragen</button></div>`;
}

function renderFlow() {
  const d = $('ob');
  if (!d) return;
  closePicker();
  returnGoalsCard();
  d.innerHTML = `<div class="obw">${flowHtml()}</div>`;
  const sl = $('ob-goalslot');
  const g = $('goals');
  if (sl && g) {
    if (!goalsHome) goalsHome = [g.parentNode, g.nextSibling];
    sl.replaceWith(g);
    renderGoals();
  }
  d.scrollTop = 0;
  const t = $('obt');
  if (t) t.focus({ preventScroll: true });
}

function readInputs() {
  const v = (id) => ($(id) ? $(id).value.trim() : undefined);
  if (flow.s === 1) {
    flow.p.age = v('ob-age');
    flow.p.bw = v('ob-bw');
  }
}

function showError(t) {
  const e = $('ob-err');
  if (e) e.textContent = t;
  return false;
}

/* übernimmt die Eingaben eines Schritts; false = Eingabe unplausibel */
function applyStep(s) {
  const p = flow.p;
  const num = (x) => +String(x || '').replace(',', '.');
  if (s === 1) {
    const a = Math.round(num(p.age));
    const w = num(p.bw);
    if (p.age && !(a >= 14 && a <= 90)) return showError('Bitte ein Alter zwischen 14 und 90 eingeben.');
    if (p.bw && !(w >= 30 && w <= 250)) return showError('Bitte ein Gewicht zwischen 30 und 250 kg eingeben.');
    if (p.age) state.profile.age = a;
    if (p.bw) state.profile.bw = Math.round(w * 2) / 2;
    if (p.sex) state.profile.sex = p.sex;
    else delete state.profile.sex;
    state.profile.exp = p.exp;
  }
  if (s === 2) state.profile.goal = p.goal;
  if (s === 3) {
    state.off = state.off || {};
    for (const k of FLOW_EQUIPMENT) {
      const ids = EXERCISE_LIST.map((r) => r[0]).filter((id) => EQUIPMENT_OF[id] === k);
      for (const id of ids) {
        if (flow.eq.has(k)) state.off[id] = true;
        else delete state.off[id];
      }
    }
  }
  save();
  return true;
}

function openFlow() {
  if ($('ob')) return;
  const d = document.createElement('div');
  d.id = 'ob';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  d.setAttribute('aria-label', 'Willkommen bei Ohne Plan');
  document.body.append(d);
  document.documentElement.classList.add('obopen');
  d.addEventListener('click', onFlowClick);
  d.addEventListener('input', readInputs);
  renderFlow();
}

function closeFlow() {
  state.ob = 1;
  save();
  returnGoalsCard();
  const d = $('ob');
  if (d) d.remove();
  document.documentElement.classList.remove('obopen');
  closePicker();
  refreshAll();
}

function onFlowClick(e) {
  const t = e.target.closest('button');
  if (!t || t.closest('#goals,#pickp')) return;
  readInputs();
  if (t.dataset.ok) {
    flow.p[t.dataset.ok] = t.dataset.ov;
    renderFlow();
    return;
  }
  if (t.dataset.oeq) {
    const k = t.dataset.oeq;
    flow.eq.has(k) ? flow.eq.delete(k) : flow.eq.add(k);
    t.setAttribute('aria-pressed', String(!flow.eq.has(k)));
    return;
  }
  if (t.dataset.ologin) {
    if (window.tfAuth) tfAuth.openLogin();
    return;
  }
  if (t.dataset.oskip) {
    if (flow.s === 1) flow.p = { sex: '', exp: 'fort', goal: flow.p.goal };
    if (flow.s === 2) flow.p.goal = 'balance';
    if (flow.s === 3) flow.eq.clear();
    flow.s++;
    renderFlow();
    return;
  }
  if (t.dataset.onext) {
    if (flow.s > 0 && !applyStep(flow.s)) return;
    flow.s++;
    renderFlow();
    return;
  }
  if (t.dataset.odone) {
    closeFlow();
    if (location.hash && location.hash !== '#heute') location.hash = '#heute';
    setTimeout(() => {
      const q = $('q');
      if (q) {
        q.scrollIntoView({ block: 'center' });
        q.focus();
      }
    }, 120);
  }
}

/** Einmal beim Start aufrufen: hängt die Klick- und Eingabe-Handler an. */
export function initOnboarding() {
  /* Wer sich anmeldet, bekommt sein Profil aus dem Konto: Start-Flow schließen */
  addEventListener('tf-signin', () => {
    if ($('ob')) closeFlow();
  });
  if (state.ob === 0 && !state.entries.length && window.tfAuth) {
    tfAuth.ready.then((u) => {
      if (!u && state.ob === 0 && !state.entries.length) openFlow();
    });
  }
}
