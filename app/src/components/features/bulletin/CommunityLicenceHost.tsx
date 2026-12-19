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
  // The question on screen: two writes that ask the same version (a double click) share its answer.
  const open = useRef<{ id: string; answer: Promise<string | null> } | null>(null);

  useEffect(() => {
    registerLicenceAsker((asked) => {
      if (open.current?.id === asked.id) return open.current.answer;
      // Another version while one is open: the old question is answered «no», only one dialog at a time.
      settle.current?.(null);
      const answer = new Promise<string | null>((resolve) => {
        settle.current = resolve;
      });
      open.current = { id: asked.id, answer };
      setText(asked);
      return answer;
    });
    return () => {
      registerLicenceAsker(null);
      settle.current?.(null);
    };
  }, []);

  if (!text) return null;
  const close = (id: string | null) => {
    settle.current?.(id);
    settle.current = null;
    open.current = null;
    setText(null);
  };
  return <AcceptTextDialog text={text} onAccept={(id) => close(id)} onCancel={() => close(null)} />;
}
