import type { DossierKind } from '../../../types';
import { cn } from '../../../lib/utils';
import { DOSSIER_KINDS } from './dossierKinds';
import { useSurface } from '../../../hooks/useSurface';
import { dossierKindShownOn } from '../../../config/surfaces';

interface Props {
  value: DossierKind;
  onChange: (kind: DossierKind) => void;
  disabled?: boolean;
}

/**
 * A radio group of the kinds this surface keeps (`config/surfaces.ts`), 44 px targets on a phone. With one kind only (the
 * web keeps the dossiers di studio, the app the practices: G-775, G-776) there is nothing to choose and nothing is drawn;
 * the form's kind is the section's (`useDossierKind`), which is that one.
 */
export function DossierKindChoice({ value, onChange, disabled }: Props) {
  const surface = useSurface() ?? 'web';
  const kinds = DOSSIER_KINDS.filter(({ kind }) => dossierKindShownOn(kind, surface));
  if (kinds.length < 2) return null;
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">Tipo di pratica</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {kinds.map(({ kind, label, hint, icon: Icon }) => (
          <label
            key={kind}
            className={cn(
              'flex min-h-[44px] cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm transition-colors',
              'has-[:focus-visible]:outline has-[:focus-visible]:outline-[1.5px] has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-(--focus-line)',
              value === kind
                ? 'border-primary-500 bg-primary-50 dark:border-primary-400 dark:bg-primary-900/30'
                : 'border-slate-300 hover:border-slate-400 dark:border-slate-600 dark:hover:border-slate-500',
            )}
          >
            <input
              type="radio"
              name="dossier-kind"
              value={kind}
              checked={value === kind}
              onChange={() => onChange(kind)}
              className="sr-only"
            />
            <Icon size={18} className="mt-0.5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden />
            <span>
              <span className="block font-medium text-slate-900 dark:text-slate-50">{label}</span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">{hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
