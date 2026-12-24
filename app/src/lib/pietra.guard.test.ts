import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

// Pietra everywhere (D-156, after Inchiostro's Y1), kept from coming back one file at a time. Colours: an action and the
// focus are `primary-*` (toga, warm ink), the rest `slate-*` (ink, warm grey), a section its tile (`--vlx-section-*`, Work's
// ink for all four since LC16, `theme.test.ts`);
// `blue-*` and `indigo-*` are aliases of toga that only hid where the old blue still stood, `purple-*` and `violet-*`
// hues of no section; and the two scales themselves stay warm and near-grey, so the blue cannot come back by value. Sizes: no
// text under 11 px. Elevation («Pietra 2», the slab): cards `shadow-sm`, menus and popovers `shadow-md`, windows `shadow-lg`, a
// small raised thing `shadow-xs`; all of them are the `--shadow-*` tokens of `index.css`, and nothing else draws a shadow.
// `xl` and `2xl` stay equal to `lg` in the tokens and are never written. No gradient but the loading skeleton's shimmer and,
// only in `index.css`, the canvas wash (`--canvas`) and the sheen (`--sheen`).
const src = join(__dirname, '..'); // apps/web/src

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : sources(path);
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

/** A Tailwind colour utility of a hue that Pietra does not have, with any variant before it. */
const HAND_COLOUR = /\b(?:bg|text|border(?:-[trblxyse])?|ring(?:-offset)?|outline|divide|fill|stroke|from|via|to|shadow|placeholder|accent|caret|decoration)-(blue|indigo|purple|violet)-\d/;

/**
 * The colour keys, where a hue tells one kind from another and the user learns it: each says why. Nothing else may
 * write these hues.
 */
const KEYS: Record<string, string> = {
  [join('components', 'features', 'search', 'caseLaw', 'authorityColor.ts')]:
    'the courts: one colour per authority on every row of case law (the Corte costituzionale is violet)',
  [join('components', 'features', 'bulletin', 'SuggestionItemCard.tsx')]:
    'the kinds of a suggestion\'s items: notes, highlights, dossiers, quick norms, aliases (purple)',
  [join('components', 'features', 'bulletin', 'SuggestContentPanel.tsx')]:
    'the same kinds counted before a suggestion is sent: the aliases\' purple',
};

/** Every `file:line` of the sources (outside `allowed`) where `pattern` matches. */
function hits(pattern: RegExp, allowed: string[] = []): string[] {
  return sources(src)
    .map((file) => relative(src, file))
    .filter((file) => !allowed.includes(file))
    .flatMap((file) => readFileSync(join(src, file), 'utf8').split('\n')
      .map((line, i) => (pattern.test(line) ? `${file}:${i + 1}` : null))
      .filter((hit): hit is string => hit !== null));
}

