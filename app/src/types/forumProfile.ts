/** The Forum's profile as the server sends it (`apps/server/src/controllers/forumProfileController.ts`). */
import type { Materia } from './studia';

export type Qualification = 'avvocato' | 'praticante' | 'magistrato' | 'notaio' | 'docente' | 'dottore' | 'studente' | 'altro';

export interface SubjectRole {
  materia: Materia;
  role: 'moderator' | 'validator';
}

/** One's own profile, and what one may do now. `required`: the server's switch `forum_identity`. */
export interface OwnForumProfile {
  profile: {
    id: string;
    identity: 'real_name' | 'pseudonym';
    realName: string | null;
    pseudonym: string | null;
    qualification: Qualification;
    materie: Materia[];
    updatedAt: string;
  } | null;
  required: boolean;
  canWrite: boolean;
  canSign: boolean;
  score: number;
  contributions: { glosse: number; risposte: number };
  roles: SubjectRole[];
  nameWithdrawn: { at: string; reason: string | null } | null;
}

/** One public identity: the real name or a pseudonym, never both (G-477). */
export type ForumProfileInput = { qualification: Qualification; materie: Materia[] } & (
  | { identity: 'real_name'; realName: string }
  | { identity: 'pseudonym'; pseudonym: string }
);

export interface PublicForumProfile {
  id: string;
  name: string;
  identity: 'real_name' | 'pseudonym' | 'withdrawn';
  qualification: Qualification | null;
  materie: Materia[];
  score: number;
  roles: SubjectRole[];
  validatedCount: number;
}

export interface ValidatedContribution {
  kind: 'thread' | 'comment';
  threadId: string;
  commentId: string | null;
  title: string;
  materia: Materia | null;
  articleLabel: string | null;
  decisionLabel: string | null;
  validatedAt: string;
  count: number;
}
