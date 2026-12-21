/* Tagesform: Verbindung zu Firebase (Login, Firestore) und zum KI-Coach-Worker.
   Stellt dieselbe Schnittstelle bereit, die die App vorher von claude.ai bekam: window.claude.use('db'|'user'|'sample'). */
(function () {
  'use strict';
  const C = window.TF_CONFIG || {};
  const F = C.firebase || {};
  const configured = !!(window.firebase && F.apiKey && !/^DEIN/.test(F.apiKey));
  const inWebView = /; wv\)|TagesformApp/.test(navigator.userAgent);
  let auth = null, db = null, resolveReady;
  const authReady = new Promise(r => { resolveReady = r; });

  if (configured) {
    firebase.initializeApp(F);
    auth = firebase.auth();
    auth.languageCode = 'de';
    db = firebase.firestore();
    let first = true;
    auth.onAuthStateChanged(u => {
      if (first) { first = false; resolveReady(u); }
      else if (u) dispatchEvent(new Event('tf-signin'));
      renderAccount();
    });
  } else {
    resolveReady(null);
    console.warn('Tagesform: firebase-config.js ist noch nicht ausgefüllt. Die App speichert nur lokal.');
  }
  const uid = () => (auth && auth.currentUser ? auth.currentUser.uid : null);

  /* ---------- KI-Coach über den Worker ---------- */
  async function callCoach(prompt) {
    const u = auth && auth.currentUser;
    if (!u || !C.coachUrl) throw { code: 'not_granted' };
    let r;
    try {
      r = await fetch(C.coachUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await u.getIdToken() },
        body: JSON.stringify({ prompt })
      });
    } catch (e) { throw { code: 'unavailable' }; }
    if (r.status === 429) throw { code: 'rate_limited' };
    if (r.status === 401 || r.status === 403) throw { code: 'not_granted' };
    if (!r.ok) throw { code: 'unavailable' };
    const j = await r.json();
    return { text: j.text || '' };
  }
  const coach = (prompt) => callCoach(prompt);
  coach.json = async (prompt) => {
    const { text } = await callCoach(prompt);
    try { return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); }
    catch (e) { throw { code: 'format' }; }
  };

  /* ---------- Diktat in der Android-App (native Spracherkennung über TagesformNative) ---------- */
  function nativeDictation() {
    const N = window.TagesformNative;
    if (!N || !N.available || !N.available()) return null;
    const cb = { partial: [], final: [], state: [] };
    let pending = null;
    window.tfNativeDict = {
      _ev(type, text) {
        if (type === 'partial' || type === 'final') cb[type].forEach(f => f({ text }));
        else if (type === 'state') {
          if (text === 'listening' && pending) { pending.res(); pending = null; }
          cb.state.forEach(f => f({ state: text }));
        } else if (type === 'error' && pending) {
          pending.rej({ code: text === 'permission' ? 'not_granted' : 'unavailable' }); pending = null;
        }
      }
    };
    return {
      onPartial: f => cb.partial.push(f),
      onFinal: f => cb.final.push(f),
      onState: f => cb.state.push(f),
      start: () => new Promise((res, rej) => { pending = { res, rej }; N.start(); }),
      stop: () => { N.stop(); return Promise.resolve(); }
    };
  }

  window.claude = {
    async use(name) {
      await authReady;
      if (name === 'db') return configured ? db : null;
      if (name === 'user') return { id: async () => uid() };
      if (name === 'sample') return uid() && C.coachUrl ? coach : null;
      if (name === 'dictation') { const d = nativeDictation(); if (d) return d; }
      /* sonst: die App nimmt die Spracherkennung des Browsers */
      throw { code: 'unsupported' };
    }
  };

  /* ---------- Anmelden / Abmelden ---------- */
  const ERR = {
    'auth/invalid-email': 'Die E-Mail-Adresse stimmt nicht.',
    'auth/missing-password': 'Bitte gib ein Passwort ein.',
    'auth/weak-password': 'Das Passwort braucht mindestens 6 Zeichen.',
    'auth/email-already-in-use': 'Für diese E-Mail gibt es schon ein Konto. Melde dich an.',
    'auth/invalid-credential': 'E-Mail oder Passwort stimmen nicht.',
    'auth/wrong-password': 'E-Mail oder Passwort stimmen nicht.',
    'auth/user-not-found': 'E-Mail oder Passwort stimmen nicht.',
    'auth/too-many-requests': 'Zu viele Versuche. Warte kurz und versuch es nochmal.',
    'auth/popup-blocked': 'Das Anmeldefenster wurde blockiert. Erlaube Pop-ups für diese Seite.',
    'auth/popup-closed-by-user': 'Anmeldung abgebrochen.',
    'auth/network-request-failed': 'Keine Verbindung. Versuch es gleich nochmal.',
    'auth/unauthorized-domain': 'Diese Adresse ist in Firebase noch nicht freigegeben (Authentication > Einstellungen > Autorisierte Domains).',
    'tf/native-google': 'Google-Anmeldung auf dem Handy hat nicht geklappt. Versuch es nochmal oder nutze E-Mail und Passwort.',
    'auth/operation-not-allowed': 'Diese Anmeldeart ist in Firebase noch nicht eingeschaltet.'
  };
  const errText = e => ERR[e && e.code] || 'Anmelden gerade nicht möglich.';
  const h = (tag, attrs, ...kids) => {
    const el = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === 'style') el.style.cssText = attrs[k];
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), attrs[k]);
      else el.setAttribute(k, attrs[k]);
    }
    for (const c of kids) el.append(c);
    return el;
  };

  let dlg = null;
  function openLogin() {
    if (!configured) { alertMsg('Firebase ist noch nicht eingerichtet (firebase-config.js).'); return; }
    if (!dlg) dlg = buildDialog();
    dlg.querySelector('.tf-msg').textContent = '';
    dlg.showModal();
  }
  function alertMsg(t) { const A = window.TF_APP; if (A && A.toast) A.toast(t); else console.warn(t); }

  function buildDialog() {
    const msg = h('p', { class: 'tf-msg small', role: 'alert', style: 'min-height:1.5em;color:var(--h3,#d33)' });
    const email = h('input', { type: 'email', autocomplete: 'email', placeholder: 'E-Mail', required: '' });
    const pw = h('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Passwort', minlength: '6' });
    const busy = async (fn) => { msg.textContent = ''; try { await fn(); dlg.close(); } catch (e) { msg.textContent = errText(e); } };
    const form = h('form', { class: 'tf-form', onsubmit: e => { e.preventDefault(); busy(() => auth.signInWithEmailAndPassword(email.value.trim(), pw.value)); } },
      email, pw,
      h('button', { class: 'btn dark', type: 'submit' }, 'Anmelden'),
      h('div', { class: 'row between', style: 'gap:8px;flex-wrap:wrap' },
        h('button', { class: 'linkbtn', type: 'button', onclick: () => busy(() => auth.createUserWithEmailAndPassword(email.value.trim(), pw.value)) }, 'Neues Konto erstellen'),
        h('button', { class: 'linkbtn', type: 'button', onclick: async () => {
          msg.textContent = '';
          if (!email.value.trim()) { msg.textContent = 'Gib zuerst deine E-Mail ein.'; return; }
          try { await auth.sendPasswordResetEmail(email.value.trim()); msg.style.color = 'var(--mute)'; msg.textContent = 'Wir haben dir einen Link zum Zurücksetzen geschickt.'; }
          catch (e) { msg.textContent = errText(e); }
        } }, 'Passwort vergessen?')));
    const N = window.TagesformNative;
    const nativeGoogle = inWebView && N && typeof N.googleAvailable === 'function' && N.googleAvailable();
    const google = inWebView && !nativeGoogle ? '' : h('div', {},
      h('button', { class: 'btn', type: 'button', style: 'width:100%', onclick: () => busy(() => nativeGoogle ? googleViaApp() : auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())) }, 'Mit Google anmelden'),
      h('p', { class: 'small mute', style: 'text-align:center;margin:12px 0' }, 'oder mit E-Mail'));
    const d = h('dialog', { class: 'tf-dlg', 'aria-label': 'Anmelden' },
      h('div', { class: 'row between', style: 'align-items:center;margin-bottom:12px' },
        h('h2', {}, 'Anmelden'),
        h('button', { class: 'linkbtn', type: 'button', 'aria-label': 'Schließen', onclick: () => d.close() }, '✕')),
      h('p', { class: 'small mute', style: 'margin-bottom:14px' }, 'Mit Konto liegen deine Einträge sicher in der Cloud und sind auf allen Geräten gleich. Ohne Konto bleibt alles nur auf diesem Gerät.'),
      google, form, msg);
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    document.body.append(d);
    return d;
  }

  /* Android-App: Google-Konto über die Kontoauswahl des Handys, das Token meldet uns bei Firebase an */
  function googleViaApp() {
    return new Promise((resolve, reject) => {
      window.tfNativeGoogle = (type, val) => {
        window.tfNativeGoogle = null;
        if (type === 'token') auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(val)).then(resolve, reject);
        else if (type === 'cancel') reject({ code: 'auth/popup-closed-by-user' });
        else { console.warn('Google-Anmeldung in der App:', val); reject({ code: 'tf/native-google' }); }
      };
      window.TagesformNative.googleSignIn();
    });
  }

  async function signOut() {
    if (!auth) return;
    await auth.signOut();
    /* Daten liegen im Konto: lokale Kopie entfernen, damit das nächste Konto sauber startet */
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('tagesform.')) localStorage.removeItem(k); } catch (e) {}
    location.reload();
  }

  /* ---------- Import (z. B. Export aus der alten Claude-Version) ---------- */
  function importFile(file) {
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const { ST, EX, save, renderAll } = window.TF_APP;
        const d = JSON.parse(rd.result);
        if (!d || !Array.isArray(d.entries)) throw 0;
        const have = new Set(ST.entries.map(e => e.id));
        const add = d.entries.filter(e => e && e.id && !have.has(String(e.id)) && EX[e.ex] && typeof e.t === 'number')
          .map(e => ({ ...e, id: String(e.id) }));
        ST.entries.push(...add);
        const s = d.settings || {};
        if (s.profile) ST.profile = { ...ST.profile, ...s.profile };
        if (Array.isArray(s.goals) && s.goals.length) ST.goals = s.goals;
        if (s.off && typeof s.off === 'object') ST.off = s.off;
        ST.v2 = ST.v2 || !!s.v2;
        save(); renderAll();
        alertMsg(add.length ? `${add.length} Einträge importiert` : 'Nichts Neues zum Importieren gefunden');
      } catch (e) { alertMsg('Diese Datei kann ich nicht lesen.'); }
    };
    rd.readAsText(file);
  }

  /* ---------- Anzeige im Kopf und in den Einstellungen ---------- */
  function renderAccount() {
    const u = auth && auth.currentUser;
    const top = document.getElementById('sync');
    if (top) {
      let b = document.getElementById('tfLoginTop');
      if (!b) { b = h('button', { id: 'tfLoginTop', class: 'linkbtn', type: 'button', style: 'min-height:28px;display:block', onclick: openLogin }, 'Anmelden'); top.after(b); }
      b.hidden = !!u || !configured;
      b.style.display = b.hidden ? 'none' : 'block'; /* Inline-display würde [hidden] sonst überstimmen */
    }
    const note = document.getElementById('syncNote');
    if (!note) return;
    let box = document.getElementById('tfAcct');
    if (!box) { box = h('div', { id: 'tfAcct', class: 'row', style: 'gap:8px 16px;flex-wrap:wrap;align-items:center;margin-top:10px' }); note.after(box); }
    box.replaceChildren();
    if (u) {
      box.append(h('span', { class: 'small mute' }, 'Angemeldet als ' + (u.email || u.displayName || 'Konto')),
        h('button', { class: 'btn', type: 'button', onclick: signOut }, 'Abmelden'));
      /* Google-Konto: Passwort ergänzen, damit die Anmeldung auch in der Android-App klappt (dort geht kein Google-Login) */
      if (u.email && !u.providerData.some(p => p.providerId === 'password')) {
        const pw = h('input', { type: 'password', autocomplete: 'new-password', placeholder: 'Neues Passwort', minlength: '6', style: 'min-height:44px;border-radius:12px;border:1.5px solid var(--line);background:var(--bg);padding:0 12px;font-size:16px' });
        const f = h('form', { class: 'row', style: 'gap:8px;flex-wrap:wrap;flex-basis:100%', hidden: '', onsubmit: async e => {
          e.preventDefault();
          try { await u.linkWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, pw.value)); alertMsg('Passwort gespeichert. In der App mit E-Mail und Passwort anmelden.'); renderAccount(); }
          catch (err) { alertMsg(err && err.code === 'auth/requires-recent-login' ? 'Bitte ab- und wieder anmelden, dann nochmal.' : errText(err)); }
        } }, pw, h('button', { class: 'btn dark', type: 'submit' }, 'Speichern'));
        box.append(h('button', { class: 'linkbtn', type: 'button', onclick: () => { f.hidden = !f.hidden; } }, 'Passwort für die Handy-App festlegen'), f);
      }
    } else if (configured) {
      box.append(h('button', { class: 'btn dark', type: 'button', onclick: openLogin }, 'Anmelden'));
    }
    const fi = h('input', { type: 'file', accept: 'application/json,.json', hidden: '', onchange: e => { if (e.target.files[0]) importFile(e.target.files[0]); e.target.value = ''; } });
    box.append(fi, h('button', { class: 'linkbtn', type: 'button', onclick: () => fi.click() }, 'Daten importieren'));
  }

  const css = `.tf-dlg{border:1px solid var(--line);border-radius:16px;background:var(--bg);color:var(--ink);padding:22px;width:min(420px,92vw)}
.tf-dlg::backdrop{background:rgba(0,0,0,.55)}
.tf-form{display:grid;gap:10px}
.tf-form input{min-height:48px;border-radius:12px;border:1.5px solid var(--line);background:var(--bg);padding:0 14px;font-size:16px}`;
  document.addEventListener('DOMContentLoaded', () => {
    document.head.append(h('style', {}, css));
    renderAccount();
  });

  /* für den Start-Flow: Anmeldung öffnen und wissen, ob schon jemand angemeldet ist */
  window.tfAuth = { ready: authReady, openLogin, configured, inWebView };

  /* ---------- Offline-Start (Service Worker) ---------- */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
