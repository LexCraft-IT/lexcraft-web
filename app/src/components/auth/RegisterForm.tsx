/**
 * The sign-up form, the «Registrati» tab of `AuthPage`, and what follows it: «Controlla la posta», with a way to have
 * the link sent again (spec 2026-12-13-auth-self-service-design; the form as in 2026-10-18-redesign-inchiostro §5.3.4).
 * The server answers alike whether or not the address already has an account; only a username in use is said.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { Check, MailCheck, X } from 'lucide-react';
import { register } from '../../services/authService';
import { Link } from 'react-router-dom';
import { ResendLink } from './ResendLink';
import { cn } from '../../lib/utils';
import { getErrorMessage } from '../../utils/errors';
import { PASSWORD_RULE, PASSWORD_RULE_ERROR, PASSWORD_RULE_HINT } from '../../services/api';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { CARD_RADIUS, FIELD_CONTROL_INVALID, FIELD_LABEL } from '../ui/controlStyles';
import { focusField } from './authForm';
import { FormError, PasswordToggle } from './AuthFormParts';

const ERROR_ID = 'register-error';

type Field = 'email' | 'username' | 'password' | 'confirmPassword';

// The four steps of the strength bar, in words for a screen reader (the bar shows them as segments).
const STRENGTH_WORDS = ['', 'molto debole', 'debole', 'buona', 'forte'];
const STRENGTH_FILL = ['', 'bg-red-500', 'bg-amber-500', 'bg-emerald-500', 'bg-emerald-600'];

interface RegisterFormProps {
  /** Few seats are left (G-874): said before the form is filled in, since the seat comes with the confirmation. */
  fewSeats?: boolean;
  /** A request in flight, or none: the page holds the tabs still meanwhile. */
  onBusy: (busy: boolean) => void;
  /** The account is created: the page mounts the form again empty when «Registrati» comes back. */
  onRegistered: () => void;
  /** The server took no sign-up (`signup_closed`): the page shows «La fine della beta» in place of the form. */
  onClosed: () => void;
  /** «Accedi» and «Torna ad Accedi»: the other tab. */
  onSwitch: () => void;
}

