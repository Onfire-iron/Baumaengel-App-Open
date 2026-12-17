// .htaccess: Zugriffssperre aus .deploy.local (scripts/access-block.ts) und Sicherheits-Header,
// _headers: dieselben Header für Cloudflare Pages
import { describe, expect, it } from 'vitest';
import htaccess from '../public/.htaccess?raw';
import cfHeaders from '../public/_headers?raw';
import indexHtml from '../index.html?raw';
import { ZUGRIFF_MARKE, accessBlock, applyAccessBlock, checkHtpasswdPath, parseIps } from '../scripts/access-block.ts';

describe('Zugriffssperre', () => {
  it('ohne Angaben keine Sperre, mit nur einer Angabe ein Fehler', () => {
    expect(accessBlock({})).toBeNull();
    expect(accessBlock({ ALLOW_IPS: ' ', HTPASSWD_FILE: '' })).toBeNull();
    expect(() => accessBlock({ ALLOW_IPS: '203.0.113.10' })).toThrow(/HTPASSWD_FILE/);
    expect(() => accessBlock({ HTPASSWD_FILE: '/home/x/.htpasswd' })).toThrow(/ALLOW_IPS/);
  });

  it('baut den Block mit allen IPs und dem Passwort als Alternative', () => {
    const block = accessBlock({ ALLOW_IPS: '203.0.113.10, 198.51.100.0/24 2001:db8::/48', HTPASSWD_FILE: '/home/p1/.htpasswd' })!;
    expect(block).toContain('AuthType Basic');
    expect(block).toContain('AuthUserFile "/home/p1/.htpasswd"');
    expect(block).toContain('<RequireAny>\n  Require ip 203.0.113.10\n  Require ip 198.51.100.0/24\n  Require ip 2001:db8::/48\n  Require valid-user\n</RequireAny>');
    // Absichtlich nicht in <IfModule>: lieber Serverfehler als offene Website
    expect(block).not.toContain('IfModule');
  });

  it('lehnt ungültige IPs und gefährliche Pfade ab', () => {
    expect(parseIps('203.0.113.10')).toEqual(['203.0.113.10']);
    for (const bad of ['256.1.1.1', '203.0.113', '203.0.113.10/33', 'büro', '203.0.113.10\nRequire all granted']) {
      expect(() => parseIps(bad), bad).toThrow();
    }
    expect(() => checkHtpasswdPath('relativ/.htpasswd')).toThrow(/absolut/);
    expect(() => checkHtpasswdPath('/a/".htpasswd')).toThrow();
    expect(() => checkHtpasswdPath('/a/b\nRequire all granted')).toThrow();
  });

  it('setzt den Block an die Marke der echten .htaccess', () => {
    expect(htaccess.split(ZUGRIFF_MARKE)).toHaveLength(2); // genau einmal
    const block = accessBlock({ ALLOW_IPS: '203.0.113.10', HTPASSWD_FILE: '/x/.htpasswd' });
    const result = applyAccessBlock(htaccess, block);
    expect(result).toContain('Require ip 203.0.113.10');
    expect(result).not.toContain(ZUGRIFF_MARKE);
    expect(applyAccessBlock(htaccess, null)).toContain('ohne Zugriffssperre');
    expect(() => applyAccessBlock(result, block)).toThrow(/Marke/);
  });
});

describe('Content-Security-Policy', () => {
  const csp = /Content-Security-Policy "([^"]+)"/.exec(htaccess)?.[1] ?? '';

  it('erlaubt genau das Inline-Skript aus index.html', async () => {
    const scripts = [...indexHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    expect(scripts).toHaveLength(1);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(scripts[0]));
    const hash = btoa(String.fromCharCode(...new Uint8Array(digest)));
    expect(csp).toContain(`'sha256-${hash}'`);
  });

  it('lässt nichts von fremden Adressen zu', () => {
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toMatch(/https?:|\*|'unsafe-inline'|'unsafe-eval'/);
  });

  it('gilt bei Cloudflare (_headers) genauso wie bei Apache (.htaccess)', () => {
    const lines = cfHeaders.split('\n');
    expect(/^  Content-Security-Policy: (.+)$/m.exec(cfHeaders)?.[1]).toBe(csp);
    // die Header gelten für alle Adressen
    const all = lines.indexOf('/*');
    expect(all).toBeGreaterThanOrEqual(0);
    for (const header of ['X-Content-Type-Options: nosniff', 'X-Frame-Options: DENY', 'Referrer-Policy: same-origin']) {
      expect(lines.slice(all + 1, all + 6)).toContain(`  ${header}`);
    }
    // index.html und sw.js dürfen nicht lange zwischengespeichert werden, nur assets/
    expect(cfHeaders.match(/max-age=\d+/g)).toHaveLength(1);
    expect(cfHeaders).toMatch(/^\/assets\/\*\n  Cache-Control: public, max-age=31536000, immutable$/m);
  });
});
