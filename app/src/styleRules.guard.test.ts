import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { styleViolations, type StyleRule } from './test/commonControlsGuard';

// LC118: one guard for the whole app, so the controls written by hand do not come back. No bare `<button>`, `<select>`,
// `<input>` or `<textarea>` outside `components/ui` (a bare one only with its reason on the line above, `bare-button: …`),
// radii from the «Pietra 2» scale (`rounded-sm|md|lg|xl|2xl|full`, tokens in `index.css`: 6, 14, 18, 20, 24 px, a pill; never a
// hand-picked `rounded-[Npx]` off the scale), no duration by hand outside `lib/motion.ts`, and the words of a button on the
// scale of 12, 14 and 16 px: `Button` and `IconButton` take the size from `size` and `cta`, never from a `text-*` in their
// `className`; a bare button writes `text-xs` or `text-sm` and nothing else (a bare control with its reason on the line above
// is a row of content, and keeps its row's words). `features/merlt/` stays out of every rule here, as it does of the others
// (Labs). The rules are `styleViolations`; the areas' guards
// keep what is theirs (their files, their local looks, `Switch`, their windows).
const src = __dirname; // apps/web/src

/** Folders out of the guard, each with why. */
const FOLDERS: Record<string, string> = {
  'features/merlt/': 'Labs (MERL-T): its PR (11 of 14) waits for MERL-T switched on',
};

const LABS = FOLDERS['features/merlt/'];
const WINDOW = 'a window over the content (L-73, L-74): its area\'s PR left it as it was, for the PR that brings it into the page';
const COMMON_WINDOW = 'a common window over the content (L-73, L-74): not among the common controls aligned so far';
const TEXTAREA = 'a `<textarea>`: its area\'s PR held buttons, menus and inputs, not yet `Textarea`';
const OPUS_FIELD = 'a field: Opus\'s PR (LC110) held buttons and menus';
const HAND_RADIUS = 'a hand-picked `rounded-[Npx]` (or `3xl`) from before «Pietra 2»: its area\'s pass (phase 2) takes it to the scale (`rounded-sm|md|lg|xl|2xl`)';
const NO_AREA = 'no area PR among LC104–LC117 took it in';

type Counts = Partial<Record<StyleRule, number>>;
/**
 * Files still out of a rule, with how many lines and why. A list that only shortens: one more line fails, and so does
 * one less, until the count here goes down with it. A file brought into the rules leaves the list.
 */
