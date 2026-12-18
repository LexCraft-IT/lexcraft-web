import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const inApp = vi.hoisted(() => ({ value: true }));
vi.mock('./useInDesktopApp', () => ({ useInDesktopApp: () => inApp.value }));

import { externalNewTabUrl, openExternal, useExternalLinksInApp } from './useExternalLinksInApp';

function Page({ children }: { children: React.ReactNode }) {
  useExternalLinksInApp();
  return <>{children}</>;
}

const assign = vi.fn();
beforeEach(() => {
  assign.mockReset();
  vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, href: 'http://127.0.0.1:47311/', origin: 'http://127.0.0.1:47311', assign } as unknown as Location);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  inApp.value = true;
});

// A plain click, not prevented (the hook reads whether a control took it): jsdom then notes on its own console that it
// cannot follow a link («Not implemented: navigation»), which is no failure.
function clickWithoutFollowing(target: Element) {
  act(() => { target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })); });
}

const HUDOC = 'https://hudoc.echr.coe.int/fre?i=001-153771';

describe('external links in the desktop app (Corte EDU, «Apri sulla fonte», 17/12)', () => {
  it('sends a link to another site in a new tab to the window\'s own navigation, which the shell opens in the browser', async () => {
    render(<Page><a href={HUDOC} target="_blank" rel="noopener noreferrer">Apri sulla fonte</a></Page>);
    clickWithoutFollowing(screen.getByText('Apri sulla fonte'));
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith(HUDOC));
  });

  it('sees a link inside a dialog whose panel stops the click on its way up (Modal, Study mode)', async () => {
    render(<Page><div onClick={(e) => e.stopPropagation()}><a href={HUDOC} target="_blank">nel dialogo</a></div></Page>);
    clickWithoutFollowing(screen.getByText('nel dialogo'));
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith(HUDOC));
  });

  it('leaves alone a click a control took, the app\'s own pages, links in the same tab, and the web', async () => {
    render(
      <Page>
        <a href={HUDOC} target="_blank" onClick={(e) => e.preventDefault()}>preso</a>
        <a href="/dossier" target="_blank">nostra</a>
        <a href={HUDOC}>stessa scheda</a>
      </Page>,
    );
    for (const name of ['preso', 'nostra', 'stessa scheda']) clickWithoutFollowing(screen.getByText(name));
    await new Promise((r) => setTimeout(r, 10));
    expect(assign).not.toHaveBeenCalled();
    cleanup();
    inApp.value = false;
    render(<Page><a href={HUDOC} target="_blank">web</a></Page>);
    // Read after the hook would have run, then stopped: jsdom cannot open the tab the browser would.
    let preventedBefore: boolean | undefined;
    const read = (e: MouseEvent) => { preventedBefore = e.defaultPrevented; e.preventDefault(); };
    document.addEventListener('click', read);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    act(() => { screen.getByText('web').dispatchEvent(click); });
    document.removeEventListener('click', read);
    expect(preventedBefore).toBe(false);
    await new Promise((r) => setTimeout(r, 10));
    expect(assign).not.toHaveBeenCalled();
  });

  it('reads the address: http(s) and mail of another origin, never a script or a download', () => {
    const page = { href: 'http://127.0.0.1:47311/', origin: 'http://127.0.0.1:47311' } as Location;
    const link = (href: string, extra: Record<string, string> = {}) => {
      const a = document.createElement('a');
      a.setAttribute('href', href);
      a.target = '_blank';
      for (const [k, v] of Object.entries(extra)) a.setAttribute(k, v);
      return a;
    };
    expect(externalNewTabUrl(link(HUDOC), page)).toBe(HUDOC);
    expect(externalNewTabUrl(link('mailto:contatti@example.it'), page)).toBe('mailto:contatti@example.it');
    expect(externalNewTabUrl(link('javascript:alert(1)'), page)).toBeNull();
    expect(externalNewTabUrl(link('http://127.0.0.1:47311/api/x'), page)).toBeNull();
    expect(externalNewTabUrl(link(HUDOC, { download: '' }), page)).toBeNull();
  });

  it('opens a page from code (Normattiva\'s «Apri la fonte», a MERL-T source) in the browser in the app, a tab on the web', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<Page>app</Page>);
    openExternal('https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:codice.civile:1942;262~art2043');
    expect(assign).toHaveBeenCalledWith('https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:codice.civile:1942;262~art2043');
    expect(open).not.toHaveBeenCalled();
    cleanup();
    inApp.value = false;
    render(<Page>web</Page>);
    openExternal('https://eur-lex.europa.eu/eli/reg/2016/679/oj');
    expect(open).toHaveBeenCalledWith('https://eur-lex.europa.eu/eli/reg/2016/679/oj', '_blank', 'noopener,noreferrer');
  });

  it('never runs an address read from a server as a script, in the app or on the web', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<Page>app</Page>);
    openExternal('javascript:alert(1)');
    openExternal('data:text/html,<script>1</script>');
    cleanup();
    inApp.value = false;
    render(<Page>web</Page>);
    openExternal('javascript:alert(1)');
    expect(assign).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });
});
