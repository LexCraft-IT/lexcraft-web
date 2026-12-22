import { useCallback, useEffect, useRef, useState } from 'react';
import { isOnlineSection } from '../services/api';
import { forumProfileService } from '../services/forumProfileService';
import type { OwnForumProfile } from '../types/forumProfile';

/**
 * One's own Forum profile, read as the page mounts. It also says whether the Forum's profiles are on (`required`, the
 * server's switch `forum_identity`): until it answers, or if it does not, the Forum is drawn as without them. Kept by
 * no store, so nothing of a person's profile outlives the page.
 */
export function useOwnForumProfile() {
  const [own, setOwn] = useState<OwnForumProfile | null>(null);
  const [failure, setFailure] = useState<'failed' | 'online' | null>(null);
  const turn = useRef(0);
  const reload = useCallback(() => {
    const mine = ++turn.current;
    return forumProfileService.own().then(
      (answer) => {
        if (mine !== turn.current) return;
        setFailure(null);
        setOwn(answer);
      },
      (error: unknown) => {
        if (mine === turn.current) setFailure(isOnlineSection(error) ? 'online' : 'failed');
      },
    );
  }, []);
  useEffect(() => {
    const turns = turn;
    void reload();
    return () => { turns.current += 1; };
  }, [reload]);
  return { own, setOwn, failure, reload, on: own?.required === true };
}
