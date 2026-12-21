/**
 * «Scarica l’app» on the web (T198): the desktop app keeps the practices on the computer; the web is LexCraft's online
 * module, for the sources, Learn and the Forum. Drawn only where `config/surfaces.ts` gives it a place (`downloadApp`:
 * the web), and only once the surface is known, so the desktop app never shows it, not even for a moment.
 */
import { Link } from 'react-router-dom';
import { Tile, TileTitle } from '../../ui/Tile';
import { buttonClassName } from '../../ui/buttonStyles';
import { APP_DOWNLOAD, useDownloadShownHere } from './appDownload';

const UNDERLINED = 'underline decoration-ink-300 underline-offset-[3px] hover:decoration-current dark:decoration-ink-600';

/** The tile: what the app is for, the two installers, and where to read before opening it the first time. */
export function DownloadAppTile({ className, unknownIsWeb = false }: { className?: string; unknownIsWeb?: boolean }) {
  if (!useDownloadShownHere(unknownIsWeb)) return null;
  return (
    <Tile className={className}>
      <section aria-labelledby="scarica-app">
        <TileTitle id="scarica-app" className="mb-2">Scarica l’app</TileTitle>
        <p className="max-w-measure text-pretty text-[15px] leading-relaxed text-ink-600 dark:text-ink-400">
          Le pratiche si tengono nell’app sul tuo computer, in un file cifrato. Qui, online, ci sono le fonti, Learn e il Forum.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href={APP_DOWNLOAD.mac} className={buttonClassName('secondary', 'md')}>Scarica per Mac</a>
          <a href={APP_DOWNLOAD.windows} className={buttonClassName('secondary', 'md')}>Scarica per Windows</a>
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-ink-500 dark:text-ink-400">
          Mac con chip Apple, Windows 10 o 11 ·{' '}
          <a href={APP_DOWNLOAD.firstOpen} target="_blank" rel="noopener noreferrer" className={UNDERLINED}>La prima apertura</a> ·{' '}
          <Link to={APP_DOWNLOAD.privacy} className={UNDERLINED}>Informativa privacy</Link>
        </p>
      </section>
    </Tile>
  );
}

