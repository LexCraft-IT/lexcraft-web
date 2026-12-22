import { forwardRef, useCallback, useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AlertCircle, Check } from 'lucide-react';
import { cn } from '../../lib/utils';
import { buttonClassName, type ButtonSize, type ButtonVariant } from './buttonStyles';

export type { ButtonVariant } from './buttonStyles';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** `ghost` and `outline` are the earlier names of `quiet` and `secondary`. */
  variant?: ButtonVariant | 'ghost' | 'outline';
  size?: ButtonSize;
  /** The one main action of a screen: its words at 16 px (the scale's third step; `sm` 12, `md` and `lg` 14). Not for a row, a toolbar or a form. */
  cta?: boolean;
  icon?: ReactNode;
  /**
   * Disables the button and puts a spinner in the icon's place; the label stays, so the width does not jump. With no icon
   * and a plain label the spinner is drawn over the label, which keeps its room: a spinner beside it widened the button
   * by 24 px and moved the buttons next to it.
   */
  loading?: boolean;
  /** The outcome of the last press, shown until the caller clears it: a red ring and an alert sign, or a check. */
  status?: 'error' | 'success';
  children: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', cta, icon, loading, status, children, className, disabled, ...props }, ref) => {
    // Enabled ↔ disabled at once, both ways (LC133): `disabled:transition-none` covers only the way in; leaving it, the
    // colours took the press's 120 ms («Accedi» after an error, dark). For that one change the transition is off while
    // the new colours are computed, then back, so hover and press keep theirs.
    const own = useRef<HTMLButtonElement | null>(null);
    const off = Boolean(disabled || loading);
    const wasOff = useRef(off);
    useLayoutEffect(() => {
      const el = own.current;
      if (wasOff.current === off || !el) return;
      wasOff.current = off;
      el.style.transition = 'none';
      void getComputedStyle(el).backgroundColor;
      el.style.removeProperty('transition');
    }, [off]);
    // One function while `ref` stays: a caller's callback ref is not called again at every render.
    const setRefs = useCallback((el: HTMLButtonElement | null) => {
      own.current = el;
      if (typeof ref === 'function') ref(el);
      else if (ref) ref.current = el;
    }, [ref]);
    const over = Boolean(loading && !icon && typeof children === 'string');
    const sign = loading ? (
      <span className="size-4 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" />
    ) : status === 'error' ? (
      <AlertCircle size={16} aria-hidden="true" />
    ) : status === 'success' ? (
      <Check size={16} aria-hidden="true" />
    ) : (
      icon
    );

    return (
      <button
        ref={setRefs}
        className={cn(
          buttonClassName(variant, size, cta),
          over && 'relative',
          status === 'error' && 'ring-2 ring-red-500 ring-offset-2 ring-offset-background',
          className
        )}
        disabled={off}
        aria-busy={loading || undefined}
        data-status={status}
        {...props}
      >
        {sign && <span className={over ? 'absolute inset-0 inline-flex items-center justify-center' : 'inline-flex shrink-0'}>{sign}</span>}
        {over ? <span className="opacity-0">{children}</span> : children}
      </button>
    );
  }
);

Button.displayName = 'Button';
