import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, FolderOpen, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Expand } from '../../components/ui/Expand';
import { FILTER_CHIP_ROW, FilterChip } from '../../components/ui/FilterChip';
import { Switch } from '../../components/ui/Switch';
import { FOCUS_RING } from '../../constants/interactions';
import { cn } from '../../lib/utils';
import { deleteCalculatorFiles, openCalculatorFiles, readCalculators, saveCalculators, type Calculator, type CalculatorGroup, type CalculatorsData } from '../../services/localCalculators';
import { pressProfile, setGroup, setTool } from './calculatorChoice';

const formatDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

/** «Tutti accesi (6)», «1 acceso su 6», «Spenti (6)». */
const countOf = (on: number, all: number) => (on === all ? `Tutti accesi (${all})` : on === 0 ? `Spenti (${all})` : `${on} ${on === 1 ? 'acceso' : 'accesi'} su ${all}`);

/** What a lawyer must know before relying on it: until when its data hold, the old rules, the file in clear. */
function Notes({ tool }: { tool: Calculator }) {
  const quiet = 'text-slate-500 dark:text-slate-400';
  const warning = 'text-amber-700 dark:text-amber-300';
  const dates = tool.until
    ? { text: tool.expired ? `Dati validi solo fino al ${formatDay(tool.until)}` : `Dati validi fino al ${formatDay(tool.until)}`, tone: tool.expired ? warning : quiet }
    : tool.updated ? { text: `Dati aggiornati al ${formatDay(tool.updated)}`, tone: quiet } : null;
  return (
    <>
      {tool.superseded && <span className={cn('block text-xs', warning)}>Regime previgente</span>}
      {tool.writesFile && <span className={cn('block text-xs', warning)}>Crea un file non cifrato</span>}
      {dates && <span className={cn('block text-xs', dates.tone)}>{dates.text}</span>}
    </>
  );
}

function Group({ group, open, onOpen, onGroup, onTool }: {
  group: CalculatorGroup;
  open: boolean;
  onOpen: () => void;
  onGroup: (on: boolean) => void;
  onTool: (name: string, on: boolean) => void;
}) {
  const on = group.tools.filter((tool) => tool.on).length;
  const all = on === group.tools.length;
  const region = `calcolatori-${group.id}`;
  return (
    <li className="border-t border-slate-200 first:border-t-0 dark:border-slate-700">
      <div className="flex items-center gap-3">
        {/* bare-button: the whole row opens the group */}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={region}
          onClick={onOpen}
          className={cn('flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-lg py-2 text-left', FOCUS_RING)}
        >
          <ChevronDown size={16} aria-hidden className={cn('shrink-0 text-slate-500 transition-transform duration-(--dur-press) ease-out', !open && '-rotate-90')} />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">{group.title}</span>
            <span className="block text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {countOf(on, group.tools.length)}
            </span>
          </span>
        </button>
        <Switch checked={all} aria-label={`Tutto il gruppo ${group.title}`} onCheckedChange={onGroup} />
      </div>
      <Expand id={region} open={open} role="group" aria-label={group.title}>
        <ul className="space-y-1 pb-3 pl-6">
          {group.tools.map((tool) => (
            <li key={tool.name} className="flex items-start justify-between gap-3 py-1">
              <div className="min-w-0">
                <span className="block text-sm text-slate-800 dark:text-slate-100">{tool.title}</span>
                <span className="block text-xs text-slate-600 dark:text-slate-300">{tool.line}</span>
                <Notes tool={tool} />
              </div>
              <Switch checked={tool.on} aria-label={tool.title} onCheckedChange={(value) => onTool(tool.name, value)} />
            </li>
          ))}
        </ul>
      </Expand>
    </li>
  );
}

type Load = { status: 'loading' } | { status: 'error' } | { status: 'absent' } | { status: 'ready'; data: CalculatorsData };

/**
 * «Calcolatori per la tua IA» in Impostazioni, the desktop app's only (G-837, G-838): which calculators the lawyer's AI
 * may use, by profile, by group or one by one. Each change is kept at once, in the order made; one that could not be
 * kept brings the switches back to the last one that was.
 */
