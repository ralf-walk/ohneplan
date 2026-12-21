# Ohne Plan – Android-App

WebView-Hülle um https://ohneplan.pages.dev mit zwei nativen Teilen:
- Diktat über die Android-Spracherkennung (JS-Brücke `TagesformNative`)
- Google-Anmeldung über den Credential Manager: das Handy liefert ein Google-ID-Token,
  die Web-App meldet sich damit per `signInWithCredential` bei Firebase an.
  Voraussetzung: Android-App `de.tagesform.app` mit SHA-1 des Signaturschlüssels in Firebase eingetragen.

## Bauen (Android Studio oder Kommandozeile)

1. `tagesform-release.jks` nach `android/` legen und `android/keystore.properties` anlegen
   (beide stehen in `.gitignore`, nie committen):
   ```
   storeFile=tagesform-release.jks
   storePassword=…
   keyAlias=tagesform
   keyPassword=…
   ```
2. In Android Studio den Ordner `android/` öffnen, oder im Terminal:
   ```
   cd android
   export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
   ./gradlew assembleRelease
   ```
3. Ergebnis: `android/app/build/outputs/apk/release/app-release.apk`

Immer mit demselben Schlüssel signieren, sonst lässt sich die App nicht als Update installieren.
