import { useId, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Expand } from '../../ui/Expand';
import { Input } from '../../ui/Input';
import { DANGER_QUIET } from '../../ui/controlStyles';
import { WIPE_CONFIRM, wipeComputer } from '../../../services/localWipe';
import { Box, ExportAll } from './ArchiveSection';

/**
 * «Cancella i dati di questo computer» (T201, the owner 17/12), in the desktop app only, at the foot of Impostazioni →
 * Dati e privacy, apart from the rest. «Esporta tutto» first (T207: the owner's «B»), what goes, the practices' folders only with their own box (off),
 * `CANCELLA` to confirm. The shell does the deletion and starts the app again; the page only waits.
 */
export function WipeComputerSection() {
  const [open, setOpen] = useState(false);
  const [folders, setFolders] = useState(false);
  const [typed, setTyped] = useState('');
  const [phase, setPhase] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  // While «Esporta tutto» writes the archive, nothing here may start the deletion, close the form or lose its outcome.
  const [exporting, setExporting] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const foldersNote = useId();
  const close = () => {
    setOpen(false);
    setFolders(false);
    setTyped('');
    setPhase('idle');
    opener.current?.focus();
  };
  const send = async () => {
    setPhase('sending');
    try {
      await wipeComputer(folders);
      setPhase('sent');
    } catch {
      setPhase('failed');
    }
  };

  const locked = exporting || phase === 'sending' || phase === 'sent';

  return (
    <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-700">
      <Button
        ref={opener}
        type="button"
        variant="quiet"
        icon={<Trash2 size={16} aria-hidden />}
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-controls="wipe-computer-form"
        className={DANGER_QUIET}
        disabled={phase === 'sent' || exporting}
      >
        Cancella i dati di questo computer…
      </Button>
      <Expand id="wipe-computer-form" open={open} onClose={locked ? () => {} : close}>
        <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-700">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Prima esporta tutto: un archivio cifrato con le pratiche, i documenti, la contabilità e i tuoi dati personali, che «Importa tutto» riporta in LexCraft su questo o su un altro computer. Dopo la cancellazione, senza archivio, non si recupera nulla.
          </p>
          {phase !== 'sent' && <ExportAll onBusyChange={setExporting} />}
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Da questo computer si cancellano per sempre l’archivio delle pratiche, i documenti, le impostazioni del profilo, l’accesso a LexCraft online salvato e la chiave nel portachiavi. Poi LexCraft riparte come al primo avvio.
          </p>
          <Box checked={folders} onChange={setFolders} disabled={locked} describedBy={foldersNote}>
            Cancella anche le cartelle delle pratiche
          </Box>
          <p id={foldersNote} className="text-xs text-slate-600 dark:text-slate-400">
            {folders
              ? 'Si cancellano anche i file che LexCraft ha scritto nella cartella delle pratiche. Restano i file che vi hai aggiunto tu e quelli che c’erano prima di LexCraft.'
              : 'Le cartelle delle pratiche sul disco restano come sono.'}
          </p>
          <Input value={typed} onChange={(event) => setTyped(event.target.value)} placeholder={`Scrivi ${WIPE_CONFIRM}`} aria-label={`Scrivi ${WIPE_CONFIRM} per confermare`} disabled={locked} />
          <Button
            type="button"
            variant="danger"
            className="w-full"
            icon={<Trash2 size={16} aria-hidden />}
            onClick={() => void send()}
            loading={phase === 'sending'}
            disabled={typed !== WIPE_CONFIRM || locked}
          >
            Cancella i dati di questo computer
          </Button>
          {phase !== 'sent' && (
            <Button type="button" variant="quiet" className="w-full" onClick={close} disabled={locked}>
              Annulla
            </Button>
          )}
          {phase === 'sent' && (
            <p role="status" className="text-sm text-slate-700 dark:text-slate-200">
              Cancellazione in corso… LexCraft si chiude e riparte da solo.
            </p>
          )}
          {phase === 'failed' && (
            <p role="alert" className="text-xs text-red-700 dark:text-red-300">
              Non sono riuscito ad avviare la cancellazione. Riprova.
            </p>
          )}
        </div>
      </Expand>
    </div>
  );
}
