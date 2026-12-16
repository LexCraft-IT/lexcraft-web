/**
 * The Scrivania's box for a document (Luca 27-11, «documento trascinato → tavolo di studio»): the file is read and its
 * citations found in the browser, as «Analizza documento» does with «Riconosci solo nel browser» on (`readDocumentFile`,
 * `analyseDocument`): nothing of the document reaches the server, not even the query strings (Luca 27-11). Then a new search
 * named after the file opens the norms it cites, one tab per act, and lists the decisions under «Giurisprudenza», closed
 * (`studyTable`, the dossier's «Apri tutto» pattern in `openInPractice.ts`). The fine review stays on `/documents`,
 * offered by the notice with the same file.
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { appStore, useAppStore } from '../../../store/useAppStore';
import { extractDecisionCitations } from '../../../utils/decisionCitationMatcher';
import { notify } from '../../ui/notifications/notifications';
import { DOCUMENT_ACCEPT, readDocumentFile } from './documentFile';
import { analyseDocument } from './documentCandidates';
import { DropZone, type DropPhase } from './DropZone';
import { PasteBox } from './PasteBox';
import { Button } from '../../ui/Button';
import { ClipboardPaste } from 'lucide-react';
import { studyTable, studyTableNotice } from './studyTable';
import { UPLOAD } from '../../../lib/motion';
import { DOCUMENT_ANALYSIS_PATH } from './documentsPaths';

/** As on `/documents`: a browser may send `dragover` only every 350 ms ± 200 while the pointer is still. */
const DRAG_REST_MS = 400;
const hasFiles = (event: globalThis.DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files');
const isTouch = () => typeof window.matchMedia === 'function' && window.matchMedia('(hover: none) and (pointer: coarse)').matches;

/** `name` is the file's (or «Testo incollato»). No `progress`: the reading is local and instant, so no percentage is drawn;
 *  the stages are the true ones («Leggo…», «Cerco le citazioni…», «Citazioni trovate: N»). */
type Stage = { kind: 'idle' } | { kind: 'busy'; name: string; words: string } | { kind: 'done'; name: string; words: string } | { kind: 'error'; words: string };
const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export function DeskDrop() {
  const navigate = useNavigate();
  const customAliases = useAppStore((s) => s.customAliases);
  const zoneRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<DropPhase>('idle');
  const [landings, setLandings] = useState(0);
  const [stage, setStage] = useState<Stage>({ kind: 'idle' });
  const [touch] = useState(isTouch);
  const [pasting, setPasting] = useState(false);
  // The page has gone: the server's answers have nowhere to land, and no table is laid.
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  const lay = async (file: File) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    setStage({ kind: 'busy', name: file.name, words: 'Lettura…' });
    const reading = await readDocumentFile(file);
    if (signal.aborted) return;
    if (!reading.ok) {
      setStage({ kind: 'error', words: reading.error });
      return;
    }
    await layText(reading.text, file.name.replace(/\.(txt|md|markdown|html?|docx)$/i, ''), file, signal);
  };
  // The text pasted in the box (Luca 28-11, so «Analizza documento» lives here): the same way as a file's, in the browser;
  // a TXT file made of it is what «Rivedi il documento» hands to `/documents`.
  const layPasted = async (text: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    await layText(text, 'Testo incollato', new File([text], 'Testo incollato.txt', { type: 'text/plain' }), controller.signal);
  };
  const layText = async (text: string, label: string, file: File, signal: AbortSignal) => {
    setStage({ kind: 'busy', name: file.name, words: 'Cerco le citazioni…' });
    // The picture stays up at least `UPLOAD.floor`; the result below is laid at once, never held back by it.
    const floor = wait(UPLOAD.floor);
    try {
      // Luca 27-11: only in the browser by default — nothing is asked, not even the catalog of act names; what the
      // client parser cannot settle is read by the browser's own matcher (`analyseDocument`'s `localOnly`, §6.3).
      const run = await analyseDocument(text, { serverNames: null, customAliases, localOnly: true, ask: async () => ({ answers: new Map(), unanswered: [] }) });
      if (signal.aborted) return;
      const table = studyTable(run.analysis.citations, extractDecisionCitations(text));
      if (table.searches.length === 0 && table.decisions.length === 0) {
        setStage({ kind: 'error', words: 'Nel documento non ho trovato norme né pronunce da aprire.' });
        return;
      }
      const { createPractice, openDecision, triggerMultiSearch } = appStore.getState();
      const practiceId = createPractice(label, { custom: true, activate: true });
      // Closed and unread: nothing is fetched until one is opened (T17).
      table.decisions.forEach((reference) => openDecision(reference, { practiceId, open: false }));
      triggerMultiSearch(table.searches.map((params) => ({ ...params, tabLabel: label, targetPracticeId: practiceId })));
      const found = table.searches.length + table.decisions.length;
      setStage({ kind: 'busy', name: file.name, words: `Citazioni trovate: ${found}` });
      void floor.then(() => {
        if (signal.aborted) return;
        setStage({ kind: 'done', name: file.name, words: `Citazioni trovate: ${found}` });
        // The pill is seen a moment, then the box is back for the next file.
        window.setTimeout(() => !signal.aborted && setStage({ kind: 'idle' }), UPLOAD.fill + UPLOAD.confirm + 2200);
      });
      notify({
        type: 'success',
        message: studyTableNotice(table),
        duration: 8000,
        action: { label: 'Rivedi il documento', onClick: () => navigate(DOCUMENT_ANALYSIS_PATH, { state: { file, localOnly: true } }) },
      });
    } catch (error) {
      if (signal.aborted) return;
      console.error('Tavolo di studio: the citations could not be found', error);
      setStage({ kind: 'error', words: 'Non è stato possibile cercare le citazioni in questo documento.' });
    }
  };
  const layRef = useRef(lay);
  useEffect(() => {
    layRef.current = lay;
  });

  // As on `/documents`: a file over the window, from `dragover` alone; let go anywhere but on the box, refused, or the
  // browser would open it in place of the app.
  useEffect(() => {
    let rest = 0;
    const onBox = (event: globalThis.DragEvent) => Boolean(zoneRef.current?.contains(event.target as Node));
    const over = (event: globalThis.DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      const box = onBox(event);
      if (event.dataTransfer) event.dataTransfer.dropEffect = box ? 'copy' : 'none';
      setPhase(box ? 'over' : 'page');
      window.clearTimeout(rest);
      rest = window.setTimeout(() => setPhase('idle'), DRAG_REST_MS);
    };
    const drop = (event: globalThis.DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      window.clearTimeout(rest);
      setPhase('idle');
      const file = event.dataTransfer?.files?.[0];
      if (!onBox(event) || !file) return;
      setLandings((n) => n + 1);
      void layRef.current(file);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.clearTimeout(rest);
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, []);

  return (
    <div className="mt-8 max-md:mt-6">
      <input
        ref={inputRef}
        type="file"
        accept={DOCUMENT_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void lay(file);
        }}
      />
      <DropZone
        ref={zoneRef}
        phase={phase}
        landings={landings}
        touch={touch}
        busy={stage.kind === 'busy'}
        upload={stage.kind === 'busy' ? { stage: 'working', name: stage.name, words: stage.words } : stage.kind === 'done' ? { stage: 'done', name: stage.name, words: stage.words } : stage.kind === 'error' ? { stage: 'error', reason: stage.words } : null}
        onChoose={() => inputRef.current?.click()}
        className="min-h-36 bg-transparent dark:bg-transparent"
      />
      {/* The stages and the errors are said by the box itself (`UploadStatus`, an alert for a failure). */}
      <p role="status" className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        Apro in una ricerca nuova le norme e le sentenze che cita. Il documento e le citazioni restano nel browser.
      </p>
      {/* Luca 28-11: the text pasted too, so the Scrivania does what `/documents` did. Folded: the drop is the main way. */}
      {pasting ? (
        <div className="mt-4">
          <PasteBox bare busy={stage.kind === 'busy'} onAnalyse={(text) => void layPasted(text)} />
        </div>
      ) : (
        <Button type="button" variant="quiet" onClick={() => setPasting(true)} icon={<ClipboardPaste size={16} aria-hidden />} className="mt-2 -ml-2 gap-1.5">
          Oppure incolla il testo
        </Button>
      )}
    </div>
  );
}
