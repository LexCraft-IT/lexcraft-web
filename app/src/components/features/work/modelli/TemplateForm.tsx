import { lazy, Suspense, useState, type FormEvent } from 'react';
import { Button } from '../../../ui/Button';
import { cn } from '../../../../lib/utils';
import { workTemplatesService } from '../../../../services/workTemplatesService';
import type { DocumentTemplateDetail, TemplateFieldInfo } from '../../../../types/workTemplates';
import { changedFields } from '../changedFields';
import { FormButtons, MUTED, ReadSkeleton, WorkInput, WriteError } from '../WorkRegisterParts';
import { useWorkWrite } from '../WorkRegisterRead';
import { EMPTY_TEXT } from './editor/templateJson';

const TemplateEditor = lazy(() => import('./editor/TemplateEditor'));

/** A template written or changed: its name, its folder, the letterhead, its text. A save of the same text makes no version. */
export function TemplateForm({ template, fields, onClose, onSaved }: { template: DocumentTemplateDetail | null; fields: readonly TemplateFieldInfo[]; onClose: () => void; onSaved: (saved: DocumentTemplateDetail) => void }) {
  const { busy, error, run } = useWorkWrite();
  const [opened] = useState({ name: template?.name ?? '', description: template?.description ?? '', folder: template?.folder ?? '', letterhead: template?.letterhead ?? false });
  const [now, setNow] = useState(opened);
  const [version, setVersion] = useState(template?.version ?? 0);
  const [body, setBody] = useState(template?.body ?? EMPTY_TEXT);
  const [written, setWritten] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const changes = changedFields(opened, now);
  const dirty = written || Object.keys(changes).length > 0;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const description = now.description.trim() || null;
    const saved = await run(
      () => (template
        ? workTemplatesService.update(template.id, { ...changes, ...('description' in changes ? { description } : {}), ...(written ? { body } : {}), version })
        : workTemplatesService.create({ ...now, name: now.name.trim(), description, body })),
      'Non riesco a salvare il modello. Riprova.',
    );
    if (!saved) return;
    setVersion(saved.version);
    onSaved(saved);
  };

  return (
    <form onSubmit={submit} aria-label={template ? `Modifica ${template.name}` : 'Nuovo modello'} className="grid gap-4">
      <h4 className="text-base font-semibold text-ink-900 dark:text-ink-50">{template ? 'Modifica il modello' : 'Nuovo modello'}</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <WorkInput label="Nome del modello" required maxLength={120} value={now.name} onChange={(e) => setNow({ ...now, name: e.target.value })} />
        <WorkInput label="Cartella dei documenti" maxLength={200} value={now.folder} helperText="Dove vanno i documenti fatti con questo modello. Vuota: «Da smistare»." onChange={(e) => setNow({ ...now, folder: e.target.value })} />
        <div className="sm:col-span-2"><WorkInput label="Descrizione (facoltativa)" maxLength={300} value={now.description} onChange={(e) => setNow({ ...now, description: e.target.value })} /></div>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={now.letterhead} onChange={(e) => setNow({ ...now, letterhead: e.target.checked })} /> Con la carta intestata dello studio</label>
      <Suspense fallback={<ReadSkeleton />}>
        <TemplateEditor initial={body} fields={fields} label="Testo del modello" onChange={(text) => { setBody(text); setWritten(true); }} />
      </Suspense>
      <p className={cn('text-sm', MUTED)}>Immagini, note a piè di pagina, colonne, colori e celle unite non ci sono: si aggiungono in Word, sul documento creato.</p>
      <WriteError message={error} />
      {leaving ? (
        <div role="alert" className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium">Il modello ha modifiche non salvate.</p>
          <Button type="button" size="lg" variant="secondary" onClick={onClose}>Esci senza salvare</Button>
          <Button type="button" size="lg" variant="quiet" onClick={() => setLeaving(false)}>Continua a scrivere</Button>
        </div>
      ) : <FormButtons busy={busy} onCancel={() => (dirty ? setLeaving(true) : onClose())} />}
    </form>
  );
}
