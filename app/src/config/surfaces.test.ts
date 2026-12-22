import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FEATURES, absentTarget, featureForPath, pathShownOn, presenceOf, shownOn, type FeatureId, type FeatureRow } from './surfaces';

const src = join(__dirname, '..');

/** Each `<Route>` of `App.tsx` with its full path and whether its element only leads elsewhere. */
function appRoutes(): { path: string; redirect: boolean; workGate: boolean }[] {
  const text = readFileSync(join(src, 'App.tsx'), 'utf8');
  const routes: { path: string; redirect: boolean; workGate: boolean }[] = [];
  const stack: string[] = [];
  let at = 0;
  for (;;) {
    const open = text.indexOf('<Route', at);
    const close = text.indexOf('</Route>', at);
    if (open < 0 && close < 0) break;
    if (close >= 0 && (open < 0 || close < open)) {
      stack.pop();
      at = close + '</Route>'.length;
      continue;
    }
    // The tag's end: the first `>` outside braces (its `element={…}` holds other tags).
    let depth = 0;
    let end = open + '<Route'.length;
    for (; end < text.length; end += 1) {
      const c = text[end];
      if (c === '{') depth += 1;
      else if (c === '}') depth -= 1;
      else if (c === '>' && depth === 0) break;
    }
    const tag = text.slice(open, end + 1);
    const own = /^<Route\s+(?:index\s+)?path="([^"]*)"/.exec(tag)?.[1] ?? '';
    const parent = stack.join('/');
    const full = `/${[parent, own].filter(Boolean).join('/')}`.replace(/\/+/g, '/');
    if (/^<Route\s+(?:index\s+)?path=/.test(tag)) {
      routes.push({ path: full, redirect: /<(Navigate|MovedTo|EnvironmentsRedirect|OldAttoRedirect|PersonRedirect|AreaRedirect|WorkSettingsRedirect)\b/.test(tag), workGate: /<WorkRoute\b/.test(tag) });
    }
    if (tag.endsWith('/>')) {
      at = end + 1;
      continue;
    }
    stack.push(own);
    at = end + 1;
  }
  return routes;
}

/** Outside the signed-in layout, or the router's own: no function of the table. */
const NOT_A_FUNCTION = ['/login', '/register', '/verify-email', '/forgot-password', '/reset-password', '/crediti', '/privacy', '/connect', '/*'];

describe('where each function lives (config/surfaces.ts)', () => {
  it('finds the function of an address by its most specific prefix', () => {
    expect(featureForPath('/')).toBe('search');
    expect(featureForPath('/sentenze/cassazione/1/2024')).toBe('search');
    expect(featureForPath('/pratiche')).toBe('dossiers');
    expect(featureForPath('/work/scadenziario')).toBe('agenda');
    expect(featureForPath('/work/quadro')).toBe('gestionale');
    expect(featureForPath('/work/registro/2024-1')).toBe('gestionale');
    expect(featureForPath('/work/mese')).toBe('agendaMonth');
    expect(featureForPath('/learn/ripasso')).toBe('learn');
    expect(featureForPath('/learn/attivita/scadenziario')).toBe('learnTasks');
    expect(featureForPath('/forum')).toBe('forum');
    expect(featureForPath('/forum/community/7')).toBe('community');
    expect(featureForPath('/forum/profili/p1')).toBe('forumProfiles');
    // «/» names the search page alone, not every address.
    expect(featureForPath('/nowhere')).toBeUndefined();
  });

  it('names a function for every page of the signed-in layout', () => {
    const routes = appRoutes();
    expect(routes.length).toBeGreaterThan(40);
    // The reading follows the nesting: a child's path is under its parent's.
    expect(routes.map((route) => route.path)).toEqual(expect.arrayContaining(['/work/quadro', '/learn/percorsi/:id', '/forum/attivita/scadenziario', '/labs/grafo']));
    const unnamed = routes
      .filter((route) => !route.redirect && !NOT_A_FUNCTION.includes(route.path))
      .map((route) => route.path.replace(/:[^/]+/g, 'x').replace(/\/\*$/, ''))
      .filter((path) => featureForPath(path) === undefined);
    expect(unnamed).toEqual([]);
  });

  it('keeps off the web every page behind Work’s gate (`WorkRoute`): the core answers it in the app only', () => {
    const gated = appRoutes().filter((route) => route.workGate);
    expect(gated.length).toBeGreaterThan(5);
    const onTheWeb = gated
      .map((route) => route.path.replace(/:[^/]+/g, 'x'))
      .filter((path) => pathShownOn(path, 'web'));
    expect(onTheWeb).toEqual([]);
  });

  it('reads an address with a query or an anchor by its path', () => {
    expect(featureForPath('/work/quadro?vista=1')).toBe('gestionale');
    expect(featureForPath('/pratiche#voce')).toBe('dossiers');
    expect(featureForPath('/?q=1')).toBe('search');
  });

  it('says every function on both surfaces, with a known presence', () => {
    for (const [id, row] of Object.entries(FEATURES) as [FeatureId, FeatureRow][]) {
      for (const surface of ['web', 'app'] as const) {
        expect(['full', 'read', 'note', 'absent'], `${id} on ${surface}`).toContain(presenceOf(id, surface));
      }
      // A function absent everywhere is not a function: it leaves the table.
      expect(shownOn(id, 'web') || shownOn(id, 'app'), id).toBe(true);
      for (const path of row.paths) expect(path.startsWith('/'), `${id}: ${path}`).toBe(true);
    }
  });

  it('gives no address to two functions', () => {
    const seen = new Map<string, FeatureId>();
    for (const [id, row] of Object.entries(FEATURES) as [FeatureId, FeatureRow][]) {
      for (const path of row.paths) {
        expect(seen.get(path), `${path} in ${id} and ${seen.get(path)}`).toBeUndefined();
        seen.set(path, id);
      }
    }
  });

  it('leads an absent function where its row says, on a surface where it has a place', () => {
    for (const id of Object.keys(FEATURES) as FeatureId[]) {
      for (const surface of ['web', 'app'] as const) {
        if (shownOn(id, surface)) continue;
        expect(pathShownOn(absentTarget(id), surface), `${id} on ${surface} → ${absentTarget(id)}`).toBe(true);
      }
    }
  });

  it('keeps Work’s gestionale and the Agenda’s month in the app', () => {
    expect(pathShownOn('/work/quadro', 'web')).toBe(false);
    expect(pathShownOn('/work/quadro', 'app')).toBe(true);
    expect(pathShownOn('/work/mese', 'web')).toBe(false);
    expect(absentTarget('gestionale')).toBe('/');
  });

  it('keeps the web for the community and study, the app for the work (G-775, G-776)', () => {
    for (const feature of ['practices', 'agenda', 'documentAnalysis', 'pseudonymiser', 'practiceGraph'] as const) {
      expect(shownOn(feature, 'web'), feature).toBe(false);
      expect(shownOn(feature, 'app'), feature).toBe(true);
    }
    for (const feature of ['studyDossiers', 'learnTasks', 'forumTasks', 'labs'] as const) {
      expect(shownOn(feature, 'web'), feature).toBe(true);
      expect(shownOn(feature, 'app'), feature).toBe(false);
    }
    expect(presenceOf('learn', 'app')).toBe('note');
    expect(pathShownOn('/work/scadenziario', 'web')).toBe(false);
    expect(pathShownOn('/documents', 'web')).toBe(false);
  });
});