const EXCEPTIONS: Record<string, Counts & { why: string }> = {
  'pages/MerltHubPage.tsx': { bare: 2, why: LABS },

  'components/features/compare/CompareView.tsx': { bare: 14, duration: 1, why: WINDOW },
  'components/features/decisions/DecisionPreviewDialog.tsx': { bare: 1, duration: 1, why: WINDOW },
  'components/features/decisions/KeyPassagesMenu.tsx': { bare: 3, why: WINDOW },
  'components/features/documents/CompletionPicker.tsx': { bare: 2, why: WINDOW },
  'components/features/practice/PracticeDossierPicker.tsx': { bare: 2, why: WINDOW },
  'components/features/search/BlockAnnotationsSheet.tsx': { bare: 3, why: WINDOW },
  'components/ui/Modal.tsx': { duration: 1, why: COMMON_WINDOW },

  'components/features/practice/RowDossierPanels.tsx': { bare: 1, why: TEXTAREA },
  'components/features/planner/TaskSheet.tsx': { bare: 1, why: OPUS_FIELD },
  'components/features/search/NoteEditBox.tsx': { bare: 1, why: TEXTAREA },
  'components/features/search/discussionControls.tsx': { bare: 1, why: TEXTAREA },
  'components/features/studia/VoteBar.tsx': { bare: 1, why: TEXTAREA },
  'components/features/studia/corsi/ExamSession.tsx': { bare: 1, why: TEXTAREA },
  'components/features/studia/corsi/RecallStep.tsx': { bare: 1, why: TEXTAREA },
  'components/features/planner/QuickAddField.tsx': { bare: 1, why: OPUS_FIELD },
  'components/features/studia/missions/MissionMark.tsx': { duration: 2, why: 'Framer\'s seconds: Learn\'s PR (LC112) held the `duration-*` classes' },
  'components/features/studia/progress/StreakTally.tsx': { duration: 2, why: 'Framer\'s seconds: Learn\'s PR (LC112) held the `duration-*` classes' },

  'components/features/atti/IstruzioniPerClaude.tsx': { bare: 1, why: NO_AREA },
  'components/features/workspace/ArticleNavigation.tsx': { bare: 4, why: NO_AREA },
  'components/features/workspace/StudyMode/StudyModeHeader.tsx': { bare: 11, why: NO_AREA },
  'components/features/workspace/StudyMode/StudyModeSettings.tsx': { bare: 10, why: NO_AREA },
  'components/features/workspace/StudyMode/StudyModeSummary.tsx': { bare: 4, why: NO_AREA },
  'components/features/workspace/StudyMode/StudyModeToolsPanel.tsx': { bare: 7, why: NO_AREA },
  'components/layout/Layout.tsx': { bare: 2, duration: 1, why: NO_AREA },
  'components/layout/PhoneTopBar.tsx': { bare: 2, duration: 3, why: NO_AREA },
  'components/layout/RouteBoundary.tsx': { bare: 1, why: NO_AREA },
  'components/layout/Sidebar.tsx': { bare: 16, why: NO_AREA },
  'components/layout/TopBar.tsx': { bare: 1, why: NO_AREA },
  'features/connections/AiWaysDiagram.tsx': { bare: 1, why: NO_AREA },
  'features/connections/ConnectedAppsSection.tsx': { bare: 1, why: NO_AREA },
  'features/connections/CopyableCode.tsx': { bare: 1, duration: 1, why: NO_AREA },
  'features/deadlines/DeadlineCard.tsx': { bare: 2, why: NO_AREA },
  'features/sections/SectionSwitcher.tsx': { bare: 4, duration: 2, why: NO_AREA },
  'features/sections/SectionTabs.tsx': { bare: 1, duration: 1, why: NO_AREA },
  'features/welcome/WelcomeGuide.tsx': { bare: 1, why: NO_AREA },
  'constants/interactions.ts': { duration: 1, why: '`TRANSITION`, the shared hover and press (150 ms): a token in all but name, not yet on `--dur-*`' },

  'components/ui/CopyModal.tsx': { radius: 2, why: HAND_RADIUS },
  'components/ui/PDFViewer.tsx': { radius: 1, why: HAND_RADIUS },
};

/**
 * `rounded-full` (LC119): only for a pill or a circle, never a box's corners. The island's pill, `Switch`, an avatar, a
 * dot, a count's badge, a spinner, a bar of progress. The files that draw one today, with how many; a new one comes in
 * with its line here, said what it rounds, and a box rounded full is drawn on `CONTROL_RADIUS` or `CARD_RADIUS` instead. A button, a segmented control, a sidebar entry and the header's search are pills («Pietra 2»).
 */
