import { useId, useState, type ReactNode } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useMediaQuery } from '../../../hooks/useIsDesktop';
import { Z_INDEX } from '../../../constants/zIndex';
import type { FormatoScheda, Materia } from '../../../types/studia';
import type { OrdineComunita, StatoComunita } from '../../../types/comunita';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { FORMATO_LABEL } from './studiaLabels';
import { SubjectOptions } from './SubjectOptions';
import { NO_COMMUNITY_FILTERS, ORDINE_COMUNITA_LABEL, STATO_COMUNITA_LABEL, type CommunityFilterState } from './communityLabels';

export interface CommunityFiltersProps {
  value: CommunityFilterState;
  onChange: (value: CommunityFilterState) => void;
  /** The text in the search box (the caller debounces it). */
  search: string;
  onSearchChange: (text: string) => void;
  /** One row from `lg`; beside an open card the list is a narrow column and the row wraps under the search. */
  row?: boolean;
}

function FilterSelect<T extends string>({ label, all, value, options, children, onChange }: {
  label: string;
  all?: string;
  value: T | undefined;
  options?: Array<[T, string]>;
  /** The options already drawn, in their groups, in the place of `options`. */
  children?: ReactNode;
  onChange: (value: T | undefined) => void;
}) {
  return (
    // The wrapper takes the row's share (`Select`'s field is as wide as its box).
    // basis-32: the four selects share one row beside the search from lg (at basis-40 the order wrapped alone).
    <div className="min-w-0 flex-1 basis-32">
      <Select aria-label={label} value={value ?? ''} onChange={(e) => onChange((e.target.value || undefined) as T | undefined)}>
        {all !== undefined && <option value="">{all}</option>}
        {children ?? options?.map(([optionValue, text]) => (
          <option key={optionValue} value={optionValue}>{text}</option>
        ))}
      </Select>
    </div>
  );
}

/**
 * The sticky filter row of «Schede della comunità»: search, subject, format, state and the order («Recenti» or «Più
 * utili»). On a computer one row; under 1024 px the selects fold behind «Filtri», as «Le mie schede» does, so the row
 * does not take the screen.
 */
export function CommunityFilters({ value, onChange, search, onSearchChange, row = true }: CommunityFiltersProps) {
  const [open, setOpen] = useState(false);
  const wide = useMediaQuery('(min-width: 640px)');
  const narrow = !useMediaQuery('(min-width: 360px)');
  const hintId = useId();
  const active = [value.materia, value.formato, value.stato].filter(Boolean).length + (value.ordine !== NO_COMMUNITY_FILTERS.ordine ? 1 : 0);

  return (
    <div
      role="group"
      aria-label="Filtri"
      // Opaque and bled over the layout's page padding, pinned under the phone's bar, as the filters of «Le mie schede».
      className={cn(
        'sticky-veil sticky top-[var(--phone-bar-offset,0px)] transition-[top] duration-(--dur-pop) ease-out motion-reduce:transition-none -mx-4 space-y-2 border-b border-current/10 px-4 pb-2 pt-2 md:-mx-2 md:px-2',
        row && 'lg:flex lg:items-start lg:gap-2 lg:space-y-0',
        Z_INDEX.sticky,
      )}
    >
      <div className={cn('flex gap-2', row && 'lg:w-1/4 lg:shrink-0')}>
        <div className="relative min-w-0 flex-1">
          <Input
            type="search"
            icon={<Search size={16} aria-hidden />}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Cerca nelle schede della comunità"
            aria-describedby={wide ? undefined : hintId}
            placeholder={wide ? 'Cerca per istituto o domanda' : narrow ? 'Cerca' : 'Cerca nelle schede'}
            maxLength={100}
          />
          {!wide && (
            <span id={hintId} className="sr-only">
              Per istituto o domanda
            </span>
          )}
        </div>
        <Button
          type="button"
          variant="secondary"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          icon={<SlidersHorizontal size={16} aria-hidden />}
          className={cn('shrink-0', row ? 'lg:hidden' : 'md:hidden')}
        >
          {active > 0 ? `Filtri (${active})` : 'Filtri'}
        </Button>
      </div>
      <div
        className={cn(
          'grid-cols-2 gap-2',
          row ? 'lg:flex lg:min-w-0 lg:flex-1 lg:flex-wrap lg:items-center' : 'md:flex md:flex-wrap md:items-center',
          open ? 'grid' : cn('hidden', row ? 'lg:flex' : 'md:flex'),
        )}
      >
        <FilterSelect
          label="Materia"
          all="Tutte le materie"
          value={value.materia}
          onChange={(materia: Materia | undefined) => onChange({ ...value, materia })}
        >
          <SubjectOptions />
        </FilterSelect>
        <FilterSelect
          label="Formato"
          all="Tutti i formati"
          value={value.formato}
          options={Object.entries(FORMATO_LABEL) as Array<[FormatoScheda, string]>}
          onChange={(formato) => onChange({ ...value, formato })}
        />
        <FilterSelect
          label="Stato"
          all="Tutti gli stati"
          value={value.stato}
          options={Object.entries(STATO_COMUNITA_LABEL) as Array<[StatoComunita, string]>}
          onChange={(stato) => onChange({ ...value, stato })}
        />
        <FilterSelect
          label="Ordine"
          value={value.ordine}
          options={Object.entries(ORDINE_COMUNITA_LABEL) as Array<[OrdineComunita, string]>}
          onChange={(ordine) => onChange({ ...value, ordine: ordine ?? NO_COMMUNITY_FILTERS.ordine })}
        />
      </div>
    </div>
  );
}
