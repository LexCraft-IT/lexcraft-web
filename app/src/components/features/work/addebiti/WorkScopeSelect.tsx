import type { WorkScope } from '../../../../types/work';
import { Select } from '../../../ui/Select';

/** «Tutto lo studio» or «Le mie pratiche»: a way of looking, never a permission (spec §7). */
export function WorkScopeSelect({ value, onChange }: { value: WorkScope; onChange: (scope: WorkScope) => void }) {
  return (
    <Select size="lg" label="Che cosa vedi" value={value} onChange={(e) => onChange(e.target.value as WorkScope)} className="sm:max-w-xs">
      <option value="firm">Tutto lo studio</option>
      <option value="mine">Le mie pratiche</option>
    </Select>
  );
}
