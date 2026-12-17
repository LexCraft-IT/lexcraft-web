import { useId, useRef, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Expand } from '../../ui/Expand';
import { Input } from '../../ui/Input';
import { DANGER_QUIET } from '../../ui/controlStyles';
import { WIPE_CONFIRM, wipeComputer } from '../../../services/localWipe';

interface WipeComputerSectionProps {
  /** The part's «Esporta i miei dati», offered first. */
  onExport: () => void;
  exportBusy: boolean;
}

/**
 * «Cancella i dati di questo computer» (T201, the owner 17/12), in the desktop app only, at the foot of Impostazioni →
 * Dati e privacy, apart from the rest. The export first, what goes, the practices' folders only with their own box (off),
 * `CANCELLA` to confirm. The shell does the deletion and starts the app again; the page only waits.
 */
export function WipeComputerSection({ onExport, exportBusy }: WipeComputerSectionProps) {
  const [open, setOpen] = useState(false);
  const [folders, setFolders] = useState(false);
  const [typed, setTyped] = useState('');
  const [phase, setPhase] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const opener = useRef<HTMLButtonElement>(null);
  const boxId = useId();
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
        disabled={phase === 'sent'}
      >
        Cancella i dati di questo computer…
      </Button>
      <Expand id="wipe-computer-form" open={open} onClose={phase === 'sent' ? () => {} : close}>
        <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-700">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Prima, se vuoi, esporta i tuoi dati. L’esportazione copia ricerche, dossier, note e segnalibri; non contiene le pratiche di Work né i loro documenti. Il registro delle pratiche si esporta in Excel da Work; i documenti restano solo nella cartella delle pratiche, se l’hai attivata.
          </p>
          <Button type="button" variant="secondary" className="w-full" icon={<Download size={16} aria-hidden />} onClick={onExport} disabled={exportBusy || phase === 'sending' || phase === 'sent'}>
            Esporta i miei dati
          </Button>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Da questo computer si cancellano per sempre l’archivio delle pratiche, i documenti, le impostazioni del profilo, l’accesso a LexCraft online salvato e la chiave nel portachiavi. Poi LexCraft riparte come al primo avvio.
          </p>
          <div className="flex items-start gap-3">
            {/* bare-input: a checkbox, which has no common component; its words are its label. */}
            <input
              id={boxId}
              type="checkbox"
              checked={folders}
              onChange={(event) => setFolders(event.target.checked)}
              disabled={phase === 'sending' || phase === 'sent'}
              className="mt-0.5 h-5 w-5 shrink-0 rounded-sm border-slate-300 text-primary-600 focus-visible:outline-none "
            />
            <label htmlFor={boxId} className="text-sm text-slate-800 dark:text-slate-100">
              Cancella anche le cartelle delle pratiche
            </label>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {folders
              ? 'Si cancellano anche i file che LexCraft ha scritto nella cartella delle pratiche. Restano i file che vi hai aggiunto tu e quelli che c’erano prima di LexCraft.'
              : 'Le cartelle delle pratiche sul disco restano come sono.'}
          </p>
          <Input value={typed} onChange={(event) => setTyped(event.target.value)} placeholder={`Scrivi ${WIPE_CONFIRM}`} aria-label={`Scrivi ${WIPE_CONFIRM} per confermare`} disabled={phase === 'sending' || phase === 'sent'} />
          <Button
            type="button"
            variant="danger"
            className="w-full"
            icon={<Trash2 size={16} aria-hidden />}
            onClick={() => void send()}
            loading={phase === 'sending'}
            disabled={typed !== WIPE_CONFIRM || phase === 'sending' || phase === 'sent'}
          >
            Cancella i dati di questo computer
          </Button>
          {phase !== 'sent' && (
            <Button type="button" variant="quiet" className="w-full" onClick={close} disabled={phase === 'sending'}>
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
