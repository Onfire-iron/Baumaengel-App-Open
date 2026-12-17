// Lädt die App von diesem Rechner zu Cloudflare Pages hoch (npm run deploy).
//
// Ablauf: nur aus einem sauberen Stand (alles committet), dann `npm run cloudflare` (Typprüfung, Tests,
// Build) und Direkt-Upload von dist/ mit wrangler. Cloudflare ist bewusst nicht mit GitHub verbunden.
//
// Anmeldung: einmalig `npx wrangler login` (öffnet den Browser, Konto bei Cloudflare). wrangler
// merkt sich die Anmeldung selbst; in diesem Projekt steht kein Schlüssel und kein Passwort.
// Der Name des Pages-Projekts ist "baumaengel", ein anderer lässt sich in .deploy.local setzen:
//   CF_PAGES_PROJECT=anderer-name
// Neue Versionen kommen auf den Geräten beim nächsten Öffnen an.
//
// Bricht der Upload ab (wackelige Verbindung, "Failed to upload files … fetch failed / ECONNRESET"),
// versucht es das Skript bis zu viermal. Cloudflare fragt vorher, welche Dateien fehlen; schon
// hochgeladene werden übersprungen, jeder Versuch kommt also weiter (seit 4.54).
// wrangler lädt nur über IPv4 hoch (seit 4.58, siehe ipv4NodeOptions).

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { ipv4NodeOptions, projectFromConfig, wranglerArgs } from './cloudflare-deploy-plan.ts';

const UPLOAD_TRIES = 4;

function run(command: string, args: string[], env: NodeJS.ProcessEnv = process.env): number {
  return spawnSync(command, args, { stdio: 'inherit', env }).status ?? 1;
}

function git(...args: string[]): string {
  return spawnSync('git', args, { encoding: 'utf8' }).stdout.trim();
}

const project = projectFromConfig(existsSync('.deploy.local') ? readFileSync('.deploy.local', 'utf8') : null);
const dirty = git('status', '--porcelain');
if (dirty) {
  console.error('Es gibt Änderungen, die nicht committet sind. Erst committen, dann hochladen,');
  console.error('so liegt online immer genau ein Stand aus Git:');
  console.error(dirty);
  process.exit(1);
}
const built = run('npm', ['run', 'cloudflare']);
if (built !== 0) process.exit(built);
const commit = git('rev-parse', 'HEAD');
const message = git('log', '-1', '--format=%s');
const uploadEnv = { ...process.env, NODE_OPTIONS: ipv4NodeOptions(process.env.NODE_OPTIONS) };
for (let attempt = 1; ; attempt++) {
  console.log(`\nLade "${message}" zu Cloudflare Pages (Projekt ${project}), Versuch ${attempt} von ${UPLOAD_TRIES} …`);
  if (run('npx', wranglerArgs(project, commit, message), uploadEnv) === 0) break;
  if (attempt === UPLOAD_TRIES) {
    console.error('\nDer Upload ist mehrmals abgebrochen. Meist ist die Verbindung schuld (WLAN, Router).');
    console.error('Später nochmal "npm run deploy" oder ein anderes Netz (Kabel, Handy-Hotspot) versuchen.');
    process.exit(1);
  }
  console.log('Upload abgebrochen. In 10 Sekunden neuer Versuch, schon hochgeladene Dateien werden übersprungen.');
  await new Promise((resolve) => setTimeout(resolve, 10_000));
}
