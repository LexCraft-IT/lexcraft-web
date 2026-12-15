// Spike (branch spike/scrivania-layout, never merged), variant B: «Passaggi chiave» as a list that stays open in the
// panel beside the decision, with the menu's own legend, entries and switch (`KeyPassagesMenu`).
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '../../ui/Button';
import { keyPassageEntryLabels } from '../../../utils/decisionKeyPassages';
import { KEY_PASSAGES_LEGEND, type KeyPassagesMenuProps } from './KeyPassagesMenu';

export function KeyPassagesList({ passages, plain, shown, onToggleShown, onGoTo }: KeyPassagesMenuProps) {
  const labels = keyPassageEntryLabels(passages, plain);
  // The tab is there for every court (collaudo F25): a decision with none says so, rather than the tab missing.
  if (passages.length === 0) {
    return (
      <div data-spike-passages="">
        <p className="text-sm text-slate-600 dark:text-slate-400">Nessun passaggio chiave riconosciuto in questa decisione.</p>
      </div>
    );
  }
  return (
    <div data-spike-passages="">
      {/* The tab says «Passaggi»: its whole name is here, in sight. */}
      <p><strong>Passaggi chiave.</strong> {KEY_PASSAGES_LEGEND}</p>
      <ol>
        {labels.map((label, index) => (
          <li key={`${index}-${label}`}>
            <Button type="button" variant="quiet" disabled={!shown} onClick={() => onGoTo(index)}>{label}</Button>
          </li>
        ))}
      </ol>
      <Button type="button" variant="quiet" onClick={onToggleShown} icon={shown ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}>
        {shown ? 'Nascondi i passaggi chiave' : 'Mostra i passaggi chiave'}
      </Button>
    </div>
  );
}
