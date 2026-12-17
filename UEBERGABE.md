# Technische Übersicht: Baumängel-App

Web-App (PWA) zum Erfassen von Baumängeln auf PDF-Plänen, gedacht vor allem fürs iPad. Sie läuft
auch ohne Internet. Alle Daten bleiben auf dem Gerät, einen Server gibt es nicht. Projekte lassen
sich als ZIP-Backup sichern und als PDF-Bericht ausgeben.

Bisherige Etappen: 1 PDF anzeigen und Punkte setzen, 2 Mängel mit Texten und Fotos,
3 Projekte, Offline-Betrieb und Backup, 4 bis 4.8 PDF-Bericht, 4.9 Umstellung auf TypeScript,
4.10 Profile ("Erfasst von") und Suche auf der Startseite, 4.11 Sperre der Punkte, neuer
Planwechsel, mehrere Pläne auf einmal hinzufügen und Reihenfolge der Pläne, 4.12 Suche in der
Mängelliste und Sammelbackup aller Projekte, 4.13 Vorbereitung fürs Veröffentlichen,
4.14 Kamerafenster für Laptop und PC sowie Projektadresse in Google Maps,
4.15 Veröffentlichen per SFTP, Kamera-Start robuster für Edge,
4.16 Passwortabfrage und Fortschritt beim Hochladen,
Wechsel auf https, Anzeige "Offline wird eingerichtet", 4.17 Bereiche (z. B. Büros) mit eigenem Logo, 4.18 Android-App (Capacitor) mit Galerie-Album,
4.19 App-Symbol und Startbild der Android-App, 4.20 Beteiligte (Bauherrschaft, Entwurfsverfassende,
Bauaufsichtsbehörde, Brandschutzdienststelle, Bauleitung) und Projektnummer auf eigener Berichtsseite
"Projektangaben", 4.21 Begehungen mit Teilnehmern (eigene Berichtsseite), 4.22 und 4.23 Projektnummer in der
Kopfzeile und auf dem Deckblatt.

## Technik

| Bereich | Verwendet |
|---|---|
| Sprache | TypeScript 7 mit `"strict": true` |
| Bauen und Entwickeln | Vite 8, Ziel `es2021` und `safari16` (iPadOS 16 kann keine Klassenfelder) |
| Offline | `vite-plugin-pwa` (Service Worker, Manifest) |
| Speicher | Dexie (IndexedDB) |
| PDF anzeigen und zeichnen | `pdfjs-dist` in der `legacy`-Ausgabe für ältere iPads |
| PDF-Bericht erzeugen | `pdf-lib` und `@pdf-lib/fontkit` |
| Backup | `@zip.js/zip.js` |
| Schrift | Inter (`@fontsource-variable/inter`) |
| HTTPS-Test im WLAN | `node-forge` |

Die Oberfläche ist normales HTML in `index.html` mit CSS in `src/style.css`, ohne UI-Framework.

**Node:** `scripts/*.ts` laufen direkt mit `node`, ohne Zwischenschritt. Das braucht eine
Node-Version, die TypeScript selbst ausführen kann (ab 22.18). Getestet ist Node 26.

## Befehle

| Befehl | Zweck |
|---|---|
| `npm run dev` | Entwicklungsserver. Offline ist hier abgeschaltet. |
| `npm run build` | Baut die App nach `dist/`. |
| `npm run typecheck` | Prüft die Typen in App, Tests, Konfiguration und `scripts/`. |
| `npm test` | Führt die automatischen Tests aus (`tests/`, etwa 2 Sekunden), siehe "Automatische Tests". |
| `npm run test:watch` | Wie `npm test`, wiederholt die Tests bei jeder Änderung. |
| `npm run preview` | Zeigt den fertigen Build lokal an. |
| `npm run wlan` | Baut und startet HTTPS auf Port 4173 fürs iPad im selben WLAN. |
| `npm run deploy` | Prüft, testet, baut und lädt die App zu Cloudflare Pages hoch (nur ohne offene Änderungen), siehe unten. |
| `npm run cloudflare` | Nur der Bau-Teil davon: prüft, testet, baut (ohne `.htaccess`). |
| `npm run deploy:sftp` | Prüft, testet, baut und lädt per SFTP auf einen Webhoster mit Apache, siehe unten. |
| `npm run android` | Prüft, testet und baut die Android-App als Debug-APK (zum Ausprobieren), siehe "Android-App". |
| `npm run android:release` | Wie oben, aber signiert zum Verteilen, fragt das Passwort ab, siehe "Release-Signierung". |

`npm run build` prüft keine Typen, denn Vite entfernt sie nur. Vor jedem Commit deshalb
`npm run typecheck`, `npm test` **und** `npm run build` ausführen.

## Automatische Tests

