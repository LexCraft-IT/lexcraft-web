import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { cn } from '../../../lib/utils';
import { useIsDesktop } from '../../../hooks/useIsDesktop';
import { ONLINE_SECTION_NOTES } from '../../../services/api';
import { comunitaService } from '../../../services/comunitaService';
import { useAppStore } from '../../../store/useAppStore';
import type { SchedaPubblica } from '../../../types/comunita';
import type { AncoraScheda } from '../../../types/studia';
import { Button } from '../../ui/Button';
import { buttonClassName } from '../../ui/buttonStyles';
import { Illustration } from '../../ui/Illustration';
import { OnlineSectionNote } from '../../ui/OnlineSectionNote';
import { CommunityCardDetail } from './CommunityCardDetail';
import { COMMUNITY_PATH, CommunityCards } from './CommunityCards';
import { CommunityFilters } from './CommunityFilters';
import { NO_COMMUNITY_FILTERS, type CommunityFilterState } from './communityLabels';
import { INK_TEXT, MUTED_TEXT, TILE } from './progress/tokens';
import { searchParamsFromAnchor } from './studiaLabels';
import { useCommunityCards, type CommunityQuery } from './useCommunityCards';
import { useDebounced } from './useDebounced';

const SEARCH_DEBOUNCE_MS = 300;
/** «Le mie schede» opens its form for a new card when it is reached with this (`MyCardsView`). */
const NEW_CARD_PATH = '/learn/schede?nuova=1';

/** Nothing proposed yet (or nothing left a reader can see): what this page is for, and how to write the first card. */
function NoCommunityCards() {
  return (
    <div className={cn(TILE, 'grid justify-items-stretch gap-3 p-4 md:justify-items-start md:p-6')}>
      <Illustration name="learn-schede-vuote" className="h-24 w-24 justify-self-center md:justify-self-start" />
      <p className={cn('font-serif text-xl leading-snug md:text-2xl', INK_TEXT)}>Nessuna scheda della comunità, per ora.</p>
      <p className="max-w-prose text-sm text-slate-700 dark:text-slate-200">
        Qui compaiono le schede che gli altri utenti propongono: puoi votarle, segnalarle e aggiungerle al tuo ripasso. Scrivine una
        e proponila: sarà la prima.
      </p>
      <Link to={NEW_CARD_PATH} className={cn(buttonClassName('primary', 'md'), 'w-full px-6 md:w-auto')}>
        Scrivi una scheda
      </Link>
    </div>
  );
}

/**
 * «Schede della comunità»: the cards the users have proposed or that were validated, in a grid of tiles behind a sticky
 * filter row (subject, format, state, search) and the order («Recenti», «Più utili»), «Carica altre» paging by the server's
 * `nextOffset`. A card opens its detail, the route `/learn/comunita/:id`: with one open the list is a column beside it on a
 * computer, and a phone shows one or the other.
 */
