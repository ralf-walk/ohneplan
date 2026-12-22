# Tagesform auf Firebase + Cloudflare

Stand 21.12.2026. Aufbau des Repos:

| Datei | Wofür |
|---|---|
| `web/` | Die App (Cloudflare Pages). `firebase-config.js` ist die einzige Datei, die du anpassen musst. Aufbau des Codes: siehe [README](README.md#aufbau-der-web-app). |
| `web/tf-bridge.js` | Login (Google, E-Mail/Passwort), Speichern in Firestore, Verbindung zum KI-Coach, Import |
| `worker/` | KI-Coach (Cloudflare Worker). Prüft das Login, hält den Anthropic-API-Key geheim. `npm run build` erzeugt `dist/worker.js`. |
| `firestore.rules` | Sicherheitsregeln: jede Person sieht nur ihre eigenen Daten |
| `android/` | Android-App (WebView-Hülle mit nativem Diktat), siehe `android/ANLEITUNG.md` |

Kosten: Firebase Spark und Cloudflare Pages/Workers sind kostenlos. Nur der KI-Coach kostet je Vorschlag ein paar Cent beim gewählten Anbieter (Standard: Mistral Large über `MISTRAL_API_KEY`; Modell in `worker/wrangler.toml` bei `MISTRAL_MODEL`).

## 1. Firebase (console.firebase.google.com)

1. **Projekt anlegen**, z. B. `tagesform`. Google Analytics brauchst du nicht.
2. **Web-App registrieren**: Projektübersicht > `</>` (Web) > Name „Tagesform“, Firebase Hosting *nicht* anhaken. Den angezeigten `firebaseConfig`-Block in `web/firebase-config.js` einsetzen (oder Claude schicken).
3. **Authentication** > Jetzt starten > Anmeldemethoden: **Google** und **E-Mail/Passwort** aktivieren.
4. **Authentication > Einstellungen > Autorisierte Domains**: `ohneplan.pages.dev` hinzufügen (bzw. deine Pages-Adresse).
5. **Firestore Database** > Datenbank erstellen > Standort `eur3 (europe-west)` > Produktionsmodus. Dann Reiter **Regeln**: Inhalt von `firestore.rules` einfügen > Veröffentlichen.

## 2. App (Cloudflare Pages, aus GitHub)

Pages-Projekt `ohneplan` im persönlichen Cloudflare-Konto, verbunden mit diesem Repo: Branch `main`, kein Build-Befehl, Ausgabeordner `web`. Jeder Push auf `main` veröffentlicht automatisch unter https://ohneplan.pages.dev.

## 3. KI-Coach (Cloudflare Worker, aus GitHub)

Worker `tagesform-coach`, verbunden mit diesem Repo (Root-Verzeichnis `worker`, Deploy-Befehl `npx wrangler deploy`). In `worker/wrangler.toml` stehen `FIREBASE_PROJECT_ID`, `ALLOWED_ORIGINS` und `MODEL`. Im Dashboard unter Settings > Variables and Secrets als **Secret** eintragen:

- `MISTRAL_API_KEY` (von console.mistral.ai; Standard-Anbieter, `PROVIDER = "mistral"`). Wer lieber Claude nutzt: `PROVIDER = "claude"` und `ANTHROPIC_API_KEY` (von platform.claude.com).
- `ALLOWED_EMAILS` (deine E-Mail, damit nur du den Coach auf deine Kosten nutzt)

Die Worker-Adresse steht in `web/firebase-config.js` bei `coachUrl` (https://tagesform-coach.ralfg-walk.workers.dev).

## 4. Alte Daten übernehmen

App öffnen > Profil > Daten > **Anmelden**, dann **Daten importieren** > die Export-Datei `tagesform-daten-export.json` wählen (liegt aus Datenschutzgründen nicht im Repo). Die Einträge landen sofort in deinem neuen Konto.

## Was sich ändert

- Login: Google oder E-Mail/Passwort statt Claude-Konto. In der Android-App nur E-Mail/Passwort (Google blockiert Logins in eingebetteten Browsern). Wer sich im Browser mit Google anmeldet, kann unter Profil > Daten „Passwort für die Handy-App festlegen“ und sich dann in der App mit derselben E-Mail anmelden, es ist dasselbe Konto.
- Diktat: Spracherkennung des Browsers (Chrome, Edge, Safari). Firefox hat keine, dort einfach tippen.
- Offline: Die App startet nach dem ersten Besuch auch ohne Netz (Service Worker) und gleicht später ab.
- RIR (Wiederholungen in Reserve) wird jetzt auch im Konto gespeichert, vorher ging es beim Abgleich verloren.
- Datenpfad in Firestore: `users/<uid>` (Profil, Ziele) und `users/<uid>/entries/<id>`.
