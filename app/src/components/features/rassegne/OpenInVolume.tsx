import { Link } from 'react-router-dom';
import { cn } from '../../../lib/utils';
import { buttonClassName } from '../../ui/buttonStyles';
import { chapterPath } from './volumeLabels';
import type { RassegnePasso } from './types';

/**
 * «Apri nel volume» on a passage of the reviews (the search's results, the article's panel): its chapter in the view
 * «Volumi», opened at the passage. The address names the volume and the section; the passage travels as the
 * navigation's state, by its id.
 */
export function OpenInVolume({ passo, className }: { passo: RassegnePasso; className?: string }) {
  return (
    <Link to={chapterPath(passo.volume.id, passo.sezione.id)} state={{ passo: passo.id }} className={cn(buttonClassName('link'), className)}>
      Apri nel volume
    </Link>
  );
}
