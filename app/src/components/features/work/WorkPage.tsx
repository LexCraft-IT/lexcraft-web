import { useRef } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { cn } from '../../../lib/utils';
import { pageName } from '../../../features/sections/pageNames';
import { PageFrame } from '../../layout/PageFrame';
import { SegmentedTabLinks } from '../../ui/SegmentedTabs';
import { useWorkStatus } from './useWorkStatus';
import { WorkEventSheet } from './WorkEventSheet';
import { WORK_PATH } from './workLabels';

/** Work's own tabs (Pietra 2, v4.1): the first is the section's home. «Atti» and «Allarmi» keep the base's words. */
const TABS = [
  { to: WORK_PATH.quadro, label: 'Quadro' },
  { to: WORK_PATH.register, label: 'Registro' },
  { to: WORK_PATH.agenda, label: 'Agenda' },
  { to: WORK_PATH.acts, label: 'Atti' },
  { to: WORK_PATH.alarms, label: 'Allarmi' },
  { to: WORK_PATH.settings, label: 'Regole e liste' },
];

/**
 * The frame of Work's pages (the gestionale): the page's name as `h1`, the tabs on a row of their own, the pinned
 * header with its veil (`sticky-veil`), and the event's sheet mounted once for every view (`openWorkEvent`). The
 * planner's `OpusPage` is untouched: these addresses are siblings of its own.
 */
export function WorkPage() {
  const { pathname } = useLocation();
  const tabs = useRef<HTMLDivElement>(null);
  // The gate: nothing drawn while it is not known (no flash); absent (the web), the planner is where these addresses lead.
  const gate = useWorkStatus();
  if (gate.state === 'unknown') return null;
  if (gate.state === 'absent') return <Navigate to="/work/scadenziario" replace />;
  return (
    <PageFrame
      title={pageName(pathname) ?? 'Work'}
      kicker="opus"
      section="opus"
      className="h-full"
      headerClassName="sticky-veil md:flex-wrap md:gap-y-3 md:sticky md:top-[var(--phone-bar-offset,0px)] md:z-10 md:py-1.5"
      beside={(
        <div ref={tabs} className={cn('md:order-last md:basis-full')}>
          <SegmentedTabLinks
            label="Viste di Work"
            size="sm"
            className="w-full overflow-x-auto md:w-fit"
            tabClassName="whitespace-nowrap md:px-4 md:text-[13px]"
            links={TABS.map((tab) => ({ to: tab.to, label: tab.label }))}
          />
        </div>
      )}
    >
      <Outlet />
      <WorkEventSheet />
    </PageFrame>
  );
}
