/**
 * Where the desktop app is downloaded (T198). The release of lexcraft-app carries each installer also under a name
 * without the version (its `release.yml`, «fixed names»), so GitHub's `latest/download` address always leads to the
 * latest version and nothing here changes at a release.
 */
import { shownOn } from '../../../config/surfaces';
import { useSurface } from '../../../hooks/useSurface';

const LATEST = 'https://github.com/LexCraft-IT/lexcraft-app/releases/latest/download';

export const APP_DOWNLOAD = {
  /** Apple chip (aarch64): there is no build for Intel Macs. */
  mac: `${LATEST}/LexCraft_aarch64.dmg`,
  windows: `${LATEST}/LexCraft_x64-setup.exe`,
  /** The download section of lexcraft.it: requirements, and the first opening of an app not yet signed by Apple or Microsoft. */
  page: 'https://lexcraft.it/#scarica',
  firstOpen: 'https://lexcraft.it/#prima-apertura',
  /** The privacy notice of the web and the app (T196). */
  privacy: '/privacy',
} as const;

/**
 * Whether «Scarica l’app» has a place on this page: the web's, not the app's, and not before the answer. A page read
 * without an account (`/norme`) never gets one: `/local/online` answers 401 there, on the web as in development, so
 * the surface stays unknown; that page passes `unknownIsWeb`, since in the app it draws nothing of its own anyway.
 */
export function useDownloadShownHere(unknownIsWeb = false): boolean {
  const surface = useSurface() ?? (unknownIsWeb ? 'web' : undefined);
  return surface !== undefined && shownOn('downloadApp', surface);
}