const PILLS: Record<string, number> = {
  'components/auth/AdminRoute.tsx': 1,
  'components/auth/RegisterForm.tsx': 1,
  'components/features/bulletin/CommunityThreadView.tsx': 3,
  'components/features/bulletin/EnvironmentContentViewer.tsx': 1,
  'components/features/bulletin/ForumCommunityPage.tsx': 3,
  // the count on «Ricorsi»
  'components/features/bulletin/ForumModerationPage.tsx': 1,
  'components/features/bulletin/ForumSuggestionsView.tsx': 4,
  'components/features/bulletin/ForumTabs.tsx': 1,
  'components/features/bulletin/SharedEnvironmentCard.tsx': 6,
  'components/features/bulletin/SuggestContentPanel.tsx': 5,
  'components/features/bulletin/SuggestionItemCard.tsx': 3,
  'components/features/compare/compareParts.tsx': 1,
  'components/features/documents/CitationList.tsx': 1,
  'components/features/documents/DocumentRow.tsx': 2,
  'components/features/dossier/DossierListView.tsx': 1,
  // the green dot of «Nella pratica»: a circle
  'components/features/dossier/HeldInMark.tsx': 1,
  'components/features/planner/QuickAddField.tsx': 1,
  'components/features/planner/TaskCheckbox.tsx': 2,
  'components/features/planner/WeekStrip.tsx': 1,
  'components/features/practice/PracticeParts.tsx': 1,
  'components/features/practice/ReadingRow.tsx': 1,
  'components/features/rassegne/RassegneSearchPage.tsx': 1,
  'components/features/search/ArticleBody.tsx': 1,
  'components/features/search/CaseLawSection.tsx': 1,
  // rifinitura 2: the «Cerca come» choice (its ground and its segments) and «Filtri avanzati» are pills
  'components/features/search/CommandPalette.tsx': 4,
  'components/features/search/GlossCard.tsx': 1,
  'components/features/search/HighlightMeaningsSection.tsx': 1,
  // rifinitura 2 (R7): the week's days and a discussion's subject are circles
  'components/features/search/HomeRooms.tsx': 2,
  'components/features/search/NotesHighlightsButtons.tsx': 2,
  'components/features/search/ReadingBackControl.tsx': 1,
  'components/features/search/SearchLoadingChip.tsx': 1,
  'components/features/search/caseLaw/CaseLawControls.tsx': 1,
  'components/features/search/caseLaw/CaseLawRow.tsx': 1,
  'components/features/settings/AliasSection.tsx': 1,
  'components/features/studia/ArticleCardsPeek.tsx': 1,
  'components/features/studia/CardForm.tsx': 2,
  'components/features/studia/CardGroups.tsx': 2,
  'components/features/studia/CommunityCards.tsx': 1,
  'components/features/studia/LessonFrame.tsx': 1,
  'components/features/studia/ReviewSession.tsx': 2,
  'components/features/studia/corsi/CoursePage.tsx': 1,
  'components/features/studia/corsi/CourseSections.tsx': 1,
  'components/features/studia/corsi/CourseTrail.tsx': 1,
  'components/features/studia/corsi/CoursesView.tsx': 1,
  'components/features/studia/lezione/LessonSession.tsx': 3,
  'components/features/studia/missions/MissionList.tsx': 1,
  'components/features/studia/missions/MissionMark.tsx': 6,
  'components/features/studia/missions/TodayMissions.tsx': 1,
  'components/features/studia/progress/GoalRing.tsx': 2,
  'components/features/studia/progress/InstituteStops.tsx': 2,
  'components/features/studia/progress/LearnPath.tsx': 4,
  'components/features/studia/progress/LevelBar.tsx': 2,
  'components/features/studia/progress/StatsBand.tsx': 1,
  'components/features/studia/progress/SubjectChips.tsx': 1,
  'components/features/studia/progress/SubjectEmblem.tsx': 1,
  'components/features/studia/progress/SubjectList.tsx': 3,
  'components/features/studia/progress/SubjectProgress.tsx': 1,
  'components/features/studia/progress/XpGain.tsx': 1,
  'components/features/workspace/StudyMode/StudyModeContent.tsx': 1,
  'components/features/workspace/StudyMode/StudyModeSummary.tsx': 3,
  'components/layout/Layout.tsx': 3,
  'components/layout/PhoneTopBar.tsx': 1,
  // the drag handle's line, a thin pill (#147)
  'components/layout/SidebarResizeHandle.tsx': 1,
  'components/layout/Sidebar.tsx': 6,
  // the bar's entries and the count on them, moved out of `Sidebar.tsx` (T200)
  'components/layout/SidebarNav.tsx': 2,
  // «Letture aperte»'s row, a pill as the bar's entries (T200)
  'components/layout/SidebarContents.tsx': 1,
  'components/ui/AdvancedExportModal.tsx': 1,
  'components/ui/Button.tsx': 1,
  'components/ui/ChangelogNotification.tsx': 2,
  'components/ui/CopyModal.tsx': 2,
  'components/ui/IconButton.tsx': 1,
  'components/ui/MenuButton.tsx': 2,
  'components/ui/Modal.tsx': 2,
  'components/ui/ProgressBar.tsx': 3,
  'components/ui/SegmentedTabs.tsx': 1,
  'components/ui/ServiceHealthMenuEntry.tsx': 1,
  'components/ui/Sheet.tsx': 1,
  'components/ui/Skeleton.tsx': 1,
  'components/ui/Switch.tsx': 3,
  'components/ui/UploadStatus.tsx': 2, // the «Caricato» pill and its spark's dots
  'components/ui/controlStyles.ts': 1,
  'features/connections/AiWaysDiagram.tsx': 1,
  'features/sections/SectionSwitcher.tsx': 2,
  'features/sections/SectionTabs.tsx': 1,
  'features/welcome/WelcomeGuide.tsx': 1,
  'utils/searchFieldControl.ts': 1,
};

