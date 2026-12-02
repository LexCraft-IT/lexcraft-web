import { useParams } from 'react-router-dom';
import { WorkHeading } from './WorkHeading';

/** STUB: another agent fills this file. The open events a person answers for, at `/work/persona/:person`. */
export function WorkPersonView() {
  const { person = '' } = useParams();
  return <WorkHeading title={`Persona: ${person}`} />;
}
