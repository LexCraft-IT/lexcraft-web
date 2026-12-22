/**
 * «Scrivania»: the search page when no practice is open (spec 2026-10-18-redesign-inchiostro §5.3.2).
 * A greeting with the day, the ways to start (the field above, ⌘K, three examples, the two Corpus tools), then «Riprendi»
 * — the dossiers touched last —, the saved norms that changed (L-88), «Letto di recente» (L-87) and the frequent searches,
 * as typographic lists, not cards.
 * `#tour-main-content` and `#tour-quick-norms` are the tours' targets (config/tourConfig.ts).
 */
import { Link, useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { ArrowUpRight, Plus } from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { focusSearchFieldOrPalette } from '../../../utils/searchFieldControl';
import { dossierRecency } from '../dossier/dossierUtils';
import { kindLabel } from '../dossier/dossierKinds';
import { deskLine, greeting } from './scrivaniaGreeting';
import { plannerStore } from '../planner/plannerStore';
import { sectionOfDossierKind, sectionStore } from '../../../features/sections/useSection';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { TILE_STYLE, TILE_TITLE_STYLE } from '../../ui/tileStyles';
import { useOpenSettings } from '../settings/settingsRoute';
import { NormaChangesSection } from '../history/NormaChangesSection';
import { RecentHistory } from '../history/RecentHistory';
import { RassegneBlock } from '../rassegne/RassegneBlock';
import { AuthoritiesBlock } from '../measures/AuthoritiesBlock';
import { DeskDrop } from '../documents/DeskDrop';
import { useFeaturePresence, useShownHere } from '../../../hooks/useSurface';
import { isStudiaEnabled } from '../../../features/studia/featureFlag';
import { HomeRooms } from './HomeRooms';
import { DownloadAppTile } from '../download/DownloadApp';
import { OnlineSourcesTile } from '../../../features/onlineAccess/OnlineSourcesTile';
import { isAuthenticated } from '../../../services/authService';



// LC21: no cascade (it was 40 ms a block): the desk is opened tens of times a day, its blocks are there at once.

/** A block of the desk: the shared tile (`ui/Tile`: the cards' paper, hairline, corners, shadow, padding). The blocks
 *  drawn by other files bring their own top margin: none inside a tile. Empty (a block with nothing to show), not drawn. */
const TILE = cn(TILE_STYLE, 'empty:hidden *:mt-0 max-md:*:mt-0');
const TILE_TITLE = cn(TILE_TITLE_STYLE, 'mb-3 max-md:mb-2');

const ROW =
  'group flex w-full min-h-[44px] items-center gap-4 border-t border-slate-200 py-3.5 max-md:py-2.5 text-left transition-colors hover:bg-slate-100/60 focus-visible:outline-none dark:border-slate-800 dark:hover:bg-slate-900/60';

export function Scrivania() {
  const navigate = useNavigate();
  // Where each function lives (`config/surfaces.ts`): the desk's tiles only where theirs has a place.
  const shown = useShownHere();
  const presence = useFeaturePresence();
  // R7 (rifinitura 2): where Learn and the Forum live (the web), their rooms come first; the search is at a key.
  const signedIn = isAuthenticated();
  const learnRoom = signedIn && isStudiaEnabled() && presence('learn') === 'full';
  const forumRoom = signedIn && presence('community') === 'full';
  const rooms = learnRoom || forumRoom;
  const { dossiers, quickNorms, selectQuickNorm, triggerSearch } = useAppStore(useShallow((s) => ({
    dossiers: s.dossiers,
    quickNorms: s.quickNorms,
    selectQuickNorm: s.selectQuickNorm,
    triggerSearch: s.triggerSearch,
  })));
  const openSettings = useOpenSettings();
  const todayTasks = plannerStore((s) => s.todayCount?.work ?? null);

  const now = new Date();
  const day = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Rome' }).format(now);
  const hour = Number(new Intl.DateTimeFormat('it-IT', { hour: 'numeric', hour12: false, timeZone: 'Europe/Rome' }).format(now));
  // Luca 28-11: one line a practice, so more fit.
  // Each section its own practices (Luca 28-11): Work the work ones, Learn the study ones; the Forum's are its public
  // dossiers, not these, so none here.
  const section = sectionStore((st) => st.section);
  // The section a practice lives in is `sectionOfDossierKind`'s (S7); the Forum's are its public dossiers, none here; Labs shows Work's.
  const deskSection = section === 'gymnasium' ? 'gymnasium' : 'opus';
  // Without Learn (`VITE_FEATURE_STUDIA` off) no section holds the study ones, and on the web the Forum is the only one left:
  // every dossier is listed, as `/pratiche` does (`useDossierKind`), or none could be reached from here.
  const inSection = isStudiaEnabled()
    ? dossiers.filter((d) => section !== 'forum' && sectionOfDossierKind(d.kind) === deskSection)
    : dossiers;
  const recent = [...inSection].sort((a, b) => dossierRecency(b) - dossierRecency(a)).slice(0, 8);
  // The top line counts the practices of this section only, as «Riprendi» lists them (Luca 28-11).
  // Work's tasks only where Work's Agenda is: «Nessun compito per oggi» spoke to no one on the web.
  const facts = deskLine(shown('agenda') ? todayTasks : null, inSection.length);

  return (
    <div
      id="tour-main-content"
      className={cn(
        // Luca 28-11: less empty stone above the date.
        'w-full min-h-full px-6 pb-24 pt-8 md:pt-10',
        // On a phone (M1): the page's 16 px margin (the layout's: the reader's column has none of its own below md since R3b, and
        // the Scrivania none either), and the
        // block centred in the window under the search bar when it is shorter than it (the layout's padding taken off:
        // 1rem above and below; in full screen no search bar is drawn and `--search-bar-height` is unset).
        // LC38 (Luca, 16 Nov: «tutto sproporzionato»): on a phone the desk starts under the field, at a phone's scale.
        'max-md:w-auto max-md:px-0 max-md:pb-16 max-md:pt-6',
      )}
    >
      {/* Luca 27-11 (the reference dashboards): the desk's head across the page, then its blocks as tiles of paper on
          stone, two by two from md, one under the other on a phone. A tile with nothing in it is not drawn. */}
      <div className="mx-auto w-full max-w-[1240px]">
        <div className="min-w-0">
          <p className="text-sm font-medium first-letter:uppercase text-slate-500 dark:text-slate-400">{day}</p>
          <h1 data-page-title="" className={cn('mt-1 font-serif text-[34px] font-medium leading-tight tracking-tight text-slate-900 dark:text-slate-50 md:mt-2', rooms ? 'md:text-[44px] md:leading-[1.05] md:tracking-[-0.018em]' : 'md:text-6xl')}>
            {greeting(hour)}
          </h1>
          {/* The line of facts under the title (Luca 27-11, the reference dashboards). */}
          {facts && <p data-desk-line="" className="mt-2 text-[15px] text-slate-600 dark:text-slate-400 md:mt-3">{facts}</p>}

          {/* On a phone the field is right above: no second way to it. */}
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 max-md:hidden">
            {/* R7: with the rooms, the search is a button on the edge, not the page's one strong action. */}
            <Button type="button" size="lg" variant={rooms ? 'secondary' : 'primary'} onClick={() => focusSearchFieldOrPalette()} className="font-semibold">
              Inizia una ricerca
            </Button>
            {/* A keyboard's shortcut: not on a touch screen. */}
            <span className="text-sm text-slate-500 [@media(pointer:coarse)]:hidden dark:text-slate-400">
              o premi <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">⌘K</kbd> da qualsiasi pagina
            </span>
          </div>

        </div>

        <HomeRooms learn={learnRoom} forum={forumRoom} />

        {/* T198: on the web, the desktop app for the practices (never in the app: `config/surfaces.ts`, `downloadApp`). */}
        <DownloadAppTile className={rooms ? 'mt-5 max-[900px]:mt-3.5' : 'mt-8 max-md:mt-6'} />
        {/* T201: in the app, once an account on LexCraft online is connected: the sources online, the local ones' space. */}
        <OnlineSourcesTile className={rooms ? 'mt-5 max-[900px]:mt-3.5' : 'mt-8 max-md:mt-6'} />

        {/* Luca 28-11: two columns that stack on their own, not a grid of rows — a row stretched a short tile to its long
            neighbour's height and left it white. Left the document and the reading, right the rest. */}
        <div className={cn('grid grid-cols-1 items-start gap-4 md:grid-cols-2 lg:gap-5', rooms ? 'mt-5' : 'mt-8 max-md:mt-6')}>
          <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
          {shown('documentAnalysis') && (
          <div className={TILE}>
            <h2 className={TILE_TITLE}>Analizza un documento</h2>
            <DeskDrop />
          </div>
          )}
          <div className={TILE}>
            <RecentHistory rowClassName={ROW} />
          </div>
          </div>
          <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
          {shown('dossiers') && !(rooms && recent.length === 0) && (
          <div className={TILE}>
            {(
              <section aria-labelledby="scrivania-riprendi">
                <h2 id="scrivania-riprendi" className="mb-3 font-serif text-2xl font-medium text-slate-900 max-md:mb-2 max-md:text-xl dark:text-slate-50">Riprendi</h2>
                {recent.length === 0 ? (
                  <p className="border-t border-slate-200 pt-4 text-[15px] leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    Nessuna pratica in corso. <Link to="/pratiche" className="underline underline-offset-4 hover:text-slate-900 dark:hover:text-slate-50">Vai a Pratiche</Link>
                  </p>
                ) : (
                <ul className="border-b border-slate-200 dark:border-slate-800">
                  {recent.map((d) => (
                    <li key={d.id}>
                      {/* bare-button: a row of the list that is a whole option, the dossier's name and its count. */}
                      <button className={cn(ROW, 'py-2 max-md:py-2')} onClick={() => navigate(`/pratiche?dossier=${d.id}`)}>
                        {/* One line (Luca 28-11): the name, then its kind and count at the right. */}
                        <span title={d.title} className="min-w-0 flex-1 truncate font-serif text-[17px] text-slate-900 dark:text-slate-50">{d.title}</span>
                        {/* Two fixed columns (Luca 28-11, «asimmetria»): the kind from its left edge, the count to its right one. */}
                        <span className="hidden w-32 shrink-0 truncate text-sm text-slate-500 sm:block dark:text-slate-400">{kindLabel(d.kind)}</span>
                        <span className="w-16 shrink-0 text-right text-sm tabular-nums text-slate-500 dark:text-slate-400">
                          {d.items.length === 1 ? '1 voce' : `${d.items.length} voci`}
                        </span>
                        <ArrowUpRight aria-hidden="true" size={16} className="shrink-0 text-slate-400 transition-colors group-hover:text-primary-600" />
                      </button>
                    </li>
                  ))}
                </ul>
                )}
              </section>
            )}

          </div>
          )}
          <div className={TILE}>
            <section id="tour-quick-norms" aria-labelledby="scrivania-frequenti">
              <div className="mb-3 flex items-baseline justify-between gap-4">
                <h2 id="scrivania-frequenti" className="font-serif text-2xl font-medium text-slate-900 max-md:text-xl dark:text-slate-50">Ricerche frequenti</h2>
                <Button type="button" variant="quiet" onClick={() => openSettings('norme-rapide')} icon={<Plus aria-hidden="true" size={14} />} className="gap-1.5 px-2">
                  Gestisci
                </Button>
              </div>
              {quickNorms.length === 0 ? (
                <p className="border-t border-slate-200 pt-4 text-[15px] leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  Le norme che consulti spesso, a un clic: aggiungile da «Gestisci».
                </p>
              ) : (
                <ul className="border-b border-slate-200 dark:border-slate-800">
                  {quickNorms.slice(0, 6).map((qn) => (
                    <li key={qn.id}>
                      {/* bare-button: a row of the list that is a whole option, the norm's name and its act. */}
                      <button
                        className={ROW}
                        onClick={() => {
                          selectQuickNorm(qn.id);
                          triggerSearch(qn.searchParams);
                        }}
                      >
                        <span title={qn.label} className="min-w-0 flex-1 truncate font-serif text-[19px] text-slate-900 max-md:text-[17px] dark:text-slate-50">{qn.label}</span>
                        <span className="hidden shrink-0 text-sm text-slate-500 sm:block dark:text-slate-400">{qn.searchParams.act_type}</span>
                        <ArrowUpRight aria-hidden="true" size={16} className="shrink-0 text-slate-400 transition-colors group-hover:text-primary-600" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
          {/* Luca 26-11: the reviews of the Massimario searched from the desk, not only from their page. */}
          {isAuthenticated() && <div className={TILE}><RassegneBlock /></div>}
          {/* The authorities' measures (design 2026-12-12 §6.2): a door to their page. */}
          {isAuthenticated() && <div className={TILE}><AuthoritiesBlock /></div>}
          {/* Per user, as the history: nothing to read without a login. */}
          {isAuthenticated() && (
            <div className={TILE}>
              <NormaChangesSection onOpen={(params) => triggerSearch(params)} />
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
