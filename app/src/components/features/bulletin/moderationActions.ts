/** What a moderator can do with a reported contribution. */
export type ModerationAction = 'hide' | 'dismiss' | 'show' | 'empty';

/** Each decision's question, over its consequences. */
export const ACTION_TITLE: Record<ModerationAction, string> = {
  hide: 'Nascondere il contributo?',
  dismiss: 'Archiviare le segnalazioni?',
  show: 'Mostrare di nuovo il contributo?',
  empty: 'Svuotare il contributo?',
};
