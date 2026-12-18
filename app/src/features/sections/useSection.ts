import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { guardedStorage } from '../../utils/guardedStorage';
import { useDevMode } from '../devMode/useDevMode';
import { isStudiaEnabled } from '../studia/featureFlag';
import type { DossierKind } from '../../types';
import { firstSectionOn, sectionForPath, sectionsOn, type Section, type SectionId } from './sections';
import { useSurface } from '../../hooks/useSurface';
import { dossierKindShownOn } from '../../config/surfaces';
import { playSectionTransition } from './sectionTransition';

/**
 * The last section the user was in, kept in the browser (spec S1): no migration, and a new device
 * starts in Opus (S2). A store, not component state: the sidebar is mounted twice (desktop and
 * phone) and the dossier page reads it too. A write the browser refuses (full or blocked storage) is
 * logged and the choice holds for the session; a read that fails leaves the default.
 */
export const sectionStore = create<{
  section: SectionId;
  /** The kind of the last of Opus and Gymnasium: the dossiers `/pratiche` lists from any section (S7). */
  dossierKind: DossierKind;
  setSection: (section: SectionId) => void;
}>()(
  persist(
    (set) => ({
      section: 'opus',
      dossierKind: 'lavoro',
      setSection: (section) =>
        set(section === 'opus' ? { section, dossierKind: 'lavoro' } : section === 'gymnasium' ? { section, dossierKind: 'studio' } : { section }),
    }),
    {
      name: 'visualex-section',
      storage: createJSONStorage(() =>
        guardedStorage(localStorage, ({ error }) => console.warn('[sections] the section could not be saved in the browser', error)),
      ),
    },
  ),
);

/**
 * The kind of dossier the section shows (S7): di lavoro in Opus, di studio in Gymnasium, and from
 * Academia or the Forum the last of the two. Null without Gymnasium (`VITE_FEATURE_STUDIA` off): then
 * every dossier is listed, or the study ones could not be reached.
 */
export function useDossierKind(): DossierKind | null {
  const kind = sectionStore((s) => s.dossierKind);
  // A surface that keeps one kind only (`config/surfaces.ts`: the web the dossiers di studio, the app the practices)
  // lists and creates that one, from any section.
  const surface = useSurface() ?? 'web';
  const lavoro = dossierKindShownOn('lavoro', surface);
  const studio = dossierKindShownOn('studio', surface);
  if (lavoro !== studio) return lavoro ? 'lavoro' : 'studio';
  return isStudiaEnabled() ? kind : null;
}

/**
 * The section a kind of dossier lives in (S7): the study dossiers in Gymnasium, the work ones in Opus — and every one
 * in Opus without Gymnasium (`VITE_FEATURE_STUDIA` off), which the user could not reach. The one place that decides
 * it: the dossier pages' kicker and the empty list's drawing read it.
 */
export function sectionOfDossierKind(kind: DossierKind | null | undefined): 'opus' | 'gymnasium' {
  return kind === 'studio' && isStudiaEnabled() ? 'gymnasium' : 'opus';
}

/** A dossier opened by its address takes the user to its kind's section (S7). */
export function showSectionOfDossier(kind: DossierKind | undefined) {
  if (isStudiaEnabled()) sectionStore.getState().setSection(sectionOfDossierKind(kind));
}

/** The sections this user can enter: Academia with the development mode (S12), Gymnasium with its flag. */
function availableSections(devMode: boolean, all: readonly Section[]): Section[] {
  return all.filter((s) => (s.id !== 'academia' || devMode) && (s.id !== 'gymnasium' || isStudiaEnabled()));
}

/** The section change on screen, if one is: a second choice brings it to its end first. */
let finishRunning: (() => void) | null = null;

/** Brings the section change on screen to its end, if one is. */
function finishRunningChange(): void {
  finishRunning?.();
  finishRunning = null;
}

/** Starts a section change and keeps its end, which it returns. */
function startChange(start: () => () => void): () => void {
  finishRunning = start();
  return finishRunning;
}

/** Whether the change on screen is this one. */
const isRunning = (finish: (() => void) | null) => finish !== null && finishRunning === finish;

export function useSection() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const devMode = useDevMode();
  const stored = sectionStore((s) => s.section);
  const setSection = sectionStore((s) => s.setSection);
  const fromPath = sectionForPath(pathname);
  // Work in the app; on the web the Forum and Learn (G-775, T200).
  const known = useSurface();
  const surface = known ?? 'web';
  const all = sectionsOn(surface);
  // The page's section where this surface has it.
  const ownPath = fromPath && all.some((s) => s.id === fromPath) ? fromPath : null;

  // A page of one section makes it the last one, so the Corpus pages after it keep it. Not in the app, which is Work
  // alone (G-788): there the last section is Work's, and one kept from before (Learn, the Forum) goes back to it, or the
  // pages that read it (the Scrivania's practices, a task added without a practice) would act for a section not there.
  // Two effects: the web's must not run again when the stored section changes, or a choice made from another section
  // (stored first, the address after, in a transition) would be undone by the old address.
  useEffect(() => {
    // A page of a section this surface has not (an old `/work/…` link on the web) keeps the last one (T200).
    if (known !== 'app' && ownPath) setSection(ownPath);
  }, [known, ownPath, setSection]);
  useEffect(() => {
    if (known === 'app' && stored !== 'opus') setSection('opus');
    // The web has no Work, and since T200 no «Ricerca» in its place: one kept from before goes to the web's first.
    else if (known === 'web' && stored === 'opus' && !fromPath) setSection(firstSectionOn('web'));
  }, [known, stored, fromPath, setSection]);

  // The change this instance started stops when it goes: its wait for the new title (two timers and an observer)
  // would otherwise outlive it, and in a test outlive the page itself. The phone's drawer stays mounted when it
  // closes, so a change chosen there keeps its focus on the new title (T1).
  const startedHere = useRef<(() => void) | null>(null);
  useEffect(
    () => () => {
      if (isRunning(startedHere.current)) finishRunningChange();
    },
    [],
  );

  const sections = availableSections(devMode, all);
  // In the app, Work alone (G-788): a page of Learn or of the Forum, reached by an address, keeps Work's bar.
  const wanted = ownPath ?? stored;
  const section = sections.some((s) => s.id === wanted) ? wanted : (sections[0]?.id ?? firstSectionOn(surface));

  /** `still`: chosen in the phone's drawer, whose closing is the change. */
  const chooseSection = (id: SectionId, { still = false }: { still?: boolean } = {}) => {
    finishRunningChange();
    const go = () => {
      setSection(id);
      navigate(all.find((s) => s.id === id)!.home);
    };
    // The section's own home again: no change of section to show.
    if (id === section) {
      go();
      return;
    }
    // By hand: the app's BrowserRouter ignores navigate's `viewTransition` option, which needs a data router. The
    // router renders the new page in a transition: the old page's picture holds until its title is there.
    startedHere.current = startChange(() => playSectionTransition({ section: id, swap: go, still }));
  };

  return { section, active: all.find((s) => s.id === section)!, sections, chooseSection };
}
