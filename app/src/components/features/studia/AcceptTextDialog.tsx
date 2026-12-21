import { useEffect, useId, useRef, useState } from 'react';
import { Modal } from '../../ui/Modal';
import { Button } from '../../ui/Button';
import type { TestoDaAccettare } from '../../../types/studia';
import { TextParagraphs } from './TextParagraphs';

export interface AcceptTextDialogProps {
  /** The server's version of the text: title, body, the checkbox's label and the button's. */
  text: TestoDaAccettare;
  /** Called with the accepted version's id. */
  onAccept: (textId: string) => void;
  onCancel: () => void;
  /** The acceptance is being sent: the button waits. */
  busy?: boolean;
  /**
   * A second box that must be ticked too, with its words (the proposal's «La scheda non contiene dati personali…»,
   * asked on every proposal): the button stays disabled until both are. Like the first, its tick belongs to the version.
   */
  alsoConfirm?: string;
}

/**
 * The one place a text to accept is drawn (the proposal notice now, the simulation's consent later).
 * Every word comes from the version it is given. The button stays disabled until the box is ticked; a
 * new version replacing the one shown comes with the box unticked, because the tick was for the old
 * words, takes the focus back to the box (the button it was on is now disabled) and says so in a
 * polite live region. With `alsoConfirm` a second box comes after the first, ticked or not by the same rule.
 */
export function AcceptTextDialog({ text, onAccept, onCancel, busy = false, alsoConfirm }: AcceptTextDialogProps) {
  // The tick belongs to a version: a different one shows it unticked, with no effect to reset it.
  const [tickedFor, setTickedFor] = useState<string | null>(null);
  const ticked = tickedFor === text.id;
  const [alsoTickedFor, setAlsoTickedFor] = useState<string | null>(null);
  const alsoTicked = alsoTickedFor === text.id;
  const checkboxId = useId();
  const alsoId = useId();
  const checkboxRef = useRef<HTMLInputElement>(null);
  // A version that replaces the one first shown (never the first render): focus and a note, once.
  const [shownId, setShownId] = useState(text.id);
  const [replaced, setReplaced] = useState(false);
  if (shownId !== text.id) {
    setShownId(text.id);
    setReplaced(true);
  }
  useEffect(() => {
    if (replaced) checkboxRef.current?.focus();
  }, [text.id, replaced]);

  return (
    <Modal
      isOpen
      onClose={onCancel}
      title={text.titolo}
      size="md"
      showCloseButton={false}
      initialFocusRef={checkboxRef}
      footer={
        <>
          <Button variant="ghost" size="sm" className="min-h-[44px] md:min-h-[44px]" onClick={onCancel}>
            Annulla
          </Button>
          <Button size="sm" className="min-h-[44px] md:min-h-[44px]" disabled={!ticked || (alsoConfirm !== undefined && !alsoTicked) || busy} onClick={() => onAccept(text.id)}>
            {text.azione}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <TextParagraphs body={text.corpo} />
      </div>
      {/* Always in the page, so the note is announced when it appears. */}
      <div role="status" aria-live="polite" className={replaced ? 'mt-4 text-sm font-medium text-amber-700 dark:text-amber-300' : 'sr-only'}>
        {replaced ? 'Il testo è cambiato nel frattempo: rileggilo e conferma.' : ''}
      </div>
      <div className="mt-5 flex items-start gap-3">
        {/* bare-input: a checkbox, which has no common component; its words are its label. */}
        <input
          ref={checkboxRef}
          id={checkboxId}
          type="checkbox"
          checked={ticked}
          onChange={(e) => setTickedFor(e.target.checked ? text.id : null)}
          className="mt-0.5 h-5 w-5 shrink-0 rounded-sm border-slate-300 text-primary-600 focus-visible:outline-none "
        />
        <label htmlFor={checkboxId} className="text-sm font-medium text-slate-800 dark:text-slate-100">
          {text.conferma}
        </label>
      </div>
      {alsoConfirm !== undefined && (
        <div className="mt-4 flex items-start gap-3">
          {/* bare-input: a checkbox, which has no common component; its words are its label. */}
          <input
            id={alsoId}
            type="checkbox"
            checked={alsoTicked}
            onChange={(e) => setAlsoTickedFor(e.target.checked ? text.id : null)}
            className="mt-0.5 h-5 w-5 shrink-0 rounded-sm border-slate-300 text-primary-600 focus-visible:outline-none "
          />
          <label htmlFor={alsoId} className="text-sm font-medium text-slate-800 dark:text-slate-100">
            {alsoConfirm}
          </label>
        </div>
      )}
    </Modal>
  );
}

export interface ConfirmTickDialogProps {
  title: string;
  /** A line before the box. */
  message: string;
  /** The box's words. */
  label: string;
  /** The button's words. */
  action: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}

/**
 * The small twin of `AcceptTextDialog` for a box with no text to read (the proposal, once the notice is accepted): the
 * button stays disabled until the box is ticked, and the box starts unticked every time the dialog is opened.
 */
export function ConfirmTickDialog({ title, message, label, action, onConfirm, onCancel, busy = false }: ConfirmTickDialogProps) {
  const [ticked, setTicked] = useState(false);
  const checkboxId = useId();
  const checkboxRef = useRef<HTMLInputElement>(null);
  return (
    <Modal
      isOpen
      onClose={onCancel}
      title={title}
      size="md"
      showCloseButton={false}
      initialFocusRef={checkboxRef}
      footer={
        <>
          <Button variant="ghost" size="sm" className="min-h-[44px] md:min-h-[44px]" onClick={onCancel}>
            Annulla
          </Button>
          <Button size="sm" className="min-h-[44px] md:min-h-[44px]" disabled={!ticked || busy} onClick={onConfirm}>
            {action}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{message}</p>
      <div className="mt-5 flex items-start gap-3">
        {/* bare-input: a checkbox, which has no common component; its words are its label. */}
        <input
          ref={checkboxRef}
          id={checkboxId}
          type="checkbox"
          checked={ticked}
          onChange={(e) => setTicked(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 rounded-sm border-slate-300 text-primary-600 focus-visible:outline-none "
        />
        <label htmlFor={checkboxId} className="text-sm font-medium text-slate-800 dark:text-slate-100">
          {label}
        </label>
      </div>
    </Modal>
  );
}
