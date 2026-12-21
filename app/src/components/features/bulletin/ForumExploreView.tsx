import { useEffect, useState } from 'react';
import { Search, RefreshCw, Download, Trophy, X as XIcon } from 'lucide-react';
import { CARD_GRID, SharedEnvironmentCard } from './SharedEnvironmentCard';
import { EmptyState } from '../../ui/EmptyState';
import { FORUM_CATEGORIES } from '../../../utils/forumCategories';
import { sharedEnvironmentService } from '../../../services/sharedEnvironmentService';
import { TOUCH_TARGET_RESPONSIVE } from '../../../constants/interactions';
import { useIsDesktop } from '../../../hooks/useIsDesktop';
import { Button } from '../../ui/Button';
import { IconButton } from '../../ui/IconButton';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { SegmentedTabs } from '../../ui/SegmentedTabs';
import type { SharedEnvironment, EnvironmentCategory } from '../../../types';
import { Illustration } from '../../ui/Illustration';
import { cn } from '../../../lib/utils';
import { isOnlineSection } from '../../../services/api';

export type SortOption = 'newest' | 'popular' | 'mostDownloaded';

/** The community's dossiers (S7a): the cards' grid. */
const GRID = CARD_GRID;

/** The order as a choice in a row (LC114, as «Ordina» in Pratiche): three short words, which hold at 320 px. */
const SORT_CHOICES: { id: SortOption; label: string }[] = [
  { id: 'newest', label: 'Recenti' },
  { id: 'popular', label: 'Popolari' },
  { id: 'mostDownloaded', label: 'Aggiunti' },
];

const CATEGORY_OPTIONS: ReadonlyArray<{ value: EnvironmentCategory | 'all'; label: string }> = [
  { value: 'all', label: 'Tutte le categorie' },
  ...FORUM_CATEGORIES,
];

interface ForumExploreViewProps {
  environments: SharedEnvironment[];
  pagination: { page: number; pages: number; total: number };
  loading: boolean;
  likingIds: Set<string>;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  category: EnvironmentCategory | 'all';
  setCategory: (category: EnvironmentCategory | 'all') => void;
  sort: SortOption;
  setSort: (sort: SortOption) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  onRefresh: () => void;
  onPaginate: (page: number) => void;
  onLike: (id: string) => void;
  onImport: (env: SharedEnvironment) => void;
  onReport: (id: string) => void;
  onSuggest: (env: SharedEnvironment) => void;
  onResetFilters: () => void;
}

