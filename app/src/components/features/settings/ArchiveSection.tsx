import { useEffect, useId, useRef, useState } from 'react';
import { Archive, FolderOpen } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Expand } from '../../ui/Expand';
import { Input } from '../../ui/Input';
import { archiveService, ArchiveError, type ArchiveExportAnswer, type ArchivePreview } from '../../../services/archiveService';
import { exportedOn } from './archiveWords';

/** Said plainly before writing and before reading (lexcraft-core's spec, «Said plainly»). */
export const LOST_PASSWORD = 'Se perdi la password, l’archivio non si può più aprire: nessuno, nemmeno LexCraft, può recuperarla.';
export const WHO_OPENS = 'Si apre con LexCraft, 7-Zip, Keka o WinRAR; l’Archivio di macOS e l’Esplora risorse di Windows non lo aprono.';

const messageOf = (error: unknown): string => (error instanceof ArchiveError ? error.message : 'Operazione non riuscita: riprovare.');

const NOTE = 'text-xs text-slate-600 dark:text-slate-400';

/** A checkbox and its words (no common component has one). */
export function Box({ checked, onChange, disabled, describedBy, children }: { checked: boolean; onChange: (value: boolean) => void; disabled?: boolean; describedBy?: string; children: string }) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      {/* bare-input: a checkbox, which has no common component; its words are its label. */}
      <input id={id} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} disabled={disabled} aria-describedby={describedBy} className="mt-0.5 h-5 w-5 shrink-0 rounded-sm border-slate-300" />
      <label htmlFor={id} className="text-sm text-slate-800 dark:text-slate-100">
        {children}
      </label>
    </div>
  );
}

/** «Esporta tutto…»: the password twice (or the phrase proposed), the keychain if asked, then the system's «Save as». Also
 * offered first by «Cancella i dati di questo computer» (`WipeComputerSection`), so its ids are its own. */
