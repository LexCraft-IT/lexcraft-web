import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { IncompleteTextNotice } from './IncompleteTextNotice';
import type { ArticleData } from '../../../types';

const URL_420 = 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.del.presidente.della.repubblica:1988-09-22;447~art420';
const article = (extra: Partial<ArticleData>): ArticleData => ({
  article_text: 'Art. 420\n(Costituzione delle parti)', url: URL_420, parti: [],
  norma_data: { tipo_atto: 'codice di procedura penale', data: '1988-09-22', numero_atto: '447', numero_articolo: '420' },
  ...extra,
});

describe('IncompleteTextNotice', () => {
  it('says that part of the article is missing and opens it at the source', () => {
    render(<IncompleteTextNotice article={article({ testo_parziale: true, testo_mancante: 'testo' })} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Testo incompleto: manca una parte dell’articolo.');
    const link = screen.getByRole('link', { name: 'Leggilo su Normattiva' });
    expect(link).toHaveAttribute('href', URL_420);
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it.each<[string, Partial<ArticleData>]>([
    ['a whole text', { testo_parziale: false }],
    ['an answer of an older core', {}],
    ['a rubrica missing alone', { testo_parziale: false, testo_mancante: 'rubrica' }],
    ['a split article, which has its own notice', { testo_parziale: true }],
  ])('says nothing of %s', (_what, extra) => {
    const { container } = render(<IncompleteTextNotice article={article(extra)} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('gives no link that is not https', () => {
    render(<IncompleteTextNotice article={article({ testo_parziale: true, testo_mancante: 'testo', url: 'javascript:alert(1)' })} />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
