/* Zeigt an, ob die Daten im Konto oder nur auf diesem Gerät liegen. */
import { $ } from '../lib/dom.js';

const STATUS_TEXT = {
  local: 'Nur auf diesem Gerät gespeichert',
  sync: 'Verbinde mit deinem Konto …',
  slow: 'Konto gerade nicht erreichbar. Änderungen bleiben vorerst auf diesem Gerät.',
  ok: 'In deinem Konto gespeichert, auf allen Geräten gleich',
  err: 'Speichern im Konto gerade nicht möglich. Änderungen bleiben vorerst auf diesem Gerät.',
};

export function renderSyncStatus(cState) {
  const t = STATUS_TEXT[cState] || '';
  const a = $('sync');
  const b = $('syncNote');
  if (a) a.textContent = (cState === 'ok' ? '☁ ' : '') + t;
  if (b) {
    b.textContent =
      cState === 'ok'
        ? 'Deine Daten liegen privat in deinem Konto. Nur du siehst sie, auf jedem Gerät, auf dem du angemeldet bist. Dieses Gerät hält eine Kopie für unterwegs.'
        : cState === 'local'
          ? 'Alles bleibt nur in diesem Browser gespeichert. Melde dich an, um im Konto zu speichern und auf allen Geräten dieselben Daten zu haben.'
          : t;
  }
}
