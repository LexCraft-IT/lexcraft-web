import { useEffect } from 'react';
import { UserRound } from 'lucide-react';
import { isPersonalField, readWorkClasses, workStore } from './workStore';

/** The classes, asked for once while Work is present; null until read. */
function useWorkClasses() {
  const classes = workStore((s) => s.classes);
  const present = workStore((s) => s.gate.state === 'present');
  useEffect(() => {
    if (present) void readWorkClasses();
  }, [present]);
  return classes;
}

/**
 * A mark beside a field that holds personal data, by the data class `GET /classes` gives: «WorkPractice», «client». It
 * draws nothing for another class, nor before the classes are read (it asks for them once, while Work is present).
 * W3: a small sign, not the words beside every label (a hearing's form said «dato personale» four times); its words
 * are read by a screen reader with the label, and said once under the fields by `PersonalLegend`.
 */
export function PersonalMark({ model, field }: { model: string; field: string }) {
  const classes = useWorkClasses();
  if (!isPersonalField(classes, model, field)) return null;
  return (
    <span className="inline-flex items-center align-middle text-slate-500 dark:text-slate-400">
      <UserRound size={12} aria-hidden />
      <span className="sr-only">dato personale</span>
    </span>
  );
}

/** What the sign means, once under a record or a form whose fields carry it (W3); nothing when none does. */
export function PersonalLegend({ model, fields }: { model: string; fields: readonly string[] }) {
  const classes = useWorkClasses();
  if (!fields.some((field) => isPersonalField(classes, model, field))) return null;
  return (
    // The fields say it to a screen reader one by one: the legend is for the eye.
    <p aria-hidden className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
      <UserRound size={12} />
      Dato personale
    </p>
  );
}
