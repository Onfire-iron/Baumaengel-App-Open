// Zugriffssperre der Website (Etappe 4.38): Aus dem Büronetz ohne Passwort, von überall sonst nur mit
// Passwort (Apache "Basic Auth"). npm run deploy setzt den Block an der Stelle ZUGRIFF_MARKE in die
// .htaccess ein (scripts/deploy-sftp.ts). Die Angaben kommen aus .deploy.local, nicht aus dem Repo:
//   ALLOW_IPS=203.0.113.10                 feste öffentliche IP(s) des Büros, mehrere mit Leerzeichen
//   HTPASSWD_FILE=/absoluter/pfad/.htpasswd  Passwortdatei auf dem Server, möglichst außerhalb des Webordners
// Fehlen beide, wird ohne Sperre hochgeladen (mit Warnung). Fehlt nur eine, bricht das Hochladen ab.
// Absichtlich ohne <IfModule>: Fehlt ein Modul, soll der Server lieber einen Fehler zeigen, als
// die Website unbemerkt ohne Sperre auszuliefern.
// Reines TypeScript ohne Node-Module, damit es sich auch in tests/ prüfen lässt.

export const ZUGRIFF_MARKE = '# @ZUGRIFF@';

export interface AccessConfig {
  ALLOW_IPS?: string;
  HTPASSWD_FILE?: string;
}

// IPv4 mit optionaler Netzmaske (203.0.113.10 oder 203.0.113.0/24) oder IPv6 (auch mit /64)
const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}(\/([12]?\d|3[0-2]))?$/;
const IPV6 = /^[0-9a-f:]+(\/(\d{1,3}))?$/i;

export function parseIps(value: string): string[] {
  const ips = value.split(/[\s,;]+/).filter(Boolean);
  for (const ip of ips) {
    if (!IPV4.test(ip) && !(ip.includes(':') && IPV6.test(ip))) throw new Error(`ALLOW_IPS: "${ip}" ist keine gültige IP-Adresse.`);
  }
  if (!ips.length) throw new Error('ALLOW_IPS ist leer.');
  return ips;
}

// Der Pfad landet in der Apache-Konfiguration: nur absolute Pfade ohne Anführungszeichen und Zeilenumbrüche
export function checkHtpasswdPath(path: string): string {
  if (!path.startsWith('/')) throw new Error('HTPASSWD_FILE muss ein absoluter Pfad sein (beginnt mit /).');
  if (/["\r\n\\]/.test(path)) throw new Error('HTPASSWD_FILE darf keine Anführungszeichen, Backslashes oder Zeilenumbrüche enthalten.');
  return path;
}

// null = keine Sperre gewünscht (beide Angaben fehlen)
export function accessBlock(config: AccessConfig): string | null {
  const ips = config.ALLOW_IPS?.trim();
  const file = config.HTPASSWD_FILE?.trim();
  if (!ips && !file) return null;
  if (!ips) throw new Error('In .deploy.local fehlt ALLOW_IPS (die IP des Büros).');
  if (!file) throw new Error('In .deploy.local fehlt HTPASSWD_FILE (Pfad der Passwortdatei auf dem Server).');
  return [
    '# Zugriff (von npm run deploy aus .deploy.local eingesetzt): Büronetz ohne Passwort, sonst mit Passwort',
    'AuthType Basic',
    'AuthName "Baumaengel-App"',
    `AuthUserFile "${checkHtpasswdPath(file)}"`,
    '<RequireAny>',
    ...parseIps(ips).map((ip) => `  Require ip ${ip}`),
    '  Require valid-user',
    '</RequireAny>',
  ].join('\n');
}

// Setzt den Block in die .htaccess ein (oder entfernt nur die Marke)
export function applyAccessBlock(htaccess: string, block: string | null): string {
  if (!htaccess.includes(ZUGRIFF_MARKE)) throw new Error(`In der .htaccess fehlt die Marke "${ZUGRIFF_MARKE}".`);
  return htaccess.replace(ZUGRIFF_MARKE, block ?? '# (ohne Zugriffssperre hochgeladen)');
}