export function CalculatorsSection() {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [open, setOpen] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; alert: boolean } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const alive = useRef(true);
  const saving = useRef<Promise<void>>(Promise.resolve());
  const lastChange = useRef(0);
  // Where the focus goes when the button pressed leaves the page.
  const countRef = useRef<HTMLParagraphElement>(null);
  const filesRef = useRef<HTMLParagraphElement>(null);

  /** What the app is known to hold: what was read, or the last choice it kept. The page never stays away from it. */
  const kept = useRef<CalculatorsData | null>(null);

  const read = useCallback(async () => {
    const asked = lastChange.current;
    try {
      const data = await readCalculators();
      // A switch pressed meanwhile is newer than this answer.
      if (!alive.current || asked !== lastChange.current) return;
      kept.current = data;
      setLoad(data ? { status: 'ready', data } : { status: 'absent' });
    } catch {
      if (alive.current) setLoad((current) => (current.status === 'ready' ? current : { status: 'error' }));
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    void read();
    // Back on this window after the AI worked: the files it had made are counted again, once every choice is kept.
    const again = () => void saving.current.then(read);
    window.addEventListener('focus', again);
    return () => {
      alive.current = false;
      window.removeEventListener('focus', again);
    };
  }, [read]);

  const title = <h3 className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-300">Calcolatori per la tua IA</h3>;
  if (load.status !== 'ready') {
    return (
      <div>
        {title}
        <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          {load.status === 'loading' && <p className="text-xs text-slate-500">Caricamento…</p>}
          {load.status === 'absent' && <p className="text-xs text-slate-500">Non disponibili in questa versione dell’app.</p>}
          {load.status === 'error' && (
            <div className="flex flex-wrap items-center gap-3">
              <p role="alert" className="text-xs text-red-600 dark:text-red-400">Non sono riuscito a leggere i calcolatori.</p>
              <Button type="button" size="sm" variant="secondary" onClick={() => void read()}>Riprova</Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const { data } = load;
  const change = (next: CalculatorsData) => {
    const mine = (lastChange.current += 1);
    setLoad({ status: 'ready', data: next });
    setMessage(null);
    saving.current = saving.current.then(async () => {
      try {
        await saveCalculators(next);
        kept.current = next;
      } catch {
        // A later change carries the whole choice: it will be kept, or fail, on its own.
        if (!alive.current || mine !== lastChange.current) return;
        setMessage({ text: 'Non sono riuscito a salvare la scelta. Riprova.', alert: true });
        if (kept.current) setLoad({ status: 'ready', data: kept.current });
      }
    });
  };
  const openFolder = async () => {
    setMessage(null);
    try {
      await openCalculatorFiles();
    } catch {
      if (alive.current) setMessage({ text: 'Non sono riuscito ad aprire la cartella. Riprova.', alert: true });
    }
  };
  const deleteFiles = async () => {
    setDeleting(true);
    setMessage(null);
    try {
      const left = await deleteCalculatorFiles();
      if (!alive.current) return;
      setMessage(left > 0
        ? { text: 'Qualche file è ancora aperto in un altro programma: chiudilo e riprova.', alert: true }
        : { text: 'File cancellati.', alert: false });
      if (kept.current) kept.current = { ...kept.current, files: left };
      setLoad((current) => (current.status === 'ready' ? { status: 'ready', data: { ...current.data, files: left } } : current));
      if (left === 0) filesRef.current?.focus();
    } catch {
      if (alive.current) setMessage({ text: 'Non sono riuscito a cancellare i file. Riprova.', alert: true });
    } finally {
      if (alive.current) setDeleting(false);
    }
  };

  const tools = data.groups.flatMap((group) => group.tools);
  const on = tools.filter((tool) => tool.on).length;

  return (
    <div>
      {title}
      <div className="space-y-4 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          La tua IA può usare questi calcolatori. I conti si fanno sul computer, senza internet; quello che scrivi alla tua
          IA lo riceve anche chi la fornisce.
        </p>
        <div role="group" aria-label="Profili" className={FILTER_CHIP_ROW}>
          {data.profiles.map((profile) => (
            <FilterChip key={profile.id} pressed={data.chosenProfiles.includes(profile.id)} onClick={() => change(pressProfile(data, profile.id))}>
              {profile.title}
            </FilterChip>
          ))}
          {data.chosenProfiles.length === 0 && <span className="px-1 text-xs text-slate-600 dark:text-slate-300">Scelta tua</span>}
        </div>
        <ul>
          {data.groups.map((group) => (
            <Group
              key={group.id}
              group={group}
              open={open === group.id}
              onOpen={() => setOpen((current) => (current === group.id ? null : group.id))}
              onGroup={(value) => change(setGroup(data, group.id, value))}
              onTool={(name, value) => change(setTool(data, name, value))}
            />
          ))}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p ref={countRef} tabIndex={-1} role="status" className="text-xs focus:outline-none tabular-nums text-slate-600 dark:text-slate-300">
            {countOf(on, tools.length)}. Ogni cambio vale subito.
          </p>
          {on < tools.length && (
            <Button type="button" size="sm" variant="secondary" onClick={() => { change(pressProfile(data, 'tutti')); countRef.current?.focus(); }}>Accendi tutti</Button>
          )}
        </div>
        {(data.files > 0 || tools.some((tool) => tool.writesFile && tool.on)) && (
          <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
            <p ref={filesRef} tabIndex={-1} className="text-sm font-medium text-slate-800 focus:outline-none dark:text-slate-100">File creati dai calcolatori</p>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              I file Word ed Excel non sono cifrati: stanno in una cartella sul tuo computer, che LexCraft svuota dopo 7
              giorni. Salvali dove ti servono.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" variant="secondary" icon={<FolderOpen size={14} aria-hidden />} onClick={() => void openFolder()}>Apri la cartella</Button>
              {data.files > 0 && (
                <Button type="button" size="sm" variant="secondary" icon={<Trash2 size={14} aria-hidden />} loading={deleting} onClick={() => void deleteFiles()}>
                  {data.files === 1 ? 'Cancella il file adesso' : `Cancella i ${data.files} file adesso`}
                </Button>
              )}
            </div>
          </div>
        )}
        {message && (
          <p role={message.alert ? 'alert' : 'status'} className={message.alert ? 'text-xs text-red-600 dark:text-red-400' : 'text-xs text-slate-500'}>
            {message.text}
          </p>
        )}
      </div>
    </div>
  );
}
