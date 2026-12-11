import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../../ui/Button';
import { Select } from '../../../ui/Select';
import { cn } from '../../../../lib/utils';
import { workTemplatesService } from '../../../../services/workTemplatesService';
import type { Letterhead, LetterheadLine } from '../../../../types/workTemplates';
import { imageType } from '../documenti/documentiText';
import { FormButtons, MUTED, ReadError, ReadSkeleton, WorkInput, WriteError } from '../WorkRegisterParts';
import { useWorkRead, useWorkWrite } from '../WorkRegisterRead';
import { SubHeading } from '../WorkSettingsKit';

const PLACES = [['left', 'A sinistra'], ['center', 'Al centro'], ['right', 'A destra']] as const;
const FONTS = ['Times New Roman', 'Garamond', 'Georgia', 'Arial', 'Calibri'];
const SIDES = [['top', 'Margine sopra (mm)'], ['right', 'Margine destro (mm)'], ['bottom', 'Margine sotto (mm)'], ['left', 'Margine sinistro (mm)']] as const;
const LOGO_MAX = 1024 * 1024;

/** The firm's letterhead, and the look of every document made from a template. */
export function LetterheadForm({ onClose }: { onClose: () => void }) {
  const read = useWorkRead(() => workTemplatesService.letterhead(), 'letterhead');
  return (
    <section aria-labelledby="work-letterhead" className="grid gap-3">
      <SubHeading id="work-letterhead" hint="Le righe e il logo vanno nei modelli «con carta intestata». Carattere, interlinea e margini valgono per tutti i documenti.">Carta intestata</SubHeading>
      {read.loading ? <ReadSkeleton /> : read.failed && !read.data ? <ReadError what="la carta intestata" onRetry={read.retry} /> : read.data && <Form saved={read.data} onClose={onClose} />}
    </section>
  );
}

