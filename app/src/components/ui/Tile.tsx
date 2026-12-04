import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '../../lib/utils';
import { TILE_STYLE, TILE_TITLE_STYLE } from './tileStyles';

/** The shared box and its title (the classes are in `tileStyles`, for a page that needs the look without the element). */
export const Tile = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn(TILE_STYLE, className)} {...props} />
));
Tile.displayName = 'Tile';

/** The title of a `Tile`, an `h2` unless the page's outline says otherwise (`as`). */
export function TileTitle({ as: Tag = 'h2', className, ...props }: HTMLAttributes<HTMLHeadingElement> & { as?: 'h2' | 'h3' }) {
  return <Tag className={cn(TILE_TITLE_STYLE, className)} {...props} />;
}
