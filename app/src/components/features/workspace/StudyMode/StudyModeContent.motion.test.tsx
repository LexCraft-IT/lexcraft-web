import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { StudyModeContent } from './StudyModeContent';
import { fixtureText } from '../../../../utils/__fixtures__/articleTexts';
import type { ArticleData } from '../../../../types';

const ARTICLE: ArticleData = {
  article_text: fixtureText('nrm-cc-1284'),
  norma_data: { tipo_atto: 'codice civile', numero_atto: '262', data: '1942-03-16', numero_articolo: '1284', allegato: '2' },
};

describe('StudyModeContent — the reading bar (M01)', () => {
  it('is drawn with a transform, never an animated width', () => {
    const { container } = render(
      <StudyModeContent article={ARTICLE} fontSize={18} lineHeight={1.6} theme="light" highlights={[]} annotations={[]} normaKey="k" />,
    );
    const bar = container.querySelector<HTMLElement>('.sticky.top-0 > div');
    expect(bar).not.toBeNull();
    expect(bar!.style.width).toBe('');
    expect(bar!.style.transform).toContain('scaleX');
  });
});
