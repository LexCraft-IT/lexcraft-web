import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { ConfirmDialog } from '../../../ui/ConfirmDialog';
import { cn } from '../../../../lib/utils';
import { TemplateNamesPeople, workTemplatesService } from '../../../../services/workTemplatesService';
import type { DocumentTemplate, DocumentTemplateDetail, TemplatePlaceFound } from '../../../../types/workTemplates';
import { saveBlob } from '../../../../utils/saveBlob';
import { fileNameOf } from '../../atti/attiText';
import { folderText } from '../documenti/documentiText';
import { MUTED, ReadError, ReadSkeleton, WorkInput, WriteError } from '../WorkRegisterParts';
import { useWorkRead, useWorkWrite, workFailure } from '../WorkRegisterRead';
import { offerUndo } from '../WorkRegisterTrash';
import { SubHeading } from '../WorkSettingsKit';
import { BADGE, BADGE_TONE } from '../workStyles';
import { LetterheadForm } from './LetterheadForm';
import { TemplateBodyView } from './TemplateBodyView';
import { TemplateForm } from './TemplateForm';
import { NOT_APPROVED } from './templateLook';

type Open = { mode: 'new' } | { mode: 'edit' | 'read' | 'copy'; template: DocumentTemplateDetail } | { mode: 'letterhead' } | null;

const KIND: Record<TemplatePlaceFound['kind'], string> = { name: 'un nome', code: 'un codice fiscale, una partita IVA o un IBAN', contact: 'un telefono o un’email', address: 'un indirizzo' };
const placeText = (place: TemplatePlaceFound) => `${place.where === 'name' ? 'Nel nome' : place.where === 'description' ? 'Nella descrizione' : `Nel testo, blocco ${(place.block ?? 0) + 1}`}: ${KIND[place.kind]}`;

/**
 * Impostazioni → Work → «Modelli di documento»: the app's templates (to read and to copy) and the firm's (written, changed,
 * trashed, exported), and the letterhead. Mounted by `WorkSettingsSection`; they are used in the practice's «Documenti».
 */