Seit Etappe 4.34 mit [Vitest](https://vitest.dev). Die Tests laufen ohne Browser: `jsdom` stellt die
Browser-Teile bereit (DOMParser, Blob), `fake-indexeddb` eine leere Datenbank je Testdatei.
Einstellungen in `vitest.config.ts`, Tests in `tests/`:

| Datei | Prüft |
|---|---|
| `migrations.test.ts` | Erster Start und die Umstellung alter Datenbanken (Version 8, 9, 12 und 13) bis zur aktuellen |
| `backup.test.ts` | Backup sichern und auf leerem Gerät einlesen (alle Felder, Fotos, Nummern), Sammelbackup, Backups der Version 2, Kennungen beim Umzug und bei Kopien, fremde und beschädigte Dateien |
| `master-entries.test.ts` | Gleichheit von Namen (`nameKey`, `entryKey`), Vorgaben, Prüfen von Einträgen aus Dateien, Inhalt einer Listen-Datei für die Meldung (`describeEntries`) |
| `master-merge.test.ts` | Stammdaten anlegen und zusammenführen (`addMaster`, `mergeMaster`) |
| `list-import.test.ts` | Excel lesen (beide Speicherarten) und den Import mit allen Zeilen-Zuständen |
| `uids.test.ts` | Neue uids für jeden Eintrag, Änderungszeiten (was zählt als Änderung, was nicht), uid nur einmal |
| `text-blocks.test.ts` | Textbausteine nach Kategorie, Notiz-Zeilen ein/aus (auch mehrzeilig), Piktogramme, Gewerk zur Kategorie (`tradeForCategory`) |
| `history.test.ts` | Rückgängig/Wiederholen, Zusammenfassen beim Tippen, Grenze von 50 Schritten |
| `control-fields.test.ts` | Aufzählungen erkennen, Vorgabe der Veranlassung |
| `htaccess.test.ts` | Zugriffssperre (Prüfung von IP und Pfad, Einsetzen an der Marke), Content-Security-Policy |

Hilfen in `tests/helpers/`: `database.ts` legt eine Datenbank im Aufbau einer alten Version an und
lädt `db.ts` danach frisch, sodass die Umstellungen laufen. `xlsx.ts` baut kleine Excel-Dateien.

- **Neue Datenbank-Version:** In `migrations.test.ts` einen Fall ergänzen, der eine Datenbank der
  bisherigen Version mit typischen Daten anlegt und prüft, was danach da sein muss.
- **Neues Backup-Feld:** In `buildProject` (`backup.test.ts`) setzen und nach dem Einlesen prüfen.
- Module, die beim Laden Fenster aus `index.html` suchen (z. B. `list-import.ts`), lassen sich nicht
  direkt testen. Darum steckt die Logik in eigenen Modulen ohne Fenster (z. B. `list-import-plan.ts`).
- Oberfläche und PDF-Bericht sind nicht abgedeckt, die werden weiter im Browser geprüft.

## Veröffentlichen (Cloudflare Pages)

Die App lässt sich über Cloudflare Pages ausliefern. Hochgeladen wird direkt vom eigenen Rechner
(Direkt-Upload mit `wrangler`); eine Verbindung zwischen Cloudflare und GitHub ist nicht nötig.

**Einmalig einrichten** (Anmeldedaten nie in Dateien):

1. `npx wrangler login` im Projektordner – öffnet den Browser zum Anmelden bei Cloudflare. wrangler merkt
   sich die Anmeldung auf diesem Rechner (nicht im Projekt).
2. `npx wrangler pages project create baumaengel --production-branch main` legt das Pages-Projekt an.
   Anderer Name: in `.deploy.local` `CF_PAGES_PROJECT=<name>` setzen.
3. `npm run deploy` – der erste Upload. Danach läuft die App unter `https://<projekt>.pages.dev` (ist der
   Name vergeben, nennt Cloudflare eine andere Adresse).
4. Eigene Domain im Dashboard unter Workers & Pages → Projekt → "Benutzerdefinierte Domains" eintragen.
   Liegt sie im selben Cloudflare-Konto, legt Cloudflare den DNS-Eintrag selbst an.

**Updates:** `npm run deploy` (`scripts/deploy-cloudflare.ts`). Es bricht ab, solange es nicht committete
Änderungen gibt, damit online immer genau ein Git-Stand liegt. Dann `npm run cloudflare` (Typprüfung,
Tests, Build; danach wird `dist/.htaccess` gelöscht, die gilt nur für Apache) und Upload von `dist/` mit
`--branch main` (ohne das entstünde nur eine Vorschau). Cloudflare zeigt bei jeder Version den Commit an.
Die Geräte übernehmen die neue Version beim nächsten Öffnen von selbst.

- **Abbrüche beim Upload** ("Failed to upload files", im Protokoll unter `~/.config/.wrangler/logs/`
  `fetch failed` / `ECONNRESET`): Meist ist eine wackelige Verbindung schuld (WLAN, Router).
  `npm run deploy` versucht es bis zu viermal mit 10 Sekunden Pause. Schon hochgeladene Dateien
  überspringt Cloudflare, jeder Versuch kommt also weiter. Hilft das nicht: später erneut, in einem
  anderen Netz oder per Hand (unten).
- **Nur über IPv4** (seit 4.58): In manchen Netzen brechen große Uploads über IPv6 ab, über IPv4 nicht.
  Nennt der Rechner für Cloudflare zuerst die IPv6-Adresse, nimmt Node sie. Darum startet `npm run deploy`
  wrangler mit `--dns-result-order=ipv4first --no-network-family-autoselection` (`ipv4NodeOptions` in
  `scripts/cloudflare-deploy-plan.ts`). Gilt nur für den Upload, nicht für Build und Tests.
- wrangler legt im Projekt den Ordner `.wrangler/` an; er steht in `.gitignore`, sonst hielte
  `npm run deploy` den Stand für nicht committet.
- `wrangler` ist als Entwicklungs-Paket in `package.json`. Das Installationsskript seines Pakets `workerd`
  (lokale Cloudflare-Laufzeit) blockiert npm; das ist in Ordnung, fürs Hochladen wird es nicht gebraucht.
- `public/_headers` setzt die Sicherheits-Header (dieselbe Content-Security-Policy wie `.htaccess`, das
  prüft `tests/htaccess.test.ts`) und das dauerhafte Zwischenspeichern von `assets/`. `index.html`, `sw.js`
  und das Manifest behalten den Standard von Cloudflare (bei jedem Laden nachfragen), sonst kämen Updates
  nicht an.

**Ausweg: Hochladen per Hand im Dashboard**, wenn `npm run deploy` an der Leitung scheitert:

1. Alles committen, dann `npm run cloudflare` (Typprüfung, Tests, Build; löscht `dist/.htaccess`).
2. Den **Inhalt** von `dist/` als ZIP packen, `index.html` und `_headers` gehören in die oberste Ebene der
   ZIP, nicht in einen Unterordner. Ohne `zip`-Programm geht es mit Python:
   ```
   cd dist && python3 -I -c "import os,zipfile; z=zipfile.ZipFile(os.path.expanduser('~/Downloads/baumaengel.zip'),'w',zipfile.ZIP_DEFLATED); [z.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),'.')) for r,_,fs in os.walk('.') for f in fs]; z.close()"
   ```
   Etwa 3,8 MB und gut 230 Dateien.
3. Dashboard → Workers & Pages → Projekt → "Create deployment", Umgebung **Production** (nicht Preview),
   ZIP hochladen, bestätigen.
4. Prüfen: Die eigene Adresse lädt, nach etwa einer Minute steht auf der Startseite "Offline bereit".

Beim Prüfen von außen bedenken: Cloudflare liefert für **jede unbekannte Adresse die Startseite mit 200**
aus (auch für `/_headers` oder eine fehlende Datei). Ob eine Datei wirklich oben ist, zeigt also nur der
Vergleich des Inhalts mit `dist/`, nicht der Statuscode. `/index.html` leitet Cloudflare mit 308 auf `/` um.

**Zugriff:** Ohne weitere Einstellung ist die App für jeden mit der Adresse erreichbar, auch unter
`<projekt>.pages.dev`. Schützen lässt sie sich mit Cloudflare Access (z. B. Code per E-Mail oder Anmeldung
über Microsoft). Die Geräte sollen nur die eigene Domain benutzen.

**Umzug der Geräte:** Die Daten im Browser hängen an der Adresse. Was unter einer alten Adresse liegt, ist
unter der neuen nicht zu sehen: dort zuerst "Sichern und Importieren" → "Alle Projekte sichern" (und
"Listen sichern"), dann unter der neuen Adresse importieren und die App neu auf den Home-Bildschirm legen.
Die Android-App betrifft das nicht, sie bringt ihre Dateien selbst mit.

## Veröffentlichen (Webhoster mit Apache, SFTP)

Die App kann auf einer (Sub-)Domain bei einem beliebigen Webhoster liegen. Sie ist nur eine Sammlung fertiger
Dateien (`dist/`): kein PHP, keine Datenbank, kein Node auf dem Server. Die Daten liegen auf den Geräten,
der Server liefert nur die App aus. Gebaut wird lokal, `.node-version` nennt die getestete Node-Version.

**Was der Server braucht**

- HTTPS mit gültigem Zertifikat (z. B. kostenlos über Let's Encrypt) und "HTTPS erzwingen".
  Ohne HTTPS gehen Offline-Betrieb, Kamera und "Zum Home-Bildschirm" nicht. Zusätzlich wechselt ein kleines
  Skript ganz oben in `index.html` von `http://` auf `https://` (außer bei `localhost` und IP-Adressen),
  denn `http` und `https` sind für den Browser verschiedene Adressen mit getrenntem Speicher.
- Apache mit `.htaccess`. `public/.htaccess` setzt die Dateitypen (`.wasm`,
  `.webmanifest`, `.mjs`, `.woff2`), ein paar Sicherheits-Header und das Zwischenspeichern: `index.html`,
  `sw.js`, `registerSW.js` und das Manifest nie lange, sonst kommen Updates nicht an; `assets/` dauerhaft.
  Alles steht in `<IfModule>`, ein fehlendes Modul führt also nicht zu einem Serverfehler (Ausnahme:
  die Zugriffssperre, siehe unten).
- **Content-Security-Policy** (seit 4.38, in `public/.htaccess`): Die App lädt nur eigene Dateien und spricht
  nur mit dem eigenen Server; `blob:`/`data:` für Fotos und PDF.js, `'wasm-unsafe-eval'` für die
  Bild-Decoder von PDF.js (gescannte Pläne), dazu der Hash des kleinen https-Skripts in `index.html`.
  Ändert sich dieses Skript, muss der Hash mit; das prüft `tests/htaccess.test.ts`. Für die geplante
  Microsoft-Anmeldung kommen `login.microsoftonline.com` und `graph.microsoft.com` dazu.
- **Zugriffssperre** (seit 4.38, wird beim Deploy eingesetzt): Aus dem Büronetz ohne Passwort, von überall
  sonst nur mit Benutzer und Passwort (Apache "Basic Auth"). Die IP und der Pfad der Passwortdatei stehen
  **nicht im Repo**, sondern in `.deploy.local`:
  ```
  ALLOW_IPS=<öffentliche IP des Büros>, mehrere mit Leerzeichen, auch Netze wie 203.0.113.0/24
  HTPASSWD_FILE=<absoluter Pfad der Passwortdatei auf dem Server>
  ```
  `npm run deploy:sftp` ersetzt die Zeile `# @ZUGRIFF@` in `public/.htaccess` durch den Block aus
  `scripts/access-block.ts`. Fehlen beide Angaben, wird ohne Sperre hochgeladen (mit Warnung), fehlt eine,
  bricht der Deploy ab. Der Block steht absichtlich nicht in `<IfModule>`: Lieber ein Serverfehler als
  eine unbemerkt offene Website.
  - **Passwortdatei anlegen** (Name frei wählbar, hier `baumaengel`; das Passwort fragt openssl ab):
    `printf 'baumaengel:%s\n' "$(openssl passwd -apr1)" > htpasswd`, dann die Datei per SFTP an den Ort
    von `HTPASSWD_FILE` hochladen, möglichst außerhalb des Webordners. Weitere Personen: je eine Zeile.
  - **Vor dem ersten Einschalten prüfen**, ob der Server die echte Besucher-IP sieht oder die eines
    vorgeschalteten Proxys (sonst fragt auch das Büro nach dem Passwort), und die Sperre erst in einem
    Testordner ausprobieren.
  - Das Manifest wird mit Anmeldedaten geladen (`useCredentials` in `vite.config.ts`), sonst ließe sich
    die App außerhalb des Büros nicht installieren. Installierte Apps laufen offline weiter, auch wenn die
    Sperre greift; neue Versionen kommen an, sobald das Gerät im Büronetz ist oder das Passwort eingegeben wurde.
- Etwa 10 MB Platz. Die Subdomain zeigt direkt auf den Ordner mit `index.html` (kein Unterordner,
  sonst müsste `base` in `vite.config.ts` angepasst werden).

**Einmalig einrichten**

1. Im Projektordner die Datei `.deploy.local` anlegen (ist nicht in Git):
   ```
   SFTP_HOST=<Host aus den Zugangsdaten>
   SFTP_USER=<SFTP-Benutzer>
   SFTP_DIR=<Ordner der Subdomain, in dem index.html liegen soll>
   ```
   Das Passwort kommt dort nicht hinein.
2. `npm run deploy:sftp` – prüft, baut und lädt hoch (`scripts/deploy-sftp.ts`). `sftp` fragt im Terminal nach
   dem Passwort, beim allerersten Mal außerdem, ob dem Server vertraut werden soll (`yes`).

Wer das Passwort nicht jedes Mal eingeben will, hinterlegt beim Hoster für den SFTP-Benutzer einen
SSH-Schlüssel (`ssh-keygen -t ed25519`, dann den Inhalt von `~/.ssh/id_ed25519.pub` eintragen).

**Updates:** `npm run deploy:sftp`. Die Geräte übernehmen die neue Version beim nächsten Öffnen von selbst.
Hochgeladen wird erst alles andere, zum Schluss `index.html` und der Service Worker. So verweist eine
neue Version nie auf Dateien, die noch fehlen. Alte Dateien in `assets/` bleiben liegen und stören nicht;
wer aufräumen will, löscht den Ordner `assets/` per SFTP und ruft danach `npm run deploy:sftp` auf.

Ohne Terminal geht es auch mit einem SFTP-Programm wie FileZilla: den **Inhalt** von `dist/` in den
Ordner der Subdomain ziehen, auch die versteckte Datei `.htaccess`.

**Erstes Öffnen:** Der Service Worker lädt alle gut 200 Dateien nacheinander in den Offline-Speicher. Mit
normalem Internet dauert das etwa 40 Sekunden bis eine Minute. Die Startseite zeigt so lange "Offline wird
eingerichtet …" und danach von selbst "Offline bereit". Erst dann funktioniert die App ohne Netz.

**Worauf man achten muss**

- **Nur diese eine Adresse benutzen.** Die Daten im Gerät hängen an der Adresse (siehe Zertifikate unten).
  Auf den Geräten die App nur über die Subdomain öffnen und auf den Home-Bildschirm legen.
- **Umzug vom WLAN-Test:** Was unter `https://<IP>:4173` auf einem Gerät liegt, ist unter der neuen Adresse
  nicht zu sehen. Dort zuerst "Alle Projekte sichern", dann unter der neuen Adresse "Projekte importieren".

## Android-App (Capacitor)

Dieselbe App gibt es zusätzlich als Android-App, im Test auf einem Galaxy Tab S7 FE. Capacitor packt
`dist/` in eine Android-Hülle (Ordner `android/`). Grund: Eine App darf Fotos direkt in die Galerie
speichern, eine Webseite nicht.

**Werkzeuge auf dem Rechner:** Java 21 (`jdk21-openjdk`), `android-udev` für USB, Android SDK in
`~/Android/Sdk` (Kommandozeilenwerkzeuge 23 mit dem neuen Befehl `android sdk` statt `sdkmanager`;
installiert: `platform-tools`, `platforms/android-36`, `build-tools/35.0.0`). `android/local.properties`
nennt den SDK-Pfad und ist nicht in Git. Capacitor 8.6.2 verlangt compileSdk 36 und Java 21.

**Bauen:** `npm run android` – baut die Web-App im Modus `android` (ohne Service Worker, siehe
`vite.config.ts`), kopiert sie mit `cap sync` in die Hülle und baut mit Gradle eine Debug-APK:
`android/app/build/outputs/apk/debug/app-debug.apk`. Danach liegt in `dist/` die Android-Fassung;
`npm run deploy` baut für die Webseite ohnehin neu.

**Was in der App anders ist (`src/native.ts`):**
- "Aufnehmen" nutzt die Kamera-Erweiterung, und zwar bewusst das ältere `getPhoto`: Das neue
  `takePhoto` (Camera 8) nimmt das Ergebnis an Capacitor vorbei entgegen und verliert es, wenn Android
  die App inzwischen beendet hat (Protokoll: "Unable to find a Capacitor plugin to handle requestCode").
- **Galerie-Album:** Die Kamera-Erweiterung kann nur nach DCIM speichern. Darum `saveToGallery: false`
  und eine eigene kleine Android-Erweiterung `android/app/src/main/java/de/baumaengel/app/GalleryPlugin.java`
  (angemeldet in `MainActivity.java`): legt das Foto in voller Auflösung über den MediaStore nach
  `Bilder/Baumängel`, die Galerie zeigt das als Album "Baumängel". Ohne Berechtigung, ab Android 10.
- **Beenden durch Android:** Auf Geräten mit wenig Arbeitsspeicher (Tab S7 FE) beendet Android die App
  oft beim ersten Kamerastart einer Sitzung. Vor der Aufnahme steht deshalb im `localStorage`
  (`baumaengel-foto-fuer`), zu welchem Mangel das Foto gehört. Nach dem Neustart liefert Capacitor das
  Foto über `appRestoredResult` (Erweiterung `@capacitor/app`) nach; `saveRestoredPhoto` in `main.ts`
  speichert es und öffnet den Mangel. Testen: Während die Kamera offen ist,
  `adb shell am kill de.baumaengel.app` (genau wie Android bei Speichermangel). Die Entwickleroption
  "Aktivitäten nicht speichern" ist dafür zu grob: Sie startet die App auch nach jeder Dateiauswahl neu.
- **Noch nicht abgesichert:** Dateiauswahl (Plan-PDF, Fotos aus der Galerie, Backup importieren) läuft
  über das Auswahlfenster des WebViews. Beendet Android die App währenddessen, ist die Auswahl verloren.
  Kam im Test ohne Entwickleroption nicht vor (die Auswahl braucht kaum Speicher).
- Backups und Berichte: Herunterladen gibt es in der Hülle nicht. `saveFile` schreibt die Datei
  stückweise nach `Documents/Baumaengel/` (ab Android 11 ohne Berechtigung, die App darf dort nur ihre
  eigenen Dateien ändern; gibt es den Namen schon von einer früheren Installation, kommt die Uhrzeit dazu).
  Der Bericht öffnet sich danach gleich in der PDF-App (seit 4.35, `openNativeFile` in `native.ts` und die
  Erweiterung `FileViewerPlugin.java`, die die Datei über den FileProvider weitergibt). Ohne festgelegte
  Standard-App fragt Android einmal nach ("Immer" merkt die Wahl). Backups und Listen werden nur gespeichert.
- Links mit `target="_blank"` (Google Maps) gibt die App an Android weiter, damit die Maps-App öffnet.
- Kein Service Worker: Alle Dateien stecken in der APK. Updates der App gibt es nur mit neuer APK.
- Die Daten der App liegen getrennt von denen in Chrome (andere Adresse: `https://localhost`).
  Umzug wie immer über "Alle Projekte sichern" und "Projekte importieren".
- Keine automatische Sicherung ins Google-Konto und kein Mitnehmen beim Geräteumzug (seit 4.37:
  `allowBackup="false"` im Manifest, ab Android 12 `res/xml/data_extraction_rules.xml`). Dienstliche Daten sollen
  nicht im privaten Google-Konto des Geräts landen. Gesichert wird nur über die Backups der App.
- **JPEG-Packen auf Android:** `canvas.toBlob` wartet in Android auf "Leerlauf" und brauchte auf dem
  Tab S7 FE ohne Berührung jedes Mal rund 4 Sekunden (gemessen über die Debug-Schnittstelle), `toDataURL`
  50 bis 110 ms. `canvasToJpeg` in `photos.ts` nimmt deshalb auf Android `toDataURL`, sonst `toBlob`.

**Fehlersuche auf dem Tablet:** Die Debug-APK lässt sich mit Chrome-Werkzeugen untersuchen:
`adb shell cat /proc/net/unix | grep webview_devtools_remote`, dann
`adb forward tcp:9333 localabstract:<Name>`; danach ist die App unter `http://127.0.0.1:9333`
erreichbar (z. B. mit puppeteer-core). Abstürze und Beenden: `adb logcat -d -b crash` bzw. nach
"has died" suchen.

**App-Symbol und Startbild:** `sh scripts/android-icons.sh` erzeugt alle Größen in `android/app/src/main/res`
aus dem Logo-Symbol (dasselbe wie `scripts/app-icon.svg` für die Web-Icons). Braucht ImageMagick. Das
adaptive Symbol bleibt im sicheren Kreis (66 von 108 Einheiten), damit es bei jeder Launcher-Form ganz
sichtbar ist.

**Fehlersuche gilt nur für Debug-APKs:** Die Release-APK lässt sich nicht mit den Chrome-Werkzeugen
untersuchen (so gewollt). Zum Nachsehen auf dem Tablet vorübergehend eine Debug-APK auf einem Testgerät nehmen.

### Release-Signierung (seit 4.36)

Die Geräte im Einsatz bekommen die **Release-APK** (`npm run android:release`). Die Debug-APK
(`npm run android`) ist mit dem automatischen Testschlüssel des PCs signiert und nur zum Ausprobieren.

- **Schlüssel:** `~/.baumaengel-signing/baumaengel-release.jks` (PKCS12, Alias `baumaengel`, gültig bis ca. 2054),
  außerhalb des Repos; `*.jks` und `*.keystore` stehen in `.gitignore`. Anderer Ort: Umgebungsvariable
  `BAUMAENGEL_KEYSTORE`.
- **Passwort:** steht in keiner Datei. `scripts/android-release.sh` fragt es verdeckt ab und gibt es nur an
  diesen Build weiter (Gradle ohne Hintergrunddienst). `android/app/build.gradle` liest es aus der Umgebung.
- **Version:** `versionCode` = Anzahl der Commits, `versionName` = Etappe aus dem letzten Commit (mit "+",
  wenn es nicht committete Änderungen gab). Android installiert ein Update nur, wenn die Nummer nicht
  kleiner ist als die installierte.
- **Schlüssel und Passwort sicher verwahren** (z. B. Kopie auf verschlüsseltem Stick bzw. Passwortmanager,
  am besten an einem zweiten Ort). Ohne beide lässt sich keine Version mehr über die installierte spielen:
  Dann müsste die App auf jedem Tablet gelöscht und neu installiert werden, samt Backup und Wiederherstellung.
- **Schlüssel anlegen** (einmalig, Passwort wird abgefragt):
  `mkdir -p ~/.baumaengel-signing && chmod 700 ~/.baumaengel-signing`, dann
  `/usr/lib/jvm/java-21-openjdk/bin/keytool -genkeypair -keystore ~/.baumaengel-signing/baumaengel-release.jks -storetype PKCS12 -alias baumaengel -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Baumaengel-App"`
- **Installieren:** `adb install -r android/app/build/outputs/apk/release/app-release.apk`. Updates gehen
  so ohne Datenverlust. Debug- und Release-APK haben verschiedene Schlüssel und lassen sich nicht
  übereinander installieren.
- **Umstieg eines Geräts von Debug auf Release** (die App muss dafür einmal gelöscht werden, das löscht ihre
  Daten): vorher in der App "Alle Projekte sichern" **und** "Listen sichern" (Firmen, Personen, Textbausteine usw.
  stecken nicht in den Projekt-Backups), Dateien liegen in `Documents/Baumaengel` und bleiben dort.
  Dann `adb uninstall de.baumaengel.app`, Release-APK installieren, "Projekte importieren" und
  "Listen importieren", Profil neu anlegen (Profile gehören zum Gerät und sind in keinem Backup).

## Projektaufbau

```
index.html            Seite mit allen Ansichten und Fenstern, lädt src/main.ts
vite.config.ts        Build, PWA, WLAN-Vorschau
tsconfig.json         TypeScript-Einstellungen für src/ und tests/ (Browser)
tsconfig.node.json    TypeScript-Einstellungen für vite.config.ts, vitest.config.ts und scripts/ (Node)
vitest.config.ts      Automatische Tests (npm test)
tests/                Tests und Hilfen, siehe "Automatische Tests"
scripts/
  copy-pdfjs-assets.ts  kopiert PDF.js-Hilfsdateien nach public/pdfjs (läuft vor dev und build)
  make-cert.ts          Zertifikate für den WLAN-Test
  android-icons.sh      App-Symbol und Startbild der Android-App
  android-release.sh    signierte Release-APK bauen (npm run android:release)
  deploy-cloudflare.ts  lädt dist/ zu Cloudflare Pages hoch (npm run deploy)
  cloudflare-deploy-plan.ts  Projektname und wrangler-Aufruf dazu (getestet)
  deploy-sftp.ts        lädt dist/ per SFTP hoch (npm run deploy:sftp), setzt dabei die Zugriffssperre ein
  access-block.ts       baut die Zugriffssperre (IP frei, sonst Passwort) aus .deploy.local
public/               Logo, Icons, .htaccess (Apache), _headers (Cloudflare); public/pdfjs wird erzeugt und ist nicht in Git
src/
  types.ts            zentrale Typen: Project, Plan, Defect, Importance, Photo, BackupFile ...
  main.ts             Plan-Ansicht: Zoom, Finger, Punkte, Bearbeitungsfenster, Mängelliste
  home.ts             Startseite: Projektliste, Suche, Backup-Knöpfe, Speicher-Anzeige
  profiles.ts         Fenster "Wer arbeitet gerade?", gewähltes Profil für neue Mängel
  project-dialog.ts   Fenster "Neues Projekt" / "Projekt bearbeiten": Name, Adresse, Beteiligte, Bereich
  parties.ts          Beteiligte (Bauherrschaft usw.) und Projektnummer: Liste der Felder für beide Fenster
  inspections.ts      Begehungen: Regeln für die Daten (Sortierung, Termine für die Kopfzeile, Backup prüfen)
  inspections-dialog.ts  Fenster "Begehungen": Liste, eine Begehung mit Teilnehmern bearbeiten
  db.ts               Datenbank: Tabellen, Versionen, alle Lese- und Schreibzugriffe
  defects.ts          Stufen (Mangel/Hinweis/Intern), Erledigt, Termine, Sortierung, Gewerke, Standard-Textbausteine
  backup.ts           ZIP-Export und -Import, Backup-Erinnerung
  report.ts           PDF-Bericht erzeugen (wird erst bei Bedarf geladen)
  report-dialog.ts    Fenster "Bericht erstellen"
  pdf.ts              PDF.js einrichten
  plan-thumb.ts       Plan-Vorschau für die Projektkarten
  photos.ts           Fotos verkleinern, Markierungen zeichnen und prüfen
  photo-editor.ts     Foto ansehen, Pfeile und Kreise, Bildunterschrift
  camera.ts           Kamerafenster für Laptop und PC (Live-Bild, Auslöser)
  maps.ts             Projektadresse als Google-Maps-Link (Menüs und Deckblatt des Berichts)
  divisions.ts        Bereiche (Büros) mit Logos, gewählter Bereich
  native.ts           nur in der Android-App: Kamera mit Galerie-Album, Speichern in Documents, Links
  text-blocks.ts      Fenster "Textbaustein": Kategorien mit Piktogramm, Überschrift, Gewerk, Firma und Notizen setzen
  text-block-rules.ts Textbausteine: nach Kategorie ordnen, Notiz-Zeilen ein/aus, Piktogramme, Gewerk zur Kategorie
  choice-dialog.ts    Auswahlfenster für Gewerk, Firma, Person: Suche, Ergänzen, Ändern, Löschen
  party-fields.ts     Eingabefelder der Beteiligten mit "Aus der Liste" (Projekt- und Berichtsfenster)
  master-entries.ts   Stammdaten: Aufbau der Einträge, Vorgaben, feste Kennungen
  master-data.ts      Stammdaten als Datei: "Listen sichern" / "Listen importieren"
  list-import-plan.ts Excel-Vorlage: Zeilen prüfen und den Import planen (ohne Fenster)
  list-import.ts      Excel-Vorlage: Vorschau-Fenster
  xlsx-read.ts        Zellen einer .xlsx lesen (ZIP + XML, ohne eigene Excel-Bibliothek)
  outside-tap.ts      Tippen neben ein Fenster schließt es (wie sein Schließen-Knopf)
  history.ts          Rückgängig/Wiederholen: Verlauf der Änderungen an Mängeln
  control-fields.ts   Angaben zur Baukontrolle: Vorgaben, feste Texte, Aufzählungen erkennen
  bullet-field.ts     Textfeld mit Aufzählungspunkten ("• Aufzählung", Enter setzt fort)
  date-tile.ts        Datumskachel (Datum als Text, unsichtbares Datumsfeld darüber)
  search.ts           gemeinsame Suchregeln für Projektsuche und Mängelliste
  menu.ts, share.ts, status.ts, theme.ts   Menüs, Datei herausgeben, Meldungen, Darstellung
  style.css           alle Styles
```

`src/counter.ts` und die Dateien in `src/assets/` sind Reste der Vite-Vorlage und werden nicht benutzt.

## TypeScript im Projekt

- Typen, die mehrere Dateien brauchen, stehen in `src/types.ts`, alle anderen direkt in der Datei.
- Importe nennen die Endung: `import { openPdf } from './pdf.ts'`.
- Reine Typen kommen mit `import type`.
- Nur Syntax verwenden, die beim Übersetzen einfach wegfällt (`erasableSyntaxOnly`), also kein `enum`.
- `!` ("ist hier sicher nicht leer") und `as` ("ist dieser Typ") prüfen nichts zur Laufzeit. Bei der
  Umstellung wurde so das bisherige Verhalten exakt erhalten. Diese Stellen sind deshalb Versprechen
  und keine Prüfung. In neuem Code ist eine echte Abfrage vorzuziehen, wenn ein Wert wirklich fehlen kann.
- Daten von außen (Backups) sind bewusst locker typisiert (`IncomingBackupFile`, `unknown`) und
  werden beim Einlesen Wert für Wert geprüft.

## Regeln für gespeicherte Daten

**Datenbank (`db.ts`):** Der Name ist `baumaengel`, aktuell gilt Version 14.

- Bestehende `db.version(...)`-Blöcke nie ändern. Änderungen kommen als neue Version mit `.upgrade(...)`.
- Geänderte Felder auch in `types.ts` nachziehen.
- PDFs und Fotos liegen als `ArrayBuffer`, weil Safari mit Blobs in IndexedDB Probleme hatte.
- **Zwei Kennungen (seit 4.42, DB-Version 14):** `id` ist die fortlaufende Nummer auf diesem Gerät, und nur
  darüber verweisen die Daten hier aufeinander (`projectId`, `planId`, `pinId`, `lastPlanId`,
  `inspectedPlanIds`). `uid` (eindeutiger Index `&uid` in projects, planMeta, defects, photos) ist weltweit
  eindeutig und auf allen Geräten gleich; daran erkennen Backup und später der SharePoint-Abgleich einen
  Eintrag wieder. Regel: innen ids, nach außen uids. Neue uids vergeben `addProject`, `addPlan`, `addPin`
  und `addPhoto` (außer ein Backup bringt sie mit). `updatedAt` gibt es jetzt auch bei Plänen, Mängeln und
  Fotos: `savePin`, `restorePin` (Rückgängig gilt als neue Änderung), `updatePhoto`, `replacePlan` und
  `setPlanOrder` (nur verschobene Pläne) setzen es; Seitenzahl und Vorschau eines Plans nicht, die ergänzt
  jedes Gerät selbst. Lösch-Vermerke gibt es bei Projektdaten bewusst nicht (anders als bei den
  Stammdaten): Ein Projekt bearbeitet immer nur ein Gerät (geplante Reservierung), dessen Stand gilt als
  Ganzes, was darin fehlt, ist gelöscht.

**Backup (`backup.ts`):** Ein ZIP mit `projekt.json`, `plaene/`, `fotos/` und `bericht/`, aktuell Format-Version 11.

- Alte Backups müssen importierbar bleiben: ohne Nummern, mit `status` statt Wichtigkeit, Fotos nur
  als Dateiname, ohne `report`, `textBlocks`, `trades` und `createdBy`, mit den alten Stufen
  `wichtig`/`relevant` (werden in `readMarking` zu Mangel/Intern).
- Ein Backup einer neueren Version lässt sich in einer älteren App nicht einlesen (z. B. 7 in einer App mit 6). Alle Geräte sollten
  deshalb dieselbe App-Version haben (sie aktualisieren sich von selbst, sobald sie die App öffnen).
- Bei Änderungen am Format `VERSION` erhöhen. `BackupFile` beschreibt, was geschrieben wird,
  `IncomingBackupFile`, was ankommen kann.
- Ein Import legt immer ein neues Projekt an und überschreibt nie ein vorhandenes.
- Kennungen (seit Version 10): Projekt, Pläne, Mängel und Fotos bringen `uid` und `updatedAt` mit. Sind alle
  uids gültig, untereinander verschieden und auf dem Gerät noch frei (`keptUids`, `uidsInUse`), behält der
  Import sie, z. B. beim Umzug auf ein neues Gerät oder eine neue Adresse. Sonst (zweiter Import desselben
  Backups, ältere Backups ohne uids) bekommt alles neue uids: Es ist dann eine Kopie.

**Sammelbackup ("Alle Projekte sichern" auf der Startseite):** Alle Projekte in einem ZIP. Jedes Projekt liegt in
einem eigenen Ordner (`projekte/01 Name/`) mit genau dem Inhalt eines einzelnen Backups, dazu kommt
`sammlung.json` (Format `baumaengel-sammelbackup`, Version 1) mit der Liste der Ordner.

- Bewusst kein ZIP im ZIP: Sonst lägen beim Erstellen auf dem iPad alle Daten zweimal im Speicher.
- "Projekte importieren" erkennt beide Arten selbst (`importBackup` in `backup.ts`). Beim Sammelbackup
  fragt die App vorher nach und sagt, welche Projekte es schon gibt (die kommen als Kopie dazu).
  Scheitert ein Projekt, geht es mit den übrigen weiter, die Meldung nennt das gescheiterte.
- Nach "Datei sichern" gilt jedes enthaltene Projekt als gesichert (Backup-Erinnerung).
- Das ganze ZIP entsteht im Arbeitsspeicher. Bei sehr vielen großen Projekten kann das auf dem iPad
  knapp werden, dann einzelne Projekte sichern.

## Worauf man achten muss

- **Zertifikate:** `scripts/make-cert.ts` erzeugt eine neue Zertifizierungsstelle, sobald die IP-Adresse
  nicht mehr passt oder das Zertifikat bald abläuft. Sie muss dann neu aufs iPad. Port 4173 bleibt
  fest, sonst wären die Daten auf dem iPad "weg" (IndexedDB hängt an der Adresse). `.cert/` enthält
  einen geheimen Schlüssel und gehört nicht in Git.
- **Speicher auf dem iPad:** höchstens ca. 16 Mio. Pixel pro Zeichenfläche. PDFs und Fotos werden
  deshalb nacheinander verarbeitet, und im Bericht ist immer nur ein PDF geöffnet.
- **Bereiche (z. B. Büros oder Arbeitsplätze):** jeder mit eigenem Logo. Sie stehen fest in
  `divisions.ts`, die Logos in `public/bereiche/` (Bericht mit weißem, Leiste mit durchsichtigem
  Hintergrund). Ausgeliefert werden die Platzhalter "Arbeitsplatz 1" bis "Arbeitsplatz 3", Namen und
  Logos lassen sich dort einfach austauschen. Jedes Projekt speichert die **id** des
  Bereichs in `division` (`null` = "Ohne Bereich"), sie reist im Backup mit (ab Format 5) und darf sich daher
  nie ändern. Unbekannte ids zählen als "Ohne Bereich". Antippen des Logos oben links wählt den Bereich; die
  Startseite zeigt nur dessen Projekte, die Wahl steht wie das Profil im `localStorage`
  (`baumaengel-division`). Neue Projekte kommen in den gewählten Bereich, ändern lässt er sich in
  "Projekt bearbeiten". Das Standardlogo im Bericht ist das des Bereichs, ohne Bereich das App-Logo
  (`public/logo.png`). "Alle Projekte sichern" sichert alle Projekte aller Bereiche. Projekte von vor DB-Version 8 sind
  "Ohne Bereich".
- **Karte:** "In Google Maps" in den "…"-Menüs (Projektkarte und Projekt) und die Adresse auf dem
  Deckblatt des Berichts öffnen `https://www.google.com/maps/search/?api=1&query=…`. Das geht auf iPad,
  Android, Surface und PC gleich (App, falls installiert, sonst Webseite). Die automatische Erkennung von
  Adressen und Telefonnummern durch das iPad ist per `format-detection` in `index.html` abgeschaltet,
  sonst öffnete sie Apple Karten. In einem PDF erkennt das iPad Adressen trotzdem selbst.
- **Fotos aufnehmen:** Auf iPad und Handy öffnet "Aufnehmen" die Kamera-App des Geräts
  (`<input capture>`). Browser am Computer ignorieren `capture` und zeigen nur die Dateiauswahl. Dort
  öffnet die App ein eigenes Kamerafenster (`camera.ts`, `getUserMedia`). Unterschieden wird über
  `(pointer: coarse)`: Finger als Hauptbedienung = Kamera-App. Die Kamera geht nur über https oder
  localhost. Geht sie nicht (verweigert, keine Kamera), bietet das Fenster "Datei wählen" an.
  Edge und Chrome brechen manchmal mit "Timeout starting video source" ab (`AbortError`, z. B. am
  Surface oder wenn ein anderes Programm die Kamera hat). Darum versucht `camera.ts` nacheinander:
  mit Wunschgröße 1920×1080, ohne Größe, dann beliebige Kamera. Danach gibt es "Erneut versuchen".
- **Teilen auf dem iPad:** `navigator.share` geht nur direkt nach einem Fingertipp. Darum läuft das
  Sichern in zwei Schritten (erst erstellen, dann "Datei sichern" antippen).
- **PDF.js** verbraucht die übergebenen Daten. Wer sie danach noch braucht, gibt eine Kopie weiter.
- **Mängel-Nummern** werden einmal vergeben und nie neu verteilt, damit verschickte Berichte stimmen.
- **Profile** sind keine Konten: Es gibt kein Passwort, jeder kann jedes Profil wählen. Sie liegen in der
  Tabelle `profiles` und kommen nicht ins Backup. Welches gewählt ist, steht wie die Darstellung im
  `localStorage` (`baumaengel-profile`). Ein Mangel speichert in `createdBy` den **Namen**, nicht die id,
  damit er im Backup mitreist und erhalten bleibt, wenn das Profil gelöscht wird. `null` heißt unbekannt
  (Mängel von vor den Profilen oder ohne gewähltes Profil erfasst). "Erfasst von" lässt sich nicht ändern.
- **Adresse eines Projekts:** Es gibt nur eine, sie steht in `reportSettings.address`. Das Fenster
  "Neues Projekt", "Projekt bearbeiten" und das Berichtsformular ändern alle dasselbe Feld. Deshalb war
  dafür keine neue DB- oder Backup-Version nötig. Ältere Projekte haben eine Adresse nur, wenn der Bericht
  schon ausgefüllt wurde.
- **Beteiligte und Projektnummer** (Bauherrschaft, Entwurfsverfassende, Bauaufsichtsbehörde,
  Brandschutzdienststelle, Bauleitung, Projektnummer) funktionieren genauso: freie Textfelder in beiden
  Fenstern, gespeichert in `reportSettings` (`owner`, `designer`, `buildingAuthority`, `fireAuthority`,
  `siteManager`, `projectNumber`), keines ist Pflicht. Die Liste steht nur in `src/parties.ts`, beide
  Fenster, der Bericht, Backup und Suche bauen sich daraus. Im Bericht endet das Deckblatt mit der
  Adresse. Danach kommt die Seite "Projektangaben" (`drawProjectInfo`): Beteiligte, Projektnummer,
  Datum und Ersteller als Tabelle, leere fallen weg, ganz ohne Angaben entfällt die Seite. Die Vorschau
  im Berichtsfenster zeigt beide Seiten untereinander. Keine neue DB-Version nötig (keine Indexfelder),
  im Backup ab Version 6. Die Projektnummer steht nicht auf "Projektangaben", sondern auf dem
  Deckblatt unter der Adresse ("Projektnummer: …") und in der Kopfzeile direkt unter der Adresse
  (ohne Bezeichnung). Dafür gibt es `INFO_PAGE_PARTIES`.
- **Begehungen:** Wer an welchem Tag dabei war (Name, Amt/Büro/Firma, seit 4.62 freiwillig Funktion). Liegen als Liste in
  `reportSettings.inspections`, nach Datum sortiert (keine neue DB-Version nötig), im Backup ab Version 7.
  Fenster über das "…"-Menü im Projekt ("Begehungen") und über "Bericht erstellen". Nichts davon ist
  Pflicht, eine Begehung entsteht nur über "Neue Begehung". Die übernimmt das heutige Datum und die
  Teilnehmer der letzten Begehung. Sie legt immer eine neue an (seit 4.57; vorher öffnete sie die von heute,
  und wer ältere Begehungen nachtrug, überschrieb damit die vorige). Gibt es am gewählten Tag schon eine,
  steht unter dem Datum ein Hinweis.
  Aufbau seit 4.59: Liste mit Datumskachel (Monat, Tag, Jahr nur, wenn nicht das laufende), Zahl der
  Teilnehmer und Namen. In der Begehung jeder Teilnehmer als Zeile mit Kürzel (Farbe hängt am Namen),
  Name und Firma. "Teilnehmer hinzufügen" öffnet die Personenauswahl (`choice-dialog.ts`, mit Suche und
  neuer Person samt Firma und Funktion); wer schon eingetragen ist, kommt nicht doppelt. Stift oder
  Antippen der Zeile macht daraus Felder (Name, Firma, darunter Funktion) mit Vorschlägen aus der
  Personenliste und den Begehungen aller Projekte; zu einem bekannten Namen werden Firma und Funktion
  ergänzt. Bleiben Name und Firma leer, fällt die Zeile weg.
  Funktion (seit 4.62): Feld `role` am Teilnehmer, fehlt, wenn leer (ältere Daten und Backups bleiben
  gültig, `readInspections` liest es mit). Kommt beim Auswählen aus der Personenliste mit; in der Zeile
  steht breit "Firma · Funktion", am Telefon (bis 560 px) untereinander. Hat die Person in der Liste noch
  keine Funktion, bekommt sie bei "Fertig" die aus der Begehung (`rememberPeople`); eine vorhandene wird
  nicht überschrieben.
  Im Bericht folgt nach "Projektangaben" die Seite "Teilnehmer der Begehungen", je Begehung eine
  Tabelle, älteste zuerst. Tabellen werden nur zerteilt, wenn sie länger als eine Seite sind. Die
  Funktion steht klein und grau unter dem Namen, die Tabelle bleibt zweispaltig.
  (Die Termine standen in 4.21 kurz auch in der Kopfzeile, das wurde in 4.23 wieder entfernt.)
- **Suche auf der Startseite** durchsucht Projektname sowie Projektname, Adresse, Beteiligte und Projektnummer aus `reportSettings`.
- **Backup-Erinnerung im Projekt** liegt oben links wie Mängelliste und Schnellerfassung. Solange eines
  davon offen ist, wird sie ausgeblendet, neben dem Bearbeitungsfenster wird sie schmaler.
- **Suche in der Mängelliste** durchsucht Nummer und Überschrift. Eine reine Zahl ("12", "#12", "Nr. 12")
  findet den Mangel mit genau dieser Nummer und Überschriften, in denen die Zahl vorkommt. Die Suche gilt
  nur für die Liste, die Filter (Wichtigkeit, Erledigte) gelten für Liste und Plan. Blendet ein Filter
  Treffer aus, sagt die Liste das. Beide Suchen nutzen `search.ts` (Groß/klein, Umlaute und ß egal).
- **Stufen (seit 4.24):** Mangel (rot, Kreis), Hinweis (grün, Raute), Intern (petrol, Quadrat), in dieser
  Reihenfolge. Vorher Wichtig/Relevant/Hinweis: DB-Version 9 und `readMarking` setzen Wichtig auf Mangel
  und Relevant auf Intern um (gleiche Form). Im Code heißt das Feld weiter `importance`, im Bericht
  die Spalte "Art". Welche Stufen in den Bericht kommen, wird beim Erstellen gewählt (siehe Bericht).
- **Stammdaten (seit 4.29):** Listen für alle Projekte liegen in der Tabelle `masterData` (DB-Version 10),
  bisher nur die Gewerke (`kind: 'trade'`), später Kontakte, Textbausteine usw. Jeder Eintrag hat eine feste
  `uid`, `updatedAt` und beim Löschen `deleted: true` statt Entfernen, damit sich Geräte abgleichen können
  (heute per Datei, später SharePoint). Vorgaben haben feste uids aus ihrem Namen (`vorgabe:trade:dach`),
  damit sie auf zwei Geräten nicht doppelt entstehen. Zusammenführen in `mergeMaster`: unbekannte uid kommt
  dazu (außer der Name ist schon da), sonst gilt die neuere Fassung. Grenze: Legen zwei Geräte denselben
  Namen getrennt an, behält jedes seine uid; ein späteres Löschen gilt dann nur für die eigene.
  Startseite, "Sichern und Importieren": "Listen sichern" / "Listen importieren" (JSON, `master-data.ts`).
  Seit 4.48 nennt die Meldung nach dem Einlesen einer Listen-Datei auch, was in ihr steht
  (`describeEntries` in `master-entries.ts`, z. B. "16 Gewerke, 2 Firmen, keine Textbausteine"). Anlass:
  Auf dem Tablet wurde eine alte, vom Tablet selbst gesicherte Datei ohne Textbausteine eingelesen, die
  Meldung "schon alles da" stimmte, half aber nicht weiter. Textbausteine kommen nur aus der Excel-Vorlage
  (oder aus einer Listen-Datei eines Geräts, auf dem die Vorlage schon eingelesen wurde).
- **Firmen und Personen (seit 4.31):** Weitere Stammdaten-Arten `company` und `person`. Personen haben
  `companyUid` (ihre Firma) und `role` (Funktion); zwei gleichnamige Personen in verschiedenen Firmen sind
  zwei Einträge (`entryKey`). DB-Version 11 füllt die Listen einmalig aus vorhandenen Daten (Firmen der
  Mängel, Teilnehmer der Begehungen). Die Kachel "Firma" im Bearbeitungsfenster öffnet das Auswahlfenster
  (`choice-dialog.ts`, gemeinsam mit Gewerk). In den Begehungen hat jede Teilnehmerzeile einen Knopf
  "Aus der Liste wählen" (Name, Firma und seit 4.62 Funktion auf einmal); neue Teilnehmer kommen bei "Fertig" automatisch in
  die Personenliste (`rememberPeople`). Mängel und Begehungen speichern die Namen weiter als Text, eine
  Änderung in der Liste ändert also keine alten Berichte. Die Beteiligten (Projekt/Bericht) bleiben
  freie Textfelder, haben aber seit 4.32 "Aus der Liste" (Umschalter Firmen/Personen im Auswahlfenster;
  eine Person wird als "Name" und darunter "Firma" eingetragen). Neue Begehung (seit 4.32): Die Teilnehmer
  der letzten Begehung, dazu ganz oben das gewählte Profil mit seiner Firma, falls es noch fehlt.
- **Veranlassung und Textbausteine als Listen (seit 4.33):** Stammdaten-Arten `occasion` (Vorschläge für
  "Veranlassung" im Berichtsfenster, Vorgabe aus `OCCASIONS`) und `textblock` (Felder `category` und
  `blockType` 'title'/'note'; gleich ist ein Baustein nur bei gleicher Kategorie und Art, siehe `entryKey`).
  DB-Version 12 ergänzt nur die Vorgaben der neuen Listen. Das Auswahlfenster kennt nur
  `ChoiceKind` (Gewerk, Firma, Person); die Textbausteine haben ihr eigenes Fenster (seit 4.40, unten).
- **Fenster "Textbaustein" (seit 4.40):** Kachel "Textbaustein" in Schnellerfassung und Bearbeitungsfenster.
  Erst die Kategorien als Kacheln mit Piktogramm (`src/assets/textblock-icons/`, Zuordnung über Namen und
  Schreibweisen in `text-block-rules.ts`, sonst ein allgemeines Blatt), dann die Bausteine der Kategorie
  als Chips. Überschrift: Antippen setzt sie (nochmal: leert sie); hat die Kategorie genau eine, wird sie
  beim Antippen der Kategorie gleich gesetzt, außer es steht eine selbst geschriebene Überschrift da.
  Notizen: Antippen hängt den Baustein als eigene Zeile an, nochmal Antippen nimmt genau diese Zeile(n)
  wieder heraus; selbst Geschriebenes bleibt. Gehört die Überschrift schon zu einer Kategorie, öffnet das
  Fenster gleich dort. Jede Änderung läuft über `changePin` (sofort gespeichert, Rückgängig möglich).
  Bausteine kommen über "Listen importieren" (Excel/JSON). Seit 4.59 außerdem unter den Notiz-Bausteinen
  eine Zeile "Eigene Notiz schreiben": "Einfügen" (oder Enter) schreibt sie nur in diesen Mangel,
  "Als Baustein merken" legt sie zusätzlich als Notiz-Baustein der Kategorie an. Beim Schließen wird eine
  angefangene Notiz eingefügt. "Bearbeiten" neben "Notizen" lässt Notiz-Bausteine löschen (Lösch-Vermerk;
  Notizen, in denen sie stehen, bleiben; die Excel-Vorlage bringt gelöschte Bausteine beim nächsten Einlesen
  zurück). Überschriften lassen sich in der App weiterhin nicht anlegen oder löschen.
  Die alte Tabelle `textBlocks` (`DEFAULT_TEXT_BLOCKS`) wird nicht mehr angezeigt, bleibt aber in
  Datenbank und Backup.
- **Gewerk im Textbaustein-Fenster (seit 4.49):** Unter der Überschrift steht der Abschnitt "Gewerk" mit
  allen Gewerken aus der Liste als Chips (Antippen wählt, nochmal Antippen leert). Beim Antippen einer
  Kategorie wird das passende Gewerk vorgewählt (`tradeForCategory` in `text-block-rules.ts`, abgestimmt
  mit dem Nutzer am 16.12.2026): Kabel → Elektro, Rohr → Sanitär / Heizung, Trockenbau → Trockenbau,
  Brandschutzklappe → Lüftung; Tür bewusst ohne Vorwahl. Vorgewählt wird nur ein Gewerk, das in der
  Gewerke-Liste steht. Ein selbst gewähltes Gewerk bleibt stehen; ersetzt wird nur ein leeres oder eines,
  das zu einer anderen Kategorie gehört (Kategorie gewechselt). Der Hinweis "ist vorgewählt" erscheint nur,
  wenn die App das Gewerk gerade gesetzt hat. Gilt für Schnellerfassung und Bearbeitungsfenster.
- **Firma im Textbaustein-Fenster (seit 4.49):** Unter dem Gewerk steht "Firma, die den Mangel beseitigt"
  (Wunsch des Chefs: die gewählte Firma ist die, die den Mangel beheben soll). Es ist dasselbe Feld wie
  "Firma" im Bearbeitungsfenster (`pin.company`). Weil die Firmenliste lang werden kann, gibt es keine Chips,
  sondern einen Knopf, der das Auswahlfenster (`choice-dialog.ts`, liegt mit z-index 11 darüber) öffnet:
  Suche, neue Firma hinzufügen, "Keine Firma". Escape und Tippen daneben schließen nur das Auswahlfenster.
- **Piktogramme in der Mängelliste (seit 4.41):** Stammt die Überschrift eines Mangels aus einer Kategorie
  mit eigenem Piktogramm (`pictogram` in `text-block-rules.ts`), steht es rechts im Eintrag (nicht im
  Bericht). Der Mangel speichert keine Kategorie: Erkannt wird sie an der Überschrift (`categoryOfTitle`),
  ändert man die Überschrift von Hand, verschwindet das Piktogramm. Die Bausteine dafür hält
  `text-blocks.ts` bereit (`loadBlockGroups` beim Öffnen eines Projekts und des Fensters).
- **Excel-Import (seit 4.33):** "Listen importieren" nimmt neben der JSON-Datei auch die Excel-Vorlage
  (Reiter Kontakte, Gewerke, Textbausteine, Veranlassung; Reiter und Spalten werden am Namen in Zeile 1
  erkannt, Reihenfolge egal, Reiter "Anleitung" und unbekannte werden übersprungen). Erst kommt eine
  Vorschau je Reiter: neu, ergänzt, vorhanden, fehlerhaft (mit Zeilennummer und Grund). Übernommen wird
  erst mit "N übernehmen". Regeln: nur ergänzen, nie löschen oder umbenennen; Dubletten in der Datei
  zählen als vorhanden; in der App gelöschte Einträge kommen zurück (als "neu" gekennzeichnet); bei
  Personen wird eine fehlende Funktion oder eine fehlende Firma ergänzt; eine Zeile nur mit Firma legt
  die Firma an; leere Art bei Textbausteinen gilt als Notiz. Gelesen wird die .xlsx selbst
  (`xlsx-read.ts`): Texte aus `sharedStrings.xml` oder direkt in der Zelle, Formeln mit ihrem letzten
  Ergebnis, höchstens 5000 Zeilen je Reiter. Alte .xls-Dateien werden erkannt und abgelehnt.
  Die Vorlage selbst liegt nicht im Repo (sie wird mit echten Namen gefüllt).
- **Gewerke-Liste (seit 4.24):** Die Kachel "Gewerk" öffnet das Fenster "Gewerk wählen" (seit 4.31 `choice-dialog.ts`)
  mit Kacheln aus den Stammdaten (seit 4.29, vorher Tabelle `trades`; anfangs `TRADES` aus `defects.ts`). Tippen
  wählt, Suchen filtert, ein neuer Name lässt sich direkt hinzufügen, "Bearbeiten" löscht Einträge
  (Mängel behalten ihr Gewerk). Die Liste kommt ins Backup und wird beim Import ergänzt. Erster Test für
  die geplanten Auswahlfenster für Firmen und Namen.
- **Kürzere Gewerke-Vorgabe (seit 4.39):** `TRADES` sind nur noch Rohbau, Trockenbau, Sanitär / Heizung,
  Lüftung, Elektro (vorher 16, jetzt `TRADES_UNTIL_4_38`, die DB-Versionen 9 und 10 brauchen die alte Liste).
  DB-Version 13 löscht die früheren Vorgaben (`RETIRED_TRADES`), aber nur unveränderte (`updatedAt` 0), die
  in keinem Punkt stehen; benutzte oder umbenannte bleiben. Der Lösch-Vermerk hat den festen Zeitpunkt
  `RETIRED_AT` und steckt auch in `defaultEntries()` (also auch bei Neuinstallationen): So bringt eine alte
  Listen-Datei mit der unveränderten Vorgabe sie nicht zurück, eine spätere echte Änderung schon. Wer ein
  Gewerk wieder braucht, legt es einfach neu an oder liest es über die Excel-Vorlage ein.
- **Punkt-Menü (Schnellerfassung und Bearbeitungsfenster):** Seit 4.24 im neuen Aufbau (Aktionen der Schnellerfassung seit 4.30 untereinander: "Nächster Punkt", darunter "Nochmal setzen" und "Alle Details"; seit 4.45 unter einer Trennlinie, Schließen als ✕ oben rechts, Foto und Galerie als gleichwertige helle Kacheln mit getöntem Symbol `.photo-tiles`, ebenso im Bearbeitungsfenster ("Alle Details", dort wegen 358 px Breite immer Symbol über Text), umrandete Knöpfe `.btn.outline`): Überschrift oben,
  Foto aufnehmen und Aus Galerie nebeneinander, darunter die Miniaturen; Textbaustein als Kachel; Gewerk, Firma,
  Festgestellt und Frist als Kacheln im Raster (Firma noch als Eingabefeld mit Vorschlägen). Die Datumskacheln zeigen das Datum als Text, darüber liegt
  unsichtbar das Datumsfeld (`.date-tile`), das am Finger die Auswahl des Geräts öffnet und am Rechner per
  `showPicker()`. "×" oben rechts leert das Datum. Die Kachel "Textbaustein" öffnet vorerst nur einen
  Platzhalter; die Bausteine nach Kategorien kommen später. Die alten Bausteine bleiben in Datenbank und
  Backup, sind aber derzeit nicht auswählbar.
- **Bericht (seit 4.26):** Titel "Bauüberwachungsbericht". Deckblatt: Logo oben rechts, darunter die
  Adresse des Büros (`address` in `divisions.ts`, steht auch in jeder Kopfzeile unter dem Logo), kein Strich, dann Name, Adresse und Projektnummer des Objekts und
  kompakt die Projektangaben (Beteiligte, Begehungsdatum = letzte Begehung, Erstellungsdatum,
  Ersteller). Das Titelbild ist freiwillig und steht allein auf Seite 2, ohne Bild rückt der Rest nach.
  Kopfzeile: Projektnummer und Name blau und fett, darunter Datum und Ersteller, keine Objektadresse
  und keine Trennlinie mehr. Fußzeile nur noch mit der Seitenzahl. Tabelle und Mängelseiten nach Nummer (`sortForReport`),
  die erledigten weiter am Ende in ihrem Abschnitt. Im Berichtsfenster unter "In den Bericht aufnehmen" wählbar, welche
  Punkttypen hineinkommen (`reportLevels`, ohne Wahl Mangel und Hinweis). Nicht gewählte fehlen
  überall, auch auf den Plänen und in der Legende; die Nummern der übrigen bleiben (Lücken möglich).
  `reportLevels` gilt nur auf dem Gerät und kommt nicht ins Backup.
- **Angaben zur Baukontrolle (seit 4.27):** Tabelle nach dem Deckblatt (nach dem Titelbild, falls es
  eines gibt). Eingetragen im Berichtsfenster: Veranlassung (Vorgabe aus `OCCASIONS`, später aus den
  Textbausteinen), Unterlagen (mit Aufzählung), begangene Gebäudeteile, Ausführungsstand und die Liste der
  vorzulegenden Unterlagen. Fest im Bericht: der Absatz vor dieser Liste (mit dem Empfänger je Bereich,
  `recipient` in `divisions.ts`), Sachverständige und Abnahmebefund. Alle festen Texte in
  `control-fields.ts` sind Beispiele und durch eigene zu ersetzen. Leere Eingaben fallen weg. Alles gilt
  fürs Projekt und kommt ins Backup (seit Format 9).
- **Begangene Gebäudeteile (seit 4.43):** Textfeld mit Aufzählung (`inspectedAreas`), z. B.
  "• 21.07.2026: Ebene 3 – Ausführungszustand …". Die Pläne des Projekts stehen als Chips darunter:
  Antippen fügt "• <Datum der letzten Begehung>: <Plan>" an, am selben Datum in derselben Zeile
  (`addAreaLine`). Bis 4.42 wurden Pläne ausgewählt (`inspectedPlanIds`, bleibt für alte Projekte und
  Backups): Solange `inspectedAreas` fehlt, macht `inspectedAreasOf` daraus Aufzählungspunkte.
- **Vorzulegende Unterlagen (seit 4.43):** Vorgabe `REQUIRED_PROOFS` (neun Beispielpunkte). Im Fenster als
  fester Text, "Bearbeiten" öffnet das Textfeld, "Vorgabe wiederherstellen" holt sie zurück. Gespeichert
  wird nur eine eigene Liste; leer bzw. gleich der Vorgabe heißt Vorgabe (`requiredProofsOf`,
  `hasOwnProofs`), so gilt eine spätere Änderung der Vorgabe auch in alten Projekten.
- **Berichtsfenster (seit 4.27):** Aufbau wie "Alle Details": oben Kacheln für Erstellungsdatum,
  Ersteller und Begehungen, die Auswahl der Punkttypen, darunter aufklappbare Abschnitte (`<details>`)
  "Angaben zur Baukontrolle", "Projekt und Beteiligte", "Titelbild und Logo" mit einer Zusammenfassung
  in der Kopfzeile (`showSummaries`). Schließen und Bericht erstellen bleiben unten stehen.
  Die Vorschau rechts zeigt Deckblatt, Titelbild-Seite und die Tabelle (`renderControlPreview`).
  Seit 4.44 im hellen Stil: fest statt Glas auf reinem Weiß (`--paper`, Vorschau `--paper-side`),
  Beschriftung über Datum und Ersteller, Abschnitte als Zeilen mit Trennlinien, Symbole auf getönten
  Flächen (`.tone-sage`, `-lilac`, `-olive`, `-peach`, Farben in `style.css` für Hell, Dunkel und Sonne).
  Die Auswahl der Punkttypen heißt "In den Bericht aufnehmen" und ist sonst unverändert.
- **Heller Stil für die ganze App (seit 4.45):** Fenster, Seitenleisten und Menüs (`.glass-thick`)
  sind fest (`--glass-thick: var(--paper)`), ohne Unschärfe und Lichtkante. Nur die schwebenden Leisten
  über dem Plan (`.glass`) sind noch leicht durchscheinend. Eingabefelder, Suchfelder, Kacheln und
  Auswahlkacheln sind weiß mit feinem Rand (`--paper-field`, `--paper-edge`). Seit 4.46 auch alle
  übrigen Knöpfe und Flächen, die vorher grau hinterlegt waren: weiche Knöpfe (`.btn.soft`, z. B.
  Abbrechen, Schließen, Chips, "Erledigte ausblenden"), Segmentleisten (`.segmented`), Kacheln, die ein
  eigenes Fenster öffnen (`.block-tile`, z. B. Textbaustein, Begehungen), und Schalterzeilen. Grau
  (`--well`) bleibt nur für Zustände (Hover, gewählt) und Gruppen. Ein gedrückter weicher Knopf
  (`.btn.soft.active`) ist dunkelblau. Die Symbolfläche in Kacheln ist blau getönt (`--tone-blue`).
  Alle Farben stehen oben in `style.css` bei Hell, Dunkel und Sonne. Die Darstellung "Glas" heißt jetzt
  "Hell", der gespeicherte Wert bleibt `glas`.
- **Startseite (seit 4.46):** Oben eine feste weiße Leiste über die ganze Breite (`.home-bar`, keine
  schwebenden Glas-Kapseln mehr); jeder anklickbare Teil (Bereich/Logo, Profil, Sichern und
  Importieren, Darstellung) hat einen eigenen Rahmen, Ecken 10 px. Die Menüs darunter stehen bündig (`--home-edge`).
  Unter "Projekte" eine Übersicht, was in den Projekten des gewählten Bereichs noch offen ist
  (`renderSummary` in `home.ts`). Rechts der Status mit Symbol (Haken grün, Dreieck bei Warnung). Die Suche
  ist etwas kantiger. Projektkarten: oben der ganze Plan auf Weiß (`object-fit: contain`), ohne
  Plan eine blau getönte Fläche "Noch kein Plan"; darunter Name, Adresse aus den Berichtsangaben, Datum,
  Pläne und "Punkte" (alle Wichtigkeiten), die offenen Punkte je Wichtigkeit mit Form (`.level-count`) oder
  "Keine Punkte erfasst". Fußzeile unter einer Linie: Stand der Sicherung (`backupStatus` in `backup.ts`:
  "Heute/Gestern gesichert", "Letztes Backup vor N Tagen", "Noch kein Backup"); ist eine Erinnerung fällig,
  ist das Symbol orange. Der Kartenrahmen liegt als `::after` über dem Inhalt, sonst verdeckt ihn die weiße
  Vorschau. Am Telefon (unter 700 px) sind die Karten quer (Vorschau links, Fußzeile über die ganze Breite).
  Die Backup-Erinnerung zählt "neue Punkte" statt "neue Mängel".
- **Ecken (seit 4.50):** Überall etwas kantig, aber abgerundet, wie Suchleiste und Startseite. Drei Stufen
  oben in `style.css`: `--radius` 10 px (Knöpfe, Felder, Kacheln, Listeneinträge, Chips, Meldung unten),
  `--radius-lg` 14 px (Fenster, Seitenfenster, Menüs, schwebende Leisten auf dem Plan, Meldungen wie
  "Sammelbackup … ist fertig" und die Backup-Erinnerung, Projektkarten), `--radius-in` 7 px (Teile in
  einem Rahmen mit Innenabstand: Menüeinträge, Teile der Umschalter, Symbolflächen). Rund bleiben nur
  Punkte auf dem Plan (`--shape`), Schalter und kreisrunde Symbolknöpfe. Neue Stellen nehmen eine der
  drei Variablen statt fester Werte.
- **Sichern und Importieren (seit 4.47):** Alles an einer Stelle: Knopf "Sichern und Importieren" in der
  Leiste der Startseite (unter 1100 px nur Symbol) öffnet das Menü `#data-menu` mit zwei Abschnitten.
  Projekte: "Alle Projekte sichern" (Sammelbackup aller Bereiche, gesperrt ohne Projekte) und "Projekte
  importieren" (einzelnes Backup oder Sammelbackup). Listen für alle Projekte: "Listen sichern" und "Listen
  importieren" (Listen-Datei der App oder Excel-Vorlage). Jeder Eintrag mit getöntem Symbol und kurzer
  Erklärung (`.data-item`), seit 4.51 jeder Eintrag eingerahmt (wie Kacheln). Ein einzelnes Projekt sichert man weiter über "…" auf seiner Karte. Vorher lagen
  "Alle sichern" neben der Suche, "Backup importieren" in der Leiste und die Listen im Darstellungs-Menü;
  das Darstellungs-Menü enthält jetzt nur noch Hell/Dunkel/Sonne. Die Listen-Datei entsteht weiter schon
  beim Öffnen des Menüs (iPad gibt sie nur direkt nach dem Antippen weiter), jetzt beim Knopf `#data-btn`.
- **Daneben tippen schließt:** Bei allen Fenstern mit abgedunkeltem Hintergrund wirkt ein Tipp auf die
  dunkle Fläche wie der Schließen-Knopf (`outside-tap.ts`), nur wenn der Finger auch dort aufgesetzt hat.
  Ausnahmen: Während der Bericht entsteht, bleibt das Fenster offen. Im Projektfenster wird bei
  geänderten Eingaben erst nachgefragt. Eine offene Begehung wird vorher wie mit "Fertig" abgeschlossen.
  Bearbeitungsfenster, Schnellerfassung und Mängelliste schließt ein Tipp auf eine freie Stelle im Plan.
- **Rückgängig/Wiederholen (seit 4.30):** Pfeile links in der unteren Leiste, am Rechner Strg+Z/Strg+Y
  (in Textfeldern bleibt es beim Rückgängig des Browsers). Jeder Schritt merkt sich den Mangel vorher und
  nachher (`history.ts`), bei Foto-Änderungen auch die Fotos samt Bilddaten. Abgedeckt: Punkt setzen,
  duplizieren, verschieben, löschen, alle Felder, Fotos hinzufügen/löschen. Nicht: Pläne, Projekt- und
  Berichtsangaben, Markierungen im Foto-Editor. Tippen im selben Feld wird zu einem Schritt zusammengefasst
  (Pause 2,5 s oder Feld verlassen). Der Verlauf lebt nur im Arbeitsspeicher, gilt für das geöffnete Projekt,
  höchstens 50 Schritte. Wiederherstellen über `restorePin`/`removePin` in `db.ts`. Wird ein gerade
  gesetzter Punkt zurückgenommen und war er der zuletzt nummerierte, wird seine Nummer wieder frei.
- **Duplizieren (seit 4.30):** "Nochmal setzen" in der Schnellerfassung und "Punkt duplizieren" im
  Bearbeitungsfenster (für jeden Punkt, jederzeit). Danach auf den Plan tippen (auch nach Planwechsel).
  Übernommen: Überschrift, Notizen, Art, Gewerk, Firma. Neu: Nummer, Fotos leer, Festgestellt heute,
  keine Frist, nicht erledigt (`duplicateSource` in `main.ts`).
- **Sperre der Punkte:** Gesetzte Punkte lassen sich nicht einfach ziehen (sonst verrutschen sie bei
  einem Vertipper auf der Baustelle). Zum Verschieben im Bearbeitungsfenster "Verschieben" einschalten.
  Die Freigabe gilt nur für diesen einen Punkt und endet, sobald er abgewählt wird. Ein gerade neu
  gesetzter Punkt ist bis dahin noch frei. Die Freigabe wird nicht gespeichert, deshalb war keine neue
  DB- oder Backup-Version nötig (`movableId` in `main.ts`).
- **Plan wechseln:** Oben links steht der Name des angezeigten Plans (der Dateiname ohne `.pdf`).
  Antippen öffnet ein Menü mit allen Plänen, ihren offenen Mängeln und "Plan hinzufügen". Lange
  Namen werden in der Mitte gekürzt, weil am Ende meist das Geschoss steht (`setPlanName` in `main.ts`).
  Beim Hinzufügen lassen sich mehrere PDFs auf einmal wählen, sie werden nacheinander eingelesen.
  Seit 4.51 steht direkt neben dem Namen ein umrahmter Knopf "Pläne" (Symbol Stapel, am Telefon ohne
  Text, `.plan-switch`), und ein Strich (`.cap-sep`) trennt den Zurück-Pfeil ab. Anlass: Auf dem Tablet
  wurde oft der Zurück-Pfeil getroffen und das Projekt geschlossen statt den Plan zu wechseln. Name und
  Knopf sind ein einziger `<button id="plan-btn">`, Antippen von beidem öffnet das Menü; bei offenem
  Menü ist der Knopf dunkelblau. Ohne Pläne ist er ausgeblendet.
- **Reihenfolge der Pläne:** Steht in `planMeta.position` (seit DB-Version 7, vorher galt die Reihenfolge
  der ids). Sie wird im Plan-Menü über "Reihenfolge" geändert und gilt auch für den Bericht. Im Backup
  gibt es dafür kein eigenes Feld: Der Export schreibt die Pläne in dieser Reihenfolge, der Import legt
  sie nacheinander an. Deshalb blieb es bei Backup-Version 4.
