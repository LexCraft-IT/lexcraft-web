import { workDocumentsService } from '../../../services/workDocumentsService';
import { workService } from '../../../services/workService';
import { offerUndo } from './WorkRegisterTrash';
import { useWorkRead, useWorkWrite } from './WorkRegisterRead';
import { useWorkStatus, useWorkStatusFailed } from './useWorkStatus';

/**
 * The Work practice of a dossier, for the dossier's page: its card once Work is here (the gate says `present`, the desktop
 * app) and the dossier has a practice, else `null` and nothing of Work asked: online no `/api/work` call is made but the
 * gate's. `trash` is the practice's «Sposta nel cestino» (with «Annulla»); the dossier stays where it is.
 */
export function useDossierWork(dossierId: string) {
  const gate = useWorkStatus().state;
  // Work's status could not be read: the gate stays `unknown`, but nothing is on its way.
  const statusFailed = useWorkStatusFailed();
  const present = gate === 'present';
  // shortcut: lists the register's practices and picks the dossier's here (the route takes no `dossierId`), fine up to a
  // few hundred practices; change when `GET /work/practices` filters by `dossierId`.
  const found = useWorkRead(
    async () => ({ code: present ? ((await workService.listPractices()).find((practice) => practice.dossierId === dossierId)?.code ?? null) : null }),
    `${dossierId}:${present}`,
  );
  const code = found.data?.code ?? null;
  const read = useWorkRead(async () => ({ card: code ? await workService.practiceCard(code) : null }), code ?? '');
  const card = code ? (read.data?.card ?? null) : null;
  // How many documents the practice holds, for its tab's count; null while it is not known (a failed read says nothing).
  const documents = useWorkRead(async () => ({ count: code ? (await workDocumentsService.summary(code)).count : null }), `dossier-work-documents:${code ?? ''}`);
  const write = useWorkWrite();
  const trash = async () => {
    if (!card) return;
    const trashed = await write.run(() => workService.trashPractice(card.practice.code, card.practice.version), 'Non riesco a spostare la pratica nel cestino. Riprova.');
    if (trashed) offerUndo(trashed, (t) => workService.restorePractice(t.code, t.version), 'Pratica spostata nel cestino');
  };
  // Whether the card is still on its way: a link that opens on one of Work's sections waits for it (no «Fonti» in between).
  // A status that failed is not waited for: the page is the dossier's, as where Work is not.
  const pending = (gate === 'unknown' && !statusFailed) || (present && (found.loading || (code !== null && read.loading)));
  return { card, pending, documents: code ? (documents.data?.count ?? null) : null, trash, trashBusy: write.busy, trashError: write.error };
}
