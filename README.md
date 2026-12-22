# Tagesform

Krafttraining ohne festen Plan: nach dem Training per Sprache oder Text eintragen, Körper-Heatmap mit Belastung und Erholung, Ziele, Ausdauer und ein KI-Coach (Claude), der den nächsten Schritt vorschlägt.

- `web/` Web-App (statisch, Cloudflare Pages), Login und Daten über Firebase (Auth + Firestore), Aufbau siehe unten
- `worker/` KI-Coach als Cloudflare Worker
- `firestore.rules` Sicherheitsregeln
- `android/` Android-App (WebView-Hülle)

Einrichtung: siehe [ANLEITUNG.md](ANLEITUNG.md).

## Lokal starten

Kein Framework, kein Build-Schritt: Der Browser lädt die Dateien aus `web/` direkt. JavaScript-Module brauchen aber einen Webserver, ein Doppelklick auf `index.html` reicht nicht.

```sh
npx serve web        # oder: python3 -m http.server -d web
node --test          # prüft, ob alle Dateien zusammenpassen (Node 20 oder neuer)
```

Achtung: Jeder Push auf `main` ist sofort live auf https://ohneplan.pages.dev. Änderungen deshalb über einen Pull Request.

## Aufbau der Web-App

| Ordner | Inhalt |
|---|---|
| `web/js/main.js` | Einstieg: startet alles und legt fest, was neu gezeichnet wird |
| `web/js/data/` | Stammdaten: Muskeln, Übungen, Geräte, Trainingsarten |
| `web/js/model/` | Rechenlogik ohne Oberfläche: Erholung, Wochenbilanz, Ziele, Ausdauer, Texterkennung, Vorschlag, KI-Anfrage |
| `web/js/state/` | Gespeicherter Zustand (`store.js`), Abgleich mit Firestore (`cloud.js`), flüchtiger Zustand der Oberfläche (`ui-state.js`) |
| `web/js/ui/` | Eine Datei je Karte oder Bereich, erzeugt HTML und reagiert auf Klicks |
| `web/js/lib/` | Kleine Helfer für Text, Zahlen, Datum und DOM |
| `web/css/` | Styles nach Bereich, `theme-iron.css` ist das aktuelle Design |
| `web/tf-bridge.js` | Login, Firestore und Android-Brücke (klassisches Skript, lädt vor den Modulen) |
| `web/sw.js` | Offline-Start |

So hängt es zusammen:

- **Daten ändern:** `state` ändern, dann `save()` (speichert lokal und im Konto) und `refreshAll()` (zeichnet alles neu).
- **Abhängigkeiten:** `data`, `model` und `state` importieren nie aus `ui`.
- **Neue Datei:** in `web/index.html` und in `web/sw.js` eintragen. `node --test` meldet, wenn etwas fehlt.
- **Fremder Text** (Eingaben, KI-Antworten) kommt nur mit `escapeHtml()` in `innerHTML`.

Das darf sich nicht ändern, sonst verlieren Nutzer Daten oder die Android-App funktioniert nicht mehr:

- der localStorage-Schlüssel `tagesform.v1` und die Firestore-Pfade `users/<uid>` und `users/<uid>/entries/<id>`
- die Übungs-ids in `web/js/data/exercises.js` und die Feldnamen der Einträge (`t`, `ex`, `sets`, `reps`, `kg` …)
- die globalen Namen `TF_APP`, `tfNativeDict`, `tfNativeGoogle` und `TagesformNative`
