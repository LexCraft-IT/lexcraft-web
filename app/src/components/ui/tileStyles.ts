import { cn } from '../../lib/utils';
import { CARD_RADIUS, CONTROL_BORDER } from './controlStyles';

/**
 * The one box of a page's blocks (widgets and cards): the paper of a card (`bg-card`, in the light and in the dark), the
 * hairline outline (`CONTROL_BORDER`), 18 px corners (`CARD_RADIUS`), the slab's shadow (`shadow-sm`) and 24 px of
 * padding (16 on a phone). No margin, no width: the page places it. A box that lifts, or is a button, is `Card`.
 * The classes are `TILE_STYLE`, for a page that needs the look without the element: use `Tile` (ui/Tile.tsx) first.
 */
export const TILE_STYLE = cn('min-w-0 bg-card p-6 shadow-sm max-md:p-4', CARD_RADIUS, CONTROL_BORDER);

/** A tile's title: the serif of «Buongiorno» and of the pages' headings, 24 px (20 on a phone). The gap below is the page's. */
export const TILE_TITLE_STYLE = 'font-serif text-2xl font-medium text-ink-900 max-md:text-xl dark:text-ink-50';
