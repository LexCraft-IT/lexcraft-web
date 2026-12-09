import { workService } from '../../../../services/workService';
import { Button } from '../../../ui/Button';
import { useWorkRead } from '../WorkRegisterRead';
import { SubHeading } from '../WorkSettingsKit';
import { StudioGroups } from './StudioGroups';
import { StudioMembers } from './StudioMembers';
import { StudioOrg } from './StudioOrg';

/**
 * Impostazioni → Work → «Studio e persone»: the firm's name, its members and its groups (`workService.org`, `members`,
 * `groups`). Mounted by `WorkSettingsSection`, which already draws the heading's tab. Data only: nothing here grants or
 * refuses anything to anybody (G-667).
 */
export function WorkStudioPanel() {
  const org = useWorkRead(() => workService.org(), 'studio-org');
  const members = useWorkRead(() => workService.members(), 'studio-members');
  const groups = useWorkRead(() => workService.groups(), 'studio-groups');

  const failed = org.failed || members.failed || groups.failed;
  const pending = org.status === 409;

  return (
    <div className="grid gap-6">
      <SubHeading id="work-settings-sub" hint="Il nome dello studio, chi ci lavora e i gruppi.">Studio e persone</SubHeading>
      {pending ? (
        <p role="status" className="text-sm text-slate-600 dark:text-slate-400">
          I dati dello studio non sono ancora pronti su questo computer: le persone si potranno indicare appena Work li avrà preparati.
        </p>
      ) : failed ? (
        <div role="alert" className="grid justify-items-start gap-2 text-sm text-red-700 dark:text-red-300">
          <p>Non sono riuscito a leggere i dati dello studio.</p>
          <Button variant="secondary" size="lg" onClick={() => { org.retry(); members.retry(); groups.retry(); }}>Riprova</Button>
        </div>
      ) : !org.data || !members.data || !groups.data ? (
        <p role="status" className="text-sm text-slate-600 dark:text-slate-400">Leggo i dati dello studio…</p>
      ) : (
        <>
          <StudioOrg org={org.data} />
          <StudioMembers org={org.data} members={members.data} />
          <StudioGroups groups={groups.data} members={members.data} />
        </>
      )}
    </div>
  );
}
