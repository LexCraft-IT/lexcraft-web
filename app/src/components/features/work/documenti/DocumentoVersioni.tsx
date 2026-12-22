import { useId, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { cn } from '../../../../lib/utils';
import { workDocumentsService } from '../../../../services/workDocumentsService';
import type { WorkDocument } from '../../../../types/workDocuments';
import { changedOn, weight } from '../../atti/attiText';
import { MUTED, PANEL, ReadError, ReadSkeleton, WorkInput, WriteError } from '../WorkRegisterParts';
import { useWorkRead, useWorkWrite } from '../WorkRegisterRead';
import { refusedFile } from './refusedFile';

/**
 * A document's versions, the newest first, each with «Scarica»; under them, a new file over the document. No version is
 * ever replaced: a new one takes the next number.
 */
export function DocumentoVersioni({ document, onDownload }: { document: WorkDocument; onDownload: (number: number, fileName: string) => void }) {
  const heading = useId();
  const picker = useRef<HTMLInputElement>(null);
  const { data, failed, loading, retry } = useWorkRead(() => workDocumentsService.get(document.id), `document|${document.id}`);
  const { busy, error, run } = useWorkWrite();
  const [note, setNote] = useState('');
  const [rename, setRename] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const add = async (file: File | undefined) => {
    if (!file) return;
    const refused = refusedFile(file);
    setProblem(refused);
    if (refused) return;
    const saved = await run(() => workDocumentsService.addVersion(document.id, file, { version: data?.version ?? document.version, note: note.trim(), rename }), 'La nuova versione non è stata caricata. Riprova.');
    if (!saved) return;
    setNote('');
    setRename(false);
  };

  return (
    <section aria-labelledby={heading} className={cn('grid gap-3', PANEL)}>
      <h4 id={heading} className="text-sm font-semibold text-ink-900 dark:text-ink-50">Versioni<span className="sr-only"> di {document.name}</span></h4>
      {loading && <ReadSkeleton />}
      {failed && !data && <ReadError what="le versioni" onRetry={retry} />}
      {data && (
        <ol reversed className="divide-y divide-slate-200 dark:divide-slate-800">
          {data.versions.map((version) => (
            <li key={version.number} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <div className="min-w-0 flex-1 basis-56">
                <p className="break-words text-sm font-medium text-ink-900 dark:text-ink-50">
                  Versione {version.number}{version.number === data.currentVersion && ' (attuale)'} · {version.fileName}
                </p>
                <p className={cn('text-xs', MUTED)}>
                  {weight(version.size)} · {changedOn(version.createdAt)}{version.addedBy ? ` · ${version.addedBy.name}` : ''}{version.template ? ` · dal modello «${version.template.name}»` : ''}
                </p>
                {version.note && <p className="break-words text-sm">{version.note}</p>}
              </div>
              <Button size="lg" variant="quiet" icon={<Download size={16} aria-hidden />} onClick={() => onDownload(version.number, version.fileName)}>
                Scarica<span className="sr-only"> la versione {version.number}</span>
              </Button>
            </li>
          ))}
        </ol>
      )}
      {data && (
        <div className="grid gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
          <WorkInput label="Che cosa cambia (facoltativo)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" className="size-5" checked={rename} onChange={(e) => setRename(e.target.checked)} /> Il documento prende il nome del nuovo file
          </label>
          <div>
            <Button size="lg" variant="secondary" loading={busy} icon={<Upload size={16} aria-hidden />} onClick={() => picker.current?.click()}>Carica una nuova versione</Button>
            <input
              ref={picker}
              type="file"
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              data-testid="version-file"
              onChange={(event) => {
                void add(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </div>
        </div>
      )}
      <WriteError message={problem ?? error} />
    </section>
  );
}
