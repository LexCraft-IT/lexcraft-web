import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';
import { FIELD_TEXT } from '../../constants/interactions';
import { Z_INDEX } from '../../constants/zIndex';
import { CONTROL_HEIGHT, FIELD_CONTROL, FIELD_CONTROL_INVALID, FIELD_LABEL, type ControlSize } from './controlStyles';
import { MenuSurface } from './MenuSurface';

export interface ListboxOption<V extends string = string> {
  value: V;
  label: string;
  /** A line under the label, for a choice the label alone would not explain. */
  description?: string;
  disabled?: boolean;
}

export interface ListboxProps<V extends string = string> {
  value: V;
  onChange: (value: V) => void;
  options: readonly ListboxOption<V>[];
  /** A visible label over the field. Without it, `aria-label` names the field. */
  label?: string;
  'aria-label'?: string;
  /** Shown while no option has the current `value`. */
  placeholder?: string;
  size?: ControlSize;
  icon?: ReactNode;
  disabled?: boolean;
  invalid?: boolean;
  id?: string;
  /** Which edge of the field the list is aligned to when it is wider than the field (`menuClassName`). */
  align?: 'left' | 'right';
  /** Where the list opens: under the field (default), over it, or `auto` — the side with room, read each time it opens. */
  placement?: 'below' | 'above' | 'auto';
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
}

// At least 16 px below md: Safari on an iPhone zooms into a smaller control (`FIELD_TEXT`).
const TEXT: Record<ControlSize, string> = { sm: 'text-[length:max(1rem,16px)] md:text-xs', md: FIELD_TEXT, lg: 'text-base' };

/** The room the list needs to open under the field: five rows and a margin. */
const ROOM = 5 * 44 + 12;

/** The ms a typed letter stays part of the word being typed. */
const TYPING_MS = 600;

/**
 * The house select (a «select-only combobox», WAI-ARIA 1.2): a field with the look of `Input` and `Select` that opens a
 * list under it, `MenuSurface`'s fade and 4 px shift (LC102; reduced motion: only a fade). The focus stays on the field
 * and the list's option is named by `aria-activedescendant`. Keys, open or shut: ArrowDown, ArrowUp, Home, End move
 * (shut, ArrowDown/ArrowUp open at the chosen one); Enter or Space chooses the lit option (shut: they open it); Escape
 * closes; Tab closes and moves on; a letter typed jumps to the next option that begins with what is typed (shut, it
 * chooses it, as a native select does). A click outside closes; a touch target is 44 px. Controlled, like `Select`:
 * `value` and `onChange`, the option with `value: ''` being the «Ogni …» one.
 */
