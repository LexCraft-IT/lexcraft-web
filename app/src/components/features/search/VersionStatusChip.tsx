import { Clock } from 'lucide-react';
import { cn } from '../../../lib/utils';
import type { VersionChip } from '../../../utils/versionDisplay';

/** The status's ink (R3: words, not a pill): neutral for the text in force, the tone of its banner for the others. */
const TONE: Record<VersionChip['tone'], string> = {
    current: 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
    historical: 'text-amber-800 hover:text-amber-950 dark:text-amber-300 dark:hover:text-amber-200',
    abrogated: 'text-rose-700 hover:text-rose-900 dark:text-rose-300 dark:hover:text-rose-200',
    not_yet: 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
    // The text in force today, which a later text will change: informing, as the banner beside the text.
    upcoming: 'text-sky-800 hover:text-sky-950 dark:text-sky-300 dark:hover:text-sky-200',
};

interface VersionStatusChipProps {
    chip: VersionChip;
    /** Opens the "Testo alla data" dialog. */
    onClick: () => void;
}

/**
 * The status of the text on screen, as the source states it, in words beside the text (R3): «In vigore dal 1° gennaio
 * 2005», «Testo storico · dal … al …», the clock before it. A button: it opens «Testo alla data». It replaces the
 * "Vigente" badge, which was a default and not a status, and the "Aggiornato al" echo of the typed date.
 */
export function VersionStatusChip({ chip, onClick }: VersionStatusChipProps) {
    return (
        // bare-button: the text's status in words beside it, no padding (not a pill, R3), coloured by its tone.
        <button
            type="button"
            onClick={onClick}
            title={chip.title}
            className={cn(
                // The tabs' ground under the pointer (LC72), on the words alone: no padding, so not a pill (R3).
                'vlx-hover-tile inline-flex min-h-[44px] items-center gap-1 rounded-md text-left text-sm md:min-h-0 md:gap-1.5',
                'focus-visible:outline-none ',
                TONE[chip.tone],
            )}
        >
            <Clock size={14} aria-hidden="true" className="shrink-0" />
            {/* The day in words at every width (F11): «17/7/2024» on a phone and «17 luglio 2024» on a computer read as
                two formats. On a phone the article selector goes under it when the line is short. */}
            {chip.label}
        </button>
    );
}
