import { useCallback, useMemo, useRef, useState } from 'react';
import { WorkConflictError, workService } from '../../../../services/workService';
import type { WorkExcelApplyInput, WorkExcelPreview } from '../../../../types/work';
import { failureText } from '../WorkSettingsHooks';
import { workChanged } from '../workStore';

/**
 * The import of a workbook as a flow of its own, for the two places that offer it: Work's settings (`WorkExcelImport`) and the
 * page of the practices (`WorkExcelImportPanel`). The file is chosen in the shell's dialog, started by the preview; the server's
 * answer is shown as it is and decided on nowhere. A workbook in the firm's format leaves choices to the lawyer (names that are
 * no member, a party that could be several subjects): they are kept here, by the server's `key`, and go in the apply's body exactly
 * as `applyBodySchema` has them. Nothing of the file is logged or kept: the preview is this hook's state.
 */

export const many = (n: number, one: string, more: string): string => `${n} ${n === 1 ? one : more}`;

/** The answers to the names that are no member: `create`, `leave` or `member:<id>`. */
export type PersonPicks = Record<string, string>;
/** The answers to the parties in doubt: a subject's id, or `new` for «uno nuovo». */
export type SubjectPicks = Record<string, string>;
export interface ExcelPicks {
  people: PersonPicks;
  subjects: SubjectPicks;
}

export const MEMBER_PICK = 'member:';
export const NEW_SUBJECT = 'new';

const NO_PICKS: ExcelPicks = { people: {}, subjects: {} };

/** Said while the apply runs: it is one transaction over the whole file and can take minutes. */
export const APPLYING = 'Importazione in corso: può richiedere qualche minuto. Non chiudere LexCraft.';

/**
 * The answers a preview starts from: what the server suggests for each name (`suggested`), and nothing for the rest, which the lawyer
 * decides («Scegli…»). A name with a `reason` is never started on `create`: that is no answer the server would take.
 */
export function suggestedPicks(preview: WorkExcelPreview): ExcelPicks {
  const people: PersonPicks = {};
  for (const entry of preview.choices.people) {
    if (entry.suggested !== null && !(entry.suggested === 'create' && entry.reason !== null)) people[entry.key] = entry.suggested;
  }
  return { people, subjects: {} };
}

/** How many of the preview's choices have no answer yet. A name that cannot be made a member never counts `create` as an answer. */
export function missingChoices(preview: WorkExcelPreview, picks: ExcelPicks): number {
  const people = preview.choices.people.filter((entry) => {
    const pick = picks.people[entry.key];
    // «Scegli…» chosen again is no answer: an empty pick counts as missing.
    return !pick || (pick === 'create' && entry.reason !== null);
  }).length;
  const subjects = preview.choices.subjects.filter((entry) => !picks.subjects[entry.key]).length;
  return people + subjects;
}

/** The apply's body from the answers: nothing at all for a workbook that left no choice (LexCraft's own, or a firm's with every name a member). */
export function applyBody(preview: WorkExcelPreview, picks: ExcelPicks): WorkExcelApplyInput {
  const body: WorkExcelApplyInput = {};
  if (preview.choices.people.length > 0) {
    body.people = preview.choices.people.map((entry) => {
      const pick = picks.people[entry.key] ?? '';
      if (pick.startsWith(MEMBER_PICK)) return { name: entry.name, action: 'member' as const, memberId: pick.slice(MEMBER_PICK.length) };
      return { name: entry.name, action: pick === 'create' ? ('create' as const) : ('leave' as const) };
    });
  }
  if (preview.choices.subjects.length > 0) {
    body.subjects = preview.choices.subjects.map((entry) => {
      const pick = picks.subjects[entry.key] ?? NEW_SUBJECT;
      return { key: entry.key, subjectId: pick === NEW_SUBJECT ? null : pick };
    });
  }
  return body;
}

/** The refusals that leave the server's preview held: the choices are asked again, the file is not read again. */
const keepsPreview = (error: unknown): boolean => {
  if (error instanceof WorkConflictError) return error.code === 'excel_choices_missing' || error.code === 'excel_choices_invalid';
  return (error as { status?: number } | null)?.status === 400;
};

export interface UseWorkExcelImportOptions {
  /** Called once the import landed (the practices' list reads the dossiers again). Never awaited, never a reason to fail. */
  onApplied?: () => void;
}

export function useWorkExcelImport({ onApplied }: UseWorkExcelImportOptions = {}) {
  const [preview, setPreview] = useState<WorkExcelPreview | null>(null);
  const [picks, setPicks] = useState<ExcelPicks>(NO_PICKS);
  const [busy, setBusy] = useState<'preview' | 'apply' | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  // A second «Importa da foglio Excel» while the shell's dialog is open would be refused (409 `excel_choice_pending`) and
  // would end the first one's waiting state: a ref, since `busy` inside this callback is the value of its first render.
  const starting = useRef(false);
  const start = useCallback(async () => {
    if (starting.current) return;
    starting.current = true;
    setBusy('preview');
    setDone(null);
    setFailure(null);
    try {
      const held = await workService.previewExcelImport();
      setPicks(suggestedPicks(held));
      setPreview(held);
    } catch (e) {
      // «Importazione annullata.» too: a dialog closed without a choice, said as the server said it.
      setFailure(failureText(e));
    } finally {
      starting.current = false;
      setBusy(null);
    }
  }, []);

  const pickPerson = useCallback((key: string, pick: string) => setPicks((p) => ({ ...p, people: { ...p.people, [key]: pick } })), []);
  const pickSubject = useCallback((key: string, pick: string) => setPicks((p) => ({ ...p, subjects: { ...p.subjects, [key]: pick } })), []);

  const apply = useCallback(async () => {
    if (!preview || missingChoices(preview, picks) > 0) return;
    setBusy('apply');
    setFailure(null);
    let keep = false;
    try {
      const answer = await workService.applyExcelImport(preview.previewId, applyBody(preview, picks));
      const skipped = answer.skipped.conflict + answer.skipped.invalid;
      const next = answer.nextChecks.count;
      setDone(
        `Importazione riuscita: ${many(answer.created, 'riga creata', 'righe create')}, ${many(answer.updated, 'modificata', 'modificate')}, ${many(skipped, 'saltata', 'saltate')}.` +
          (next > 0 ? ` In più, ${many(next, 'nuova verifica creata da una ricorrente', 'nuove verifiche create da quelle ricorrenti')}.` : ''),
      );
      workChanged();
      onApplied?.();
    } catch (e) {
      keep = keepsPreview(e);
      setFailure(failureText(e));
    } finally {
      // Taken or refused, the server no longer holds this preview, except when it asked for the choices again: another one starts from the file.
      if (!keep) setPreview(null);
      setBusy(null);
    }
  }, [preview, picks, onApplied]);

  /** Closes the preview, or the outcome: nothing was written. */
  const cancel = useCallback(() => {
    setPreview(null);
    setDone(null);
    setFailure(null);
  }, []);

  const missing = preview ? missingChoices(preview, picks) : 0;
  const active = preview !== null || busy !== null || done !== null || failure !== null;
  // One object for what the panel draws, so that it can keep the last one while it closes.
  const view = useMemo(() => ({ preview, picks, busy, done, failure }), [preview, picks, busy, done, failure]);

  return { preview, picks, busy, done, failure, missing, active, view, start, apply, cancel, pickPerson, pickSubject };
}

export type WorkExcelImportFlow = ReturnType<typeof useWorkExcelImport>;
