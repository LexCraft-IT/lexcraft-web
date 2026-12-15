import { render, screen, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent } from '@testing-library/react';
import { CitationPreviewPopup } from '../CitationPreviewPopup';
import type { ArticleData } from '../../../types';
import type { ParsedCitationData } from '../../../utils/citationMatcher';
import { problemFromAnswer } from '../../../utils/sourceProblem';

const citation: ParsedCitationData = { act_type: 'codice civile', article: '2043', confidence: 0.9 };
const article = { article_text: 'Qualunque fatto doloso o colposo, che cagiona ad altri un danno ingiusto, obbliga colui che ha commesso il fatto a risarcire il danno.' } as ArticleData;

// L-74 (LC142): on hover a pure tooltip. The click on the citation opens the norm beside the text.
describe('CitationPreviewPopup — a pure tooltip', () => {
  it('shows the article\'s first lines, with nothing to press, close or scroll', () => {
    render(
      <CitationPreviewPopup isVisible isLoading={false} error={null} citation={citation} article={article} position={{ top: 0, left: 0 }} onClose={vi.fn()} />,
    );
    const tip = screen.getByRole('tooltip');
    expect(within(tip).getByText(/Qualunque fatto doloso/)).toHaveClass('line-clamp-6');
    expect(within(tip).queryAllByRole('button')).toEqual([]);
    expect(tip.querySelector('.overflow-y-auto')).toBeNull();
  });

  it('says when the act is the one being read and not one the text names', () => {
    const popup = (c: ParsedCitationData) => (
      <CitationPreviewPopup isVisible isLoading={false} error={null} citation={c} article={article} position={{ top: 0, left: 0 }} onClose={vi.fn()} />
    );
    const { rerender } = render(popup({ ...citation, fromContext: true }));
    expect(screen.getByText(/Il testo non nomina l’atto/)).toBeInTheDocument();
    rerender(popup(citation));
    expect(screen.queryByText(/Il testo non nomina l’atto/)).toBeNull();
  });

  it('opened by a click it is a dialog with «Apri accanto», which takes the focus and opens', () => {
    const onOpen = vi.fn();
    render(
      <CitationPreviewPopup isVisible isLoading={false} error={null} citation={citation} article={article} position={{ top: 0, left: 0 }} onClose={vi.fn()} onOpen={onOpen} />,
    );
    const dialog = screen.getByRole('dialog', { name: /Anteprima di/ });
    const open = within(dialog).getByRole('button', { name: 'Apri accanto' });
    expect(open).toHaveFocus();
    fireEvent.click(open);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('a press outside closes the dialog, one on its citation does not', () => {
    const onClose = vi.fn();
    const anchor = document.createElement('span');
    document.body.appendChild(anchor);
    render(
      <CitationPreviewPopup isVisible isLoading={false} error={null} citation={citation} article={article} position={{ top: 0, left: 0 }} onClose={onClose} onOpen={vi.fn()} anchor={anchor} />,
    );
    fireEvent.pointerDown(anchor);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(1);
    anchor.remove();
  });

  it('a cited article that did not come says why, and «Apri accanto» goes, the focus on «Chiudi» (T172, F18)', () => {
    const onClose = vi.fn();
    const onOpen = vi.fn();
    const missing = { act_type: 'legge', act_number: '190', date: '2012-11-06', article: '117', confidence: 0.9 };
    render(
      <CitationPreviewPopup
        isVisible
        isLoading={false}
        error={problemFromAnswer(404, { code: 'article_not_in_act', error: 'x' }, missing)}
        citation={missing}
        article={null}
        position={{ top: 0, left: 0 }}
        onClose={onClose}
        onOpen={onOpen}
      />,
    );
    const dialog = screen.getByRole('dialog', { name: /Anteprima di/ });
    expect(within(dialog).getByText('art. 117 l. 190/2012 non esiste')).toBeInTheDocument();
    expect(within(dialog).queryByText('Errore nel caricamento')).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Apri accanto' })).toBeNull();
    const close = within(dialog).getByRole('button', { name: 'Chiudi' });
    expect(close).toHaveFocus();
    fireEvent.click(close);
    expect(onClose).toHaveBeenCalled();
    expect(onOpen).not.toHaveBeenCalled();
  });
});
