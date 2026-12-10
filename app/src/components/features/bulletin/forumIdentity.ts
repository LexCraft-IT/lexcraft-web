import { createContext, useContext } from 'react';

/** Whether the Forum's profiles are on (`forum_identity`): an author's name then leads to their profile. Off by default. */
export const ForumIdentityContext = createContext(false);
export const useForumIdentity = () => useContext(ForumIdentityContext);
