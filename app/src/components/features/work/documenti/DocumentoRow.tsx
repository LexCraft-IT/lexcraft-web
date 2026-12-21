import { useState } from 'react';
import { Download, Eye, FolderInput, History, RotateCcw, Trash2, X } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { cn } from '../../../../lib/utils';
import type { WorkProceeding } from '../../../../types/work';
import type { WorkDocument } from '../../../../types/workDocuments';
import { formatDateForDisplay } from '../../../../utils/dateUtils';
import { MUTED } from '../WorkRegisterParts';
import { BADGE, BADGE_TONE } from '../workStyles';
import { DocumentoForm } from './DocumentoForm';
import { DocumentoPreview } from './DocumentoPreview';
import { DocumentoVersioni } from './DocumentoVersioni';
import { canPreview, factsOf, folderText } from './documentiText';

type Panel = 'preview' | 'form' | 'versions';

/** A document of the practice, with what opens under it: the preview, «Sposta o rinomina», the versions. One at a time. */
export function DocumentoRow({ document, folders, proceedings, busy, onDownload, onTrash }: {
  document: WorkDocument;
  folders: string[];
  proceedings: WorkProceeding[];
  busy: boolean;
  onDownload: (document: WorkDocument, number?: number, fileName?: string) => void;
  onTrash: (document: WorkDocument) => void;
}) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const toggle = (next: Panel) => setPanel((now) => (now === next ? null : next));
  const of = <span className="sr-only"> {document.name}</span>;
  return (
    <li className="grid gap-2 py-3">
      <div className="min-w-0">
        <p className="break-words text-sm font-medium text-ink-900 dark:text-ink-50">{document.name}</p>
        <p className={cn('text-xs', MUTED)}>
          {formatDateForDisplay(document.date)} · {folderText(document.folder)} · {factsOf(document)}
          {document.proceeding ? ` · procedimento ${document.proceeding.code}` : ''}{document.event ? ` · evento ${document.event.code}` : ''}
        </p>
        {!document.hasFile && <p className={cn(BADGE, BADGE_TONE.alarm)}>Il file non è nell’archivio di questo computer: non si può aprire.</p>}
      </div>
      <div className="flex flex-wrap gap-1">
        {canPreview(document) && <Button size="lg" variant="quiet" aria-expanded={panel === 'preview'} icon={<Eye size={16} aria-hidden />} onClick={() => toggle('preview')}>Anteprima{of}</Button>}
        <Button size="lg" variant="quiet" disabled={!document.hasFile} icon={<Download size={16} aria-hidden />} onClick={() => onDownload(document)}>Scarica{of}</Button>
        <Button size="lg" variant="quiet" aria-expanded={panel === 'form'} icon={<FolderInput size={16} aria-hidden />} onClick={() => toggle('form')}>Sposta o rinomina{of}</Button>
        <Button size="lg" variant="quiet" aria-expanded={panel === 'versions'} icon={<History size={16} aria-hidden />} onClick={() => toggle('versions')}>Versioni{of}</Button>
        <Button size="lg" variant="quiet" disabled={busy} icon={<Trash2 size={16} aria-hidden />} onClick={() => onTrash(document)}>Metti nel cestino{of}</Button>
      </div>
      {canPreview(document) && <DocumentoPreview document={document} open={panel === 'preview'} onClose={() => setPanel(null)} />}
      {panel === 'form' && <DocumentoForm document={document} folders={folders} proceedings={proceedings} onClose={() => setPanel(null)} />}
      {panel === 'versions' && <DocumentoVersioni document={document} onDownload={(number, fileName) => onDownload(document, number, fileName)} />}
    </li>
  );
}

/** A document in the trash: back among the others, or gone for good. */
export function DocumentoTrashedRow({ document, busy, onRestore, onRemove }: {
  document: WorkDocument;
  busy: boolean;
  onRestore: (document: WorkDocument) => void;
  onRemove: (document: WorkDocument, origin: HTMLElement) => void;
}) {
  const of = <span className="sr-only"> {document.name}</span>;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <p className="break-words text-sm font-medium text-ink-900 dark:text-ink-50">{document.name}</p>
        <p className={cn('text-xs', MUTED)}>{formatDateForDisplay(document.date)} · {folderText(document.folder)} · {factsOf(document)}</p>
      </div>
      <div className="flex flex-wrap gap-1">
        <Button size="lg" variant="quiet" disabled={busy} icon={<RotateCcw size={16} aria-hidden />} onClick={() => onRestore(document)}>Ripristina{of}</Button>
        <Button size="lg" variant="quiet" disabled={busy} icon={<X size={16} aria-hidden />} onClick={(event) => onRemove(document, event.currentTarget)}>Elimina per sempre{of}</Button>
      </div>
    </li>
  );
}
