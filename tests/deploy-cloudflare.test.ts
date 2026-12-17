// Upload zu Cloudflare Pages (scripts/cloudflare-deploy-plan.ts): Projektname und Aufruf von wrangler
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PROJECT,
  IPV4_FLAGS,
  checkProjectName,
  ipv4NodeOptions,
  projectFromConfig,
  wranglerArgs,
} from '../scripts/cloudflare-deploy-plan.ts';

describe('Cloudflare-Upload', () => {
  it('nimmt den Projektnamen aus .deploy.local, sonst den Standard', () => {
    expect(projectFromConfig(null)).toBe(DEFAULT_PROJECT);
    expect(projectFromConfig('SFTP_HOST=x\n')).toBe(DEFAULT_PROJECT);
    expect(projectFromConfig('SFTP_HOST=x\nCF_PAGES_PROJECT = maengel-test \n')).toBe('maengel-test');
  });

  it('lehnt ungültige Projektnamen ab', () => {
    for (const bad of ['', 'Baumaengel', 'mit leerzeichen', '-vorne', 'a;rm -rf', 'x'.repeat(59)]) {
      expect(() => checkProjectName(bad), bad).toThrow();
    }
  });

  it('lädt als echte Version hoch, nicht als Vorschau', () => {
    const args = wranglerArgs('baumaengel', 'abc123', 'Etappe 4.53: Test');
    expect(args.slice(0, 4)).toEqual(['wrangler', 'pages', 'deploy', 'dist']);
    expect(args[args.indexOf('--branch') + 1]).toBe('main');
    expect(args[args.indexOf('--project-name') + 1]).toBe('baumaengel');
    expect(args[args.indexOf('--commit-message') + 1]).toBe('Etappe 4.53: Test');
  });

  it('lädt nur über IPv4 hoch und behält eigene Node-Schalter', () => {
    expect(ipv4NodeOptions(undefined)).toBe(IPV4_FLAGS.join(' '));
    expect(ipv4NodeOptions('--max-old-space-size=4096')).toBe(`--max-old-space-size=4096 ${IPV4_FLAGS.join(' ')}`);
    expect(ipv4NodeOptions(` ${IPV4_FLAGS[0]}  `)).toBe(IPV4_FLAGS.join(' ')); // nichts doppelt
  });
});