export function CommunityView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const triggerSearch = useAppStore((s) => s.triggerSearch);

  const [filterState, setFilterState] = useState<CommunityFilterState>(NO_COMMUNITY_FILTERS);
  const [search, setSearch] = useState('');
  const [q, settleSearch] = useDebounced(search.trim(), SEARCH_DEBOUNCE_MS);
  const query = useMemo<CommunityQuery>(
    () => ({ materia: filterState.materia, formato: filterState.formato, stato: filterState.stato, ordine: filterState.ordine, q: q || undefined }),
    [filterState, q],
  );
  const { cards, loadMore, hasMore, loading, error, onlineOnly, refresh, patch, settled } = useCommunityCards(query);
  const filtered = Boolean(q) || Boolean(filterState.materia || filterState.formato || filterState.stato);

  // The selected card: from the list, else read by its id (a link, or a card the filters hide).
  const listed = id ? cards.find((card) => card.id === id) : undefined;
  const [fetched, setFetched] = useState<{ id: string; card: SchedaPubblica | null } | null>(null);
  useEffect(() => {
    if (!id || listed || loading || fetched?.id === id) return;
    let live = true;
    comunitaService.get(id).then(
      (card) => live && setFetched({ id, card }),
      () => live && setFetched({ id, card: null }),
    );
    return () => {
      live = false;
    };
  }, [id, listed, loading, fetched]);
  // undefined: still being read; null: it is not there (gone, hidden, or never public).
  const selected = listed ?? (fetched && fetched.id === id ? fetched.card : undefined);

  // A vote or an addition changes the card in the list and the one read by its id, both.
  const patchCard = (cardId: string, changes: Partial<SchedaPubblica>) => {
    patch(cardId, changes);
    setFetched((before) => (before && before.card && before.card.id === cardId ? { ...before, card: { ...before.card, ...changes } } : before));
  };

  const openAnchor = (anchor: AncoraScheda) => {
    const params = searchParamsFromAnchor(anchor);
    if (!params) return;
    navigate('/');
    triggerSearch(params);
  };

  const resetFilters = () => {
    setFilterState(NO_COMMUNITY_FILTERS);
    setSearch('');
    settleSearch('');
  };
  const showList = desktop || !id;
  // With a card open on a computer the list is a column beside it; without one the cards take the page's width.
  const beside = desktop && Boolean(id);

  // The desktop app (local mode): Learn lives online only.
  if (onlineOnly) return <OnlineSectionNote text={ONLINE_SECTION_NOTES.learn} />;

  return (
    <section className="space-y-4 pb-8">
      <div className={cn(beside && 'grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-start gap-6')}>
        {showList && (
          <div className="min-w-0">
            <CommunityFilters value={filterState} onChange={setFilterState} search={search} onSearchChange={setSearch} row={!beside} />
            <div className="pt-4">
              {error && (
                <div role="alert" className="mb-3 flex flex-wrap items-center gap-x-3 text-sm text-red-700 dark:text-red-400">
                  {error}
                  <Button type="button" variant="link" onClick={() => void refresh()}>
                    Riprova
                  </Button>
                </div>
              )}
              {loading && cards.length === 0 && !error && <p className={cn('text-sm', MUTED_TEXT)}>Carico le schede…</p>}
              {!loading && !error && cards.length === 0 &&
                (filtered ? (
                  <div className="grid justify-items-center gap-1 rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-700 dark:border-slate-700 dark:text-slate-200">
                    <p>Nessuna scheda con questi filtri.</p>
                    <Button type="button" variant="link" onClick={resetFilters}>
                      Azzera i filtri
                    </Button>
                  </div>
                ) : (
                  <NoCommunityCards />
                ))}
              {cards.length > 0 && (
                // While a new filter's answer is on its way the previous tiles stay, dimmed and marked busy.
                <div aria-busy={!settled} className={cn(!settled && 'opacity-60 transition-opacity')}>
                  <CommunityCards cards={cards} selectedId={id} grid={!beside} />
                </div>
              )}
              {hasMore && (
                <Button type="button" variant="secondary" onClick={loadMore} disabled={loading} className="mt-4 w-full">
                  Carica altre
                </Button>
              )}
            </div>
          </div>
        )}

        {id && (
          <div className={cn('min-w-0 pt-2 md:pt-0', desktop && 'sticky top-[var(--phone-bar-offset,0px)] max-h-[calc(100dvh-var(--phone-bar-offset,0px))] overflow-y-auto pb-4')}>
            {/* The outline under the page's title: the card's own headings (h3, h4) sit under this. */}
            <h2 className="sr-only">La scheda scelta</h2>
            {selected ? (
              <CommunityCardDetail
                // Its note and pending request belong to this card: another one starts clean.
                key={selected.id}
                card={selected}
                onBack={desktop ? undefined : () => navigate(COMMUNITY_PATH)}
                onOpenAnchor={openAnchor}
                onPatch={(changes) => patchCard(selected.id, changes)}
              />
            ) : (
              <div className="grid justify-items-start gap-2 text-sm text-slate-700 dark:text-slate-200">
                <p>{selected === null ? 'Questa scheda non c’è più.' : 'Carico la scheda…'}</p>
                {!desktop && (
                  <Button type="button" variant="link" onClick={() => navigate(COMMUNITY_PATH)}>
                    Indietro
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