export function Listbox<V extends string = string>({
  value, onChange, options, label, 'aria-label': ariaLabel, placeholder, size = 'lg', icon, disabled, invalid, id, align = 'left',
  placement = 'below', className, triggerClassName, menuClassName,
}: ListboxProps<V>) {
  const uid = useId();
  const fieldId = id ?? `${uid}-field`;
  const listId = `${uid}-list`;
  const optionId = (index: number) => `${uid}-option-${index}`;
  const selected = options.findIndex((option) => option.value === value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [above, setAbove] = useState(placement === 'above');
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const typed = useRef({ text: '', at: 0 });

  const enabled = options.map((option, index) => (option.disabled ? -1 : index)).filter((index) => index >= 0);
  const firstEnabled = (from: number, step: 1 | -1) => {
    for (let i = from; i >= 0 && i < options.length; i += step) if (!options[i].disabled) return i;
    return -1;
  };

  const openAt = (index: number) => {
    if (disabled || enabled.length === 0) return;
    if (placement === 'auto' && trigger.current) {
      const box = trigger.current.getBoundingClientRect();
      const below = window.innerHeight - box.bottom;
      setAbove(below < ROOM && box.top > below);
    }
    setActive(index >= 0 && !options[index]?.disabled ? index : enabled[0]);
    setOpen(true);
  };
  const close = () => setOpen(false);
  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.disabled) return;
    setOpen(false);
    trigger.current?.focus();
    if (option.value !== value) onChange(option.value);
  };

  // The lit option stays in view when the list scrolls.
  useEffect(() => {
    if (!open) return;
    document.getElementById(optionId(active))?.scrollIntoView?.({ block: 'nearest' });
    // `optionId` is derived from `uid`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event: MouseEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  /** The next option, after `from`, whose label begins with what is typed; one letter repeated walks through them. */
  const jump = (key: string, from: number): number => {
    const now = Date.now();
    const state = typed.current;
    state.text = now - state.at > TYPING_MS ? key : state.text + key;
    state.at = now;
    const word = state.text.toLowerCase();
    const repeated = word.length > 1 && [...word].every((letter) => letter === word[0]);
    const needle = repeated ? word[0] : word;
    const order = options.map((_, i) => ((from < 0 ? 0 : from + (repeated || word.length === 1 ? 1 : 0)) + i) % options.length);
    return order.find((i) => !options[i].disabled && options[i].label.toLowerCase().startsWith(needle)) ?? -1;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || event.altKey || event.ctrlKey || event.metaKey) return;
    const { key } = event;
    // Any other key ends the word being typed.
    if (key.length !== 1) typed.current.at = 0;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        openAt(selected);
        return;
      }
      const next = firstEnabled(active + (key === 'ArrowDown' ? 1 : -1), key === 'ArrowDown' ? 1 : -1);
      if (next >= 0) setActive(next);
    } else if (key === 'Home' || key === 'End') {
      event.preventDefault();
      const edge = key === 'Home' ? enabled[0] : enabled[enabled.length - 1];
      if (!open) openAt(edge);
      else setActive(edge);
    } else if (key === 'Enter' || key === ' ') {
      // The shut field's own click would open it; the open one chooses here and takes no click.
      event.preventDefault();
      if (open) choose(active);
      else openAt(selected);
    } else if (key === 'Escape') {
      if (open) {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    } else if (key === 'Tab') {
      close();
    } else if (key.length === 1) {
      event.preventDefault();
      const found = jump(key, open ? active : selected);
      if (found < 0) return;
      if (open) setActive(found);
      else if (options[found].value !== value) onChange(options[found].value);
    }
  };

  const current = selected >= 0 ? options[selected] : undefined;

  return (
    <div ref={wrapper} className={cn('relative w-full', className)}>
      {label && <label htmlFor={fieldId} className={FIELD_LABEL}>{label}</label>}
      <div className="relative">
        {icon && <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-500 dark:text-ink-400">{icon}</div>}
        <button
          ref={trigger}
          id={fieldId}
          type="button"
          role="combobox"
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={open ? optionId(active) : undefined}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          onClick={() => (open ? close() : openAt(selected))}
          onKeyDown={onKeyDown}
          className={cn(
            FIELD_CONTROL,
            'flex cursor-pointer items-center text-left',
            CONTROL_HEIGHT[size],
            TEXT[size],
            invalid && FIELD_CONTROL_INVALID,
            icon ? 'pl-10 pr-10' : 'pl-4 pr-10',
            open && 'border-(--focus-line)',
            triggerClassName,
          )}
        >
          <span className={cn('block min-w-0 truncate', !current && 'text-ink-500 dark:text-ink-400')}>{current?.label ?? placeholder ?? ''}</span>
        </button>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-ink-500 dark:text-ink-400">
          <ChevronDown size={16} strokeWidth={1.75} aria-hidden className={cn('transition-transform duration-(--dur-press) ease-out motion-reduce:transition-none', open && 'rotate-180')} />
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <MenuSurface
            key="list"
            id={listId}
            role="listbox"
            aria-label={ariaLabel ?? label}
            above={above}
            className={cn(
              Z_INDEX.dropdown,
              'absolute min-w-full max-h-72 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-card py-1 shadow-md dark:border-slate-700 dark:bg-slate-800',
              above ? 'bottom-full mb-1' : 'mt-1',
              align === 'right' ? 'right-0' : 'left-0',
              menuClassName,
            )}
          >
            {options.map((option, index) => (
              <div
                key={option.value}
                id={optionId(index)}
                role="option"
                aria-selected={index === selected}
                aria-disabled={option.disabled || undefined}
                // The focus stays on the field: a press on an option must not take it.
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => !option.disabled && active !== index && setActive(index)}
                onClick={() => choose(index)}
                className={cn(
                  'flex min-h-11 w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-sm',
                  // In the dark the highlight of every other active selection (the sidebar's current page): no grey of its own.
                  index === active ? 'bg-slate-100 dark:bg-primary-900/25' : '',
                  option.disabled ? 'cursor-not-allowed opacity-40' : 'text-slate-700 dark:text-slate-200',
                )}
              >
                {option.description ? (
                  <span className="flex min-w-0 flex-col">
                    <span className={cn(index === selected && 'font-semibold')}>{option.label}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{option.description}</span>
                  </span>
                ) : (
                  <span className={cn('min-w-0', index === selected && 'font-semibold')}>{option.label}</span>
                )}
                {index === selected && <Check size={16} aria-hidden className="ml-auto shrink-0 text-primary-600 dark:text-primary-400" />}
              </div>
            ))}
          </MenuSurface>
        )}
      </AnimatePresence>
    </div>
  );
}
