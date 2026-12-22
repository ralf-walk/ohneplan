/* Kleine Helfer für Text, Zahlen, Dauer und Datum. Ohne DOM und ohne App-Zustand. */

/** Kleinbuchstaben, Umlaute aufgelöst, Trennzeichen zu Leerzeichen: Basis für Suche und Spracherkennung. */
export const normalize = (s) =>
  String(s)
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[-–_/]/g, ' ')
    .replace(/[ \t]+/g, ' ');

/** Tempo passend zur Sportart: min/km, km/h oder min/100 m. mpk = Minuten pro Kilometer. */
export const formatPace = (sp, mpk) =>
  !(mpk > 0)
    ? ''
    : sp === 'rad'
      ? (60 / mpk).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' km/h'
      : sp === 'schwimm'
        ? formatDuration(mpk / 10) + ' /100 m'
        : formatDuration(mpk) + ' /km';

/** Minuten als "m:ss" oder "h:mm:ss". */
export const formatDuration = (m) => {
  if (m == null || !isFinite(m)) return '';
  const t = Math.round(m * 60);
  const h = Math.floor(t / 3600);
  const mi = Math.floor((t % 3600) / 60);
  const se = t % 60;
  return (h ? h + ':' + String(mi).padStart(2, '0') : mi) + ':' + String(se).padStart(2, '0');
};

/** Eingabe wie "24:30", "1:20:00" oder "35" in Minuten, sonst null. */
export const parseMinutes = (v) => {
  v = String(v).trim().replace(',', '.');
  if (!v) return null;
  if (v.includes(':')) {
    const p = v.split(':').map(Number);
    if (p.some(isNaN)) return null;
    return p.length === 3 ? p[0] * 60 + p[1] + p[2] / 60 : p[0] + p[1] / 60;
  }
  const n = +v;
  return isNaN(n) ? null : n;
};

export const HOUR = 3600e3;

/** Macht fremden Text sicher für innerHTML. Für alles nutzen, was Nutzer oder KI-Coach geschrieben haben. */
export const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Zahl auf halbe Schritte gerundet, deutsch formatiert. */
export const formatNumber = (x) => (Math.round(x * 2) / 2).toLocaleString('de-DE');

export const weekdayName = (t) => new Date(t).toLocaleDateString('de-DE', { weekday: 'short' });

/** Zahl, die für alle Zeitpunkte desselben Kalendertags gleich ist. */
export const dayKey = (t) => {
  const d = new Date(t);
  return d.getFullYear() * 1e4 + d.getMonth() * 100 + d.getDate();
};

/** "Heute", "Gestern", "Morgen" oder ein kurzes Datum. */
export function formatDay(t) {
  const n = Date.now();
  const k = dayKey(t);
  if (k === dayKey(n)) return 'Heute';
  if (k === dayKey(n - 24 * HOUR)) return 'Gestern';
  if (k === dayKey(n + 24 * HOUR)) return 'Morgen';
  return new Date(t).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
}

export const formatTime = (t) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

export const DAY = 24 * HOUR;

export const daysAgo = (d) => (d < 1 ? 'heute' : d < 2 ? 'gestern' : `vor ${Math.floor(d)} Tagen`);
