// Reine Logik für den Upload zu Cloudflare Pages (scripts/deploy-cloudflare.ts), ohne Node-Zugriffe,
// damit die Tests sie direkt prüfen können (wie access-block.ts für den SFTP-Upload).

export const DEFAULT_PROJECT = 'baumaengel';

// Pages-Projektnamen: Kleinbuchstaben, Ziffern, Bindestrich (so verlangt es Cloudflare)
export function checkProjectName(name: string): string {
  if (!/^[a-z0-9][a-z0-9-]{0,57}$/.test(name)) throw new Error(`Ungültiger Projektname: "${name}"`);
  return name;
}

export function projectFromConfig(text: string | null): string {
  const match = text && /^\s*CF_PAGES_PROJECT\s*=\s*(.*?)\s*$/m.exec(text);
  return checkProjectName(match ? match[1] : DEFAULT_PROJECT);
}

// --branch main macht den Upload zur echten Version (ohne entstünde nur eine Vorschau-Adresse)
export function wranglerArgs(project: string, commit: string, message: string): string[] {
  return ['wrangler', 'pages', 'deploy', 'dist', '--project-name', project, '--branch', 'main',
    '--commit-hash', commit, '--commit-message', message];
}
