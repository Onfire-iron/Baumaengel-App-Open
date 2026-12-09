// =============================================================
// Angaben zur Baukontrolle: Tabelle nach dem Deckblatt (bzw. nach dem Titelbild)
// =============================================================
//
// Links die Bezeichnung, rechts der Wert. Ein Teil wird im
// Berichtsfenster eingetragen (gilt fürs ganze Projekt, liegt in ReportSettings und im Backup),
// ein Teil steht fest im Bericht. Leere Eingaben fallen im Bericht weg.
//
// Aufzählungen: Zeilen, die mit "• " (oder "- ") beginnen, werden im Bericht zu Aufzählungspunkten,
// siehe bullet-field.ts für die Eingabe und parseBullets unten.
//
// Alle festen Texte und Vorgaben hier sind Beispiele. Für den eigenen Einsatz durch die eigenen
// Formulierungen ersetzen.

import type { Plan, ReportSettings } from './types.ts';

// Vorgabe für "Veranlassung": gilt, solange nichts eingetragen wurde, und ist der erste Eintrag der
// Liste "occasion" in den Stammdaten (master-entries.ts). Weitere Vorschläge kommen aus der Liste.
export const OCCASIONS = ['Termin auf Wunsch der Bauleitung'];

// Fester Absatz vor der Liste. recipient ist der Empfänger im Dativ, z. B. "der Musterfirma GmbH"
// (je Bereich in divisions.ts).
export function requiredProofsIntro(recipient: string): string {
  return (
    'Für Bauprodukte und Bauarten mit Anforderungen an den Brandschutz sind die passenden Nachweise ' +
    '(zum Beispiel Zulassungen, Prüfzeugnisse, Leistungs- oder Übereinstimmungserklärungen) auf der ' +
    `Baustelle bereitzuhalten und ${recipient} vor der nächsten Baukontrolle in Kopie zu übermitteln. ` +
    'Das betrifft vor allem:'
  );
}

// Vorgabe der Liste nach diesem Absatz (Beispiel, durch eigene zu ersetzen). Sie gilt, solange im Projekt
// keine eigene Liste steht (requiredProofsOf).
export const REQUIRED_PROOFS = [
  'Feuer- und Rauchschutztüren sowie Rauchschutzvorhänge',
  'Abschottungssysteme in feuerbeständigen Bauteilen (Kabelschotts, Leitungsschotts)',
  'Abschottungssysteme in raumlufttechnischen Anlagen (Feuer- und Rauchschutzklappen)',
  'für brandschutzrelevante Trockenbauarbeiten (Trennwände, Brandschutzunterdecken, Installationsschächte, Installationskanäle)',
  'Systemböden mit Anforderungen an den Brandschutz',
  'Brandschutzverglasungen',
  'Feststelleinrichtungen',
  'Kabel mit Funktionserhalt',
  'Fassaden bzw. Wärmedämmverbundsysteme',
]
  .map((text) => `• ${text}`)
  .join('\n');

// Die Liste des Projekts oder die Vorgabe. Auch eine geleerte Liste gilt als Vorgabe: Der Absatz davor
// endet mit "folgende Bauprodukte oder Bauarten:", ohne Liste ergäbe er keinen Sinn.
export function requiredProofsOf(settings: Partial<ReportSettings>): string {
  return settings.requiredProofs?.trim() ? settings.requiredProofs : REQUIRED_PROOFS;
}

export function hasOwnProofs(settings: Partial<ReportSettings>): boolean {
  return requiredProofsOf(settings).trim() !== REQUIRED_PROOFS;
}

export const EXPERTS_TEXT =
  'Sachverständige für die Prüfung der technischen Anlagen sollten frühzeitig beauftragt werden.';

export const FINDINGS_TEXT = 'Die bei der Begehung festgestellten Punkte sind in der folgenden Übersicht zusammengestellt.';

// Veranlassung mit ihrer Vorgabe, wenn noch nichts eingetragen wurde (undefined = nie geändert)
export function occasionOf(settings: Partial<ReportSettings>): string {
  return settings.occasion ?? OCCASIONS[0];
}

// Begangene Gebäudeteile als Text (seit Etappe 4.43). Bis dahin wurden Pläne ausgewählt
// (inspectedPlanIds): Solange noch kein Text eingetragen wurde, werden daraus Aufzählungspunkte.
export function inspectedAreasOf(settings: Partial<ReportSettings>, plans: Pick<Plan, 'id' | 'name'>[]): string {
  if (settings.inspectedAreas !== undefined) return settings.inspectedAreas;
  return plans
    .filter((plan) => settings.inspectedPlanIds?.includes(plan.id))
    .map((plan) => `• ${plan.name}`)
    .join('\n');
}

// Fügt einen Gebäudeteil (Plan) an, wie im bisherigen Bericht: "• 21.07.2026: Ebene 3". Steht in der
// letzten Zeile schon dasselbe Datum (und noch kein Zusatz nach "–"), kommt er dort dazu:
// "• 21.07.2026: Ebene 3, Ebene 4". date ist schon formatiert, leer = ohne Datum.
export function addAreaLine(text: string, date: string, name: string): string {
  const lines = text.trim() ? text.replace(/\s+$/, '').split('\n') : [];
  const prefix = date ? `• ${date}: ` : '• ';
  const last = lines.at(-1) ?? '';
  if (date && last.startsWith(prefix) && last.length > prefix.length && !/\s[–-]\s/.test(last)) {
    const names = last.slice(prefix.length).split(',').map((part) => part.trim());
    if (!names.includes(name)) lines[lines.length - 1] = `${last}, ${name}`;
  } else {
    lines.push(prefix + name);
  }
  return lines.join('\n');
}

export interface TextLine {
  bullet: boolean;
  text: string;
}

const BULLET = /^\s*[•\-–]\s+/;

// Zerlegt einen Text in Zeilen mit und ohne Aufzählungszeichen. Leere Zeilen fallen weg.
export function parseBullets(text: string | null | undefined): TextLine[] {
  return String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => (BULLET.test(line) ? { bullet: true, text: line.replace(BULLET, '').trim() } : { bullet: false, text: line.trim() }))
    .filter((line) => line.text);
}

export function isBulletLine(line: string): boolean {
  return BULLET.test(line);
}
