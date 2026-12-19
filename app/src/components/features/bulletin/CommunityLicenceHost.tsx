import { useEffect, useRef, useState } from 'react';
import type { TestoDaAccettare } from '../../../types/studia';
import { AcceptTextDialog } from '../studia/AcceptTextDialog';
import { registerLicenceAsker } from '../../../services/communityLicence';

/**
 * Draws the Community's licence when a write asks for it (`withCommunityLicence`): the same dialog as a card's notice,
 * every word from the server's version. One per layout; nothing on screen until asked.
 */
export function CommunityLicenceHost() {
  const [text, setText] = useState<TestoDaAccettare | null>(null);
  const settle = useRef<((id: string | null) => void) | null>(null);

  useEffect(() => {
    registerLicenceAsker((asked) => new Promise<string | null>((resolve) => {
      // A question still open is answered «no» before the new one: only one dialog at a time.
      settle.current?.(null);
      settle.current = resolve;
      setText(asked);
    }));
    return () => {
      registerLicenceAsker(null);
      settle.current?.(null);
    };
  }, []);

  if (!text) return null;
  const close = (id: string | null) => {
    settle.current?.(id);
    settle.current = null;
    setText(null);
  };
  return <AcceptTextDialog text={text} onAccept={(id) => close(id)} onCancel={() => close(null)} />;
}