export function ForumExploreView({
  environments,
  pagination,
  loading,
  likingIds,
  searchQuery,
  setSearchQuery,
  category,
  setCategory,
  sort,
  setSort,
  onSearchSubmit,
  onRefresh,
  onPaginate,
  onLike,
  onImport,
  onReport,
  onSuggest,
  onResetFilters,
}: ForumExploreViewProps) {
  const selectedCategory = CATEGORY_OPTIONS.find(o => o.value === category)!;
  const hasFilter = Boolean(searchQuery) || category !== 'all';
  const desktop = useIsDesktop();
  // A new read (the order, the category, a page) keeps the cards it replaces on screen, a little dimmed, until the new
  // ones come: no flash of skeletons. The skeleton stands only where there is nothing to keep (the first read).
  const keeping = loading && environments.length > 0;
  const cards = (list: SharedEnvironment[]) => (
    <div className={GRID}>
      {list.map((env, idx) => (
        <SharedEnvironmentCard
          key={env.id}
          environment={env}
          onLike={onLike}
          onImport={onImport}
          onReport={onReport}
          onSuggest={onSuggest}
          isLiking={likingIds.has(env.id)}
          isFirst={idx === 0}
        />
      ))}
    </div>
  );
  // No dossier: what to do about it, a search to clear or a dossier to publish.
  const emptyState = hasFilter ? (
    <EmptyState
      variant="search"
      title="Nessun dossier pubblicato corrisponde ai filtri"
      description={
        searchQuery && category !== 'all'
          ? `Nessun risultato per "${searchQuery}" nella categoria ${selectedCategory.label.toLowerCase()}.`
          : searchQuery
          ? `Nessun risultato per "${searchQuery}".`
          : `Nessun dossier pubblicato nella categoria "${selectedCategory.label}".`
      }
      action={
        <Button variant="secondary" onClick={onResetFilters} icon={<XIcon size={16} aria-hidden />}>
          Azzera filtri
        </Button>
      }
    />
  ) : (
    // LC24: one quiet line, not a screen: the page's title row has «Pubblica un dossier» already.
    <div className="flex items-center gap-4 border-y border-slate-200 py-4 dark:border-slate-800">
      {/* LC35: the empty portico, an engraving. */}
      <Illustration name="forum-vuoto" className="h-16 w-16" />
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Ancora nessun dossier pubblicato dalla comunità: pubblica un tuo dossier di studio, gli altri lo aggiungono ai loro.
      </p>
    </div>
  );
  const skeleton = (count: number) => (
    <div aria-hidden className={GRID}>
      {[...Array(count)].map((_, i) => (
        // As tall as a card that has come (P1: the grid grew 159 px under the strip at 1920, 209 on a phone).
        <div key={i} className="min-h-[16.75rem] overflow-hidden rounded-lg border border-slate-200 bg-card motion-safe:animate-pulse md:min-h-[15.25rem] dark:border-slate-700 dark:bg-slate-900">
          <div className="space-y-3 p-4">
            <div className="h-5 w-3/4 rounded-sm bg-slate-100 dark:bg-slate-800" />
            <div className="h-4 w-1/2 rounded-sm bg-slate-100 dark:bg-slate-800" />
            <div className="h-4 w-full rounded-sm bg-slate-100 dark:bg-slate-800" />
            <div className="mt-4 flex gap-2">
              <div className="h-10 w-12 rounded-sm bg-slate-100 dark:bg-slate-800" />
              <div className="h-10 flex-1 rounded-sm bg-slate-100 dark:bg-slate-800" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <>
      {/* Filters: one row where the search keeps at least 14rem beside them, else the order, the category and the refresh
          wrap under it; on a phone the search across the page, and under it the order, then the category and the
          refresh while they do not fit beside it (M1). */}
      <div id="tour-forum-filters" className="flex flex-wrap gap-3">
        <form onSubmit={onSearchSubmit} className="min-w-[14rem] flex-[1_1_14rem]">
          <Input
            type="text"
            icon={<Search size={16} aria-hidden />}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            // LC114: short enough to be read whole where the search is narrowest (226 px at 768 with the sidebar).
            placeholder="Cerca un dossier…"
            aria-label="Cerca nei dossier pubblici"
          />
        </form>
        <div className="flex grow flex-wrap items-center gap-3 md:grow-0 md:flex-nowrap">
          <SegmentedTabs
            label="Ordina i dossier pubblici"
            tabs={SORT_CHOICES}
            value={sort}
            onChange={setSort}
            // Small: as tall as the menu beside it, 44 px on a phone and 36 from md, with its corners.
            size="sm"
            className="shrink-0"
          />
          <div className="flex min-w-[8rem] flex-1 gap-3 md:w-56 md:flex-none">
            <div className="min-w-0 flex-1">
              <Select value={category} onChange={(e) => setCategory(e.target.value as EnvironmentCategory | 'all')} aria-label="Filtra per categoria">
                {CATEGORY_OPTIONS.map((option) => (
                  // «Tutte» on a phone, as the dossier list's menu: half the row does not hold «Tutte le categorie».
                  <option key={option.value} value={option.value}>{option.value === 'all' && !desktop ? 'Tutte' : option.label}</option>
                ))}
              </Select>
            </div>
            <IconButton
              variant="secondary"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Aggiorna l'elenco"
              icon={<RefreshCw className={loading ? 'animate-spin' : ''} aria-hidden />}
              className="shrink-0"
            />
          </div>
        </div>
      </div>

      {/* Results count; on the first read its line is kept, empty, so the cards do not move down when it comes (P1). While
          a new read replaces cards already shown, the count of those stays. */}
      {loading && !keeping ? (
        <p aria-hidden className="h-5" />
      ) : (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {pagination.total} {pagination.total === 1 ? 'dossier pubblicato' : 'dossier pubblicati'}
        </p>
      )}

      <h2 id="forum-community-dossiers" className="sr-only">
        Dalla comunità
      </h2>
      <div
        aria-busy={loading}
        // The cards on screen wait, dimmed and still, while the new ones come; opacity only, no move.
        className={cn('transition-opacity duration-(--dur-pop) motion-reduce:transition-none', keeping && 'pointer-events-none opacity-60')}
      >
        {loading && !keeping ? skeleton(desktop ? 6 : 3) : environments.length === 0 ? emptyState : cards(environments)}
      </div>

      {/* Pagination */}
      {pagination.pages > 1 && (
        <div className="flex justify-center gap-2">
          <Button variant="secondary" onClick={() => onPaginate(pagination.page - 1)} disabled={pagination.page <= 1 || loading}>
            Precedente
          </Button>
          <span className="px-4 py-2 text-slate-600 dark:text-slate-400">
            Pagina {pagination.page} di {pagination.pages}
          </span>
          <Button variant="secondary" onClick={() => onPaginate(pagination.page + 1)} disabled={pagination.page >= pagination.pages || loading}>
            Successivo
          </Button>
        </div>
      )}

      <TopEnvironmentsWidget onImport={onImport} />
    </>
  );
}

type TopState =
  | { status: 'loading' }
  | { status: 'success'; items: SharedEnvironment[] }
  | { status: 'error' };

interface TopEnvironmentsWidgetProps {
  onImport: (env: SharedEnvironment) => void;
}

// Small social-proof block listing the 3 most-added published
// dossiers. Self-contained: fetches once on mount via the existing
// `sort=mostDownloaded&limit=3` list endpoint (no backend changes). Renders
// nothing on error or when there is no download history yet.
function TopEnvironmentsWidget({ onImport }: TopEnvironmentsWidgetProps) {
  const [state, setState] = useState<TopState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    sharedEnvironmentService
      .list({ sort: 'mostDownloaded', limit: 3 })
      .then((res) => {
        if (!active) return;
        setState({ status: 'success', items: res.data });
      })
      .catch((err) => {
        // The desktop app's online section: the page says so once; there is nothing to log.
        if (!isOnlineSection(err)) console.error('TopEnvironmentsWidget: failed to load the most-added dossiers:', err);
        if (!active) return;
        setState({ status: 'error' });
      });
    return () => {
      active = false;
    };
  }, []);

  if (state.status === 'error') return null;

  if (state.status === 'loading') {
    return (
      <div className="rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 bg-card dark:bg-slate-900 p-4">
        <div className="flex items-center gap-2 mb-3">
          <Trophy size={16} className="text-amber-500" />
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300">I più aggiunti</h2>
        </div>
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-9 bg-slate-100 dark:bg-slate-700 rounded-sm animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  // Only dossiers someone actually added are worth surfacing.
  const items = state.items.filter((env) => env.downloadCount > 0);
  if (items.length === 0) return null;

  return (
    <div className="rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 bg-card dark:bg-slate-900 p-4">
      <div className="flex items-center gap-2 mb-3">
        <Trophy size={16} className="text-amber-500" />
        <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300">I più aggiunti</h2>
      </div>
      <ul className="space-y-1">
        {items.map((env, idx) => (
          <li key={env.id}>
            {/* bare-button: a whole row, the dossier's rank, title and count, that opens its addition. */}
            <button
              type="button"
              onClick={() => onImport(env)}
              className={`w-full flex items-center gap-3 px-2 py-1.5 rounded-md text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors focus:outline-none ${TOUCH_TARGET_RESPONSIVE}`}
            >
              <span className="w-5 shrink-0 text-sm font-bold text-amber-700 dark:text-amber-400 text-center">{idx + 1}</span>
              <span className="flex-1 min-w-0 truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                {env.title}
              </span>
              <span className="flex items-center gap-1 shrink-0 text-xs text-slate-500 dark:text-slate-400">
                <Download size={12} />
                {env.downloadCount}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
