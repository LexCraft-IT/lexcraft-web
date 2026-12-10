import { useRef } from 'react';
import { Navigate, useLocation, useOutlet } from 'react-router-dom';
import { cn } from '../../../lib/utils';
import { pageName } from '../../../features/sections/pageNames';
import { PageFrame } from '../../layout/PageFrame';
import { ViewSlide } from '../../layout/ViewSlide';
import { SegmentedTabLinks } from '../../ui/SegmentedTabs';
import { useWorkStatus, useWorkStatusFailed } from './useWorkStatus';
import { ReadError } from './WorkRegisterParts';
import { retryWorkStatus } from './workStore';
import { WorkEventSheet } from './WorkEventSheet';
import { WORK_PATH } from './workLabels';

/** Work's own tabs (Pietra 2, v4.1): the first is the section's home. «Atti» keeps the base's word; the Agenda (with the «Avvisi») is the sidebar's own entry. */
const TABS = [
  { to: WORK_PATH.quadro, label: 'Quadro' },
  { to: WORK_PATH.register, label: 'Registro' },
  { to: WORK_PATH.acts, label: 'Atti' },
];

/** The pages with a title of their own and no Quadro/Registro/Atti among them: the tabs are not drawn there. */
const NO_TABS: string[] = [WORK_PATH.rubrica, WORK_PATH.hours, WORK_PATH.toBill, WORK_PATH.fees];

/** The views in the tabs' order (the segment after `/work/`): a view further along slides in from the right (`ViewSlide`). */
const VIEW_ORDER = TABS.map((tab) => tab.to.split('/')[2] ?? '');

/**
 * The frame of Work's pages (the gestionale): the page's name as `h1`, the tabs on a row of their own, the pinned
 * header with its veil (`sticky-veil`), and the event's sheet mounted once for every view (`openWorkEvent`). The
 * planner's `OpusPage` is untouched: these addresses are siblings of its own.
 */
export function WorkPage() {
  const { pathname } = useLocation();
  const tabs = useRef<HTMLDivElement>(null);
  const outlet = useOutlet();
  // The gate: nothing drawn while it is not known (no flash); absent (the web), the planner is where these addresses lead.
  const gate = useWorkStatus();
  const failed = useWorkStatusFailed();
  // Not known: nothing while it is being read, the error (with «Riprova») once the read failed. Never a blank page for good.
  if (gate.state === 'unknown') return failed ? <div className="p-6"><ReadError what="lo stato di Work" onRetry={() => void retryWorkStatus()} /></div> : null;
  if (gate.state === 'absent') return <Navigate to="/work/scadenziario" replace />;
  const showTabs = !NO_TABS.includes(pathname.replace(/\/$/, ''));
  return (
    <PageFrame
      title={pageName(pathname) ?? 'Work'}
      kicker="opus"
      section="opus"
      className="h-full"
      headerClassName="sticky-veil md:flex-wrap md:gap-y-3 md:sticky md:top-[var(--phone-bar-offset,0px)] md:z-10 md:py-1.5"
      beside={showTabs && (
        <div ref={tabs} className={cn('md:order-last md:basis-full')}>
          <SegmentedTabLinks
            label="Viste di Work"
            size="sm"
            className="w-full overflow-x-auto md:w-fit"
            tabClassName="whitespace-nowrap md:px-4"
            links={TABS.map((tab) => ({ to: tab.to, label: tab.label }))}
          />
        </div>
      )}
    >
      {/* A view, not an address: a practice's or a person's page under a tab stays in that tab's slide (LC98). */}
      <ViewSlide view={pathname.split('/')[2] ?? ''} order={VIEW_ORDER}>{outlet}</ViewSlide>
      <WorkEventSheet />
    </PageFrame>
  );
}
