#!/usr/bin/env bash
# Baut die APK ohne Android Studio (Ubuntu: apt install aapt android-sdk-platform-23 apksigner zipalign dalvik-exchange; dazu kotlinc).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$HERE/app/src/main"
ANDROID_JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
KOTLINC="${KOTLINC:-/opt/kotlinc/bin/kotlinc}"
KLIB="$(dirname "$KOTLINC")/../lib/kotlin-stdlib.jar"
KEYSTORE="$HERE/tagesform-release.jks"
OUT="${OUT:-$HERE/Tagesform.apk}"
B="$(mktemp -d)"
mkdir -p "$B/gen" "$B/classes" "$B/dex"

aapt package -f -m -J "$B/gen" -M "$SRC/AndroidManifest.xml" -S "$SRC/res" -I "$ANDROID_JAR" -F "$B/res.apk"
"$KOTLINC" -nowarn -jvm-target 1.8 -Xstring-concat=inline -Xlambdas=class -Xsam-conversions=class \
  -Xno-param-assertions -Xno-call-assertions -Xno-receiver-assertions \
  -no-reflect -cp "$ANDROID_JAR" -d "$B/classes" "$SRC/java" "$B/gen"
# nur die Teile der Kotlin-Standardbibliothek mitnehmen, die der Code wirklich braucht
mkdir -p "$B/std"
refs() { find "$@" -name '*.class' -exec javap -v {} + 2>/dev/null | grep -oE 'kotlin/[A-Za-z0-9_/$]+' | grep -vE '^kotlin/(Metadata|SinceKotlin|annotation/|jvm/JvmName|internal/)' | sort -u || true; }
HAVE=""
for round in 1 2 3 4 5; do
  NEED=$(refs "$B/classes" "$B/std")
  [ "$NEED" = "$HAVE" ] && break
  for c in $NEED; do (cd "$B/std" && unzip -q -o "$KLIB" "$c.class" 2>/dev/null) || true; done
  HAVE="$NEED"
done
dalvik-exchange --dex --min-sdk-version=23 --output="$B/dex/classes.dex" "$B/classes" $( [ -n "$(ls -A "$B/std")" ] && echo "$B/std" )
cp "$B/res.apk" "$B/unsigned.apk"
(cd "$B/dex" && zip -q "$B/unsigned.apk" classes.dex)
zipalign -f 4 "$B/unsigned.apk" "$B/aligned.apk"
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -keystore "$KEYSTORE" -storepass tagesform -keypass tagesform -alias tagesform \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Tagesform" >/dev/null 2>&1
fi
apksigner sign --ks "$KEYSTORE" --ks-pass pass:tagesform --ks-key-alias tagesform --out "$OUT" "$B/aligned.apk"
apksigner verify "$OUT" && echo "Fertig: $OUT"
rm -rf "$B"
