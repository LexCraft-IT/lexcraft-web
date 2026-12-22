import { SegmentedTabLinks } from '../../ui/SegmentedTabs';
import { VOLUMES_PATH } from './volumeLabels';

/**
 * The two views of the page «Rassegne», each with its address: «Cerca» (words in every volume) and «Volumi» (the
 * volumes read as books; spec 2026-12-12-massimario-volumes §3). Links, so the way back works between them.
 */
export function RassegneViews() {
  return (
    <SegmentedTabLinks
      label="Viste delle rassegne"
      size="sm"
      className="w-fit"
      tabClassName="whitespace-nowrap md:px-4"
      links={[
        { to: '/rassegne', label: 'Cerca', end: true },
        { to: VOLUMES_PATH, label: 'Volumi' },
      ]}
    />
  );
}
