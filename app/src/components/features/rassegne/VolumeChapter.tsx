import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '../../../lib/utils';
import { FOCUS_RING, TOUCH_TARGET_RESPONSIVE } from '../../../constants/interactions';
import { Button } from '../../ui/Button';
import { buttonClassName } from '../../ui/buttonStyles';
import { CONTROL_RADIUS } from '../../ui/controlStyles';
import { useAppStore } from '../../../store/useAppStore';
import { scrollParentOf, scrollToMiddle } from '../../../utils/scrollParent';
import type { SearchParams } from '../../../types';
import { articleLink } from './articleLink';
import { AddPassageToPratica } from './AddPassageToPratica';
import { DecisionChip } from './DecisionChip';
import { useLoaded } from './useLoaded';
import { chapterSource } from './volumesMemory';
import { VOLUMES_PATH, chapterName, chapterPath, chosenPassage, neighbourName, passageOf, passi, sectionName, volumeName, volumePath } from './volumeLabels';
import { VOLUMES_NOTICE, VolumesFailure } from './VolumesNotice';
import type { RassegnaCapitoloResponse, RassegnaVicino } from './types';

const NEIGHBOUR = cn(
  'flex min-h-[44px] min-w-0 flex-1 flex-col justify-center gap-0.5 px-3 py-2 text-sm ring-1 ring-inset ring-slate-200 hover:bg-slate-50 dark:ring-slate-700 dark:hover:bg-slate-800',
  CONTROL_RADIUS,
  FOCUS_RING,
);

function Neighbour({ volume, to, way }: { volume: number; to: RassegnaVicino; way: 'Precedente' | 'Successivo' }) {
  return (
    <Link to={chapterPath(volume, to.sezione)} className={cn(NEIGHBOUR, way === 'Successivo' && 'md:items-end md:text-right')}>
      <span className="text-xs text-slate-600 dark:text-slate-400">{way}</span>
      <span className="font-medium text-slate-900 dark:text-slate-100">{neighbourName(to)}</span>
    </Link>
  );
}

/**
 * A chapter of a volume, whole: where it sits, each «§» as a heading, each passage as plain text (text nodes only, never
 * HTML, never a character changed) with the articles and the decisions it cites, the credit to the Office under every
 * section, the chapters before and after at the foot. `sezione` is the section the address names: the page opens at the
 * passage the navigation chose (its state), else at that section when it is not the chapter's first.
 */
