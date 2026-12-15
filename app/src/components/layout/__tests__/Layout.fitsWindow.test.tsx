import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../Sidebar', () => ({ Sidebar: () => null }));
vi.mock('../../ui/ChangelogNotification', () => ({ ChangelogNotification: () => null }));
vi.mock('../../ui/Toast', () => ({ NotificationHost: () => null }));
// The planner's host reads the tasks from the server: not under test here.
vi.mock('../../features/planner/PlannerHost', () => ({ PlannerHost: () => null }));
vi.mock('../../ui/SyncErrorToast', () => ({ SyncErrorToast: () => null }));
vi.mock('../../../hooks/useServiceHealth', () => ({ useServiceHealth: () => ({ snapshot: { overall: 'online', services: [], checkedAt: '' }, refresh: vi.fn() }) }));
vi.mock('../../features/compare/CompareView', () => ({ CompareView: () => null }));
vi.mock('../../../plugins/PluginSlot', () => ({ PluginSlot: () => null }));
vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: true }) }));
vi.mock('../../../hooks/useTour', () => ({
  useTour: () => ({ startTour: vi.fn(), hasSeenTour: () => true, resetAndStartTour: vi.fn() }),
}));

import { Layout } from '../Layout';

const at = (path: string) => render(<MemoryRouter initialEntries={[path]}><Layout /></MemoryRouter>);


// The sidebar made the document scrollable in a low window (935 px of icons in 706): the page is
// exactly the window, and the content areas scroll inside it. The geometry is for the browser pass.
describe('Layout — the document never scrolls', () => {
  it('is the height of the window and clips, with the content scrolling inside main', () => {
    const { container } = at('/');
    const root = container.firstElementChild as HTMLElement;
    // `h-app`: the dynamic viewport height, with `100vh` as the fallback (see index.css).
    expect(root).toHaveClass('h-app', 'overflow-hidden');
    expect(root).not.toHaveClass('min-h-screen', 'h-screen');
    const main = container.querySelector('main') as HTMLElement;
    expect(main).toHaveClass('h-full', 'overflow-hidden');
    const scroller = main.querySelector('.sa-view') as HTMLElement;
    expect(scroller).not.toBeNull();
    expect(scroller).toHaveClass('overflow-y-scroll');
    // The content area pads 2 rem above and below it at `md`: the practice row's `h-app-row` (100dvh - 4rem)
    // is that, so the scroller's content is exactly its height with windows beside. The frame (U1) changes the margins
    // on the sides only.
    expect(scroller.firstElementChild).toHaveClass('md:py-8');
  });
});

// The native bar is hidden (L-94, Luca 3-12): the column scrollbar's rail is a grid column of its own, so a page that
// grows past the window moves nothing sideways by a bar, and the search page (no overflow) draws no rail.
describe('Layout — the column scrollbar moves nothing', () => {
  it('keeps a column for the rail beside a page that scrolls', () => {
    const { container } = at('/learn/progressi');
    const scroller = container.querySelector('main .sa-view') as HTMLElement;
    expect(scroller.parentElement).toHaveClass('grid');
    expect(scroller).not.toHaveClass('[scrollbar-gutter:stable]');
  });

  it('draws no rail on the search page, whose practice row is the scroller\'s height', () => {
    const { container } = at('/');
    expect(container.querySelector('main [role="scrollbar"]')).toBeNull();
  });
});
