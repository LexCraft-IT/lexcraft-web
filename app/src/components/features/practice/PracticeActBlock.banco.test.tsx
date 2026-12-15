import { createPortal } from 'react-dom';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DndContext } from '@dnd-kit/core';
import { SortableContext } from '@dnd-kit/sortable';
import { useLayoutEffect } from 'react';

vi.mock('../../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true, isDesktopViewport: () => true }));
vi.mock('../../../spike/variante', async (importOriginal) => ({ ...(await importOriginal<object>()), useVariante: () => 'b' }));
vi.mock('../../../utils/actStructureCache', () => ({
  fetchActTree: () => Promise.resolve({ articles: [], metadata: { annexes: [] } }),
  fetchActRubriche: () => Promise.resolve({ rubriche: {}, abrogati: [], parts: [] }),
}));
// The real reader's contract with the act's row of commands: it draws `bar` as its first line, and its toolbar draws the
// tools' tray in `tools`.
vi.mock('../search/ArticleTabContent', async () => {
  const { useActHeadSlots } = await import('./actHeadSlots');
  return {
    ArticleTabContent: () => {
      const slots = useActHeadSlots();
      const hostBar = slots?.hostBar;
      useLayoutEffect(() => {
        hostBar?.(true);
        return () => hostBar?.(false);
      }, [hostBar]);
      return (
        <div data-testid="reader">
          {slots?.bar}
          {/* The frontispiece the real article draws from the act's `front`, its version's place `setHeadStatus`. */}
          {slots?.bar && (
            <header data-article-front="">
              <p data-article-act=""><span>{slots.front.act}</span>{slots.front.identity && <span>{slots.front.identity}</span>}</p>
              <div ref={slots.setHeadStatus} data-article-state="" />
            </header>
          )}
          {slots?.tools && createPortal(<button type="button">Evidenziatore</button>, slots.tools)}
          {slots?.headStatus && createPortal(<span>In vigore dal 21 aprile 1942</span>, slots.headStatus)}
        </div>
      );
    },
  };
});

import { appStore, useAppStore } from '../../../store/useAppStore';
import { PracticeActBlock } from './PracticeActBlock';
import { CC_RD, article } from '../../../utils/__fixtures__/savedWorkspaces';

function Block({ practiceId, actId }: { practiceId: string; actId: string }) {
  const held = useAppStore((st) => st.practices.find((p) => p.id === practiceId)?.acts.find((a) => a.id === actId));
  if (!held) return null;
  return (
    <DndContext>
      <SortableContext items={[actId]}>
        <PracticeActBlock practiceId={practiceId} act={held} onViewPdf={vi.fn()} onCrossReference={vi.fn()} layout="overview" inTabs />
      </SortableContext>
    </DndContext>
  );
}

describe('PracticeActBlock: «lettura pulita», the one row of commands (Luca 28-11)', () => {
  it.each([1, 2])('with %i article(s) the tools land in the row\'s tray, and the row is drawn once', (count) => {
    appStore.setState({ practices: [], activePracticeId: null, practiceRows: {}, pendingReveal: null, readingBackStack: [], structureWindow: { blockId: null } });
    const numbers = ['2043', '2044'].slice(0, count);
    const { practiceId, actId } = appStore.getState().addArticlesToPractice(null, CC_RD, numbers.map((n) => article(CC_RD, n)));
    const { container } = render(<Block practiceId={practiceId} actId={actId} />);
    const trays = container.querySelectorAll('[data-head-tools]');
    expect(trays).toHaveLength(1);
    expect(trays[0]).toContainElement(screen.getByRole('button', { name: 'Evidenziatore' }));
    expect(container.querySelectorAll('[data-banco-bar]')).toHaveLength(1);
    // The act draws no head of its own: the only header is the article's frontispiece.
    expect(container.querySelectorAll('header:not([data-article-front])')).toHaveLength(0);
    if (count > 1) expect(screen.getByRole('list', { name: /Articoli sul tavolo/ })).toBeInTheDocument();
  });

  it('the decree\'s art. 1 and the code\'s art. 1 are two different chips, the decree first', () => {
    appStore.setState({ practices: [], activePracticeId: null, practiceRows: {}, pendingReveal: null, readingBackStack: [], structureWindow: { blockId: null } });
    const { practiceId, actId } = appStore.getState().addArticlesToPractice(null, CC_RD, [article(CC_RD, '1', { allegato: '2' }), article(CC_RD, '1')]);
    render(<Block practiceId={practiceId} actId={actId} />);
    const chips = within(screen.getByRole('list', { name: /Articoli sul tavolo/ })).getAllByRole('button');
    expect(chips.map((c) => c.textContent)).toEqual(['Disp. 1', '1']);
    expect(chips[0]).toHaveAccessibleName('Articolo 1 del dispositivo (senza allegato)');
    expect(chips[1]).toHaveAccessibleName('Articolo 1 dell\'Allegato 2');
    expect(chips[1]).toHaveAttribute('title', 'Articolo 1 dell\'Allegato 2');
  });

  it('opens the article on a frontispiece: the act, its estremi and the article\'s version, the day in words (R1, F11)', () => {
    appStore.setState({ practices: [], activePracticeId: null, practiceRows: {}, pendingReveal: null, readingBackStack: [], structureWindow: { blockId: null } });
    const code = { ...CC_RD, tipo_atto_reale: 'regio decreto' };
    const { practiceId, actId } = appStore.getState().addArticlesToPractice(null, code, [article(code, '2043')]);
    const { container } = render(<Block practiceId={practiceId} actId={actId} />);
    expect(container.querySelector('[data-act-head-line]')).toBeNull();
    const front = container.querySelector('[data-article-front]') as HTMLElement;
    expect(front).not.toBeNull();
    expect(front.querySelector('[data-article-act]')).toHaveTextContent(/r\.d\. 16 marzo 1942, n\. 262/);
    expect(front.querySelector('[data-article-state]')).toHaveTextContent('In vigore dal 21 aprile 1942');
    // Under the row of commands, on the page, out of the text's root (rule 23).
    const bar = container.querySelector('[data-banco-bar]') as HTMLElement;
    expect(bar.compareDocumentPosition(front) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(front.closest('.vlx-art')).toBeNull();
  });

  it('a bare «c.c.» adds no estremi the act\'s name does not say: the name and the version', () => {
    appStore.setState({ practices: [], activePracticeId: null, practiceRows: {}, pendingReveal: null, readingBackStack: [], structureWindow: { blockId: null } });
    const { practiceId, actId } = appStore.getState().addArticlesToPractice(null, CC_RD, [article(CC_RD, '2043')]);
    const { container } = render(<Block practiceId={practiceId} actId={actId} />);
    expect(container.querySelectorAll('[data-article-act] > span')).toHaveLength(1);
    expect(container.querySelector('[data-article-state]')).toHaveTextContent(/^In vigore dal 21 aprile 1942$/);
  });
});