export function VolumeChapter({ volume, sezione }: { volume: number; sezione: number }) {
  const location = useLocation();
  const navigate = useNavigate();
  const triggerSearch = useAppStore((s) => s.triggerSearch);
  const chosen = chosenPassage(location.state);
  const source = useMemo(() => chapterSource(volume, sezione), [volume, sezione]);
  const { state, retry } = useLoaded(source);
  const chapter: RassegnaCapitoloResponse | null = state.status === 'ready' ? state.data : null;
  const titleRef = useRef<HTMLHeadingElement>(null);
  const sectionRefs = useRef(new Map<number, HTMLElement>());
  const passageRefs = useRef(new Map<string, HTMLElement>());

  // Arrival: the passage chosen, else the section of the address, else the chapter's title with the page at its top
  // (coming from «Successivo» at a chapter's foot, the page would otherwise stay down there).
  // In the layout phase: the chapter comes outside any event, and is never on screen a moment before its focus.
  useLayoutEffect(() => {
    if (!chapter) return;
    const passage = chosen ? passageRefs.current.get(chosen) : undefined;
    const section = sezione !== chapter.sezioni[0]?.id ? sectionRefs.current.get(sezione) : undefined;
    const target = passage ?? section ?? titleRef.current;
    if (!target) return;
    target.focus({ preventScroll: true });
    if (typeof target.scrollIntoView !== 'function') return; // a DOM that does not scroll (the tests')
    if (passage) scrollToMiddle(passage);
    else if (section) section.scrollIntoView({ block: 'start' });
    else (scrollParentOf(target) ?? document.scrollingElement)?.scrollTo({ top: 0 });
  }, [chapter, chosen, sezione]);

  const openArticle = useCallback((params: SearchParams, passo: string) => {
    // The way back finds this passage: it becomes this entry's state before the reader opens.
    navigate(location.pathname, { replace: true, state: { passo } });
    // The search runs on the reader page: navigate first, as the search view does.
    navigate('/');
    triggerSearch(params);
  }, [navigate, location.pathname, triggerSearch]);

  return (
    <div className="flex flex-col gap-5">
      <p className="flex flex-wrap gap-x-5">
        <Link to={volumePath(volume)} className={buttonClassName('link')}>Indice del volume</Link>
        <Link to={VOLUMES_PATH} className={buttonClassName('link')}>Tutti i volumi</Link>
      </p>
      <div aria-live="polite" className="empty:hidden">
        {state.status === 'loading' && <p className={VOLUMES_NOTICE}>Carico il capitolo…</p>}
        {state.status === 'error' && (
          <VolumesFailure http={state.http} onRetry={retry} missing={<p>Questo capitolo non è tra quelli caricati.</p>} />
        )}
      </div>

      {chapter && (
        <article className="flex flex-col gap-6">
          <header className="space-y-1">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {[volumeName(chapter.volume), chapter.parte && [chapter.parte.nome, chapter.parte.titolo].filter(Boolean).join(' · ')].filter(Boolean).join(' › ')}
            </p>
            <h2 ref={titleRef} tabIndex={-1} className="font-serif text-2xl font-medium text-slate-900 focus:outline-none max-md:text-xl dark:text-slate-50">
              {chapter.capitolo ? chapterName(chapter.capitolo) : sectionName(chapter.sezioni[0])}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {chapter.capitolo && chapter.capitolo.autori.length > 0 && <span className="italic">di {chapter.capitolo.autori.join(', ')} · </span>}
              {passi(chapter.passi)}
            </p>
          </header>

          {chapter.sezioni.map((section) => (
            <section
              key={section.id}
              ref={(el) => { if (el) sectionRefs.current.set(section.id, el); else sectionRefs.current.delete(section.id); }}
              tabIndex={-1}
              aria-labelledby={`rassegne-sezione-${section.id}`}
              className="space-y-3 focus:outline-none"
            >
              {/* A section read alone is named by the chapter's title above. */}
              <h3
                id={`rassegne-sezione-${section.id}`}
                className={cn('text-base font-semibold text-slate-900 dark:text-slate-100', !chapter.capitolo && 'sr-only')}
              >
                {sectionName(section)}
              </h3>
              <ul className="space-y-4">
                {section.items.map((item) => {
                  const articles = item.articoli.map(articleLink);
                  return (
                    <li
                      key={item.id}
                      ref={(el) => { if (el) passageRefs.current.set(item.id, el); else passageRefs.current.delete(item.id); }}
                      tabIndex={-1}
                      className={cn('space-y-2 focus:outline-none', item.id === chosen && cn('-mx-2 bg-amber-50 px-2 py-2 dark:bg-amber-900/20', CONTROL_RADIUS))}
                    >
                      <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">{item.testo}</p>
                      {articles.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs text-slate-600 dark:text-slate-400">Articoli citati:</span>
                          {articles.map(({ label, params }, i) => (params ? (
                            <Button key={item.articoli[i].urn} variant="secondary" size="sm" onClick={() => openArticle(params, item.id)}>
                              {label}
                            </Button>
                          ) : (
                            <span key={item.articoli[i].urn} className="px-2 py-0.5 text-xs text-slate-600 dark:text-slate-400">{label}</span>
                          )))}
                        </div>
                      )}
                      {item.pronunce.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {item.pronunce.map((p, i) => <DecisionChip key={`${p.key ?? 'senza-chiave'}-${i}`} pronuncia={p} />)}
                        </div>
                      )}
                      <AddPassageToPratica passo={passageOf(chapter, section, item)} className={TOUCH_TARGET_RESPONSIVE} />
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Fonte: Ufficio del Massimario della Corte di cassazione ·{' '}
                <a href={section.url} target="_blank" rel="noopener noreferrer" className={cn('underline hover:text-slate-800 dark:hover:text-slate-200', FOCUS_RING)}>
                  Apri sul portale del Massimario
                </a>
              </p>
            </section>
          ))}

          {(chapter.precedente || chapter.successivo) && (
            <nav aria-label="Capitoli vicini" className="flex flex-col gap-2 md:flex-row">
              {chapter.precedente && <Neighbour volume={volume} to={chapter.precedente} way="Precedente" />}
              {chapter.successivo && <Neighbour volume={volume} to={chapter.successivo} way="Successivo" />}
            </nav>
          )}
        </article>
      )}
    </div>
  );
}
