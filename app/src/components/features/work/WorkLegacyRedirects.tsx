import { Navigate, useParams } from 'react-router-dom';
import { WORK_PATH } from './workLabels';
import { WORK_AREAS, type WorkArea } from '../../../types/work';

/** `/work/persona/:person`, a page of its own until the Agenda took the person as a filter: now `/work/prossimi?persona=`. */
export function PersonRedirect() {
  const { person = '' } = useParams();
  return <Navigate to={WORK_PATH.person(person)} replace />;
}

/** `/work/area/:area`, likewise: `/work/prossimi?area=`; an area that is not one leads to the Agenda unfiltered. */
export function AreaRedirect() {
  const { area = '' } = useParams();
  return <Navigate to={(WORK_AREAS as readonly string[]).includes(area) ? WORK_PATH.area(area as WorkArea) : WORK_PATH.agenda} replace />;
}
