import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';
import { slowWords } from '../test/readingTime';

/**
 * No expression of the app takes a time that grows much faster than the text. A new expression is tried with no change here: the written ones are found in the sources, the composed ones as the modules
 * that read text make them.
 */
const SRC = join(__dirname, '..');

function sources(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return ['__tests__', '__fixtures__', 'test'].includes(entry.name) ? [] : sources(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.|\.d\.ts$/.test(entry.name) ? [path] : [];
  });
}

function written(): Array<[string, RegExp]> {
  const found = new Map<string, [string, RegExp]>();
  for (const path of sources(SRC)) {
    const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (node: ts.Node): void => {
      if (ts.isRegularExpressionLiteral(node)) {
        const end = node.text.lastIndexOf('/');
        const line = file.getLineAndCharacterOfPosition(node.getStart()).line + 1;
        if (!found.has(node.text)) found.set(node.text, [`${relative(SRC, path)}:${line}`, new RegExp(node.text.slice(1, end), node.text.slice(end + 1))]);
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  return [...found.values()];
}

/** The expressions composed while `run` runs, by who made them. */
async function composed(run: () => Promise<unknown>): Promise<Array<[string, RegExp]>> {
  const found = new Map<string, [string, RegExp]>();
  const Plain = globalThis.RegExp;
  globalThis.RegExp = new Proxy(Plain, {
    construct(target, given) {
      const made = new target(...(given as [string, string]));
      const by = new Error().stack?.split('\n').find((line) => line.includes('/src/') && !line.includes('readingTime'));
      if (by) found.set(`${made}`, [by.replace(/^.*\/src\//, '').replace(/\)$/, ''), made]);
      return made;
    },
  });
  try {
    await run();
  } finally {
    globalThis.RegExp = Plain;
  }
  return [...found.values()];
}

/** What people write, so that the expressions composed on the way are met too. */
const SAMPLES = ['art. 2043 c.c.', 'artt. 1, 2-bis e 3 l. 241/1990, comma 1, lett. a)', 'Cass. civ., sez. III, sent. n. 123/2020', 'art. 5 GDPR', 'l.r. Lazio 1/2020', 'doc. web 123'];
const readers = import.meta.glob(['./**/*.ts', '../components/features/documents/*.ts', '../components/features/studia/corsi/*.ts', '!./**/*.test.ts', '!./**/__*__/**']);

// A module read here may ask the server something as it is called: nothing leaves the test.
vi.stubGlobal('fetch', () => Promise.reject(new Error('no network in this test')));
vi.stubGlobal('XMLHttpRequest', class { open() { throw new Error('no network in this test'); } });

const all = [
  ...written(),
  ...await composed(async () => {
    for (const load of Object.values(readers)) {
      const module = await load() as Record<string, unknown>;
      for (const [name, one] of Object.entries(module)) {
        if (typeof one !== 'function' || !/^(parse|read|find|match|extract|split|is|cites|two|decree|layout|segment)/.test(name)) continue;
        for (const sample of SAMPLES) {
          try {
            await (one as (text: string) => unknown)(sample);
          } catch {
            // it wants more than a text: its expressions are met through the one that calls it
          }
        }
      }
    }
  }),
];

describe('the time follows the length', () => {
  it('finds the expressions', () => expect(all.length).toBeGreaterThan(600));
  it('knows a slow one', () => {
    // Put together here, so that no reader of the sources takes it for one in use.
    expect(slowWords(new RegExp(['^(?:\\d ?', '-? ?)', '*x'].join('')))).not.toBeNull();
    expect(slowWords(new RegExp(['^(?:[^<]', '+)', '+$'].join('')))).not.toBeNull();
    expect(slowWords(new RegExp(['^(?:(?:settembre|[a-z]+)', '\\s?)', '*;'].join('')))).not.toBeNull();
    expect(slowWords(/^(?:\d(?: ?-)? ?)*x/)).toBeNull();
  }, 60_000);
  it.each(all)('%s', (_where, expression) => {
    expect(slowWords(expression)).toBeNull();
  });
});
