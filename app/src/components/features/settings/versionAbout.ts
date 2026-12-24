import { WEB_VERSION } from '../../../config/webVersion';

/** The desktop app's own, from the local server's `/version` (lexcraft-core `localVersion`): the shell's version, the
 *  day it was built, the core's version. Absent online. */
export interface LocalAbout {
  app: string | null;
  built: string | null;
  core: string | null;
  /** This build of the app updates itself: «Cerca aggiornamenti» is offered. Absent from an older app. */
  updates?: boolean;
}

export interface AboutInfo {
  version: string;
  git?: { branch?: string; commit?: { hash?: string } };
  app?: LocalAbout;
}

// What a field holds when nothing was known: never shown (Guglielmo, 17/12: no «local», no «unknown»).
const NOTHING = new Set(['', 'local', 'unknown', 'N/D']);
const known = (value: string | null | undefined): value is string => typeof value === 'string' && !NOTHING.has(value.trim());

function day(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** «LexCraft 0.4.2» in the app, the product's version online. */
export function aboutTitle(info: AboutInfo): string {
  const version = known(info.app?.app) ? info.app!.app : known(info.version) ? info.version : '';
  return version ? `LexCraft ${version}` : 'LexCraft';
}

/** The parts and when: what each piece is, only what is known. */
export function aboutRows(info: AboutInfo, web = WEB_VERSION): Array<[string, string]> {
  const rows: Array<[string, string | null | undefined]> = info.app && known(info.app.app)
    ? [
        ['App', info.app.app],
        ['Web', web],
        ['Core e fonti', info.app.core],
        ['Build', known(info.app.built) ? day(info.app.built) : null],
      ]
    : [
        ['Versione', info.version],
        ['Web', web],
        ['Commit', info.git?.commit?.hash],
      ];
  return rows.filter((row): row is [string, string] => known(row[1]));
}
