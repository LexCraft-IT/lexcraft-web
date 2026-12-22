import { SUBJECTS_BY_AREA } from '../../../constants/subjects';

/** Every subject as the options of a `Select`, under their areas. */
export function SubjectOptions() {
  return SUBJECTS_BY_AREA.map(({ area, label, subjects }) => (
    <optgroup key={area} label={label}>
      {subjects.map((subject) => (
        <option key={subject.id} value={subject.id}>{subject.label}</option>
      ))}
    </optgroup>
  ));
}