export function RegisterForm({ fewSeats = false, onBusy, onRegistered, onClosed, onSwitch }: RegisterFormProps) {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [invalid, setInvalid] = useState<Field | null>(null);
  const [loading, setLoading] = useState(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);

  const refs = {
    email: useRef<HTMLInputElement>(null),
    username: useRef<HTMLInputElement>(null),
    password: useRef<HTMLInputElement>(null),
    confirmPassword: useRef<HTMLInputElement>(null),
  };
  const pendingFocus = useRef<HTMLInputElement | null>(null);
  const doneHeading = useRef<HTMLHeadingElement>(null);

  // A field the error points at while the request still disabled it takes the focus once enabled. In the layout
  // phase, as below: an update that comes after the request (outside any event) would otherwise leave the focus
  // on the body until the passive effects run, a frame later or more under load.
  useLayoutEffect(() => {
    if (pendingFocus.current && !pendingFocus.current.disabled) {
      pendingFocus.current.focus();
      pendingFocus.current = null;
    }
  });

  // The submit button that had the focus is gone: the confirmation takes it, in the same commit that shows it,
  // never after (a passive effect ran once the page already showed the confirmation with the focus on the body).
  useLayoutEffect(() => {
    if (registrationComplete) doneHeading.current?.focus();
  }, [registrationComplete]);

  // Password strength calculation
  const getPasswordStrength = () => {
    if (password.length === 0) return 0;
    if (password.length < 6) return 1;
    if (password.length >= 6 && password.length < 8) return 2;
    if (password.length >= 8 && /[0-9]/.test(password) && /[A-Z]/.test(password)) return 4;
    if (password.length >= 8 && /[0-9]/.test(password)) return 3;
    return 2;
  };

  const passwordStrength = getPasswordStrength();

  // Username validation
  const isUsernameValid = username.length >= 3 && /^[a-zA-Z0-9_]+$/.test(username);
  const showUsernameValidation = username.length > 0;

  const fail = (message: string, field: Field) => {
    setFormError(message);
    setInvalid(field);
    focusField(refs[field].current, pendingFocus);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setInvalid(null);

    // Client-side validation
    if (!email || !username || !password || !confirmPassword) {
      const empty: Field = !email ? 'email' : !username ? 'username' : !password ? 'password' : 'confirmPassword';
      fail('Tutti i campi sono obbligatori', empty);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      fail('Formato email non valido', 'email');
      return;
    }

    if (username.length < 3) {
      fail('Username deve essere almeno 3 caratteri', 'username');
      return;
    }

    if (!isUsernameValid) {
      fail('Username può contenere solo lettere, numeri e underscore', 'username');
      return;
    }

    // The server's rule, checked here first so the reader learns it before a round trip.
    if (!PASSWORD_RULE.test(password)) {
      fail(PASSWORD_RULE_ERROR, 'password');
      return;
    }

    if (password !== confirmPassword) {
      fail('Le password non coincidono', 'confirmPassword');
      return;
    }

    try {
      setLoading(true);
      onBusy(true);
      await register({ email, username, password });
      setRegistrationComplete(true);
      onRegistered();
    } catch (error) {
      // The server names the username when it is in use, the password when it is weak; never the email.
      const words = getErrorMessage(error) || 'Errore durante la registrazione. Riprova.';
      const code = (error as { data?: { error?: unknown } } | null)?.data?.error;
      if (code === 'signup_closed') {
        onClosed();
        return;
      }
      fail(words, code === 'username_taken' ? 'username' : words === PASSWORD_RULE_ERROR ? 'password' : 'email');
    } finally {
      setLoading(false);
      onBusy(false);
    }
  };

  // The mail is on its way: in the same card, in place of the form.
  if (registrationComplete) {
    return (
      <div className="space-y-5">
        <MailCheck aria-hidden="true" size={32} strokeWidth={1.5} className="text-primary-600 dark:text-primary-400" />
        <h2
          ref={doneHeading}
          tabIndex={-1}
          className="font-serif text-2xl font-medium text-slate-900 outline-none dark:text-slate-50"
        >
          Controlla la posta
        </h2>
        <p className="text-slate-600 dark:text-slate-300">
          Ti abbiamo scritto a <strong className="font-semibold text-slate-900 dark:text-slate-100">{email}</strong>.
          Apri il link nell'email e conferma l'indirizzo con la password che hai appena scelto.
        </p>
        <p className={cn('border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300', CARD_RADIUS)}>
          {fewSeats && 'Restano pochi posti: il tuo si prenota quando confermi. '}
          Il link vale 24 ore. Se non arriva entro qualche minuto, guarda nella cartella spam.
        </p>
        <ResendLink email={email} />
        <Button type="button" variant="secondary" onClick={onSwitch} className="w-full">
          Torna ad Accedi
        </Button>
      </div>
    );
  }

  const describedBy = (field: Field, own?: string) =>
    [formError && invalid === field ? ERROR_ID : undefined, own].filter(Boolean).join(' ') || undefined;
  const usernameHint = showUsernameValidation && !isUsernameValid;
  const edge = (field: Field) => cn(invalid === field && FIELD_CONTROL_INVALID);

  return (
    <>
      {/* The tab says it on screen; the heading lets a screen reader's list of headings reach the form. */}
      <h2 className="sr-only">Registrati</h2>

      {fewSeats && (
        <p className={cn('mb-4 border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300', CARD_RADIUS)}>
          Restano pochi posti. Il posto si prenota quando confermi l’indirizzo.
        </p>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* The error is said by the box under the submit button (`FormError`), not under the field: no `error` here, only its red edge. */}
        <Input
          ref={refs.email}
          id="register-email"
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={edge('email')}
          placeholder="nome@studio.it"
          disabled={loading}
          autoComplete="email"
          aria-invalid={invalid === 'email' || undefined}
          aria-describedby={describedBy('email')}
        />

        <div className="space-y-1.5">
          {/* The labels outside the fields' boxes, so a sign (the tick, the eye) sits on the field alone. */}
          <label htmlFor="register-username" className={FIELD_LABEL}>
            Username
          </label>
          <div className="relative">
            <Input
              ref={refs.username}
              id="register-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={cn('pr-11', (invalid === 'username' || usernameHint) && FIELD_CONTROL_INVALID)}
              placeholder="mario_rossi"
              disabled={loading}
              autoComplete="username"
              aria-invalid={invalid === 'username' || usernameHint || undefined}
              aria-describedby={describedBy('username', usernameHint ? 'register-username-hint' : undefined)}
            />
            {showUsernameValidation && (
              <span aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 grid h-11 w-11 place-items-center md:h-9 md:w-9">
                {isUsernameValid ? (
                  <Check size={16} className="text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <X size={16} className="text-red-600 dark:text-red-400" />
                )}
              </span>
            )}
          </div>
          {usernameHint && (
            <p id="register-username-hint" className="text-xs text-red-700 dark:text-red-300">
              Solo lettere, numeri e underscore (min 3 caratteri)
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="register-password" className={FIELD_LABEL}>
            Password
          </label>
          <div className="relative">
            <Input
              ref={refs.password}
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={cn('pr-12', edge('password'))}
              placeholder="••••••••"
              disabled={loading}
              autoComplete="new-password"
              aria-invalid={invalid === 'password' || undefined}
              aria-describedby={describedBy('password', 'register-password-rule')}
            />
            <PasswordToggle shown={showPassword} onToggle={() => setShowPassword(!showPassword)} />
          </div>
          <p id="register-password-rule" className="text-xs text-slate-600 dark:text-slate-300">
            {PASSWORD_RULE_HINT}
          </p>

          {password.length > 0 && (
            <div role="img" aria-label={`Sicurezza della password: ${STRENGTH_WORDS[passwordStrength]}`} className="flex h-1 gap-1">
              {[1, 2, 3, 4].map((step) => (
                <div
                  key={step}
                  className={cn(
                    'flex-1 rounded-full transition-colors',
                    passwordStrength >= step ? STRENGTH_FILL[step] : 'bg-slate-200 dark:bg-slate-700',
                  )}
                />
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="register-confirm-password" className={FIELD_LABEL}>
            Conferma password
          </label>
          <div className="relative">
            <Input
              ref={refs.confirmPassword}
              id="register-confirm-password"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={cn('pr-11', edge('confirmPassword'))}
              placeholder="••••••••"
              disabled={loading}
              autoComplete="new-password"
              aria-invalid={invalid === 'confirmPassword' || undefined}
              aria-describedby={describedBy('confirmPassword')}
            />
            {confirmPassword.length > 0 && (
              <span aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 grid h-11 w-11 place-items-center md:h-9 md:w-9">
                {password === confirmPassword ? (
                  <Check size={16} className="text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <X size={16} className="text-red-600 dark:text-red-400" />
                )}
              </span>
            )}
          </div>
        </div>

        {/* T196: a taking note of the notice, not a consent: the account rests on the terms of use (art. 6.1.b). */}
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Registrandoti dichiari di aver letto l’
          {/* A new tab: what was typed in the form stays. */}
          <Link to="/privacy" target="_blank" rel="noopener" className="font-medium text-slate-800 underline underline-offset-2 hover:text-slate-900 dark:text-slate-200 dark:hover:text-slate-50">
            informativa privacy
          </Link>
          .
        </p>
        <Button type="submit" loading={loading} className="w-full">
          Crea account
        </Button>
        {formError && <FormError id={ERROR_ID} message={formError} />}
      </form>

      <p className="mt-2 flex flex-wrap items-center gap-x-1 text-sm text-slate-600 dark:text-slate-400">
        Hai già un account?
        <Button type="button" variant="link" onClick={onSwitch}>
          Accedi
        </Button>
      </p>
    </>
  );
}
