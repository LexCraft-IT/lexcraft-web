/**
 * «Invia di nuovo il link»: another confirmation mail to an address not confirmed yet. The server answers alike for
 * any address, so this says only that a mail is on its way if the address can receive one.
 */
import { useState } from 'react';
import { resendVerification } from '../../services/authService';
import { getErrorMessage } from '../../utils/errors';
import { Button } from '../ui/Button';

type State = { status: 'idle' } | { status: 'sending' } | { status: 'sent' } | { status: 'error'; message: string };

export interface ResendLinkProps {
  email: string;
}

export function ResendLink({ email }: ResendLinkProps) {
  const [state, setState] = useState<State>({ status: 'idle' });

  const send = async () => {
    setState({ status: 'sending' });
    try {
      await resendVerification(email);
      setState({ status: 'sent' });
    } catch (error) {
      setState({ status: 'error', message: getErrorMessage(error) || 'Invio non riuscito. Riprova tra poco.' });
    }
  };

  return (
    <div className="space-y-2">
      <Button type="button" variant="link" onClick={send} disabled={state.status === 'sending' || state.status === 'sent'}>
        Invia di nuovo il link
      </Button>
      <p role="status" className="text-sm text-slate-600 dark:text-slate-400">
        {state.status === 'sent' && 'Fatto: se l’indirizzo deve ancora essere confermato, ti arriva un nuovo link. Quello di prima non vale più.'}
        {state.status === 'error' && state.message}
      </p>
    </div>
  );
}
