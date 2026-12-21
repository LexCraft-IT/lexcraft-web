import { useState } from 'react';
import { Button } from '../../ui/Button';
import { NoteBody } from '../../ui/ChangelogNotification';
import { RELEASE_NOTES } from '../../../content/novita/releaseNotes';
import { compareVersions } from '../../../config/versionConfig';
import { aboutRows, type AboutInfo } from './versionAbout';

export function AboutVersion({ info }: { info: AboutInfo }) {
  return (
    <dl className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800">
      {aboutRows(info).map(([label, value]) => (
        <div key={label} className="flex items-center justify-between gap-3">
          <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
          <dd className="font-mono text-slate-700 dark:text-slate-300">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const SHOWN = 3;

/**
 * «Novità»: the notes for the people who use LexCraft (`content/novita/X.Y.Z.md`), the newest first, the newest open and
 * the others closed; «Tutte le versioni» shows every one (Guglielmo, 17/12: «sarebbe ottimo vedere … i changelog»).
 */
export function ReleaseNotesList({ notes = RELEASE_NOTES }: { notes?: Record<string, string> }) {
  const [all, setAll] = useState(false);
  const versions = Object.keys(notes).sort((a, b) => compareVersions(b, a));
  if (versions.length === 0) return null;
  const shown = all ? versions : versions.slice(0, SHOWN);
  return (
    <section aria-labelledby="novita-title" className="space-y-2">
      <h4 id="novita-title" className="text-sm font-semibold text-slate-700 dark:text-slate-300">Novità</h4>
      {shown.map((version, index) => (
        <details key={version} open={index === 0} data-release={version} className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
          <summary className="cursor-pointer text-sm font-medium text-slate-900 dark:text-slate-50">Versione {version}</summary>
          <div className="mt-2">
            <NoteBody note={notes[version]?.trim() ? notes[version] : null} level={4} />
          </div>
        </details>
      ))}
      {!all && versions.length > SHOWN && (
        <Button type="button" variant="link" size="sm" onClick={() => setAll(true)}>
          Tutte le versioni ({versions.length})
        </Button>
      )}
    </section>
  );
}
