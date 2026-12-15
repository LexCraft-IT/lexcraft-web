import type { KeyboardEvent, ReactNode } from 'react';
import { Check, Ellipsis, type LucideIcon } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { IconButton } from '../../../ui/IconButton';
import { MenuButton, type MenuItem } from '../../../ui/MenuButton';
import { buttonClassName } from '../../../ui/buttonStyles';
import { cn } from '../../../../lib/utils';

/** One command of the bar. Its action is the caller's: the bar knows no editor. */
export interface EditorCommand {
  id: string;
  /** Its name: read by a screen reader, shown as its tooltip, and written beside the icon when `words`. */
  label: string;
  icon: LucideIcon;
  /** Write the name beside the icon (the few commands that are the app's own: «Cita una norma»). On a phone only the icon. */
  words?: boolean;
  /** A switch (bold, tracked changes): on or off. Left out for an action. */
  pressed?: boolean;
  /** An action that opens something under the bar (a small form): open or not. Read as `aria-expanded`. */
  expanded?: boolean;
  disabled?: boolean;
  /** A longer tooltip than the name. */
  title?: string;
  onRun: () => void;
}

/** A control that is no button (a list to choose from): drawn where it stands among the commands. */
export interface EditorControl {
  id: string;
  node: ReactNode;
}

export type EditorBarItem = EditorCommand | EditorControl | 'separator';

export interface EditorBarProps {
  /** The toolbar's name. */
  label?: string;
  /** What opens the bar, before the commands: the paragraph's style. */
  lead?: ReactNode;
  /** The few commands always in view, in order; `'separator'` draws a rule between two groups. */
  commands: readonly EditorBarItem[];
  /** The rest, behind «⋯», as a menu. */
  more?: MenuItem[];
  /**
   * Every other command of the editor's engine: «⋯» calls it (the documents' editor gives the focus to its ribbon). With
   * `more` too, it is the menu's last item.
   */
  onAllCommands?: () => void;
  /**
   * The state of the saving, in the caller's words: «Salvato · cifrato sul computer», «Modifiche da salvare», «Non salvato: …».
   * It is a live region: a change of words is read aloud, so words that change at every save (a version's number) speak
   * while the lawyer writes — keep those for the tooltip or the versions' panel.
   */
  status?: string;
  /** How those words are drawn: a check for `saved`, red for `failed`. */
  statusTone?: 'saved' | 'unsaved' | 'failed';
  /** The right end: the counter against the limit (`CharacterCounter`), which draws nothing without its data. */
  counter?: ReactNode;
  /** Rows under the commands, inside the toolbar: what a command opens (a table's commands, a small form). */
  children?: ReactNode;
  className?: string;
}

const ALL_COMMANDS = 'Tutti i comandi…';
const RULE = 'mx-1.5 hidden h-5 w-px shrink-0 bg-ink-200 dark:bg-ink-800 md:block';

/**
 * Left and right walk the bar's buttons, Home and End reach its ends (WAI-ARIA toolbar); Tab still passes through each.
 * The «⋯» menu keeps its own keys: a key it handled, or one pressed inside it, is left alone, and its items are no stop.
 */
function walk(event: KeyboardEvent<HTMLDivElement>) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.defaultPrevented || !(event.target instanceof HTMLButtonElement)) return; // a select or a field keeps its arrows
  if (event.target.closest('[role="menu"]')) return;
  const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled):not([role^="menuitem"])')];
  const at = buttons.indexOf(event.target);
  if (at < 0) return;
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (at + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
  event.preventDefault();
  buttons[next]?.focus();
}

/**
 * The editor's short bar (rifinitura 2, R11; G-794): the few commands of every day in one row — the paragraph's style,
 * the letter's marks, the app's own commands — and the rest behind «⋯». At its right end the state of the saving and the
 * counter. One bar for the templates' editor and the documents': it draws, the caller acts.
 */
export function EditorBar({ label = 'Scrittura', lead, commands, more, onAllCommands, status, statusTone = 'saved', counter, children, className }: EditorBarProps) {
  const rest: MenuItem[] = [...(more ?? []), ...(more?.length && onAllCommands ? [{ label: ALL_COMMANDS, onSelect: () => onAllCommands(), separatorBefore: true }] : [])];
  return (
    <div data-editor-bar className={cn('flex flex-wrap items-center gap-x-3 border-b border-ink-200 px-2 py-1 dark:border-ink-800 md:min-h-11 md:px-3 md:py-0', className)}>
      <div role="toolbar" aria-label={label} onKeyDown={walk} className="grid min-w-0 gap-1">
        <div className="flex min-w-0 flex-wrap items-center gap-0.5">
          {lead}
          {lead && <span aria-hidden className={RULE} />}
          {commands.map((command, index) => {
            if (command === 'separator') return <span key={`rule-${index}`} aria-hidden className={RULE} />;
            if ('node' in command) return <span key={command.id} className="contents">{command.node}</span>;
            const Icon = command.icon;
            const tip = command.title ?? command.label;
            return command.words ? (
              <Button
                key={command.id} type="button" size="sm" variant="quiet" icon={<Icon aria-hidden />} title={tip} aria-label={command.label}
                aria-pressed={command.pressed} aria-expanded={command.expanded} disabled={command.disabled} onClick={command.onRun}
                className={cn('max-md:min-w-11 max-md:px-0', command.pressed && 'bg-ink-100 text-ink-900 dark:bg-ink-800 dark:text-ink-50')}
              >
                <span className="max-md:sr-only">{command.label}</span>
              </Button>
            ) : (
              <IconButton
                key={command.id} type="button" size="sm" icon={<Icon aria-hidden />} title={tip} aria-label={command.label}
                aria-pressed={command.pressed} aria-expanded={command.expanded} isActive={command.pressed === true} disabled={command.disabled} onClick={command.onRun}
              />
            );
          })}
          {rest.length > 0 ? (
            <MenuButton label="Altri comandi" title="Altri comandi" align="left" placement="auto" items={rest} menuClassName="max-h-[min(28rem,60vh)]" triggerClassName={cn(buttonClassName('quiet', 'sm'), 'min-w-11 px-0 md:min-w-8')}>
              <Ellipsis size={16} aria-hidden />
            </MenuButton>
          ) : onAllCommands ? (
            <IconButton type="button" size="sm" icon={<Ellipsis aria-hidden />} title={ALL_COMMANDS} aria-label={ALL_COMMANDS} onClick={onAllCommands} />
          ) : null}
        </div>
        {children}
      </div>
      {(status || counter) && (
        <div className="ml-auto flex min-w-0 flex-wrap items-center gap-x-4 max-md:basis-full max-md:pl-1.5">
          {/* Always there while a state is given, so that a change of its words is read. */}
          {status !== undefined && (
            <span role="status" data-editor-status={statusTone} className={cn('inline-flex min-w-0 items-center gap-1.5 text-xs', statusTone === 'failed' ? 'text-[hsl(var(--hl-red-fg))] dark:text-destructive' : 'text-ink-600 dark:text-ink-400')}>
              {status && statusTone === 'saved' && <Check size={13} strokeWidth={2.25} aria-hidden className="shrink-0 text-[hsl(var(--hl-green-fg))] dark:text-success" />}
              <span className="min-w-0 [overflow-wrap:anywhere]">{status}</span>
            </span>
          )}
          {counter}
        </div>
      )}
    </div>
  );
}
