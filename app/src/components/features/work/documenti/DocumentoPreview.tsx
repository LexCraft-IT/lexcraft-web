import { useEffect, useId, useState } from 'react';
import { X } from 'lucide-react';
import { Expand } from '../../../ui/Expand';
import { IconButton } from '../../../ui/IconButton';
import { CARD_RADIUS, CONTROL_BORDER } from '../../../ui/controlStyles';
import { cn } from '../../../../lib/utils';
import { workDocumentsService } from '../../../../services/workDocumentsService';
import type { WorkDocument } from '../../../../types/workDocuments';
import { ReadError, ReadSkeleton } from '../WorkRegisterParts';
import { workFailure } from '../WorkRegisterRead';
import { imageType } from './documentiText';

type Drawn = { kind: 'word'; page: string } | { kind: 'image'; url: string };

/**
 * The page a Word file's text is shown in. The HTML is the core's own (a short list of tags, no link, no image), and the
 * frame still trusts nothing: `sandbox` with no permission, so no script and no origin, and a policy that fetches nothing.
 */
const wordPage = (html: string) =>
  `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><style>body{margin:0;padding:1.5rem;font:16px/1.6 Georgia,serif;color:#1c1917;background:#fff;overflow-wrap:anywhere}table{border-collapse:collapse}td,th{border:1px solid #a8a29e;padding:.25rem .5rem;vertical-align:top}</style></head><body>${html}</body></html>`;

async function draw(document: WorkDocument): Promise<Drawn> {
  if (document.preview === 'docx') return { kind: 'word', page: wordPage((await workDocumentsService.wordPreview(document.id)).html) };
  const bytes = await workDocumentsService.bytes(document.id);
  const type = imageType(bytes);
  if (!type) throw { status: 422, message: 'L’anteprima di questo file non si può disegnare: scaricalo per aprirlo.' };
  return { kind: 'image', url: URL.createObjectURL(new Blob([bytes], { type })) };
}

/** A document's current version, drawn in the page under its row: nothing of it is kept once it closes. */
export function DocumentoPreview({ document, open, onClose }: { document: WorkDocument; open: boolean; onClose: () => void }) {
  const heading = useId();
  return (
    <Expand open={open} onClose={onClose} role="region" aria-labelledby={heading} className={cn('bg-card', CARD_RADIUS, CONTROL_BORDER)}>
      <div className="flex items-center gap-2 border-b border-slate-200 py-1 pl-4 pr-1 dark:border-slate-800">
        <h4 id={heading} className="mr-auto min-w-0 break-words text-sm font-semibold text-ink-900 dark:text-ink-50">Anteprima di {document.name}</h4>
        <IconButton onClick={onClose} aria-label="Chiudi l’anteprima" icon={<X aria-hidden />} />
      </div>
      {/* Another version is another file: drawn from the start. */}
      <Drawing key={`${document.id}|${document.currentVersion}`} document={document} />
    </Expand>
  );
}

function Drawing({ document }: { document: WorkDocument }) {
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [turn, setTurn] = useState(0);
  // The document as the preview opened on it: a re-read of the list (after any write) does not draw the file again.
  const [asked] = useState(document);

  useEffect(() => {
    let live = true;
    let url: string | null = null;
    draw(asked).then(
      (answer) => {
        if (answer.kind === 'image') url = answer.url;
        if (live) setDrawn(answer);
        else if (url) URL.revokeObjectURL(url);
      },
      (error) => live && setProblem(workFailure(error, 'Riprova tra poco.')),
    );
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [asked, turn]);

  if (problem !== null) {
    return <div className="p-3"><ReadError what="l’anteprima" detail={problem} onRetry={() => { setProblem(null); setTurn((n) => n + 1); }} /></div>;
  }
  if (!drawn) return <div className="p-3"><ReadSkeleton /></div>;
  return drawn.kind === 'word' ? (
    <iframe title={`Testo di ${document.name}`} sandbox="" srcDoc={drawn.page} className="h-[70vh] w-full bg-white" />
  ) : (
    <div className="flex max-h-[70vh] justify-center overflow-auto p-3">
      <img src={drawn.url} alt={document.name} className="max-w-full object-contain" />
    </div>
  );
}
