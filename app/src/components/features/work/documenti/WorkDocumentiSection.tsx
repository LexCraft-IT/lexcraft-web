import { useRef, useState, type DragEvent } from 'react';
import { FileText, Upload } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { ConfirmDialog } from '../../../ui/ConfirmDialog';
import { Select } from '../../../ui/Select';
import { cn } from '../../../../lib/utils';
import { workDocumentsService } from '../../../../services/workDocumentsService';
import { workService } from '../../../../services/workService';
import type { WorkDocument } from '../../../../types/workDocuments';
import { saveBlob } from '../../../../utils/saveBlob';
import { weight } from '../../atti/attiText';
import { useMorePages } from '../addebiti/useMorePages';
import { NewFromTemplate } from '../modelli';
import { MUTED, ReadError, ReadSkeleton, WriteError } from '../WorkRegisterParts';
import { useWorkRead, useWorkWrite, workFailure } from '../WorkRegisterRead';
import { offerUndo } from '../WorkRegisterTrash';
import { workChanged } from '../workStore';
import { QUADRO_HEADING } from '../workStyles';
import { DocumentoRow, DocumentoTrashedRow } from './DocumentoRow';
import { folderText, howMany } from './documentiText';
import { refusedFile } from './refusedFile';

/** The folder chosen in the filter: every one (null), or a path (the empty one is «Da smistare»). */
const ALL = 'all';
const valueOf = (folder: string | null) => (folder === null ? ALL : `/${folder}`);

/**
 * The practice's «Documenti»: its files, kept encrypted on this computer, the newest first. Files are brought in one or
 * many at a time (into the folder shown), moved, given a new version, trashed (with «Annulla»), and from the trash
 * restored or deleted for good. Mounted by `WorkPracticeSection` for the section `documenti`; `practice` is its code.
 */