/** Every source of the app, tests and fixtures apart. */
const files = (readdirSync(src, { recursive: true }) as string[])
  .filter((f) => /\.tsx?$/.test(f) && !/\.(test|spec)\.tsx?$|\.d\.ts$|__tests__|__fixtures__|^test\//.test(f))
  .sort();

describe('the app\'s rules of style (LC118)', () => {
  it('reads the whole app', () => {
    expect(files).toEqual(expect.arrayContaining(['components/layout/Sidebar.tsx', 'components/features/dossier/DossierListView.tsx', 'pages/AdminPage.tsx']));
  });

  it('draws no focus ring or halo anywhere (LC146): the shared rules in index.css draw the focus', () => {
    const ring = /(?:focus|focus-visible|focus-within|group-focus[\w-]*|peer-focus[\w-]*|has-\[[^\]]*focus[^\]]*\]):(?:ring|shadow)\b/;
    const found = files.filter((f) => readFileSync(join(src, f), 'utf8').split('\n').some((l) => ring.test(l.replace(/^\s*(\/\/|\*|\/\*).*/, ''))));
    expect(found).toEqual([]);
  });

  it('keeps every control, radius and duration to the rules, but the exceptions, line for line', () => {
    const found: Record<string, Counts> = {};
    for (const f of files.filter((f) => !Object.keys(FOLDERS).some((dir) => f.startsWith(dir)))) {
      for (const { rule } of styleViolations(f, readFileSync(join(src, f), 'utf8'))) (found[f] ??= {})[rule] = (found[f]?.[rule] ?? 0) + 1;
    }
    const expected = Object.fromEntries(Object.entries(EXCEPTIONS).map(([f, counts]) => [f, { ...counts, why: undefined }]));
    expect(found).toEqual(expected);
  });

  it('rounds full only the pills and circles of the list, one for one', () => {
    const found = Object.fromEntries(files.filter((f) => !Object.keys(FOLDERS).some((dir) => f.startsWith(dir)))
      .map((f) => [f, (readFileSync(join(src, f), 'utf8').match(/\brounded-full\b/g) ?? []).length] as const).filter(([, n]) => n > 0));
    expect(found).toEqual(PILLS);
  });

  it('gives every exception a reason and a folder that is still there', () => {
    expect(Object.entries({ ...FOLDERS, ...Object.fromEntries(Object.entries(EXCEPTIONS).map(([f, { why }]) => [f, why])) })
      .filter(([path, why]) => !why || !existsSync(join(src, path)))).toEqual([]);
  });
});

