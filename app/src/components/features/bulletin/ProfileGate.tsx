import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { ONLINE_SECTION_NOTES } from '../../../services/api';
import { Button } from '../../ui/Button';
import { OnlineSectionNote } from '../../ui/OnlineSectionNote';
import type { useOwnForumProfile } from '../../../hooks/useOwnForumProfile';
import { COMMUNITY_PATH } from './CommunityThreadView';

/** The profile's pages only while the server's switch `forum_identity` is on: off, its answer sends back to the Community. */
export function ProfileGate({ state, children }: { state: ReturnType<typeof useOwnForumProfile>; children: ReactNode }) {
  if (state.on) return <>{children}</>;
  if (state.own) return <Navigate to={COMMUNITY_PATH} replace />;
  if (state.failure === 'online') return <OnlineSectionNote text={ONLINE_SECTION_NOTES.community} />;
  if (state.failure) {
    return (
      <div role="alert" className="rounded-lg border border-slate-200 p-4 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
        Impossibile leggere il profilo.{' '}
        <Button type="button" variant="link" onClick={() => void state.reload()} className="font-semibold">Riprova</Button>
      </div>
    );
  }
  return <p role="status" className="text-sm text-slate-600 dark:text-slate-400">Caricamento del profilo…</p>;
}
