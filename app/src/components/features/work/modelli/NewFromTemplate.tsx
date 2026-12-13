import { useState, type FormEvent } from 'react';
import { Button } from '../../../ui/Button';
import { Select } from '../../../ui/Select';
import { Textarea } from '../../../ui/Textarea';
import { cn } from '../../../../lib/utils';
import { workTemplatesService } from '../../../../services/workTemplatesService';
import type { WorkProceeding } from '../../../../types/work';
import type { WorkDocumentDetail } from '../../../../types/workDocuments';
import type { DocumentTemplate, TemplatePreview, TemplateUse } from '../../../../types/workTemplates';
import { choosableMembers, memberLabel, useWorkMembers } from '../useWorkMembers';
import { MUTED, PANEL, ReadError, ReadSkeleton, WorkInput, WriteError } from '../WorkRegisterParts';
import { useWorkRead, useWorkWrite, workFailure } from '../WorkRegisterRead';
import { BADGE, BADGE_TONE } from '../workStyles';
import { TemplateBodyView } from './TemplateBodyView';
import { NOT_APPROVED } from './templateLook';

/**
 * «Nuovo da modello», in the practice's «Documenti»: the template, the proceeding and who signs; then the preview, with what
 * is missing and the questions; then the document. Nothing is written before «Crea il documento», and what is missing does
 * not stop it: it comes out in yellow.
 */
