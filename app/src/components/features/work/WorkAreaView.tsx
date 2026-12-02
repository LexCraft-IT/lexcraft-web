import { useParams } from 'react-router-dom';
import { WorkHeading } from './WorkHeading';
import { AREA_LABEL } from './workLabels';
import type { WorkArea } from '../../../types/work';

/** STUB: another agent fills this file. The open events of an area, at `/work/area/:area`. */
export function WorkAreaView() {
  const { area = '' } = useParams();
  return <WorkHeading title={`Area: ${AREA_LABEL[area as WorkArea] ?? area}`} />;
}
