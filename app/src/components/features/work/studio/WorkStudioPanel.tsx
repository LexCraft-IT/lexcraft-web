import { ComingArea } from '../ComingArea';

/**
 * Impostazioni → Work → «Studio e persone»: the firm's name, its members and its groups (`workService.org`, `members`,
 * `groups`). Mounted by `WorkSettingsSection`, which already draws the heading's tab.
 */
export function WorkStudioPanel() {
  return <ComingArea title="Studio e persone" level={3}>In arrivo: il nome dello studio, le persone che ne fanno parte e i gruppi.</ComingArea>;
}
