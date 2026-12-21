# Tagesform

Krafttraining ohne festen Plan: nach dem Training per Sprache oder Text eintragen, Körper-Heatmap mit Belastung und Erholung, Ziele, Ausdauer und ein KI-Coach (Claude), der den nächsten Schritt vorschlägt.

- `web/` Web-App (statisch, Cloudflare Pages), Login und Daten über Firebase (Auth + Firestore)
- `worker/` KI-Coach als Cloudflare Worker
- `firestore.rules` Sicherheitsregeln
- `android/` Android-App (WebView-Hülle)

Einrichtung: siehe [ANLEITUNG.md](ANLEITUNG.md).
