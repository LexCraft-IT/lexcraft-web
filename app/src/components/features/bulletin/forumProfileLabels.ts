import type { Qualification, SubjectRole } from '../../../types/forumProfile';
import { MATERIA_LABEL } from '../studia/studiaLabels';

export const OWN_PROFILE_PATH = '/forum/profilo';
export const profilePath = (id: string) => `/forum/profili/${encodeURIComponent(id)}`;

/** The declared qualifications, the server's closed list. */
export const QUALIFICATION_LABEL: Record<Qualification, string> = {
  avvocato: 'Avvocato o avvocata',
  praticante: 'Praticante',
  magistrato: 'Magistrato o magistrata',
  notaio: 'Notaio o notaia',
  docente: 'Docente',
  dottore: 'Laureato o laureata in giurisprudenza',
  studente: 'Studente o studentessa',
  altro: 'Altro',
};

export const qualificationLabel = (value: string | null | undefined): string | null =>
  (value && QUALIFICATION_LABEL[value as Qualification]) || null;

export const roleLabel = ({ role, materia }: SubjectRole) =>
  `${role === 'moderator' ? 'Modera' : 'Valida'} ${MATERIA_LABEL[materia].toLowerCase()}`;
