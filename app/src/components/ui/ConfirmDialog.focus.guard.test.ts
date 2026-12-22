import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

// Every `ConfirmDialog` says where its focus starts (LC18, #457): on «Annulla» (`focusCancel`) when the action deletes or
// cannot be undone, so an Enter pressed at once acts on nothing; on the action when it can be undone. A new confirmation
// is classified here. Each entry: the file, then a piece of the title that tells its dialog apart.
const CANCEL_FIRST: [string, string][] = [
  ['components/features/dossier/TrashEntryRow.tsx', 'Eliminare definitivamente?'],
  ['components/features/work/studio/StudioMembers.tsx', 'Togliere questa persona?'],
  ['components/features/work/studio/StudioMembers.tsx', 'Sei questa persona?'], // the claim merges the provisional name away
  ['components/features/admin/CoursesSwitchAdmin.tsx', 'Spegnere i percorsi?'],
  ['components/features/bulletin/ArchivedEnvironmentsSection.tsx', "Eliminare l'ambiente"],
  ['components/features/bulletin/EditSuggestionDialog.tsx', 'Revocare questo item?'],
  ['components/features/bulletin/EditSuggestionDialog.tsx', 'Revocare ${pendingCount}'],
  ['components/features/studia/CardDetail.tsx', 'Ritirare la proposta?'],
  ['components/features/work/addebiti/WorkFeeDocumentCard.tsx', 'Cestinare ${documentName(doc)}?'],
  ['components/features/work/addebiti/WorkFeeDocumentCard.tsx', 'Annullare ${documentName(doc)}?'], // a cancelled document is reopened, but its entries leave it
  ['components/features/work/contabilita/WorkQuotesSection.tsx', 'Cestinare il preventivo'], // undone from the toast, but not asked of the toast
  ['components/features/work/WorkInsolvencyBlock.tsx', 'Svuotare i dati della procedura?'], // the four fields are emptied: no toast brings them back
  ['components/features/work/addebiti/WorkCollectionLine.tsx', 'Togliere questo incasso?'], // undone from the toast, but not asked of the toast
  ['components/features/work/WorkEventSheet.tsx', 'Chiudere la scheda?'], // the text typed is lost
  ['components/features/studia/corsi/CoursePage.tsx', 'Il programma finisce con'],
  ['components/features/studia/corsi/CoursePage.tsx', 'Ritirare il modulo'],
  ['components/features/work/rubrica/SubjectDialog.tsx', 'Eliminare il soggetto?'], // to the trash, but refused while it is in use
  ['components/features/work/parti/WorkPartiSection.tsx', 'Togliere la parte dalla pratica?'], // a party taken off has no way back: it is added again
  ['components/features/work/documenti/WorkDocumentiSection.tsx', 'Eliminare il documento per sempre?'],
  ['components/features/work/modelli/DocumentTemplatesPanel.tsx', 'Eliminare il modello per sempre?'],
  ['components/features/work/modelli/DocumentTemplatesPanel.tsx', 'Hai riletto tutto il modello?'], // an export leaves the computer
  ['components/features/atti/PraticaFilesPanel.tsx', 'Eliminare il file?'],
  ['components/features/practice/CorpusPracticesDialog.tsx', 'Non salvare le raccolte?'], // LC60: what is not saved is lost
  ['components/features/atti/PraticaFilesPanel.tsx', 'Prima di caricare il primo file'], // the notice is read before the first upload
  ['components/features/studia/lezione/LessonSession.tsx', 'Interrompere la lezione?'], // a lesson left is not resumed
  ['components/features/bookmarks/BookmarksPage.tsx', 'Eliminare il segnalibro?'],
  ['pages/AdminPage.tsx', 'Eliminare ${deleting'], // LC93: an account erased is gone for good
];
/**
 * A confirmation that needs more than a sentence is a `Modal` with its own «Annulla»: it holds the same guarantee, so its
 * `initialFocusRef` must be the ref of the «Annulla» button of its footer. Each entry: the file, then its title.
 */
const MODAL_CANCEL_FIRST: [string, string][] = [
  ['components/features/work/rubrica/RubricaDuplicates.tsx', 'Unire i due soggetti?'], // a merge is not undone from the page; the table shows what is lost
];
/** Undone by another step, so the focus may start on the action. */
const ACTION_FIRST: [string, string][] = [
  ['components/features/bulletin/VersionHistoryModal.tsx', 'Ripristinare'], // the current state is saved as a version
  ['components/features/admin/StudiaTextsAdmin.tsx', 'Salvare come nuova versione?'], // the earlier versions stay
];

const src = join(__dirname, '..', '..');

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name) ? [path] : [];
  });
}

/** Each `<ConfirmDialog … />` of the sources, with its file. */
function dialogs(): { file: string; block: string }[] {
  return sources(src).flatMap((path) => {
    const file = relative(src, path);
    return [...readFileSync(path, 'utf8').matchAll(/<ConfirmDialog\b[\s\S]*?\/>/g)].map((m) => ({ file, block: m[0] }));
  });
}

describe('where a confirmation starts its focus', () => {
  const all = dialogs();
  const find = ([file, title]: [string, string]) => all.filter((d) => d.file === file && d.block.includes(title));

  it('every confirmation that deletes or cannot be undone starts on «Annulla»', () => {
    for (const entry of CANCEL_FIRST) {
      const found = find(entry);
      expect(found, entry.join(' · ')).toHaveLength(1);
      expect(found[0].block, entry.join(' · ')).toMatch(/\bfocusCancel\b/);
    }
  });

  it('a Modal used as a confirmation starts on its «Annulla» too', () => {
    for (const [file, title] of MODAL_CANCEL_FIRST) {
      const text = readFileSync(join(src, file), 'utf8');
      const block = [...text.matchAll(/<Modal\b[\s\S]*?<\/Modal>/g)].map((m) => m[0]).filter((b) => b.includes(title));
      expect(block, `${file} · ${title}`).toHaveLength(1);
      const ref = block[0].match(/initialFocusRef=\{(\w+)\}/)?.[1];
      expect(ref, `${file} · ${title}: initialFocusRef`).toBeTruthy();
      expect(block[0], `${file} · ${title}`).toMatch(/role="alertdialog"/);
      expect(block[0], `${file} · ${title}`).toMatch(new RegExp(`<Button ref=\\{${ref}\\}[\\s\\S]*?>Annulla</Button>`));
    }
  });

  it('the ones that can be undone start on the action', () => {
    for (const entry of ACTION_FIRST) {
      const found = find(entry);
      expect(found, entry.join(' · ')).toHaveLength(1);
      expect(found[0].block, entry.join(' · ')).not.toMatch(/\bfocusCancel\b/);
    }
  });

  it('none is left out of the two lists', () => {
    const listed = [...CANCEL_FIRST, ...ACTION_FIRST];
    const unlisted = all.filter((d) => !listed.some(([file, title]) => d.file === file && d.block.includes(title)));
    expect(unlisted.map((d) => `${d.file}: ${d.block.slice(0, 120)}`)).toEqual([]);
  });
});
