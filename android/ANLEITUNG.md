# Tagesform Android-App (Version 2, Firebase)

Stand 21.12.2026. `Tagesform.apk` öffnet die Web-App unter https://tagesform.pages.dev/ in einer eigenen App-Hülle.
(`Tagesform-claude-alt.apk` ist die alte Version, die noch das Claude-Artifact zeigt.)

## Installieren
APK aufs Handy laden und öffnen. Android fragt einmal, ob der Browser/Dateimanager Apps installieren darf. Die alte Version wird einfach aktualisiert (gleicher Signaturschlüssel).

## Anmelden
In der App nur mit **E-Mail und Passwort** (Google lässt keine Anmeldung in eingebetteten Browsern zu). Hast du dein Konto im Browser mit Google angelegt: dort unter Profil > Daten „Passwort für die Handy-App festlegen“, dann in der App mit derselben E-Mail anmelden.

## Diktat
Läuft über die Spracherkennung von Android (Google-App bzw. „Spracheingabe von Google“). Beim ersten Tippen aufs Mikro fragt Android nach der Mikrofon-Erlaubnis.

## Neu bauen
`bash build-apk.sh` (Werkzeuge siehe Kopf des Skripts). Adresse ändern: `START_URL` und `TRUSTED_HOSTS` in `MainActivity.kt`. Den Signaturschlüssel `tagesform-release.jks` (nicht im Repo) neben `build-apk.sh` legen und behalten, sonst gehen Updates nicht.
