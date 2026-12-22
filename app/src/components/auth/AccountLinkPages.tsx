/**
 * The pages the self-service mails lead to, and the request for one (spec 2026-12-13-auth-self-service-design, WS7):
 * `/verify-email` (confirm the address), `/forgot-password` (ask for a reset link), `/reset-password` (choose the new
 * password). Public, outside the app's layout, on one plain card: a base to refine (Luca).
 *
 * The token travels in the link's fragment (`#token=…`), which no server sees, and is spent only by a submit (with
 * the password, to confirm): a mail scanner that opens the link does not use it up. Once read, the fragment leaves the address bar.
 */
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, KeyRound, MailCheck } from 'lucide-react';
import { forgotPassword, resetPassword, verifyEmail } from '../../services/authService';
import { PASSWORD_RULE, PASSWORD_RULE_ERROR, PASSWORD_RULE_HINT } from '../../services/api';
import { getErrorMessage } from '../../utils/errors';
import { cn } from '../../lib/utils';
import { Button } from '../ui/Button';
import { buttonClassName } from '../ui/buttonStyles';
import { Input } from '../ui/Input';
import { LexCraftLogo } from '../ui/LexCraftLogo';
import { CARD_RADIUS } from '../ui/controlStyles';
import { FormError } from './AuthFormParts';

const TOKEN = /^[0-9a-f]{64}$/;

/** The token of the link this page was opened with, read once; the fragment is then taken off the address. */
function useLinkToken(): string | null {
  const [token] = useState<string | null>(() => {
    const found = new URLSearchParams(window.location.hash.slice(1)).get('token');
    return found && TOKEN.test(found) ? found : null;
  });
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname);
  }, []);
  return token;
}

type Async = { status: 'idle' } | { status: 'sending' } | { status: 'done' } | { status: 'error'; message: string };

const errorOf = (error: unknown, fallback: string): Async => ({
  status: 'error',
  message: getErrorMessage(error) || fallback,
});

function Shell({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    heading.current?.focus();
  }, [title]);
  return (
    <main className="grid min-h-dvh place-items-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <div className="w-full max-w-md space-y-6">
        <Link to="/login" className="mx-auto block w-40" aria-label="LexCraft, vai ad Accedi">
          <LexCraftLogo />
        </Link>
        <section
          className={cn('space-y-5 border border-slate-200 bg-card p-6 md:p-8 dark:border-slate-800 dark:bg-slate-900', CARD_RADIUS)}
        >
          <span aria-hidden="true" className="text-primary-600 dark:text-primary-400">{icon}</span>
          <h1
            ref={heading}
            tabIndex={-1}
            className="font-serif text-2xl font-medium text-slate-900 outline-none dark:text-slate-50"
          >
            {title}
          </h1>
          {children}
        </section>
      </div>
    </main>
  );
}

const BACK_TO_LOGIN = (
  <Link to="/login" className={cn(buttonClassName('secondary', 'lg'), 'w-full')}>
    Torna ad Accedi
  </Link>
);

const ASK_AGAIN = (
  <Link to="/forgot-password" className={buttonClassName('link', 'sm')}>
    Chiedi un nuovo link
  </Link>
);

/**
 * `/verify-email#token=…`: the password chosen at sign-up confirms the address and, unless an administrator must
 * approve, signs in. The server asks for it so that whoever registered the address first cannot share the account.
 */
export function VerifyEmailPage() {
  const token = useLinkToken();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [state, setState] = useState<Async | { status: 'pending_approval' }>({ status: 'idle' });

  const confirm = async (event: FormEvent) => {
    event.preventDefault();
    if (!token) return;
    if (!password) {
      setState({ status: 'error', message: 'Scrivi la password che hai scelto nella registrazione.' });
      return;
    }
    setState({ status: 'sending' });
    try {
      const answer = await verifyEmail(token, password);
      if (answer.user) {
        navigate('/', { replace: true });
        return;
      }
      setState({ status: 'pending_approval' });
    } catch (error) {
      setState(errorOf(error, 'Conferma non riuscita. Riprova tra poco.'));
    }
  };

  if (!token) {
    return (
      <Shell icon={<MailCheck size={32} strokeWidth={1.5} />} title="Link non valido">
        <p className="text-slate-600 dark:text-slate-300">
          Questo indirizzo non contiene un link di conferma valido. Apri il link direttamente dall'email, oppure accedi:
          se l'indirizzo non è ancora confermato, potrai chiedere un nuovo link.
        </p>
        {BACK_TO_LOGIN}
      </Shell>
    );
  }

  if (state.status === 'pending_approval') {
    return (
      <Shell icon={<CheckCircle2 size={32} strokeWidth={1.5} />} title="Indirizzo confermato">
        <p className="text-slate-600 dark:text-slate-300">
          Grazie. Il tuo account è in attesa di approvazione da parte di un amministratore: potrai accedere quando sarà
          approvato.
        </p>
        {BACK_TO_LOGIN}
      </Shell>
    );
  }

  return (
    <Shell icon={<MailCheck size={32} strokeWidth={1.5} />} title="Conferma il tuo indirizzo">
      <p className="text-slate-600 dark:text-slate-300">
        Un ultimo passo: scrivi la password che hai scelto nella registrazione per confermare l'indirizzo.
      </p>
      <form onSubmit={confirm} className="space-y-4">
        <Input
          id="verify-password"
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          disabled={state.status === 'sending'}
          aria-invalid={state.status === 'error' || undefined}
          aria-describedby={state.status === 'error' ? 'verify-error' : undefined}
        />
        <Button type="submit" loading={state.status === 'sending'} className="w-full">
          Conferma e accedi
        </Button>
        {state.status === 'error' && <FormError id="verify-error" message={state.message} />}
      </form>
      {state.status === 'error' && (
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Se il link è scaduto, puoi chiederne uno nuovo dalla pagina di accesso.
        </p>
      )}
    </Shell>
  );
}