export function WorkDocumentiSection({ practice }: { practice: string }) {
  const picker = useRef<HTMLInputElement>(null);
  const [trashed, setTrashed] = useState(false);
  const [folder, setFolder] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [sending, setSending] = useState<{ at: number; of: number } | null>(null);
  const [notSent, setNotSent] = useState<{ name: string; why: string }[]>([]);
  const [done, setDone] = useState('');
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{ document: WorkDocument; origin: HTMLElement } | null>(null);
  const [making, setMaking] = useState(false);
  const write = useWorkWrite();

  const query = { practice, trashed, ...(folder !== null && !trashed ? { folder } : {}) };
  const read = useWorkRead(() => workDocumentsService.list(query), `documents|${practice}|${trashed}|${trashed ? ALL : valueOf(folder)}`);
  const pages = useMorePages(read.data, (page) => ({ rows: page.documents, next: page.nextCursor }), async (cursor) => {
    const page = await workDocumentsService.list({ ...query, cursor });
    return { rows: page.documents, next: page.nextCursor };
  });
  const summary = useWorkRead(() => workDocumentsService.summary(practice), `documents-summary|${practice}`);
  const proceedings = useWorkRead(() => workService.listProceedings({ practice }), `documents-proceedings|${practice}`);
  const folders = summary.data?.folders ?? [];
  // The folder shown may have lost its last document: it stays among the choices while it is the one chosen.
  const choices = folder !== null && !folders.some((f) => f.folder === folder) ? [...folders, { folder, count: 0 }] : folders;

  /** One after the other: the server keeps a whole file in memory while it encrypts it. */
  const upload = async (files: File[]) => {
    if (files.length === 0 || sending) return;
    const failures: { name: string; why: string }[] = [];
    setNotSent([]);
    setDone('');
    for (const [index, file] of files.entries()) {
      setSending({ at: index + 1, of: files.length });
      const refused = refusedFile(file);
      try {
        if (refused) failures.push({ name: file.name, why: refused });
        else await workDocumentsService.add(practice, folder ?? '', file);
      } catch (error) {
        failures.push({ name: file.name, why: workFailure(error, 'Non è stato caricato. Riprova.') });
      }
    }
    setSending(null);
    setNotSent(failures);
    const sent = files.length - failures.length;
    if (sent > 0) setDone(`Caricato: ${howMany(sent)} in «${folderText(folder ?? '')}».`);
    workChanged();
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void upload([...event.dataTransfer.files]);
  };

  const download = async (document: WorkDocument, number?: number, fileName?: string) => {
    setDownloadError(null);
    try {
      saveBlob(await workDocumentsService.content(document.id, number), fileName ?? document.name);
    } catch (error) {
      setDownloadError(workFailure(error, 'Il file non è stato scaricato. Riprova.'));
    }
  };
  const trash = async (document: WorkDocument) => {
    const answer = await write.run(() => workDocumentsService.trash(document.id, document.version), 'Non riesco a mettere il documento nel cestino. Riprova.');
    if (answer) offerUndo({ code: answer.id, version: answer.version }, (t) => workDocumentsService.restore(t.code, t.version), 'Documento nel cestino');
  };
  const restore = (document: WorkDocument) => void write.run(() => workDocumentsService.restore(document.id, document.version), 'Non riesco a ripristinare il documento. Riprova.');
  const remove = () => {
    const document = removing?.document;
    setRemoving(null);
    if (document) void write.run(() => workDocumentsService.removeForGood(document.id, document.version), 'Non riesco a eliminare il documento. Riprova.');
  };

  return (
    <section aria-labelledby="documenti-heading" className="grid gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 id="documenti-heading" tabIndex={-1} data-focus-fallback className={QUADRO_HEADING}>{trashed ? 'Cestino dei documenti' : 'Documenti'}</h3>
          {summary.data && !trashed && summary.data.count > 0 && (
            <p className={cn('text-sm', MUTED)}>{howMany(summary.data.count)} · {weight(summary.data.bytes)} con tutte le versioni</p>
          )}
        </div>
        {!trashed && choices.length > 0 && (
          <div className="w-full sm:w-72">
            <Select size="lg" label="Cartella" value={valueOf(folder)} onChange={(e) => setFolder(e.target.value === ALL ? null : e.target.value.slice(1))}>
              <option value={ALL}>Tutte le cartelle</option>
              {choices.map((f) => <option key={f.folder} value={valueOf(f.folder)}>{folderText(f.folder)} ({f.count})</option>)}
            </Select>
          </div>
        )}
      </div>

      {!trashed && (
        <div
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          data-testid="documents-drop"
          className={cn('flex flex-wrap items-center gap-3 rounded-lg border-2 border-dashed px-4 py-3', dragging ? 'border-primary-500 bg-primary-50 dark:bg-primary-950' : 'border-slate-300 dark:border-slate-700')}
        >
          <Button size="lg" loading={sending !== null} icon={<Upload size={16} aria-hidden />} onClick={() => picker.current?.click()}>Carica documenti</Button>
          <Button size="lg" variant="secondary" aria-expanded={making} icon={<FileText size={16} aria-hidden />} onClick={() => { setDone(''); setMaking((v) => !v); }}>Nuovo da modello</Button>
          <p className={cn('text-sm', MUTED)}><span className="max-md:hidden">oppure trascinali qui. </span>Fino a 100 MB l’uno. Restano su questo computer, cifrati.</p>
          <input
            ref={picker}
            type="file"
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            data-testid="documents-files"
            onChange={(event) => {
              void upload([...(event.target.files ?? [])]);
              event.target.value = '';
            }}
          />
        </div>
      )}
      {making && !trashed && !proceedings.loading && (
        <NewFromTemplate
          practice={practice}
          proceedings={proceedings.data ?? []}
          onClose={() => setMaking(false)}
          onMade={(document, missing) => {
            setMaking(false);
            setDone(`Creato «${document.name}» in «${folderText(document.folder)}»${missing > 0 ? `, con ${missing === 1 ? 'un dato mancante' : `${missing} dati mancanti`} in giallo` : ''}.`);
          }}
        />
      )}
      <p role="status" className={cn('text-sm empty:hidden', MUTED)}>{sending ? `Carico ${sending.at} di ${sending.of}…` : done}</p>
      {notSent.length > 0 && (
        <div role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">
          <p>{notSent.length === 1 ? 'Un file non è stato caricato:' : `${notSent.length} file non sono stati caricati:`}</p>
          <ul className="list-disc pl-5">{notSent.map((file, index) => <li key={index} className="break-words">{file.name}: {file.why}</li>)}</ul>
        </div>
      )}

      {read.loading ? <ReadSkeleton /> : read.failed && !read.data ? <ReadError what="i documenti" onRetry={read.retry} /> : (
        <>
          {read.failed && <ReadError what="i documenti" onRetry={read.retry} />}
          {pages.rows.length === 0 ? (
            <p className={cn('text-sm', MUTED)}>{trashed ? 'Il cestino dei documenti è vuoto.' : folder !== null ? 'Nessun documento in questa cartella.' : 'Nessun documento: carica il primo.'}</p>
          ) : (
            <ul aria-label={trashed ? 'Documenti nel cestino' : 'Documenti della pratica'} className="divide-y divide-slate-200 border-t border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {pages.rows.map((document) => (trashed ? (
                <DocumentoTrashedRow key={document.id} document={document} busy={write.busy} onRestore={restore} onRemove={(row, origin) => setRemoving({ document: row, origin })} />
              ) : (
                <DocumentoRow
                  key={document.id}
                  document={document}
                  folders={folders.map((f) => f.folder)}
                  proceedings={proceedings.data ?? []}
                  busy={write.busy}
                  onDownload={(row, number, fileName) => void download(row, number, fileName)}
                  onTrash={(row) => void trash(row)}
                />
              )))}
            </ul>
          )}
          {pages.next && <div><Button size="lg" variant="secondary" loading={pages.loading} onClick={() => void pages.loadMore()}>{pages.failed ? 'Riprova a caricare altri documenti' : 'Mostra altri documenti'}</Button></div>}
          {pages.failed && <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">Non riesco a leggere gli altri documenti. Riprova.</p>}
        </>
      )}
      <WriteError message={write.error ?? downloadError} />
      <div>
        <Button size="lg" variant="quiet" aria-pressed={trashed} onClick={() => { setDone(''); setTrashed((v) => !v); }}>{trashed ? 'Torna ai documenti' : 'Mostra il cestino'}</Button>
      </div>
      <ConfirmDialog
        open={removing !== null}
        origin={removing?.origin ?? null}
        variant="danger"
        focusCancel
        title="Eliminare il documento per sempre?"
        message="Si eliminano il documento e tutte le sue versioni da questo computer. Non si può annullare."
        confirmLabel="Elimina per sempre"
        onConfirm={remove}
        onCancel={() => setRemoving(null)}
      />
    </section>
  );
}
