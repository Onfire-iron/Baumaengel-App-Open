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

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { projectFromConfig, wranglerArgs } from './cloudflare-deploy-plan.ts';

function run(command: string, args: string[]): void {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function git(...args: string[]): string {
  return spawnSync('git', args, { encoding: 'utf8' }).stdout.trim();
}

const project = projectFromConfig(existsSync('.deploy.local') ? readFileSync('.deploy.local', 'utf8') : null);
if (git('status', '--porcelain')) {
  console.error('Es gibt Änderungen, die nicht committet sind. Erst committen, dann hochladen:');
  console.error('So liegt online immer genau ein Stand aus Git.');
  process.exit(1);
}
run('npm', ['run', 'cloudflare']);
const commit = git('rev-parse', 'HEAD');
const message = git('log', '-1', '--format=%s');
console.log(`\nLade "${message}" zu Cloudflare Pages (Projekt ${project}) …`);
run('npx', wranglerArgs(project, commit, message));
