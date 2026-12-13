import { useState } from 'react';
import { Button } from '../../../ui/Button';
import { Input } from '../../../ui/Input';
import { workService } from '../../../../services/workService';
import type { WorkOrganisation } from '../../../../types/work';
import { Live, SubHeading } from '../WorkSettingsKit';
import { useStudioWrite } from './useStudioWrite';

/** «Nome dello studio» (`PATCH /org`). Keyed by the version: a fresh read starts the field again. */
export function StudioOrg({ org }: { org: WorkOrganisation }) {
  // Held here: the form starts again on the version just saved, and would take its own «Nome salvato.» away with it.
  const [saved, setSaved] = useState(false);
  return <OrgForm key={org.version} org={org} saved={saved} setSaved={setSaved} />;
}

function OrgForm({ org, saved, setSaved }: { org: WorkOrganisation; saved: boolean; setSaved: (saved: boolean) => void }) {
  const [name, setName] = useState(org.name);
  const write = useStudioWrite();
  const trimmed = name.trim();
  const problem = trimmed === '' ? 'Scrivi il nome dello studio.' : null;
  const changed = trimmed !== org.name;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (problem || !changed) return;
    setSaved(false);
    const result = await write.run(() => workService.renameOrg(trimmed, org.version), 'Il nome non è stato salvato.');
    setSaved(result.ok);
  }

  return (
    <section className="grid gap-3" aria-labelledby="studio-org-h">
      <SubHeading id="studio-org-h" hint="Il nome che compare nei documenti e nelle viste dello studio.">Nome dello studio</SubHeading>
      <form onSubmit={save} className="grid items-end gap-2 sm:grid-cols-[minmax(0,24rem)_auto]">
        <Input label="Nome" value={name} maxLength={300} error={changed ? (problem ?? undefined) : undefined} onChange={(e) => { setName(e.target.value); setSaved(false); }} />
        <Button type="submit" size="lg" disabled={!changed || Boolean(problem)} loading={write.busy} aria-describedby={!changed ? 'studio-org-why' : undefined}>Salva il nome</Button>
        {!changed && <p id="studio-org-why" className="text-sm text-slate-600 sm:col-span-2 dark:text-slate-400">Cambia il nome per poterlo salvare.</p>}
      </form>
      <Live error={write.error} note={saved ? { kind: 'ok', text: 'Nome salvato.' } : null} />
    </section>
  );
}
