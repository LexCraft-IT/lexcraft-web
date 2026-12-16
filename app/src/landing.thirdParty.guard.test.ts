import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The landing (lexcraft.it) loads nothing from a third party (T196). The privacy notice says the site keeps only the
 * reader's choice of theme, in the browser: a script, a font, a style sheet or a picture from another server would
 * hand that server the visitor's address, and the notice would no longer be true. Links to other sites (the app,
 * GitHub, LinkedIn) are not loads: they stay.
 *
 * Read: the pages served at the top (`landing/*.html`), the parts they put in (`landing/parti/`), and every script and
 * style sheet under `landing/`. Not read: the component and effect laboratories' own pages under `landing/assets/`
 * (`_lab.html`, `index.html`, demos), which no published page links and which are not to be copied to the host, and
 * the commands run with Node on a developer's computer (`check.mjs`).
 */
const LANDING = resolve(process.cwd(), '../landing');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const all = walk(LANDING);
const isTopPage = (path: string) => /^[^/]+\.html$/.test(relative(LANDING, path)) || relative(LANDING, path).startsWith('parti/');
/** A command run with Node on a developer's computer (`#!/usr/bin/env node`), not a script a page loads. */
const isNodeTool = (path: string) => readFileSync(path, 'utf8').startsWith('#!/usr/bin/env node');
const files = all.filter((path) => isTopPage(path) || (/\.(m?js|css)$/.test(path) && !isNodeTool(path)));

/** A load from another server: an absolute or protocol-relative address where the browser fetches, not where it links. */
const REMOTE = String.raw`(?:https?:)?\/\/`;
const LOADS: [string, RegExp][] = [
  ['a script, picture or frame', new RegExp(String.raw`<(?:script|img|iframe|source|video|audio|embed|track|input)\b[^>]*\b(?:src|srcset)\s*=\s*["']?${REMOTE}`, 'i')],
  ['a style sheet, font or icon', new RegExp(String.raw`<link\b(?=[^>]*\brel\s*=\s*["']?(?:stylesheet|preload|modulepreload|preconnect|dns-prefetch|prefetch|icon|apple-touch-icon|manifest))[^>]*\bhref\s*=\s*["']?${REMOTE}`, 'i')],
  ['a CSS url()', new RegExp(String.raw`url\(\s*["']?${REMOTE}`, 'i')],
  ['a CSS @import', new RegExp(String.raw`@import\s+(?:url\()?\s*["']?${REMOTE}`, 'i')],
  ['a module import', new RegExp(String.raw`\bimport\s*(?:\(\s*|[\w*{}\s,]+\s+from\s*)["'\`]${REMOTE}`, 'i')],
  ['a fetch or a worker', new RegExp(String.raw`\b(?:fetch|Worker|SharedWorker|importScripts|EventSource|WebSocket)\s*\(\s*["'\`](?:https?:|wss?:)?\/\/`, 'i')],
  ['an SVG <use> or <image> from elsewhere', new RegExp(String.raw`<(?:use|image)\b[^>]*\bhref\s*=\s*["']?${REMOTE}`, 'i')],
];

/** Comments say what they like: an address in one loads nothing. */
const withoutComments = (source: string) =>
  source.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"'`\\])\/\/[^\n]*/g, '$1');

describe('the landing loads nothing from a third party (T196, the privacy notice)', () => {
  it('reads the published pages and their scripts and styles', () => {
    expect(files.some((path) => path.endsWith('index.html'))).toBe(true);
    expect(files.some((path) => path.endsWith('.css'))).toBe(true);
  });

  it('has no script, font, style sheet, picture or request from another server', () => {
    const found: string[] = [];
    for (const path of files) {
      const source = withoutComments(readFileSync(path, 'utf8'));
      for (const [what, pattern] of LOADS) {
        const match = pattern.exec(source);
        if (match) found.push(`${relative(LANDING, path)}: ${what} — ${match[0].slice(0, 120)}`);
      }
    }
    expect(found).toEqual([]);
  });

  it('would catch one', () => {
    const page = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=X"><script src="//cdn.example/x.js"></script>';
    expect(LOADS.filter(([, pattern]) => pattern.test(page)).map(([what]) => what)).toEqual([
      'a script, picture or frame',
      'a style sheet, font or icon',
    ]);
    expect(LOADS.some(([, pattern]) => pattern.test('<a href="https://github.com/LexCraft-IT">GitHub</a>'))).toBe(false);
  });
});
