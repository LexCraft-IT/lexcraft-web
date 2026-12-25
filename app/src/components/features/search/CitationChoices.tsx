import type { SearchQueryReading } from '../../../hooks/useSearchQuery';
import { formatParsedCitation, type ParsedCitation } from '../../../utils/citationParser';
import { choiceLabel } from '../../../utils/normQuery';

interface CitationChoicesProps {
  choices: SearchQueryReading['choices'];
  onChoose: (citation: ParsedCitation) => void;
}

/** The citations a field's words may name, one per row: more than one is never opened by itself (25 December 2026). */
export function CitationChoices({ choices, onChoose }: CitationChoicesProps) {
  if (choices.length === 0) return null;
  return (
    <div role="group" aria-label="Quale citazione?" className="flex flex-col gap-1">
      <p className="text-sm text-slate-600 dark:text-slate-400">Quale citazione?</p>
      {choices.map(({ citation, display }) => {
        const label = choiceLabel(citation, display ?? formatParsedCitation({ ...citation, article: undefined }));
        return (
          <button
            key={label}
            type="button"
            onClick={() => onChoose(citation)}
            className="min-h-11 rounded-lg border border-slate-200 px-3 py-2 text-left text-sm font-medium text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-50 dark:hover:bg-slate-800"
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
