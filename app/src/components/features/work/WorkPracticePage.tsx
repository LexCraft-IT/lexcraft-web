import { useParams } from 'react-router-dom';
import { WorkHeading } from './WorkHeading';

/**
 * STUB: another agent fills this file. A practice's card at `/work/registro/:code`: its proceedings, events and diary.
 */
export function WorkPracticePage() {
  const { code = '' } = useParams();
  return <WorkHeading title={`Pratica ${code}`} />;
}