function Form({ saved, onClose }: { saved: Letterhead; onClose: () => void }) {
  const [now, setNow] = useState(saved);
  const { busy, error, run } = useWorkWrite();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    // The version read last: the logo is saved by itself, and moves it.
    if (await run(() => workTemplatesService.saveLetterhead({ ...now, version: saved.version }), 'Non riesco a salvare la carta intestata. Riprova.')) onClose();
  };
  const lines = (key: 'above' | 'below', title: string, max: number) => {
    const rows = now[key];
    const set = (next: LetterheadLine[]) => setNow({ ...now, [key]: next });
    return (
      <fieldset className="grid gap-2">
        <legend className="pb-1 text-sm font-medium">{title}</legend>
        {rows.map((line, at) => (
          <div key={at} className="flex flex-wrap items-end gap-2">
            <div className="min-w-56 flex-1"><WorkInput aria-label={`${title}, riga ${at + 1}`} maxLength={200} value={line.text} onChange={(e) => set(rows.map((row, i) => (i === at ? { ...row, text: e.target.value } : row)))} /></div>
            <div className="w-36"><Select size="lg" aria-label={`Allineamento della riga ${at + 1}`} value={line.align} onChange={(e) => set(rows.map((row, i) => (i === at ? { ...row, align: e.target.value as LetterheadLine['align'] } : row)))}>{PLACES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Select></div>
            <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={line.bold} onChange={(e) => set(rows.map((row, i) => (i === at ? { ...row, bold: e.target.checked } : row)))} /> Grassetto</label>
            <Button type="button" size="lg" variant="quiet" onClick={() => set(rows.filter((_, i) => i !== at))}>Togli<span className="sr-only"> la riga {at + 1}</span></Button>
          </div>
        ))}
        {rows.length < max && <div><Button type="button" size="lg" variant="secondary" onClick={() => set([...rows, { text: '', align: 'left', bold: false }])}>Aggiungi una riga</Button></div>}
      </fieldset>
    );
  };
  return (
    <form onSubmit={submit} aria-label="Carta intestata" className="grid gap-4">
      <Logo saved={saved} />
      <div className="w-full sm:w-60"><Select size="lg" label="Posizione del logo" value={now.logoPlace} onChange={(e) => setNow({ ...now, logoPlace: e.target.value as Letterhead['logoPlace'] })}>{PLACES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Select></div>
      {lines('above', 'Righe in alto', 6)}
      {lines('below', 'Righe in basso', 4)}
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={now.pageNumbers} onChange={(e) => setNow({ ...now, pageNumbers: e.target.checked })} /> Numero di pagina in basso</label>
      <div className="grid gap-3 sm:grid-cols-3">
        <Select size="lg" label="Carattere" value={now.font} onChange={(e) => setNow({ ...now, font: e.target.value })}>{FONTS.map((font) => <option key={font} value={font}>{font}</option>)}</Select>
        <Select size="lg" label="Corpo" value={now.size} onChange={(e) => setNow({ ...now, size: Number(e.target.value) })}>{[10, 11, 12, 13, 14].map((size) => <option key={size} value={size}>{size}</option>)}</Select>
        <Select size="lg" label="Interlinea" value={now.spacing} onChange={(e) => setNow({ ...now, spacing: e.target.value as Letterhead['spacing'] })}><option value="single">Singola</option><option value="oneAndHalf">Una e mezza</option><option value="double">Doppia</option></Select>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        {SIDES.map(([side, label]) => <WorkInput key={side} type="number" min={10} max={50} step={1} required label={label} value={now.margins[side] || ''} onChange={(e) => setNow({ ...now, margins: { ...now.margins, [side]: Number(e.target.value) } })} />)}
      </div>
      <WriteError message={error} />
      <FormButtons busy={busy} onCancel={onClose} />
    </form>
  );
}

/** The logo, saved by itself as it is chosen. */
function Logo({ saved }: { saved: Letterhead }) {
  const picker = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { busy, error, run } = useWorkWrite();
  const { hasLogo, version } = saved;
  useEffect(() => {
    if (!hasLogo) return undefined;
    let live = true;
    let made: string | null = null;
    workTemplatesService.logo().then(
      (bytes) => {
        const type = imageType(bytes);
        if (!live || !type) return;
        made = URL.createObjectURL(new Blob([bytes], { type }));
        setUrl(made);
      },
      () => live && setProblem('Non riesco a mostrare il logo.'),
    );
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
      setUrl(null);
    };
  }, [hasLogo, version]);
  const take = (file: File | undefined) => {
    if (!file) return;
    const bad = file.size > LOGO_MAX ? 'Il logo supera 1 MB.' : file.size === 0 ? 'Il file è vuoto.' : null;
    setProblem(bad);
    if (!bad) void run(() => workTemplatesService.saveLogo(file, version), 'Il logo non è stato caricato. Riprova.');
  };
  return (
    <div className="grid gap-2">
      <p className="text-sm font-medium">Logo</p>
      {url ? <img src={url} alt="Logo dello studio" className="max-h-24 w-fit max-w-60 rounded bg-white p-1" /> : <p className={cn('text-sm', MUTED)}>{hasLogo ? 'Lettura del logo…' : 'Nessun logo. PNG o JPEG, al massimo 1 MB.'}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="lg" variant="secondary" loading={busy} onClick={() => picker.current?.click()}>{hasLogo ? 'Cambia il logo' : 'Carica il logo'}</Button>
        {hasLogo && <Button type="button" size="lg" variant="quiet" disabled={busy} onClick={() => void run(() => workTemplatesService.removeLogo(version), 'Il logo non è stato tolto. Riprova.')}>Togli il logo</Button>}
        <input ref={picker} type="file" accept="image/png,image/jpeg" className="sr-only" tabIndex={-1} aria-hidden data-testid="logo-file" onChange={(event) => { take(event.target.files?.[0]); event.target.value = ''; }} />
      </div>
      <WriteError message={problem ?? error} />
    </div>
  );
}
