import { useEffect } from 'react';
import { UserRound } from 'lucide-react';
import { isPersonalField, readWorkClasses, workStore } from './workStore';

/**
 * A mark beside a field that holds personal data, by the data class `GET /classes` gives: «WorkPractice», «client». It
 * draws nothing for another class, nor before the classes are read (it asks for them once, while Work is present). The
 * words are for a screen reader; sighted readers get the icon and its tooltip.
 */
export function PersonalMark({ model, field }: { model: string; field: string }) {
  const classes = workStore((s) => s.classes);
  const present = workStore((s) => s.gate.state === 'present');
  useEffect(() => {
    if (present) void readWorkClasses();
  }, [present]);
  if (!isPersonalField(classes, model, field)) return null;
  return (
    <span title="Dato personale" className="inline-flex align-middle text-slate-500 dark:text-slate-400">
      <UserRound size={12} aria-hidden />
      <span className="sr-only">dato personale</span>
    </span>
  );
}
