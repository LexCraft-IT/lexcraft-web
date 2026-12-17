import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AboutVersion, ReleaseNotesList } from './AboutVersion';
import { aboutRows, aboutTitle } from './versionAbout';

// «Impostazioni → Informazioni» (Guglielmo, 17/12): «sarebbe ottimo vedere la versione dell'app e i changelog».
const LOCAL = { version: '0.4.2', git: { branch: 'local', commit: { hash: 'unknown' } }, app: { app: '0.4.2', built: '2026-12-17', core: '1.83.2' } };
const ONLINE = { version: '1.83.2', git: { branch: 'main', commit: { hash: 'abc1234' } } };

describe('Informazioni', () => {
  it('in the app: «LexCraft 0.4.2», the web\'s, the core\'s and the build day, never «local» or «unknown»', () => {
    expect(aboutTitle(LOCAL)).toBe('LexCraft 0.4.2');
    expect(aboutRows(LOCAL, '1.84.3')).toEqual([['App', '0.4.2'], ['Web', '1.84.3'], ['Core e fonti', '1.83.2'], ['Build', '17 dicembre 2026']]);
    render(<AboutVersion info={LOCAL} />);
    expect(screen.queryByText('local')).toBeNull();
    expect(screen.queryByText('unknown')).toBeNull();
  });

  it('online: the product\'s version, the web\'s and the commit when known', () => {
    expect(aboutTitle(ONLINE)).toBe('LexCraft 1.83.2');
    expect(aboutRows(ONLINE, '1.84.3')).toEqual([['Versione', '1.83.2'], ['Web', '1.84.3'], ['Commit', 'abc1234']]);
    expect(aboutRows({ version: '1.83.2', git: { branch: 'local', commit: { hash: 'unknown' } } }, '')).toEqual([['Versione', '1.83.2']]);
    // a server run from its sources, with no shell and no bundle: never «LexCraft local»
    expect(aboutTitle({ version: 'local' })).toBe('LexCraft');
  });

  it('«Novità»: the latest versions, the newest open, the others closed, then every one', () => {
    const notes = { '1.81.0': 'Uno.', '1.82.0': 'Due.', '1.83.0': 'Tre.', '1.83.2': 'Quattro.', '1.9.0': 'Vecchia.' };
    const { container } = render(<ReleaseNotesList notes={notes} />);
    const releases = () => [...container.querySelectorAll('details')];
    expect(releases().map((d) => d.dataset.release)).toEqual(['1.83.2', '1.83.0', '1.82.0']);
    expect(releases().map((d) => d.open)).toEqual([true, false, false]);
    fireEvent.click(screen.getByRole('button', { name: 'Tutte le versioni (5)' }));
    expect(releases().map((d) => d.dataset.release)).toEqual(['1.83.2', '1.83.0', '1.82.0', '1.81.0', '1.9.0']);
  });
});
