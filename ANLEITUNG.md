# Tagesform auf Firebase + Cloudflare

Stand 21.12.2026. Aufbau des Repos:

| Datei | Wofür |
|---|---|
| `web/` | Die App (Cloudflare Pages). `firebase-config.js` ist die einzige Datei, die du anpassen musst. |
| `web/tf-bridge.js` | Login (Google, E-Mail/Passwort), Speichern in Firestore, Verbindung zum KI-Coach, Import |
| `worker/` | KI-Coach (Cloudflare Worker). Prüft das Login, hält den Anthropic-API-Key geheim. `npm run build` erzeugt `dist/worker.js`. |
| `firestore.rules` | Sicherheitsregeln: jede Person sieht nur ihre eigenen Daten |
| `android/` | Android-App (WebView-Hülle mit nativem Diktat), siehe `android/ANLEITUNG.md` |

Kosten: Firebase Spark und Cloudflare Pages/Workers sind kostenlos. Nur der KI-Coach kostet: mit Claude Opus 5.5 grob 3 bis 7 Cent pro Vorschlag. Günstiger geht es mit `MODEL = "claude-sonnet-5-5"` (etwa halb so teuer) oder `"claude-haiku-5-5"` in `worker/wrangler.toml`.

## 1. Firebase (console.firebase.google.com)

1. **Projekt anlegen**, z. B. `tagesform`. Google Analytics brauchst du nicht.
2. **Web-App registrieren**: Projektübersicht > `</>` (Web) > Name „Tagesform“, Firebase Hosting *nicht* anhaken. Den angezeigten `firebaseConfig`-Block in `web/firebase-config.js` einsetzen (oder Claude schicken).
3. **Authentication** > Jetzt starten > Anmeldemethoden: **Google** und **E-Mail/Passwort** aktivieren.
4. **Authentication > Einstellungen > Autorisierte Domains**: `tagesform.pages.dev` hinzufügen (bzw. deine Pages-Adresse).
5. **Firestore Database** > Datenbank erstellen > Standort `eur3 (europe-west)` > Produktionsmodus. Dann Reiter **Regeln**: Inhalt von `firestore.rules` einfügen > Veröffentlichen.

## 2. App hochladen (Cloudflare Pages)

1. dash.cloudflare.com > Workers & Pages > Erstellen > Pages > **Assets hochladen**.
2. Projektname `tagesform` (ergibt `https://tagesform.pages.dev`).
3. Den Ordner `web/` (mit ausgefüllter `firebase-config.js`) hineinziehen > Bereitstellen.

Für Updates: dasselbe Projekt > Neue Bereitstellung > Ordner erneut hochladen.

## 3. KI-Coach (Cloudflare Worker)

In `worker/wrangler.toml` eintragen: `FIREBASE_PROJECT_ID` (= `projectId`), `ALLOWED_ORIGINS` (deine Pages-Adresse) und unbedingt `ALLOWED_EMAILS` (deine E-Mail), damit nur du den Coach auf deine Kosten nutzt. Dann im Ordner `worker/` (Node.js nötig):

```
npm install
npx wrangler login
npx wrangler secret put ANTHROPIC_API_KEY     # Key aus console.anthropic.com einfügen
npx wrangler deploy
```

Die angezeigte Adresse (`https://tagesform-coach.<name>.workers.dev`) in `web/firebase-config.js` bei `coachUrl` eintragen und `web/` neu hochladen.

## 4. Alte Daten übernehmen

App öffnen > Profil > Daten > **Anmelden**, dann **Daten importieren** > die Export-Datei `tagesform-daten-export.json` wählen (liegt aus Datenschutzgründen nicht im Repo). Die Einträge landen sofort in deinem neuen Konto.

## Was sich ändert

- Login: Google oder E-Mail/Passwort statt Claude-Konto. In der Android-App nur E-Mail/Passwort (Google blockiert Logins in eingebetteten Browsern). Wer sich im Browser mit Google anmeldet, kann unter Profil > Daten „Passwort für die Handy-App festlegen“ und sich dann in der App mit derselben E-Mail anmelden, es ist dasselbe Konto.
- Diktat: Spracherkennung des Browsers (Chrome, Edge, Safari). Firefox hat keine, dort einfach tippen.
- Offline: Die App startet nach dem ersten Besuch auch ohne Netz (Service Worker) und gleicht später ab.
- RIR (Wiederholungen in Reserve) wird jetzt auch im Konto gespeichert, vorher ging es beim Abgleich verloren.
- Datenpfad in Firestore: `users/<uid>` (Profil, Ziele) und `users/<uid>/entries/<id>`.
