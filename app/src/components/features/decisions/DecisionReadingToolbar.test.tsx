import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DecisionReadingToolbar } from './DecisionReadingToolbar';

describe('DecisionReadingToolbar', () => {
  it('is marked as pinned at the top of its column, so the find window opens under it (spec §4.4)', () => {
    const { container } = render(
      <DecisionReadingToolbar
        notesCount={0} highlightsCount={0} isNotesOpen={false} isHighlightsOpen={false}
        onToggleNotes={vi.fn()} onToggleHighlights={vi.fn()} onToggleDiscussion={vi.fn()}
        isFindOpen={false} onToggleFind={vi.fn()}
      />,
    );
    const bar = container.firstElementChild as HTMLElement;
    expect(bar).toHaveAttribute('data-pinned-head');
    expect(bar).toHaveClass('sticky', 'top-0');
  });

  it('draws «Cerca nel testo» only for a reading place the find window can search (none in the dossier, D7a)', () => {
    const props = {
      notesCount: 0, highlightsCount: 0, isNotesOpen: false, isHighlightsOpen: false,
      onToggleNotes: vi.fn(), onToggleHighlights: vi.fn(), onToggleDiscussion: vi.fn(),
    };
    const { unmount } = render(<DecisionReadingToolbar {...props} isFindOpen={false} onToggleFind={vi.fn()} />);
    expect(screen.getByRole('button', { name: /Cerca nel testo/ })).toBeInTheDocument();
    unmount();
    render(<DecisionReadingToolbar {...props} />);
    expect(screen.queryByRole('button', { name: /Cerca nel testo/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Glosse sulla decisione/ })).toBeInTheDocument();
  });

  it('has the colour\'s gear to the colours\' meanings, 44 px on a phone, as the article\'s bar', () => {
    render(
      <DecisionReadingToolbar
        notesCount={0} highlightsCount={0} isNotesOpen={false} isHighlightsOpen={false}
        onToggleNotes={vi.fn()} onToggleHighlights={vi.fn()} onToggleDiscussion={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Cambia il significato dei colori' })).toHaveClass('min-h-11', 'min-w-11', 'md:min-h-8');
  });

  it('starts with the parts of the text, each bringing its part to the top (R6); one part alone draws none', () => {
    const props = {
      notesCount: 0, highlightsCount: 0, isNotesOpen: false, isHighlightsOpen: false,
      onToggleNotes: vi.fn(), onToggleHighlights: vi.fn(), onToggleDiscussion: vi.fn(), marginInTabs: true,
    };
    const { container, unmount } = render(
      <div data-spike-dectext="">
        <DecisionReadingToolbar {...props} parts={['Epigrafe', 'Motivazione', 'Dispositivo']} />
        <section className="vlx-dec-block" data-label="Epigrafe" />
        <section className="vlx-dec-block" data-label="Motivazione" />
        <section className="vlx-dec-block" data-label="Dispositivo" />
      </div>,
    );
    const group = screen.getByRole('group', { name: 'Parti della decisione' });
    // The window moves (no scroller in jsdom), never the part by scrollIntoView (gotcha 34).
    const target = container.querySelector<HTMLElement>('section[data-label="Motivazione"]')!;
    const intoView = vi.fn();
    target.scrollIntoView = intoView;
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
    fireEvent.click(within(group).getByRole('button', { name: 'Motivazione' }));
    expect(scrollBy).toHaveBeenCalledTimes(1);
    expect(intoView).not.toHaveBeenCalled();
    scrollBy.mockRestore();
    unmount();
    render(<DecisionReadingToolbar {...props} parts={['Motivazione']} />);
    expect(screen.queryByRole('group', { name: 'Parti della decisione' })).toBeNull();
  });

  it('on a phone the spaces, the glosses and the find are entries of a «⋯», each doing what its button does', () => {
    const props = {
      notesCount: 2, highlightsCount: 0, isNotesOpen: false, isHighlightsOpen: false,
      onToggleNotes: vi.fn(), onToggleHighlights: vi.fn(), onToggleDiscussion: vi.fn(), onToggleFind: vi.fn(),
    };
    render(<DecisionReadingToolbar {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Altro sulla decisione' }));
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual(['Le tue note (2)', 'Evidenziazioni', 'Glosse sulla decisione', 'Cerca nel testo']);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Le tue note (2)' }));
    expect(props.onToggleNotes).toHaveBeenCalled();
    // the find opened from the menu gives the focus back to the menu, not to the find button a phone hides
    const trigger = screen.getByRole('button', { name: 'Altro sulla decisione' });
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cerca nel testo' }));
    expect(props.onToggleFind).toHaveBeenCalledWith(false, trigger);
  });
});