export function DocumentTemplatesPanel() {
  const [trashed, setTrashed] = useState(false);
  const [open, setOpen] = useState<Open>(null);
  const [said, setSaid] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const [places, setPlaces] = useState<{ name: string; list: TemplatePlaceFound[] } | null>(null);
  const [exporting, setExporting] = useState<{ template: DocumentTemplate; origin: HTMLElement } | null>(null);
  const [removing, setRemoving] = useState<{ template: DocumentTemplate; origin: HTMLElement } | null>(null);
  const read = useWorkRead(() => workTemplatesService.list(trashed), `document-templates|${trashed}`);
  const fields = useWorkRead(() => workTemplatesService.fields(), 'document-template-fields');
  const write = useWorkWrite();

  const clear = () => { setSaid(''); setFailure(null); setPlaces(null); write.clear(); };
  const show = async (template: DocumentTemplate, mode: 'edit' | 'read' | 'copy') => {
    clear();
    try {
      setOpen({ mode, template: await workTemplatesService.get(template.id) });
    } catch (error) {
      setFailure(workFailure(error, 'Non riesco a leggere il modello. Riprova.'));
    }
  };
  const trash = async (template: DocumentTemplate) => {
    clear();
    const answer = await write.run(() => workTemplatesService.trash(template.id, template.version), 'Non riesco a mettere il modello nel cestino. Riprova.');
    if (answer) offerUndo({ code: answer.id, version: answer.version }, (t) => workTemplatesService.restore(t.code, t.version), 'Modello nel cestino');
  };
  const exportNow = async () => {
    const template = exporting?.template;
    setExporting(null);
    if (!template) return;
    clear();
    try {
      const file = await workTemplatesService.export(template.id);
      saveBlob(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }), fileNameOf(template.name, 'json'));
      setSaid('Modello esportato.');
    } catch (error) {
      if (error instanceof TemplateNamesPeople) setPlaces({ name: template.name, list: error.places });
      setFailure(workFailure(error, 'Non riesco a esportare il modello. Riprova.'));
    }
  };

  if (open?.mode === 'new' || open?.mode === 'edit') {
    if (!fields.data) return fields.failed ? <ReadError what="i campi" onRetry={fields.retry} /> : <ReadSkeleton />;
    return <TemplateForm template={open.mode === 'edit' ? open.template : null} fields={fields.data} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); setSaid('Modello salvato.'); }} />;
  }
  if (open?.mode === 'letterhead') return <LetterheadForm onClose={() => setOpen(null)} />;
  if (open?.mode === 'copy') return <CopyForm template={open.template} onClose={() => setOpen(null)} onCopied={(template) => setOpen({ mode: 'edit', template })} />;
  if (open?.mode === 'read') {
    const { template } = open;
    return (
      <section aria-labelledby="work-template-read" className="grid gap-3">
        <SubHeading id="work-template-read" hint={template.description}>{template.name}</SubHeading>
        {template.approvedOn === null && <p className={cn(BADGE, BADGE_TONE.warn)}>{NOT_APPROVED}</p>}
        {template.source && (
          <dl className={cn('grid gap-1 text-sm', MUTED)}>
            <div><dt className="inline font-medium">Origine: </dt><dd className="inline">{template.source.text}{template.source.licence ? ` Licenza ${template.source.licence}.` : ''}</dd></div>
            <div><dt className="inline font-medium">Norme: </dt><dd className="inline">{template.source.norms.join('; ')}</dd></div>
          </dl>
        )}
        <TemplateBodyView body={template.body} fields={fields.data ?? []} label={`Testo di ${template.name}`} />
        <div className="flex flex-wrap gap-2">
          <Button size="lg" onClick={() => setOpen({ mode: 'copy', template })}>Copia e modifica</Button>
          <Button size="lg" variant="secondary" onClick={() => setOpen(null)}>Torna ai modelli</Button>
        </div>
      </section>
    );
  }

  const app = read.data?.filter((template) => template.origin === 'lexcraft') ?? [];
  const firm = read.data?.filter((template) => template.origin === 'firm') ?? [];
  const row = (template: DocumentTemplate) => {
    const of = <span className="sr-only"> {template.name}</span>;
    return (
      <li key={template.id} className="grid gap-1 py-3">
        <p className="break-words text-sm font-medium text-ink-900 dark:text-ink-50">{template.name}</p>
        {template.description && <p className={cn('break-words text-sm', MUTED)}>{template.description}</p>}
        <p className={cn('text-xs', MUTED)}>{folderText(template.folder)}{template.letterhead ? ' · con carta intestata' : ''}{template.currentVersion > 1 && template.origin === 'firm' ? ` · versione ${template.currentVersion}` : ''}</p>
        {template.origin === 'lexcraft' && template.approvedOn === null && <p className={cn(BADGE, BADGE_TONE.warn)}>{NOT_APPROVED}</p>}
        <div className="flex flex-wrap gap-1">
          {trashed ? (
            <>
              <Button size="lg" variant="quiet" disabled={write.busy} onClick={() => void write.run(() => workTemplatesService.restore(template.id, template.version), 'Non riesco a ripristinare il modello. Riprova.')}>Ripristina{of}</Button>
              <Button size="lg" variant="quiet" disabled={write.busy} onClick={(e) => setRemoving({ template, origin: e.currentTarget })}>Elimina per sempre{of}</Button>
            </>
          ) : (
            <>
              {template.origin === 'lexcraft' ? <Button size="lg" variant="quiet" onClick={() => void show(template, 'read')}>Leggi{of}</Button> : <Button size="lg" variant="quiet" onClick={() => void show(template, 'edit')}>Modifica{of}</Button>}
              <Button size="lg" variant="quiet" onClick={() => void show(template, 'copy')}>{template.origin === 'lexcraft' ? 'Copia e modifica' : 'Copia'}{of}</Button>
              {template.origin === 'firm' && <Button size="lg" variant="quiet" onClick={(e) => setExporting({ template, origin: e.currentTarget })}>Esporta{of}</Button>}
              {template.origin === 'firm' && <Button size="lg" variant="quiet" disabled={write.busy} onClick={() => void trash(template)}>Metti nel cestino{of}</Button>}
            </>
          )}
        </div>
      </li>
    );
  };

  return (
    <section aria-labelledby="work-settings-sub" className="grid gap-3">
      <SubHeading id="work-settings-sub" hint="Un modello si scrive una volta; dalla scheda «Documenti» di una pratica diventa un documento di Word con i dati della pratica.">{trashed ? 'Cestino dei modelli' : 'Modelli di documento'}</SubHeading>
      {!trashed && (
        <div className="flex flex-wrap gap-2">
          <Button size="lg" icon={<Plus size={16} aria-hidden />} onClick={() => { clear(); setOpen({ mode: 'new' }); }}>Nuovo modello</Button>
          <Button size="lg" variant="secondary" onClick={() => { clear(); setOpen({ mode: 'letterhead' }); }}>Carta intestata</Button>
        </div>
      )}
      <p role="status" className={cn('text-sm empty:hidden', MUTED)}>{said}</p>
      <WriteError message={failure ?? write.error} />
      {places && (
        <div className="text-sm"><p className="font-medium">«{places.name}», da togliere:</p><ul className="list-disc pl-5">{places.list.map((place, at) => <li key={at}>{placeText(place)}</li>)}</ul></div>
      )}
      {read.loading ? <ReadSkeleton /> : read.failed && !read.data ? <ReadError what="i modelli" onRetry={read.retry} /> : (
        <>
          <h4 className="text-sm font-semibold text-ink-900 dark:text-ink-50">Dello studio</h4>
          {firm.length === 0 ? <p className={cn('text-sm', MUTED)}>{trashed ? 'Il cestino dei modelli è vuoto.' : 'Nessun modello: scrivine uno, o copia uno di LexCraft.'}</p> : <ul aria-label="Modelli dello studio" className="divide-y divide-slate-200 border-t border-slate-200 dark:divide-slate-800 dark:border-slate-800">{firm.map(row)}</ul>}
          {app.length > 0 && <><h4 className="text-sm font-semibold text-ink-900 dark:text-ink-50">Di LexCraft</h4><ul aria-label="Modelli di LexCraft" className="divide-y divide-slate-200 border-t border-slate-200 dark:divide-slate-800 dark:border-slate-800">{app.map(row)}</ul></>}
        </>
      )}
      <div><Button size="lg" variant="quiet" aria-pressed={trashed} onClick={() => { clear(); setTrashed((v) => !v); }}>{trashed ? 'Torna ai modelli' : 'Mostra il cestino'}</Button></div>
      <ConfirmDialog
        open={exporting !== null}
        origin={exporting?.origin ?? null}
        focusCancel
        title="Hai riletto tutto il modello?"
        message="Il file contiene il nome, la descrizione e il testo, senza dati dello studio. LexCraft cerca i nomi e i dati che conosce, ma non può riconoscere una persona che non è in rubrica: rileggi il testo prima di darlo ad altri."
        confirmLabel="L’ho riletto, esporta"
        onConfirm={() => void exportNow()}
        onCancel={() => setExporting(null)}
      />
      <ConfirmDialog
        open={removing !== null}
        origin={removing?.origin ?? null}
        variant="danger"
        focusCancel
        title="Eliminare il modello per sempre?"
        message="Si eliminano il modello e tutte le sue versioni. I documenti già creati restano. Non si può annullare."
        confirmLabel="Elimina per sempre"
        onConfirm={() => { const template = removing?.template; setRemoving(null); if (template) void write.run(() => workTemplatesService.removeForGood(template.id, template.version), 'Non riesco a eliminare il modello. Riprova.'); }}
        onCancel={() => setRemoving(null)}
      />
    </section>
  );
}

function CopyForm({ template, onClose, onCopied }: { template: DocumentTemplateDetail; onClose: () => void; onCopied: (copy: DocumentTemplateDetail) => void }) {
  const [name, setName] = useState(`${template.name} (copia)`.slice(0, 120));
  const { busy, error, run } = useWorkWrite();
  return (
    <form aria-label={`Copia ${template.name}`} className="grid gap-3" onSubmit={async (event) => { event.preventDefault(); const copy = await run(() => workTemplatesService.copy(template.id, name.trim()), 'Non riesco a copiare il modello. Riprova.'); if (copy) onCopied(copy); }}>
      <WorkInput label="Nome della copia" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
      <WriteError message={error} />
      <div className="flex flex-wrap gap-2">
        <Button size="lg" type="submit" loading={busy}>Copia e modifica</Button>
        <Button size="lg" type="button" variant="secondary" disabled={busy} onClick={onClose}>Annulla</Button>
      </div>
    </form>
  );
}
