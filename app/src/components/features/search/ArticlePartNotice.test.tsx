import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ArticlePartNotice } from './ArticlePartNotice';
import { setArticlePartsSwitch } from '../../../store/articlePartsSwitch';
import type { ArticleData } from '../../../types';

const parti = [['1', '100'], ['101', '200'], ['201', '250']].map(([commi_dal, commi_al], i) => ({ progressivo: i + 1, commi_dal, commi_al, url: '' }));
const article = (parte?: string, list: ArticleData['parti'] = parti): ArticleData => ({
  article_text: 'x', parti: list,
  norma_data: { tipo_atto: 'legge', data: '2006-12-27', numero_atto: '296', numero_articolo: '1', ...(parte ? { parte } : {}) },
});

afterEach(() => act(() => setArticlePartsSwitch(false)));

describe('ArticlePartNotice', () => {
  it('says nothing of a whole article', () => {
    const { container, rerender } = render(<ArticlePartNotice article={article(undefined, [])} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<ArticlePartNotice article={article(undefined, null)} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('says which commas these are; with the switch off it opens nothing', () => {
    render(<ArticlePartNotice article={article()} onOpenPart={vi.fn()} />);
    expect(screen.getByRole('note')).toHaveTextContent('Testo parziale: commi 1-100 di 250: Normattiva divide l’articolo in 3 parti.');
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('still names a part whose list could not be read', () => {
    render(<ArticlePartNotice article={article('101-200', null)} />);
    expect(screen.getByRole('note')).toHaveTextContent('Testo parziale: commi 101-200. Normattiva divide l’articolo in più parti.');
  });

  it('opens another part by its id, the first as the article itself', () => {
    act(() => setArticlePartsSwitch(true));
    const onOpenPart = vi.fn();
    render(<ArticlePartNotice article={article('101-200')} onOpenPart={onOpenPart} />);
    const select = screen.getByRole('combobox', { name: 'Vai ai commi' });
    expect(select).toHaveValue('101-200');
    fireEvent.change(select, { target: { value: '201-250' } });
    fireEvent.change(select, { target: { value: '1-100' } });
    expect(onOpenPart.mock.calls).toEqual([['1~c201-250'], ['1']]);
  });
});
