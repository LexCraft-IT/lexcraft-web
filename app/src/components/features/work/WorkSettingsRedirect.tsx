import { Navigate, useLocation } from 'react-router-dom';
import { SETTINGS_PATH } from '../settings/settingsRoute';
import { useWorkStatus } from './useWorkStatus';
import { WORK_SETTINGS_PARTS } from './workSettingsParts';

/**
 * `/work/impostazioni` was Work's «Regole e liste»; it is Impostazioni's «Work» part now. The old `?vista=` becomes the
 * part's anchor and `?elenco=` stays; with Work absent (the web) it leads to Impostazioni itself, never to an error.
 */
export function WorkSettingsRedirect() {
  const gate = useWorkStatus();
  const { search, state } = useLocation();
  if (gate.state === 'unknown') return null;
  if (gate.state === 'absent') return <Navigate to={SETTINGS_PATH} replace state={state} />;
  const params = new URLSearchParams(search);
  const part = WORK_SETTINGS_PARTS.find((p) => p.view === params.get('vista')) ?? WORK_SETTINGS_PARTS[0];
  const elenco = params.get('elenco');
  return <Navigate to={{ pathname: SETTINGS_PATH, search: elenco ? `?elenco=${encodeURIComponent(elenco)}` : '', hash: `#${part.id}` }} replace state={state} />;
}
