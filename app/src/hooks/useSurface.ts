import { useDesktopAppAnswer } from './useInDesktopApp';
import { presenceOf, type FeatureId, type Presence, type Surface } from '../config/surfaces';

/**
 * The surface this page runs on: `app` inside the desktop app (its local server answers `/local/online`), `web`
 * online, `undefined` until that answer comes. The one signal (`useInDesktopApp`), asked once per page load.
 */
export function useSurface(): Surface | undefined {
  const inApp = useDesktopAppAnswer();
  return inApp === undefined ? undefined : inApp ? 'app' : 'web';
}

/**
 * How each function is present here, by the table (`config/surfaces.ts`). Until the surface is known, the web's way —
 * a page on the web never waits and never changes; in the app what differs comes once the answer does.
 */
export function useFeaturePresence(): (feature: FeatureId) => Presence {
  const surface = useSurface() ?? 'web';
  return (feature) => presenceOf(feature, surface);
}

/** Whether a function has a place here (an entry, a page, a note): what the sidebar, ⌘K and the pages ask. */
export function useShownHere(): (feature: FeatureId) => boolean {
  const presence = useFeaturePresence();
  return (feature) => presence(feature) !== 'absent';
}
