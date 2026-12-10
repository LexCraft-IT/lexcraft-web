import type { SettingsSection } from '../../../types';

/**
 * The parts Work adds to Impostazioni (a group «Work» of its index, drawn only where Work is): one anchor each
 * (`/impostazioni#work-liste`). Kept apart from the panels so the page's index reads them without loading their chunk.
 */
export const WORK_SETTINGS_PARTS = [
  { id: 'work-regole', view: 'regole', name: 'Regole dei termini' },
  { id: 'work-festivita', view: 'festivita', name: 'Festività e sospensione' },
  { id: 'work-liste', view: 'liste', name: 'Liste dello studio' },
  { id: 'work-modelli', view: 'modelli', name: 'Modelli di compito' },
  { id: 'work-modelli-documento', view: 'documenti', name: 'Modelli di documento' },
  { id: 'work-studio', view: 'studio', name: 'Studio e persone' },
  { id: 'work-excel', view: 'excel', name: 'Excel' },
] as const satisfies ReadonlyArray<{ id: SettingsSection; view: string; name: string }>;

export type WorkSettingsView = (typeof WORK_SETTINGS_PARTS)[number]['view'];

/** The part an address's hash names (`#work-liste`), or the first one when it names another part of the page. */
export function workSettingsViewOf(hash: string): WorkSettingsView {
  const id = decodeURIComponent(hash.replace(/^#/, ''));
  return WORK_SETTINGS_PARTS.find((part) => part.id === id)?.view ?? WORK_SETTINGS_PARTS[0].view;
}
