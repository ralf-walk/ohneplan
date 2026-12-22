/* Alles neu zeichnen, ohne dass die Ansichten einander oder main.js importieren müssen. */

let refreshFn = () => {};

/** main.js legt hier fest, was "alles neu zeichnen" heißt. */
export function setRefresh(fn) {
  refreshFn = fn;
}

/** Nach jeder Datenänderung aufrufen. */
export function refreshAll() {
  refreshFn();
}
