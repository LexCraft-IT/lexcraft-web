import { Link, useParams } from 'react-router-dom';
import { PageFrame } from '../../layout/PageFrame';
import { buttonClassName } from '../../ui/buttonStyles';
import { RassegneViews } from './RassegneViews';
import { VolumesList } from './VolumesList';
import { VolumeIndex } from './VolumeIndex';
import { VolumeChapter } from './VolumeChapter';
import { VOLUMES_NOTICE } from './VolumesNotice';
import { VOLUMES_PATH, idFromAddress } from './volumeLabels';

/**
 * «Volumi», the second view of the page «Rassegne» (spec 2026-12-12-massimario-volumes §3): the Massimario's volumes read
 * as books. Three addresses, one page: `/rassegne/volumi` (the volumes by year), `/rassegne/volumi/<volume>` (its index)
 * and `/rassegne/volumi/<volume>/<sezione>` (the chapter that holds that section). The numbers of a public volume,
 * never words; an address that is not made of numbers names nothing.
 */
export function RassegneVolumesPage() {
  const params = useParams();
  const volume = idFromAddress(params.volume);
  const sezione = idFromAddress(params.sezione);
  const named = params.volume !== undefined;
  const wrong = (named && volume === null) || (params.sezione !== undefined && sezione === null);

  return (
    <PageFrame title="Rassegne" line="Leggi le rassegne del Massimario della Cassazione, volume per volume." width="reading">
      <div className="flex flex-col gap-5">
        <RassegneViews />
        {wrong && (
          <div className={VOLUMES_NOTICE}>
            <p>Questo indirizzo non porta a un volume.</p>
            <Link to={VOLUMES_PATH} className={buttonClassName('link')}>Tutti i volumi</Link>
          </div>
        )}
        {!wrong && volume === null && <VolumesList />}
        {!wrong && volume !== null && sezione === null && <VolumeIndex volume={volume} />}
        {!wrong && volume !== null && sezione !== null && <VolumeChapter volume={volume} sezione={sezione} />}
      </div>
    </PageFrame>
  );
}
