#!/bin/bash
# Baut die signierte Android-App (Release) zum Verteilen auf die Geräte. Aufruf: npm run android:release
# (das prüft und testet vorher und bereitet die Web-Dateien vor, dieses Skript übernimmt den Rest).
#
# - Schlüssel: liegt außerhalb des Repos, Standard ~/.baumaengel-signing/baumaengel-release.jks
#   (anderer Ort über die Umgebungsvariable BAUMAENGEL_KEYSTORE). Anlegen: siehe UEBERGABE.md.
# - Passwort: wird hier verdeckt abgefragt und nur an diesen Build weitergegeben, nie gespeichert.
#   Für automatische Builds kann es auch in BAUMAENGEL_KEYSTORE_PASSWORD stehen.
# - Version: fortlaufende Nummer = Anzahl der Commits, Name = Etappe aus dem letzten Commit.
#   Mit nicht committeten Änderungen bekommt der Name den Zusatz "+".
set -euo pipefail
cd "$(dirname "$0")/.."

export BAUMAENGEL_KEYSTORE="${BAUMAENGEL_KEYSTORE:-$HOME/.baumaengel-signing/baumaengel-release.jks}"
export BAUMAENGEL_KEY_ALIAS="${BAUMAENGEL_KEY_ALIAS:-baumaengel}"
if [ ! -f "$BAUMAENGEL_KEYSTORE" ]; then
  echo "Schlüsseldatei fehlt: $BAUMAENGEL_KEYSTORE" >&2
  echo "Anlegen siehe UEBERGABE.md, Abschnitt \"Release-Signierung\"." >&2
  exit 1
fi

if [ -z "${BAUMAENGEL_KEYSTORE_PASSWORD:-}" ]; then
  read -rsp "Passwort des Signierschlüssels: " BAUMAENGEL_KEYSTORE_PASSWORD
  echo
fi
export BAUMAENGEL_KEYSTORE_PASSWORD

export APP_VERSION_CODE="$(git rev-list --count HEAD)"
NAME="$(git log -1 --format=%s | sed -nE 's/^Etappe ([0-9][0-9a-z.]*).*/\1/p')"
NAME="${NAME:-$(git rev-parse --short HEAD)}"
[ -n "$(git status --porcelain)" ] && NAME="$NAME+"
export APP_VERSION_NAME="$NAME"
echo "Version $APP_VERSION_NAME (Nummer $APP_VERSION_CODE)"

# Kein Gradle-Hintergrunddienst: Das Passwort soll nicht in einem weiterlaufenden Prozess bleiben
(cd android && ./gradlew --no-daemon -q assembleRelease)

APK=android/app/build/outputs/apk/release/app-release.apk
SDK="${ANDROID_HOME:-$HOME/Android/Sdk}"
APKSIGNER="$(ls -d "$SDK"/build-tools/*/ | sort -V | tail -1)apksigner"
"$APKSIGNER" verify --print-certs "$APK" | grep -E "SHA-256|DN:" || true
echo "Fertig: $APK"