/** `/forgot-password`: the address, then the same answer whatever it is. */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<Async>({ status: 'idle' });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setState({ status: 'error', message: 'Questo indirizzo email non sembra valido.' });
      return;
    }
    setState({ status: 'sending' });
    try {
      await forgotPassword(email);
      setState({ status: 'done' });
    } catch (error) {
      setState(errorOf(error, 'Richiesta non riuscita. Riprova tra poco.'));
    }
  };

  if (state.status === 'done') {
    return (
      <Shell icon={<MailCheck size={32} strokeWidth={1.5} />} title="Controlla la posta">
        <p className="text-slate-600 dark:text-slate-300">
          Se <strong className="font-semibold text-slate-900 dark:text-slate-100">{email}</strong> ha un account, ti
          abbiamo inviato un link per scegliere una nuova password. Il link vale un'ora; se non arriva, guarda nella
          cartella spam.
        </p>
        {BACK_TO_LOGIN}
      </Shell>
    );
  }

  return (
    <Shell icon={<KeyRound size={32} strokeWidth={1.5} />} title="Password dimenticata">
      <p className="text-slate-600 dark:text-slate-300">
        Scrivi l'indirizzo email del tuo account: ti mandiamo un link per scegliere una nuova password.
      </p>
      <form onSubmit={submit} className="space-y-4">
        <Input
          id="forgot-email"
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nome@studio.it"
          autoComplete="email"
          disabled={state.status === 'sending'}
          aria-invalid={state.status === 'error' || undefined}
          aria-describedby={state.status === 'error' ? 'forgot-error' : undefined}
        />
        <Button type="submit" loading={state.status === 'sending'} className="w-full">
          Invia il link
        </Button>
        {state.status === 'error' && <FormError id="forgot-error" message={state.message} />}
      </form>
      <p className="text-sm">
        <Link to="/login" className={buttonClassName('link', 'sm')}>
          Torna ad Accedi
        </Link>
      </p>
    </Shell>
  );
}

/** `/reset-password#token=…`: the new password twice; every session of the account ends, then the sign-in. */
export function ResetPasswordPage() {
  const token = useLinkToken();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [state, setState] = useState<Async>({ status: 'idle' });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!token) return;
    if (!PASSWORD_RULE.test(password)) {
      setState({ status: 'error', message: PASSWORD_RULE_ERROR });
      return;
    }
    if (password !== confirmation) {
      setState({ status: 'error', message: 'Le password non coincidono.' });
      return;
    }
    setState({ status: 'sending' });
    try {
      await resetPassword(token, password);
      setState({ status: 'done' });
    } catch (error) {
      setState(errorOf(error, 'Non è stato possibile aggiornare la password. Riprova tra poco.'));
    }
  };

  if (!token) {
    return (
      <Shell icon={<KeyRound size={32} strokeWidth={1.5} />} title="Link non valido">
        <p className="text-slate-600 dark:text-slate-300">
          Questo indirizzo non contiene un link valido per reimpostare la password. Apri il link direttamente
          dall'email, oppure chiedine uno nuovo.
        </p>
        {ASK_AGAIN}
      </Shell>
    );
  }

  if (state.status === 'done') {
    return (
      <Shell icon={<CheckCircle2 size={32} strokeWidth={1.5} />} title="Password aggiornata">
        <p className="text-slate-600 dark:text-slate-300">
          Abbiamo chiuso tutte le sessioni aperte con la vecchia password. Ora accedi con quella nuova.
        </p>
        <Link to="/login" className={cn(buttonClassName('primary', 'lg'), 'w-full')}>
          Accedi
        </Link>
      </Shell>
    );
  }

  const failed = state.status === 'error';
  return (
    <Shell icon={<KeyRound size={32} strokeWidth={1.5} />} title="Scegli una nuova password">
      <form onSubmit={submit} className="space-y-4">
        <Input
          id="reset-password"
          label="Nuova password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          helperText={PASSWORD_RULE_HINT}
          disabled={state.status === 'sending'}
          aria-invalid={failed || undefined}
        />
        <Input
          id="reset-password-confirm"
          label="Ripeti la nuova password"
          type="password"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
          autoComplete="new-password"
          disabled={state.status === 'sending'}
          aria-invalid={failed || undefined}
          aria-describedby={failed ? 'reset-error' : undefined}
        />
        <Button type="submit" loading={state.status === 'sending'} className="w-full">
          Salva la nuova password
        </Button>
        {failed && <FormError id="reset-error" message={state.message} />}
      </form>
      {failed && ASK_AGAIN}
    </Shell>
  );
}
