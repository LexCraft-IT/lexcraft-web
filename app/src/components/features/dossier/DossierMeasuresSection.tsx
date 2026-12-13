import { Landmark, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../../../lib/utils';
import type { DossierItem } from '../../../types';
import { measureDay } from '../../../utils/measureDisplay';
import { measurePath } from '../../../utils/measureLabels';
import { provvedimentoCitationOf } from '../../../utils/measureItem';
import { FOCUS_RING } from '../studia/progress/tokens';
import { ROW, ROW_LINE, ROW_REMOVE, ROW_TITLE, SECTION_COUNT, SECTION_HEADING } from './dossierStyles';
import { IconButton } from '../../ui/IconButton';
import { Card } from '../../ui/Card';

type MeasureItem = Extract<DossierItem, { type: 'provvedimento' }>;

interface Props {
  measures: MeasureItem[];
  onRemove: (item: DossierItem) => void;
}

/**
 * The measures of the authorities the dossier holds (design 2026-12-12 §7), under «Fonti»: each by its citation,
 * computed from what the item keeps, a link to the reading page, the day and the bin. The item holds no text, so
 * nothing here is read until the page is opened.
 */
export function DossierMeasuresSection({ measures, onRemove }: Props) {
  if (measures.length === 0) return null;
  return (
    <Card role="region" aria-labelledby="dossier-measures-heading" className="px-3 pb-1 pt-3 md:px-4">
      <h2 id="dossier-measures-heading" className={cn(SECTION_HEADING, 'flex items-center gap-2')}>
        <Landmark size={16} aria-hidden className="text-slate-600 dark:text-slate-400" />
        Prassi e autorità <span className={SECTION_COUNT}>({measures.length})</span>
      </h2>
      <ul className="mt-1">
        {measures.map((item) => {
          const citation = provvedimentoCitationOf(item.data);
          // the citation most often says the day already: a line under it only when it gives the year alone
          const day = measureDay(item.data.data);
          const dayLine = day && !citation.includes(day) ? day : null;
          return (
            <li key={item.id} data-dossier-entry={item.id} className={cn(ROW, FOCUS_RING, 'flex items-start gap-1 pl-1')}>
              <div className="min-w-0 flex-1 py-2.5">
                <Link to={measurePath(item.data)} className={cn(ROW_TITLE, 'font-medium text-primary-600 hover:underline dark:text-primary-400')}>
                  {citation}
                </Link>
                {dayLine && <p className={cn(ROW_LINE, 'mt-1')}>{dayLine}</p>}
              </div>
              <IconButton size="lg" onClick={() => onRemove(item)} aria-label="Rimuovi provvedimento" className={ROW_REMOVE} icon={<Trash2 aria-hidden />} />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