export function ExportAll({ onBusyChange }: { onBusyChange?: (busy: boolean) => void } = {}) {
  const [open, setOpen] = useState(false);
  const [phrase, setPhrase] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [shown, setShown] = useState(false);
  const [keep, setKeep] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'writing' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<ArchiveExportAnswer | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const formId = `archive-export-form-${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  const ruleId = `${formId}-rule`;

  const propose = async () => {
    try {
      setPhrase((await archiveService.rules()).phrase);
    } catch {
      // The phrase is a help: without it the lawyer types a password of his own.
      setPhrase(null);
    }
  };
  const toggle = () => {
    if (open) {
      setOpen(false);
      setPassword('');
      setAgain('');
      setError(null);
      setPhase('idle');
      setDone(null);
      opener.current?.focus();
      return;
    }
    setOpen(true);
    void propose();
  };
  const usePhrase = () => {
    if (!phrase) return;
    setPassword(phrase);
    setAgain(phrase);
    setShown(true);
  };
  const write = async () => {
    setError(null);
    setPhase('writing');
    try {
      setDone(await archiveService.exportAll(password, keep));
      setPhase('done');
      setPassword('');
      setAgain('');
    } catch (failure) {
      setError(messageOf(failure));
      setPhase('idle');
    }
  };
  const mismatch = again !== '' && again !== password;
  const busy = phase === 'writing';
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  return (
    <div className="space-y-3">
      <Button ref={opener} type="button" variant="secondary" className="w-full" icon={<Archive size={16} aria-hidden />} onClick={toggle} aria-expanded={open} aria-controls={formId} disabled={busy}>
        Esporta tutto…
      </Button>
      <Expand id={formId} open={open} onClose={busy ? () => {} : toggle}>
        <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-700">
          <p className={NOTE}>
            Un solo file .zip con tutto il lavoro di questo computer: le pratiche, la contabilità, i documenti, lo scadenzario in Excel e i tuoi dati personali. È cifrato con la password che scegli qui; i nomi dei file nell’archivio sono solo codici.
          </p>
          <p className="text-xs font-medium text-amber-800 dark:text-amber-300">{LOST_PASSWORD}</p>
          <p className={NOTE}>{WHO_OPENS}</p>
          {phrase && (
            <div className="space-y-2">
              <p className={NOTE}>
                Frase proposta: <span className="font-mono text-slate-800 dark:text-slate-100">{phrase}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="quiet" onClick={usePhrase} disabled={busy}>
                  Usa questa frase
                </Button>
                <Button type="button" variant="quiet" onClick={() => void propose()} disabled={busy}>
                  Proponine un’altra
                </Button>
              </div>
            </div>
          )}
          <p id={ruleId} className={NOTE}>
            Almeno 16 caratteri, o quattro parole.
          </p>
          <Input type={shown ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password" aria-label="Password dell’archivio" aria-describedby={ruleId} disabled={busy} />
          <Input type={shown ? 'text' : 'password'} autoComplete="new-password" value={again} onChange={(event) => setAgain(event.target.value)} placeholder="Ripeti la password" aria-label="Ripeti la password dell’archivio" disabled={busy} />
          {mismatch && <p className="text-xs text-red-700 dark:text-red-300">Le due password non coincidono.</p>}
          <Box checked={shown} onChange={setShown} disabled={busy}>
            Mostra la password
          </Box>
          <Box checked={keep} onChange={setKeep} disabled={busy}>
            Salva la password nel portachiavi di questo computer
          </Box>
          <p className={NOTE}>Annotala comunque in un posto sicuro: il portachiavi resta su questo computer, l’archivio può finire altrove.</p>
          <Button type="button" variant="primary" className="w-full" icon={<Archive size={16} aria-hidden />} onClick={() => void write()} loading={busy} disabled={busy || password === '' || password !== again}>
            Scegli dove salvare l’archivio…
          </Button>
          {busy && <p role="status" className={NOTE}>Nella finestra che si apre, scegli dove salvare l’archivio. Poi LexCraft lo scrive: con molti documenti ci vuole qualche minuto.</p>}
          {phase === 'done' && done && (
            <p role="status" className="text-sm text-slate-700 dark:text-slate-200">
              Archivio scritto: {done.name}. Pratiche: {done.practices}; documenti: {done.documents}; file degli atti: {done.attiFiles}.
              {done.keychain ? ' La password è stata affidata al portachiavi di questo computer.' : ''}
            </p>
          )}
          {phase === 'done' && done && keep && !done.keychain && (
            <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">
              La password non è stata salvata nel portachiavi: annotala ora, senza non si apre l’archivio.
            </p>
          )}
          {error && (
            <p role="alert" className="text-xs text-red-700 dark:text-red-300">
              {error}
            </p>
          )}
        </div>
      </Expand>
    </div>
  );
}

const COUNTED: Array<[keyof ArchivePreview['counts'], string]> = [
  ['practices', 'pratiche'],
  ['proceedings', 'procedimenti'],
  ['events', 'eventi'],
  ['subjects', 'soggetti'],
  ['documents', 'documenti'],
  ['attiFiles', 'file degli atti'],
  ['feeDocuments', 'documenti contabili'],
  ['entries', 'voci di tempo e spese'],
  ['quotes', 'preventivi'],
  ['tasks', 'compiti'],
  ['trashed', 'voci nel cestino'],
];

/** «Importa tutto…»: only in an app just installed; the password (or the keychain's), the archive, a preview, then the import. */
function ImportAll() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [phase, setPhase] = useState<'idle' | 'reading' | 'preview' | 'writing' | 'done'>('idle');
  const [preview, setPreview] = useState<ArchivePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const previewBlock = useRef<HTMLDivElement>(null);
  const doneBlock = useRef<HTMLDivElement>(null);
  const passwordField = useRef<HTMLInputElement>(null);
  // The button that had the focus goes when the phase changes: the focus goes to what replaces it.
  useEffect(() => {
    if (phase === 'preview') previewBlock.current?.focus();
    if (phase === 'done') doneBlock.current?.focus();
  }, [phase]);

  const reset = () => {
    setPassword('');
    setPreview(null);
    setError(null);
    setPhase('idle');
    window.setTimeout(() => passwordField.current?.focus(), 0);
  };
  const toggle = () => {
    if (open) {
      setOpen(false);
      reset();
      opener.current?.focus();
    } else setOpen(true);
  };
  const read = async (input: { password: string } | { useSaved: true }) => {
    setError(null);
    setPhase('reading');
    try {
      setPreview(await archiveService.previewImport(input));
      setPassword('');
      setPhase('preview');
    } catch (failure) {
      setError(messageOf(failure));
      setPhase('idle');
    }
  };
  const apply = async () => {
    if (!preview) return;
    setError(null);
    setPhase('writing');
    try {
      await archiveService.applyImport(preview.previewId);
      setPhase('done');
    } catch (failure) {
      setError(messageOf(failure));
      setPhase('preview');
    }
  };
  const busy = phase === 'reading' || phase === 'writing';

  return (
    <div className="space-y-3">
      <Button ref={opener} type="button" variant="secondary" className="w-full" icon={<FolderOpen size={16} aria-hidden />} onClick={toggle} aria-expanded={open} aria-controls="archive-import-form" disabled={busy}>
        Importa tutto…
      </Button>
      <Expand id="archive-import-form" open={open} onClose={busy ? () => {} : toggle}>
        <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-700">
          <p className={NOTE}>
            Riporta in questa app un archivio di «Esporta tutto», anche fatto su un altro computer. Si può solo in un’app appena installata, senza pratiche né impostazioni dello studio: nulla di quello che c’è viene unito.
          </p>
          <p className={NOTE}>{LOST_PASSWORD}</p>
          <p className={NOTE}>{WHO_OPENS}</p>
          {(phase === 'idle' || phase === 'reading') && (
            <>
              <Input ref={passwordField} type="password" autoComplete="off" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password dell’archivio" aria-label="Password dell’archivio da importare" disabled={busy} />
              <Button type="button" variant="primary" className="w-full" icon={<FolderOpen size={16} aria-hidden />} onClick={() => void read({ password })} loading={phase === 'reading'} disabled={busy || password === ''}>
                Scegli l’archivio…
              </Button>
              <Button type="button" variant="quiet" className="w-full" onClick={() => void read({ useSaved: true })} disabled={busy}>
                Scegli l’archivio e usa la password salvata nel portachiavi
              </Button>
              {phase === 'reading' && <p role="status" className={NOTE}>Nella finestra che si apre, scegli l’archivio. Poi LexCraft lo controlla tutto: non scrive ancora nulla.</p>}
            </>
          )}
          {preview && phase !== 'done' && (
            <div ref={previewBlock} tabIndex={-1} className="space-y-2 focus-visible:outline-none">
              <p className="text-sm text-slate-800 dark:text-slate-100">{exportedOn(preview)}</p>
              <ul className="list-disc space-y-0.5 pl-5 text-xs text-slate-600 dark:text-slate-400">
                {COUNTED.filter(([key]) => preview.counts[key] > 0).map(([key, label]) => (
                  <li key={key}>
                    {label}: {preview.counts[key]}
                  </li>
                ))}
              </ul>
              <p className={NOTE}>I tuoi dati personali dell’archivio (ricerche, dossier di studio, segnalibri) non vengono importati.</p>
              {preview.badFiles > 0 && (
                <p role="alert" className="text-xs text-red-700 dark:text-red-300">
                  {preview.badFiles === 1 ? 'Un documento non corrisponde' : `${preview.badFiles} documenti non corrispondono`} a quello esportato: l’archivio è danneggiato e non si importa.
                </p>
              )}
              <Button type="button" variant="primary" className="w-full" onClick={() => void apply()} loading={phase === 'writing'} disabled={busy || !preview.canApply}>
                Importa
              </Button>
              <Button type="button" variant="quiet" className="w-full" onClick={reset} disabled={busy}>
                Annulla
              </Button>
            </div>
          )}
          {phase === 'done' && (
            <div ref={doneBlock} tabIndex={-1} className="space-y-2 focus-visible:outline-none">
              <p role="status" className="text-sm text-slate-700 dark:text-slate-200">
                Importazione completata: il lavoro dell’archivio è in questa app.
              </p>
              <Button type="button" variant="secondary" className="w-full" onClick={() => window.location.reload()}>
                Ricarica LexCraft
              </Button>
            </div>
          )}
          {error && (
            <p role="alert" className="text-xs text-red-700 dark:text-red-300">
              {error}
            </p>
          )}
        </div>
      </Expand>
    </div>
  );
}

/** «Esporta tutto» and «Importa tutto» (T207), in Impostazioni → Dati e privacy of the desktop app. */
export function ArchiveSection() {
  return (
    <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-700">
      <ExportAll />
      <ImportAll />
    </div>
  );
}
