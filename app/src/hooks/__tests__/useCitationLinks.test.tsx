import { useEffect, useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { appStore } from '../../store/useAppStore';
import { wrapCitationsInHtml } from '../../utils/citationMatcher';
import { useCitationLinks, type CitationLinksHandle, type CitationLinksOptions } from '../useCitationLinks';

const ORIGIN = { tabId: 'tab-1', blockId: 'block-1', articleId: '1', label: 'Art. 1 c.c.' };
const HTML = wrapCitationsInHtml('<p>Vedi l\'art. 2043 c.c. per il danno.</p>');

const handles: { current: CitationLinksHandle | null } = { current: null };
function Host(props: CitationLinksOptions) {
  const ref = useRef<HTMLDivElement>(null);
  const handle = useCitationLinks(ref, props);
  useEffect(() => { handles.current = handle; });
  return <div ref={ref} data-testid="host" dangerouslySetInnerHTML={{ __html: HTML }} />;
}

const citation = () => screen.getByTestId('host').querySelector('.citation-hover')!;

// What the hook records is the call: the store keeps an entry only when it names a practice's subject.
const pushReadingBack = vi.fn();
const originalPush = appStore.getState().pushReadingBack;
beforeEach(() => {
  pushReadingBack.mockClear();
  handles.current = null;
  appStore.setState({ pushReadingBack } as never);
});
afterEach(() => appStore.setState({ pushReadingBack: originalPush }));

describe('useCitationLinks', () => {
  it('nothing happens on hover or focus (the owners, 12/12: a citation opens only when clicked)', () => {
    const showPreview = vi.fn();
    const onOpen = vi.fn();
    render(<Host onOpen={onOpen} showPreview={showPreview} hidePreview={vi.fn()} />);
    fireEvent.mouseEnter(citation());
    fireEvent.mouseOver(citation());
    fireEvent.focusIn(citation());
    expect(showPreview).not.toHaveBeenCalled();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('a click shows the preview by the citation; its «Apri accanto» records the origin, opens, hides', () => {
    const onOpen = vi.fn();
    const showPreview = vi.fn();
    const hidePreview = vi.fn();
    render(<Host onOpen={onOpen} origin={ORIGIN} showPreview={showPreview} hidePreview={hidePreview} />);
    fireEvent.click(citation());
    expect(showPreview).toHaveBeenCalledWith(citation(), expect.objectContaining({ article: '2043' }), expect.any(String));
    expect(onOpen).not.toHaveBeenCalled();
    expect(pushReadingBack).not.toHaveBeenCalled();
    handles.current!.openShown();
    expect(pushReadingBack).toHaveBeenCalledExactlyOnceWith(ORIGIN);
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ article: '2043' }), citation());
    expect(hidePreview).toHaveBeenCalled();
  });

  it('⌘/Ctrl-click opens at once, as the link did before', () => {
    const onOpen = vi.fn();
    const showPreview = vi.fn();
    render(<Host onOpen={onOpen} origin={ORIGIN} showPreview={showPreview} hidePreview={vi.fn()} />);
    fireEvent.click(citation(), { metaKey: true });
    fireEvent.click(citation(), { ctrlKey: true });
    expect(showPreview).not.toHaveBeenCalled();
    expect(onOpen).toHaveBeenCalledTimes(2);
    expect(pushReadingBack).toHaveBeenCalledTimes(2);
  });

  it('without a preview a click opens at once; without a handler nothing opens', () => {
    const onOpen = vi.fn();
    const { unmount } = render(<Host onOpen={onOpen} />);
    fireEvent.click(citation());
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(pushReadingBack).not.toHaveBeenCalled();
    unmount();
    render(<Host origin={ORIGIN} showPreview={vi.fn()} hidePreview={vi.fn()} />);
    fireEvent.click(citation());
    handles.current!.openShown();
    expect(pushReadingBack).not.toHaveBeenCalled();
  });

  it('a citation the keyboard reaches shows its preview with Enter, not with another key', () => {
    const showPreview = vi.fn();
    render(<Host onOpen={vi.fn()} showPreview={showPreview} hidePreview={vi.fn()} />);
    fireEvent.keyDown(citation(), { key: 'a' });
    expect(showPreview).not.toHaveBeenCalled();
    fireEvent.keyDown(citation(), { key: 'Enter' });
    expect(showPreview).toHaveBeenCalledTimes(1);
  });

  it('uses the handler of the latest render without re-attaching', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<Host onOpen={first} />);
    rerender(<Host onOpen={second} />);
    fireEvent.click(citation());
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('attaches to a container that appears after the hook, and follows it when it changes', () => {
    const onOpen = vi.fn();
    function Late() {
      const ref = useRef<HTMLDivElement>(null);
      const [shown, setShown] = useState(0);
      useCitationLinks(ref, { onOpen });
      return (
        <>
          <button onClick={() => setShown((n) => n + 1)}>next</button>
          {shown > 0 && <div key={shown} ref={ref} data-testid="late" dangerouslySetInnerHTML={{ __html: HTML }} />}
        </>
      );
    }
    render(<Late />);
    fireEvent.click(screen.getByText('next'));
    fireEvent.click(screen.getByTestId('late').querySelector('.citation-hover')!);
    expect(onOpen).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('next')); // a new element replaces the first
    fireEvent.click(screen.getByTestId('late').querySelector('.citation-hover')!);
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it('a press dragged inside a citation selects, it does not preview', () => {
    const showPreview = vi.fn();
    render(<Host onOpen={vi.fn()} showPreview={showPreview} hidePreview={vi.fn()} />);
    const text = citation().firstChild!;
    const range = document.createRange();
    range.setStart(text, 1);
    range.setEnd(text, 3);
    document.getSelection()!.removeAllRanges();
    document.getSelection()!.addRange(range);
    fireEvent.click(citation());
    expect(showPreview).not.toHaveBeenCalled();
    document.getSelection()!.removeAllRanges();
    fireEvent.click(citation());
    expect(showPreview).toHaveBeenCalledTimes(1);
  });
});