describe('styleViolations', () => {
  const rules = (path: string, source: string) => styleViolations(path, source).map(({ rule, line }) => `${rule}:${line}`);

  it('fails on a bare `<button>` with no reason', () => {
    expect(rules('pages/X.tsx', '<div>\n  <button type="button" onClick={go}>Vai</button>\n</div>')).toEqual(['bare:2']);
  });

  it('lets a bare control pass with its reason on the line above, and inside `components/ui`', () => {
    expect(rules('pages/X.tsx', '{/* bare-button: the whole row is the option */}\n<button type="button">Riga</button>')).toEqual([]);
    expect(rules('components/ui/Button.tsx', '<button type="button" />')).toEqual([]);
  });

  it('fails on a bare field and menu, not on a checkbox, a radio, a file or a hidden input, even over lines', () => {
    expect(rules('pages/X.tsx', '<input\n  value={v}\n  onChange={(e) => set(e.target.value)}\n/>\n<textarea />\n<select>')).toEqual(['bare:1', 'bare:5', 'bare:6']);
    expect(rules('pages/X.tsx', '<input\n  onChange={(e) => set(e.target.checked)}\n  type="checkbox"\n/>\n<input type="file" hidden />')).toEqual([]);
  });

  it('fails on a radius off the scale, and on a duration by hand outside `lib/motion.ts`', () => {
    // On the scale: the tokens, a pill, a value of the scale in px, a glyph under 4 px. Off it: another number, `3xl`.
    expect(rules('pages/X.tsx', '"rounded-lg rounded-md rounded-sm rounded-xl rounded-2xl rounded-full"\n"rounded-t-2xl rounded-s-xl rounded-[14px] rounded-[2px]"\n"rounded-[8px]"\n"rounded-3xl"\n"rounded-b-[10px]"')).toEqual(['radius:3', 'radius:4', 'radius:5']);
    expect(rules('pages/X.tsx', '"duration-150"\ntransition={{ duration: 0.2 }}\ntoast(t, { duration: 4000 })')).toEqual(['duration:1', 'duration:2']);
    expect(rules('lib/motion.ts', 'export const X = { duration: 280 };')).toEqual([]);
  });

  it('fails on a font size in the `className` of a `Button` or `IconButton`, prefixed or not, over lines', () => {
    expect(rules('pages/X.tsx', '<Button className="gap-2 text-sm">Vai</Button>')).toEqual(['size:1']);
    expect(rules('pages/X.tsx', '<Button\n  variant="quiet"\n  className={cn(HEIGHT, open && \'md:text-xs/5\')}\n>Vai</Button>')).toEqual(['size:1']);
    expect(rules('pages/X.tsx', '<IconButton aria-label="x" className="text-[11px]" />\n<Button className="text-base" />\n<Button className="text-[1.0625rem]" />')).toEqual(['size:1', 'size:2', 'size:3']);
  });

  it('lets a `Button` pass with its colours, alignment and a nested badge, and with `size` and `cta` for the words', () => {
    expect(rules('pages/X.tsx', '<Button size="sm" cta className="text-left text-ink-900 text-[#fff] text-[color:var(--x)] dark:text-amber-300">Vai</Button>')).toEqual([]);
    expect(rules('pages/X.tsx', '<IconButton icon={<span className="text-[11px]">3</span>} aria-label="x" />')).toEqual([]);
  });

  it('fails on a bare `<button>` with a size off 12 and 14 px, not on `text-xs` and `text-sm`, nor with its reason', () => {
    // Inside `components/ui`, where a bare control is the common component's own and only its size is read.
    expect(rules('components/ui/X.tsx', '<button className="text-xs md:text-sm/5" />\n<button className="text-[13px]" />\n<button className="text-base" />')).toEqual(['size:2', 'size:3']);
    expect(rules('pages/X.tsx', '{/* bare-button: the task\'s title, a row of content */}\n<button className="text-[15px]" />')).toEqual([]);
  });

  it('wants a size on the bare buttons of the sidebar, which would read the page\'s 16 px', () => {
    const sidebar = 'components/layout/Sidebar.tsx';
    expect(rules(sidebar, '<button type="button" className={cn("flex h-9", OPEN && "w-full")}>')).toEqual(['size:1', 'bare:1'].sort());
    expect(rules(sidebar, '<button className={cn("flex text-sm", X)} />\n<button className={menuItemClass} />')).toEqual(['bare:1', 'bare:2']);
    expect(rules('pages/X.tsx', '{/* bare-button: a chip */}\n<button className="flex" />')).toEqual([]);
  });

  it('reads no comment', () => {
    expect(rules('pages/X.tsx', '// a `<button>` drawn rounded-lg\n/**\n * duration-150 <select>\n */')).toEqual([]);
  });
});