describe('Pietra\'s sizes, elevation and paper', () => {
  it('no text is written under 11 px (in px, as a length, or in rem under 0.6875)', () => {
    expect(hits(/\btext-\[(?:length:)?(?:[0-9]|10)(?:\.\d+)?px\]/)).toEqual([]);
    const smallRem = sources(src).map((file) => relative(src, file)).flatMap((file) =>
      [...readFileSync(join(src, file), 'utf8').matchAll(/\btext-\[(?:length:)?(\d*\.?\d+)rem\]/g)]
        .filter((m) => Number(m[1]) < 11 / 16)
        .map((m) => `${file}: ${m[0]}`));
    expect(smallRem).toEqual([]);
  });

  it('no shadow is `xl` or `2xl`', () => {
    expect(hits(/\bshadow-(?:xl|2xl)\b/)).toEqual([]);
  });

  // «Pietra 2»: a shadow comes from a token (`shadow-xs|sm|md|lg`, `inset-shadow-xs`), so one file redraws every surface and the
  // dark theme follows. A hand-written `shadow-[…]` or `drop-shadow` is a second look. The one left is Learn's «due» step, a hard
  // 3 px ledge (a pressed key, not a soft shadow) in the action's own colour, which belongs to its area's pass.
  it('draws no shadow by hand: only the tokens', () => {
    const LEDGE = join('components', 'features', 'studia', 'progress', 'LearnPath.tsx');
    expect(hits(/\bshadow-\[|\bdrop-shadow|\bshadow-inner\b/, [LEDGE])).toEqual([]);
    expect(hits(/\bshadow-\[/).filter((h) => h.startsWith(LEDGE))).toHaveLength(1);
  });

  it('the shadow tokens are the slab: a top light, a contact shadow and a wide soft one, in warm brown-black, light and dark', () => {
    const css = readFileSync(join(src, 'index.css'), 'utf8');
    const light = css.match(/^ {4}--sh-md: (.*);$/m)?.[1] ?? '';
    const dark = [...css.matchAll(/^ {4}--sh-md: (.*);$/gm)][1]?.[1] ?? '';
    expect(light).toContain('rgb(58 42 22');
    expect(dark).toContain('rgb(14 9 3');
    for (const value of [light, dark]) expect(value).toMatch(/^inset 0 1px 0 .*, 0 2px 4px .*, 0 \d+px \d+px -\d+px /);
    // The theme tokens only point at the sets, so a utility works in both themes.
    for (const name of ['xs', 'sm', 'md', 'lg']) expect(css).toContain(`--shadow-${name}: var(--sh-${name});`);
  });

  // «Pietra 2» names two exceptions to the flat paper, both only in `index.css` and both tokens: the canvas wash behind the
  // app (`--canvas`, light and dark) and the sheen (`--sheen`, the light along the top of an inverted surface). No component
  // draws a gradient of its own: a source that writes `-gradient(` is on the list below, each with why.
  it('the canvas wash and the sheen are the only new gradients, and live in index.css', () => {
    const css = readFileSync(join(src, 'index.css'), 'utf8');
    expect([...css.matchAll(/^ {4}--canvas: (.*);$/gm)].map((m) => /radial-gradient/.test(m[1]))).toEqual([true, true]);
    expect([...css.matchAll(/^ {4}--sheen: (.*);$/gm)]).toHaveLength(2);
    const GRADIENT_SOURCES: Record<string, string> = {
      [join('components', 'layout', 'SectionBackdrop.tsx')]: 'a mask that fades a section\'s scene at its edge (an alpha ramp, no colour)',
      [join('components', 'features', 'dossier', 'NoteText.tsx')]: 'a mask that fades a folded note (an alpha ramp, no colour)',
      [join('components', 'features', 'search', 'ArticleTabContent.tsx')]: 'a mask that fades «A margine» at its foot while more lies below, in place of a scroll bar (an alpha ramp, no colour)',
      [join('components', 'features', 'compare', 'compareParts.tsx')]: 'the comparison\'s hatch (a sign, not a shade)',
    };
    expect(hits(/-gradient\(/, Object.keys(GRADIENT_SOURCES)).filter((h) => !h.startsWith('features/merlt'))).toEqual([]);
    expect(Object.keys(GRADIENT_SOURCES).filter((file) => !/-gradient\(/.test(readFileSync(join(src, file), 'utf8')))).toEqual([]);
  });

  it('no gradient, but the loading skeleton\'s shimmer', () => {
    expect(hits(/\bbg-(?:gradient|linear|radial|conic)-/, [join('components', 'ui', 'Skeleton.tsx')])).toEqual([]);
    // Nor as an arbitrary value, but the comparison's hatch where a side has no comma (a sign, not a shade).
    expect(hits(/\bbg-\[[^\]]*gradient/, [join('components', 'features', 'compare', 'compareParts.tsx')])).toEqual([]);
  });
});

describe('Pietra\'s colours', () => {
  it('no file writes blue, indigo, purple or violet by hand, outside the colour keys', () => {
    expect(hits(HAND_COLOUR, Object.keys(KEYS))).toEqual([]);
  });

  it('the stylesheet\'s `@apply` writes none of them either', () => {
    const css = readFileSync(join(src, 'index.css'), 'utf8').split('\n');
    const applied = css.map((line, i) => (/@apply\b/.test(line) && HAND_COLOUR.test(line) ? `index.css:${i + 1}` : null)).filter(Boolean);
    expect(applied).toEqual([]);
  });

  it('every colour key still uses its hue: a key that no longer needs it leaves the list', () => {
    const stale = Object.keys(KEYS).filter((file) => !HAND_COLOUR.test(readFileSync(join(src, file), 'utf8')));
    expect(stale).toEqual([]);
  });

  // LC17 (A8): in the dark a filled action is light ink with dark text, as «Inizia una ricerca»; the mid grey with
  // white text reads as disabled. The shared bases first: each line that fills with `bg-primary-600` says so.
  it('the shared bases of a filled action are light ink in the dark', () => {
    const bases = [
      join('features', 'merlt', 'hub', 'hubStyles.ts'),
      join('components', 'features', 'search', 'NoteEditBox.tsx'),
      join('components', 'features', 'search', 'AnnexSuggestion.tsx'),
      join('components', 'ui', 'AdvancedExportModal.tsx'),
      join('features', 'merlt', 'graph', 'page', 'AskGraphField.tsx'),
      join('components', 'features', 'dossier', 'dossierStyles.ts'),
    ];
    const grey = bases.flatMap((file) => readFileSync(join(src, file), 'utf8').split('\n')
      .map((line, i) => (/\bbg-primary-600\b/.test(line) && !['dark:bg-toga-400', 'dark:hover:bg-toga-300', 'dark:text-ink-950'].every((c) => line.includes(c)) ? `${file}:${i + 1}` : null))
      .filter(Boolean));
    expect(grey).toEqual([]);
  });

  // LC19: disabled, a filled action is a dull grey slab with dimmed text in the dark (`slate-400` on `slate-700`, 4.73:1),
  // the same everywhere; the light action made transparent read as nearly active. Every line that fills with the light ink
  // and has a disabled state says so, and with `opacity-100` where that state also fades it; the shared bases whose
  // disabled state comes from a constant (`DISABLED`) say it on their fill line.
  it('a disabled filled action is a grey slab with dimmed text in the dark', () => {
    const LIGHT_INK = /dark:bg-toga-400\b|dark:bg-primary-400\b|\$\{INK_BG\}/;
    const SLAB = ['dark:disabled:bg-slate-700', 'dark:disabled:text-slate-400'];
    const bases = [
      join('components', 'ui', 'buttonStyles.ts'),
      join('components', 'ui', 'IconButton.tsx'),
      join('components', 'features', 'settings', 'ReportProblemSection.tsx'),
      join('components', 'ui', 'AdvancedExportModal.tsx'),
    ];
    const off = sources(src).map((file) => relative(src, file)).flatMap((file) => readFileSync(join(src, file), 'utf8').split('\n')
      .map((line, i) => {
        if (!LIGHT_INK.test(line) || /^\s*(\/\/|\*)/.test(line)) return null;
        // A chosen option (`? '…'`) is no action.
        if (/^\s*\?\s*['"`]/.test(line)) return null;
        if (!/\bdisabled:/.test(line) && !bases.includes(file)) return null;
        const needs = /\bdisabled:opacity-/.test(line) || bases.includes(file) ? [...SLAB, 'dark:disabled:opacity-100'] : SLAB;
        return needs.every((c) => line.includes(c)) ? null : `${file}:${i + 1}`;
      })
      .filter(Boolean));
    expect(off).toEqual([]);
  });

  // LC19: the chosen option of a group of filters or tabs has one look in the dark, the light ink with dark text
  // (`dark:bg-toga-400 dark:text-ink-950`, LC17), not a grey or tinted fill nor an outline. These groups had another.
  // Left on purpose, and not listed: page tabs marked by a line under them, single toggles, cards to choose from, the
  // highlighted row of a list.
  it('the chosen option of these groups is the light ink in the dark', () => {
    const groups = [
      join('components', 'features', 'settings', 'SettingsPage.tsx'),
      join('components', 'ui', 'AdvancedExportModal.tsx'),
      join('components', 'features', 'planner', 'OpusPage.tsx'),
      join('components', 'features', 'search', 'FindWindow.tsx'),
      join('components', 'features', 'settings', 'QuickNormsSection.tsx'),
      join('components', 'features', 'search', 'NotesPeekPanel.tsx'),
      join('components', 'features', 'search', 'MoveProposalBar.tsx'),
      join('components', 'features', 'compare', 'CompareView.tsx'),
      join('components', 'features', 'compare', 'CompareBody.tsx'),
      join('components', 'features', 'rassegne', 'RassegnePanel.tsx'),
      join('features', 'merlt', 'graph', 'page', 'AskGraphField.tsx'),
      join('features', 'merlt', 'qa', 'QaDeliberationPanel.tsx'),
    ];
    // A chosen branch (`? '…'`, or `x === y ? '…'` on one line) whose dark fill is a grey or a tint.
    const OTHER = /\?\s*['"`][^'"`]*\bdark:bg-(?:slate-(?:600|700|900)|primary-9[05]0)\b/;
    const other = groups.flatMap((file) => readFileSync(join(src, file), 'utf8').split('\n')
      .map((line, i) => (OTHER.test(line) ? `${file}:${i + 1}` : null))
      .filter(Boolean));
    expect(other).toEqual([]);
  });

  // LC19: a switch that is on, and CopyModal's ticked box, take the light ink in the dark (`dark:bg-toga-400`), as the
  // actions; the mid grey stood apart. The knob turns dark on it (ink-950 on #f1eee8, 14.41:1): white was 1.16:1.
  it('a switch that is on is the light ink in the dark, its knob dark on it', () => {
    const switches = [
      join('features', 'merlt', 'ops', 'OpsConfigPanel.tsx'),
      // LC112, LC115, LC117: Learn's, Impostazioni', the comparison's and Analizza's switches are the common one; its knob
      // is checked here.
      join('components', 'ui', 'Switch.tsx'),
    ];
    const ON_TRACK = /\?\s*['"]bg-primary-600\b[^'"]*['"]/;
    const grey = sources(src).map((file) => relative(src, file)).flatMap((file) => readFileSync(join(src, file), 'utf8').split('\n')
      .map((line, i) => {
        const on = line.match(ON_TRACK);
        return on && !on[0].includes('dark:bg-toga-400') ? `${file}:${i + 1}` : null;
      })
      .filter(Boolean));
    expect(grey).toEqual([]);
    // Each knob: white on the track, dark on the light track when on.
    const knobs = switches.filter((file) => !/rounded-full bg-white[^\n]*\n?[^\n]*dark:bg-ink-950/.test(readFileSync(join(src, file), 'utf8')));
    expect(knobs).toEqual([]);
    const copy = readFileSync(join(src, 'components', 'ui', 'CopyModal.tsx'), 'utf8');
    expect(copy).toContain("'bg-primary-600 border-primary-600 dark:bg-toga-400 dark:border-toga-400'");
    expect(copy).toContain('text-white dark:text-ink-950');
  });
});

describe('Pietra\'s values by hand', () => {
  // A colour comes from a token, so the dark theme and a new palette follow it. The one place that writes hex in a utility is
  // the reading mode: its paper themes (sepia among them) are its own, apart from the app's light and dark.
  const HEX = /\b(?:bg|text|border(?:-[trblxyse])?|ring|outline|divide|fill|stroke|from|via|to|accent|caret|decoration)-\[#[0-9a-fA-F]{3,8}\]/;
  const READING_MODE = join('components', 'features', 'workspace', 'StudyMode') + sep;
  const GUARDS = join('test', 'commonControlsGuard.ts'); // `text-[#fff]` in a comment

  it('no utility writes a hex colour, outside the reading mode\'s paper themes', () => {
    expect(hits(HEX, [GUARDS]).filter((hit) => !hit.startsWith(READING_MODE))).toEqual([]);
  });

  /**
   * Paddings, margins and gaps come from Tailwind's scale. These files still write a length of their own (`py-[11px]`,
   * `pr-[17rem]`), with how many. The list only shortens: one more fails, and so does one less, until the count here goes
   * down with it. A value worked out from something else (`env()`, `calc()`, `max()`, `var()`) is not a hand-picked one.
   */
  const SPACING = /(?<![\w-])-?(?:p[xytrblse]?|m[xytrblse]?|gap(?:-[xy])?|space-[xy])-\[-?(?:\d+\.?\d*|\.\d+)(?:px|rem|em)\]/g;
  const HAND_SPACING: Record<string, number> = {
    'components/features/decisions/DecisionSearchTabView.tsx': 3,
    'components/features/decisions/HomonymChoice.tsx': 2,
    'components/features/planner/QuickAddField.tsx': 1,
    'components/features/planner/TaskSheet.tsx': 1,
    'components/features/practice/ActCommandBar.tsx': 2,
    'components/features/search/ArticleTabContent.tsx': 2,
    'components/features/search/CommandPalette.tsx': 2,
    'components/features/search/HighlighterButton.tsx': 1,
    'components/features/search/HomeRooms.tsx': 4,
    'components/features/search/TreeViewPanel.tsx': 1,
    'components/features/search/caseLaw/CaseLawRow.tsx': 3,
    'components/features/search/paletteEntryParts.ts': 1,
    'components/features/studia/missions/MissionMark.tsx': 1,
    'components/features/studia/progress/SubjectList.tsx': 2,
    'components/features/studia/progress/SubjectProgress.tsx': 1,
    'components/features/work/PracticeHead.tsx': 2,
    'components/features/work/editor/sheet.ts': 3,
    'components/layout/Layout.tsx': 2,
    'components/layout/PhoneTopBar.tsx': 1,
    'components/ui/PageTabs.tsx': 1,
    'components/ui/Skeleton.tsx': 1,
    'features/problems/ProblemNotice.tsx': 1,
  };

  it('no file writes more spacing by hand than it does today', () => {
    const found = Object.fromEntries(sources(src)
      .map((file) => [relative(src, file).split(sep).join('/'), [...readFileSync(file, 'utf8').matchAll(SPACING)].length] as const)
      .filter(([, count]) => count > 0));
    expect(found).toEqual(HAND_SPACING);
  });
});

describe('Pietra\'s scales', () => {
  // Every value `index.css` gives a step of ink or toga, the light ones in `@theme` and the dark ones in `.dark`. The
  // values set (D-156) have a hue of 67.6–91.5 and a chroma of 0.019 at most; the bounds leave a small margin. A
  // step with no chroma (white) has no hue to check.
  const steps = [...readFileSync(join(src, 'index.css'), 'utf8')
    .matchAll(/--color-(ink|toga)-(\d+):\s*oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)/g)]
    .map((m) => ({ step: `${m[1]}-${m[2]}`, chroma: Number(m[4]), hue: Number(m[5]) }));

  it('reads every step of both scales', () => {
    for (const scale of ['ink', 'toga']) {
      for (const n of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]) {
        expect(steps.map((s) => s.step), `${scale}-${n}`).toContain(`${scale}-${n}`);
      }
    }
  });

  it('keeps ink and toga warm and near-grey, so no step turns blue again', () => {
    const cold = steps.filter((s) => s.chroma > 0.025 || (s.chroma > 0.001 && (s.hue < 60 || s.hue > 100)));
    expect(cold).toEqual([]);
  });
});