export function NewFromTemplate({ practice, proceedings, onClose, onMade }: { practice: string; proceedings: WorkProceeding[]; onClose: () => void; onMade: (document: WorkDocumentDetail, missing: number) => void }) {
  const list = useWorkRead(() => workTemplatesService.list(), 'document-templates|use');
  const fields = useWorkRead(() => workTemplatesService.fields(), 'document-template-fields');
  const { members } = useWorkMembers();
  const [template, setTemplate] = useState('');
  // The only proceeding of a practice is proposed, and can be taken away.
  const [proceeding, setProceeding] = useState(proceedings.length === 1 ? proceedings[0].code : '');
  const [signer, setSigner] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<TemplatePreview | null>(null);
  // What the preview on screen was made with: changed since, it is out of date and says so.
  const [shownFor, setShownFor] = useState('');
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [folder, setFolder] = useState<string | null>(null);
  const write = useWorkWrite();

  const chosen = list.data?.find((row) => row.id === template);
  const use: TemplateUse = {
    practice, proceeding: proceeding || null, signer: signer || null,
    answers: (chosen?.asks ?? []).filter((ask) => answers[ask.label]?.trim()).map((ask) => ({ ask: ask.label, value: answers[ask.label] })),
  };
  const key = JSON.stringify([template, use]);
  const stale = preview !== null && shownFor !== key;

  const show = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!template || reading) return;
    setReading(true);
    setProblem(null);
    write.clear();
    try {
      setPreview(await workTemplatesService.preview(template, use));
      setShownFor(key);
    } catch (error) {
      setPreview(null);
      setProblem(workFailure(error, 'Non riesco a preparare l’anteprima. Riprova.'));
    } finally {
      setReading(false);
    }
  };
  const make = async () => {
    if (!preview || stale) return;
    const made = await write.run(
      () => workTemplatesService.makeDocument({ ...use, template, number: preview.number, ...(name !== null ? { name } : {}), ...(folder !== null ? { folder } : {}) }),
      'Il documento non è stato creato. Riprova.',
    );
    if (made) onMade(made.document, made.missing.fields.length + made.missing.asks.length);
    // Refused (the template may have changed): the preview is asked again before another try.
    else setShownFor('');
  };
  const pick = (id: string) => {
    setTemplate(id);
    setAnswers({});
    setPreview(null);
    setName(null);
    setFolder(null);
    setProblem(null);
    write.clear();
  };

  if (list.loading) return <ReadSkeleton />;
  if (!list.data) return <ReadError what="i modelli" onRetry={list.retry} />;
  const options = (origin: DocumentTemplate['origin']) => list.data!.filter((row) => row.origin === origin).map((row) => <option key={row.id} value={row.id}>{row.name}{row.origin === 'lexcraft' && row.approvedOn === null ? ' (da approvare)' : ''}</option>);
  const missing = preview ? [...preview.fields.filter((field) => field.value === null).map((field) => field.label), ...preview.asks.filter((ask) => ask.value === null).map((ask) => ask.ask)] : [];
  const unapproved = preview ? !preview.approved : chosen?.origin === 'lexcraft' && chosen.approvedOn === null;

  return (
    <section aria-labelledby="new-from-template" className={cn('grid gap-4', PANEL)}>
      <h4 id="new-from-template" className="text-base font-semibold text-ink-900 dark:text-ink-50">Nuovo da modello</h4>
      <form onSubmit={show} className="grid gap-3">
        <Select size="lg" label="Modello" value={template} onChange={(e) => pick(e.target.value)} helperText={chosen?.description ?? undefined}>
          <option value="">Scegli un modello</option>
          {list.data.some((row) => row.origin === 'firm') && <optgroup label="Dello studio">{options('firm')}</optgroup>}
          <optgroup label="Di LexCraft">{options('lexcraft')}</optgroup>
        </Select>
        {unapproved && <p className={cn(BADGE, BADGE_TONE.warn)}>{NOT_APPROVED} Il documento lo dirà in testa.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {proceedings.length > 0 && (
            <Select size="lg" label="Procedimento" value={proceeding} onChange={(e) => setProceeding(e.target.value)}>
              <option value="">Nessuno</option>
              {proceedings.map((p) => <option key={p.code} value={p.code}>{p.code}{p.court ? ` · ${p.court}` : ''}</option>)}
            </Select>
          )}
          <Select size="lg" label="Chi firma" value={signer} onChange={(e) => setSigner(e.target.value)}>
            <option value="">Il responsabile della pratica</option>
            {choosableMembers(members, undefined).map((m) => <option key={m.id} value={m.id}>{memberLabel(m)}</option>)}
          </Select>
        </div>
        {(chosen?.asks ?? []).map((ask) => (ask.long
          ? <Textarea key={ask.label} label={ask.label} rows={4} maxLength={4000} value={answers[ask.label] ?? ''} onChange={(e) => setAnswers({ ...answers, [ask.label]: e.target.value })} />
          : <WorkInput key={ask.label} label={ask.label} maxLength={4000} value={answers[ask.label] ?? ''} onChange={(e) => setAnswers({ ...answers, [ask.label]: e.target.value })} />))}
        <div className="flex flex-wrap gap-2">
          <Button size="lg" type="submit" variant={preview && !stale ? 'secondary' : 'primary'} loading={reading} disabled={!template}>{preview ? 'Aggiorna l’anteprima' : 'Mostra l’anteprima'}</Button>
          <Button size="lg" type="button" variant="quiet" onClick={onClose}>Annulla</Button>
        </div>
      </form>
      <WriteError message={problem} />
      {preview && (
        <>
          {stale && <p role="status" className="text-sm font-medium text-amber-800 dark:text-amber-300">Hai cambiato qualcosa: aggiorna l’anteprima prima di creare il documento.</p>}
          {preview.clients > 1 && <p className={cn('text-sm', MUTED)}>I clienti sono {preview.clients}: dove il modello ne chiede uno, è il primo delle «Parti».</p>}
          {preview.counterparties > 1 && <p className={cn('text-sm', MUTED)}>Le controparti sono {preview.counterparties}: dove il modello ne chiede una, è la prima delle «Parti».</p>}
          {missing.length > 0 && (
            <div className="rounded-md border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-100">
              <p className="font-semibold">{missing.length === 1 ? 'Manca un dato' : `Mancano ${missing.length} dati`}: nel documento saranno in giallo.</p>
              <ul className="list-disc pl-5">{missing.map((what) => <li key={what}>{what}</li>)}</ul>
            </div>
          )}
          <TemplateBodyView body={preview.body} fields={fields.data ?? []} label="Anteprima del documento" />
          <div className="grid gap-3 sm:grid-cols-2">
            <WorkInput label="Nome del documento" maxLength={255} value={name ?? preview.proposedName} onChange={(e) => setName(e.target.value)} />
            <WorkInput label="Cartella" maxLength={200} value={folder ?? preview.folder} helperText="Vuota: «Da smistare»." onChange={(e) => setFolder(e.target.value)} />
          </div>
          <WriteError message={write.error} />
          <div><Button size="lg" loading={write.busy} disabled={stale} onClick={() => void make()}>Crea il documento</Button></div>
        </>
      )}
    </section>
  );
}
