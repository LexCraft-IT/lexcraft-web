import { useEffect, useRef, useState } from 'react';
import { corsiErrorDetail, corsiService } from '../../../../services/corsiService';
import type { BloccoLezione, NotaLezione } from '../../../../types/corsi';
import { cn } from '../../../../lib/utils';
import { Button } from '../../../ui/Button';
import { UNDO_MS, announce, notify } from '../../../ui/notifications/notifications';
import { Textarea } from '../../../ui/Textarea';
import { MUTED_TEXT, TILE } from '../progress/tokens';
import type { NoteDraft } from './moduleSteps';

/** As the server takes them (core `LIMITS`). */
export const NOTE_CHARS = 4_000;
export const NOTE_QUOTE_CHARS = 2_000;

interface LessonNotesProps {
  corsoId: string;
  moduloId: string;
  blocco: Pick<BloccoLezione, 'id'>;
  /** This block's notes, in the order of the text. */
  note: readonly NotaLezione[];
  /** The module's notes changed: what is on the server now. */
  onNote: (change: (note: NotaLezione[]) => NotaLezione[]) => void;
  /** The note being written, kept with the block's work so a reload loses nothing; null when none is. */
  draft: NoteDraft | null;
  onDraft: (draft: NoteDraft | null) => void;
}

/**
 * The learner's own notes on a block's words (core spec `2026-12-22-learn-courses-community-design` §4), under the text:
 * the one being written, then the others with the words they are about. They are saved on the account, unlike the
 * highlights, and are the learner's alone: neither the assistant nor a published course has them.
 */
export function LessonNotes({ corsoId, moduloId, blocco, note, onNote, draft, onDraft }: LessonNotesProps) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  // Words just chosen, or a note taken to be edited: the field takes the focus.
  const target = draft && `${draft.id ?? 'nuova'}-${draft.inizio}-${draft.citazione.length}`;
  const seen = useRef(target);
  useEffect(() => {
    if (target && target !== seen.current) field.current?.focus();
    seen.current = target;
  }, [target]);

  const save = async () => {
    if (!draft || busy || draft.testo.trim() === '') return;
    setBusy(true);
    setProblem(null);
    try {
      const { id, ...words } = draft;
      const saved = id
        ? await corsiService.editNote(corsoId, id, draft.testo)
        : await corsiService.addNote(corsoId, moduloId, { bloccoId: blocco.id, ...words });
      onNote((all) => [...all.filter((n) => n.id !== saved.id), saved]);
      onDraft(null);
      announce('Nota salvata');
    } catch (error) {
      console.warn('[Percorsi] note save failed', error);
      setProblem(`Nota non salvata: ${corsiErrorDetail(error, 'riprova.')}`);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (nota: NotaLezione) => {
    setProblem(null);
    try {
      await corsiService.deleteNote(corsoId, nota.id);
    } catch (error) {
      console.warn('[Percorsi] note delete failed', error);
      setProblem(`Nota non eliminata: ${corsiErrorDetail(error, 'riprova.')}`);
      return;
    }
    onNote((all) => all.filter((n) => n.id !== nota.id));
    if (draft?.id === nota.id) onDraft(null);
    notify({
      type: 'info',
      message: 'Nota eliminata',
      duration: UNDO_MS,
      onUndo: async () => {
        const { bloccoId, inizio, citazione, testo } = nota;
        const again = await corsiService.addNote(corsoId, moduloId, { bloccoId, inizio, citazione, testo });
        onNote((all) => [...all, again]);
      },
    });
  };

  if (note.length === 0 && !draft && !problem) return null;
  return (
    <section aria-label="Le tue note" className="grid max-w-measure grid-cols-1 gap-3">
      <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Le tue note</h2>
      <p className={cn('text-sm', MUTED_TEXT)}>Le vedi solo tu: non le legge il tuo assistente e non si pubblicano con il percorso.</p>
      {problem && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {problem}
        </p>
      )}
      {draft && (
        <form
          aria-label={draft.id ? 'Modifica la nota' : 'Nuova nota'}
          className={cn(TILE, 'grid grid-cols-1 gap-3 p-4')}
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <Quote words={draft.citazione} />
          <Textarea ref={field} label="La tua nota" rows={3} maxLength={NOTE_CHARS} value={draft.testo} onChange={(event) => onDraft({ ...draft, testo: event.target.value })} />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" size="lg" disabled={busy || draft.testo.trim() === ''}>
              {busy ? 'Salvo…' : 'Salva la nota'}
            </Button>
            <Button type="button" variant="quiet" size="lg" onClick={() => onDraft(null)}>
              Annulla
            </Button>
          </div>
        </form>
      )}
      {note.length > 0 && (
        <ul className="grid grid-cols-1 gap-3">
          {note
            .filter((n) => n.id !== draft?.id)
            .map((n) => (
              <li key={n.id} className={cn(TILE, 'grid grid-cols-1 gap-2 p-4')}>
                <Quote words={n.citazione} />
                <p className="whitespace-pre-wrap break-words text-base text-slate-900 dark:text-slate-100">{n.testo}</p>
                <div className="-mx-3 flex flex-wrap">
                  <Button
                    type="button" variant="quiet" size="lg" disabled={Boolean(draft && draft.testo.trim() !== '')}
                    onClick={() => onDraft({ id: n.id, inizio: n.inizio, citazione: n.citazione, testo: n.testo })}
                    aria-label={`Modifica la nota su «${short(n.citazione)}»`}
                  >
                    Modifica
                  </Button>
                  <Button type="button" variant="quiet" size="lg" onClick={() => void remove(n)} aria-label={`Elimina la nota su «${short(n.citazione)}»`}>
                    Elimina
                  </Button>
                </div>
              </li>
            ))}
        </ul>
      )}
    </section>
  );
}

const short = (words: string) => (words.length > 60 ? `${words.slice(0, 60).trimEnd()}…` : words);

function Quote({ words }: { words: string }) {
  return <blockquote className={cn('line-clamp-3 break-words border-l-2 border-slate-300 pl-3 font-serif text-sm dark:border-slate-600', MUTED_TEXT)}>{words}</blockquote>;
}
