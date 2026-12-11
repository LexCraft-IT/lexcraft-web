/**
 * «Segnalibri» (`/segnalibri`): the saved articles, in folders, drawn as the Cronologia's list. A row opens its article;
 * its «⋯» moves it or deletes it. A base for Luca to refine: every folder is open, one under the other, indented.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { CornerUpLeft, FileText, Folder as FolderIcon, FolderInput, FolderPlus, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../../lib/utils';
import { folderService } from '../../../services/folderService';
import { useAppStore } from '../../../store/useAppStore';
import type { Bookmark } from '../../../types';
import type { Folder } from '../../../types/api';
import { quickNormParamsOf } from '../../../utils/quickNormParams';
import { actHeading, shortNorm } from '../../../utils/sources';
import { PageFrame } from '../../layout/PageFrame';
import { Arrive } from '../../ui/Arrive';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { EmptyState } from '../../ui/EmptyState';
import { Input } from '../../ui/Input';
import { MenuButton, type MenuItem } from '../../ui/MenuButton';
import { HistoryListSkeleton } from '../../ui/Skeleton';
import { Toast } from '../../ui/Toast';
import { folderDeletionMessage, foldersInside, placeFolders, type PlacedFolder } from './folderTree';

/** The server's limit on a folder's name. */
const NAME_MAX = 255;

/** The name being written: a new folder's (under `parentId`) or an existing one's. */
type Naming = { kind: 'new'; parentId: string | null } | { kind: 'rename'; folder: Folder };

type Deleting = { origin: HTMLElement | null } & ({ kind: 'bookmark'; bookmark: Bookmark } | { kind: 'folder'; placed: PlacedFolder });

const READ_FAILED = 'Non riesco a leggere i segnalibri.';
const isReadable = (b: Bookmark) => !!b.normaData?.tipo_atto && !!b.normaData.numero_articolo;
const labelOf = (b: Bookmark) => (isReadable(b) ? shortNorm(b.normaData) : b.normaKey);

const MENU_TRIGGER = 'min-h-[44px] min-w-[44px] justify-center text-slate-500 hover:bg-slate-100 md:min-h-8 md:min-w-8 dark:text-slate-400 dark:hover:bg-slate-800';

export function BookmarksPage() {
  const navigate = useNavigate();
  const bookmarks = useAppStore((s) => s.bookmarks);
  const loadBookmarks = useAppStore((s) => s.loadBookmarks);
  const moveBookmark = useAppStore((s) => s.moveBookmark);
  const removeBookmark = useAppStore((s) => s.removeBookmark);
  const triggerSearch = useAppStore((s) => s.triggerSearch);

  const [folders, setFolders] = useState<Folder[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [naming, setNaming] = useState<Naming | null>(null);
  const [deleting, setDeleting] = useState<Deleting | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const read = useCallback(async () => {
    const [all] = await Promise.all([folderService.getAll(), loadBookmarks()]);
    setFolders(all);
  }, [loadBookmarks]);

  const start = useCallback(() => {
    read().then(() => setState('ready')).catch((err) => {
      console.error('bookmarks: reading failed', err);
      setState('error');
    });
  }, [read]);

  useEffect(start, [start]);

  /** One change on the server, then the lists read again; `what` completes «Non riesco a …». */
  const change = async (what: string, done: string, act: () => Promise<unknown>) => {
    try {
      if ((await act()) === false) throw new Error(what);
    } catch (err) {
      console.error(`bookmarks: ${what}`, err);
      setFeedback({ message: `Non riesco a ${what}. Riprova.`, type: 'error' });
      return false;
    }
    setFeedback({ message: done, type: 'success' });
    // The change is done: a reading that fails after it is not its failure.
    await read().catch((err) => {
      console.error('bookmarks: reading again failed', err);
      setState('error');
    });
    return true;
  };

  const placed = useMemo(() => placeFolders(folders), [folders]);
  const inFolder = useMemo(() => {
    const known = new Set(folders.map((f) => f.id));
    const map = new Map<string | null, Bookmark[]>();
    for (const b of bookmarks) {
      const at = b.folderId && known.has(b.folderId) ? b.folderId : null;
      map.set(at, [...(map.get(at) ?? []), b]);
    }
    return map;
  }, [bookmarks, folders]);
  const loose = inFolder.get(null) ?? [];

  const open = (b: Bookmark) => {
    navigate('/');
    triggerSearch(quickNormParamsOf(b.normaData));
  };

  const bookmarkItems = (b: Bookmark): MenuItem[] => {
    const targets = placed.filter((p) => p.folder.id !== b.folderId);
    const move = (folderId: string | null, name: string) =>
      void change('spostare il segnalibro', `Spostato in ${name}`, () => moveBookmark(b.id, folderId));
    const held = !!b.folderId && placed.some((p) => p.folder.id === b.folderId);
    return [
      ...(held ? [{ label: 'Togli dalla cartella', icon: CornerUpLeft, onSelect: () => move(null, '«Senza cartella»') }] : []),
      ...targets.map((p, i): MenuItem => ({
        label: p.path,
        ariaLabel: `Sposta in ${p.path}`,
        icon: FolderInput,
        separatorBefore: i === 0 && held,
        sectionHeading: i === 0 ? 'Sposta in' : undefined,
        onSelect: () => move(p.folder.id, `«${p.folder.name}»`),
      })),
      {
        label: 'Elimina', icon: Trash2, danger: true, separatorBefore: held || targets.length > 0,
        onSelect: (_e, trigger) => setDeleting({ kind: 'bookmark', bookmark: b, origin: trigger }),
      },
    ];
  };

  const folderItems = (p: PlacedFolder): MenuItem[] => {
    const inside = new Set([p.folder.id, ...foldersInside(placed, p.folder.id).map((x) => x.folder.id)]);
    const targets = placed.filter((x) => !inside.has(x.folder.id) && x.folder.id !== p.folder.parentId);
    const move = (parentId: string | null) =>
      void change('spostare la cartella', 'Cartella spostata', () => folderService.move(p.folder.id, parentId));
    return [
      { label: 'Nuova sottocartella…', icon: FolderPlus, onSelect: () => setNaming({ kind: 'new', parentId: p.folder.id }) },
      { label: 'Rinomina…', icon: Pencil, onSelect: () => setNaming({ kind: 'rename', folder: p.folder }) },
      ...(p.depth > 0 ? [{ label: 'Porta fuori da ogni cartella', icon: CornerUpLeft, separatorBefore: true, onSelect: () => move(null) }] : []),
      ...targets.map((x, i): MenuItem => ({
        label: x.path,
        ariaLabel: `Sposta in ${x.path}`,
        icon: FolderInput,
        separatorBefore: i === 0 && p.depth === 0,
        sectionHeading: i === 0 ? 'Sposta in' : undefined,
        onSelect: () => move(x.folder.id),
      })),
      {
        label: 'Elimina', icon: Trash2, danger: true, separatorBefore: true,
        onSelect: (_e, trigger) => setDeleting({ kind: 'folder', placed: p, origin: trigger }),
      },
    ];
  };

  const saveName = (name: string) => {
    if (!naming) return Promise.resolve(false);
    return naming.kind === 'new'
      ? change('creare la cartella', 'Cartella creata', () => folderService.create(name, naming.parentId))
      : change('rinominare la cartella', 'Cartella rinominata', () => folderService.rename(naming.folder.id, name));
  };
  const nameForm = (initial = '') => (
    <NameForm
      key={naming?.kind === 'rename' ? naming.folder.id : 'new'}
      initial={initial}
      onSave={async (name) => { if (await saveName(name)) setNaming(null); }}
      onCancel={() => setNaming(null)}
    />
  );

  const confirmDeletion = () => {
    if (!deleting) return;
    setDeleting(null);
    if (deleting.kind === 'bookmark') {
      void change('eliminare il segnalibro', 'Segnalibro eliminato', () => removeBookmark(deleting.bookmark.normaKey));
    } else {
      void change('eliminare la cartella', 'Cartella eliminata', () => folderService.delete(deleting.placed.folder.id));
    }
  };
  const inside = deleting?.kind === 'folder' ? foldersInside(placed, deleting.placed.folder.id) : [];
  const held = deleting?.kind === 'folder'
    ? [deleting.placed, ...inside].reduce((n, p) => n + (inFolder.get(p.folder.id)?.length ?? 0), 0)
    : 0;

  const rows = (items: Bookmark[]) => (
    <ul className="border-b border-slate-200 dark:border-slate-800">
      {items.map((b) => <BookmarkRow key={b.id} bookmark={b} items={bookmarkItems(b)} onOpen={() => open(b)} />)}
    </ul>
  );

  const namingTop = naming?.kind === 'new' && naming.parentId === null;

  return (
    <PageFrame
      title="Segnalibri"
      width="reading"
      headerClassName="max-w-measure"
      action={state === 'ready' && (
        <Button variant="secondary" icon={<FolderPlus size={16} aria-hidden />} onClick={() => setNaming({ kind: 'new', parentId: null })}>
          Nuova cartella
        </Button>
      )}
    >
      <Arrive loading={state === 'loading'} placeholder={<><p role="status" className="sr-only">Apro i segnalibri…</p><HistoryListSkeleton /></>}>
        {state === 'error' ? (
          <div role="alert" className="border-t border-slate-200 pt-4 text-[15px] text-slate-600 dark:border-slate-800 dark:text-slate-400">
            {READ_FAILED}{' '}
            <Button variant="link" onClick={() => { setState('loading'); start(); }}>Riprova</Button>
          </div>
        ) : (
          <div ref={listRef} tabIndex={-1} className="space-y-6 focus:outline-none">
            {namingTop && nameForm()}
            {bookmarks.length === 0 && placed.length === 0 && !namingTop && (
              <EmptyState
                variant="bookmarks"
                title="Nessun segnalibro"
                description="Apri un articolo e scegli «Aggiungi ai segnalibri» nel menu «⋯» sopra il testo: lo ritrovi qui."
              />
            )}
            {loose.length > 0 && (
              <section aria-label="Senza cartella">
                {placed.length > 0 && <Heading count={loose.length}>Senza cartella</Heading>}
                {rows(loose)}
              </section>
            )}
            {placed.map((p) => {
              const items = inFolder.get(p.folder.id) ?? [];
              const renaming = naming?.kind === 'rename' && naming.folder.id === p.folder.id;
              return (
                // shortcut: the indent stops at the fourth level, so a phone keeps room for the words; a tree that folds when Luca draws it.
                <section key={p.folder.id} aria-label={p.path} style={{ paddingLeft: `${Math.min(p.depth, 3) * 1.25}rem` }}>
                  {renaming ? nameForm(p.folder.name) : (
                    <div className="flex items-center gap-2">
                      <Heading count={items.length} icon>{p.folder.name}</Heading>
                      <MenuButton label={`Altre azioni sulla cartella ${p.folder.name}`} title="Altre azioni" items={folderItems(p)} placement="auto" menuClassName="max-h-80 w-64" triggerClassName={MENU_TRIGGER}>
                        <MoreHorizontal size={16} aria-hidden />
                      </MenuButton>
                    </div>
                  )}
                  {items.length > 0 ? rows(items) : (
                    <p className="border-t border-slate-200 py-2 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">Nessun segnalibro in questa cartella.</p>
                  )}
                  {naming?.kind === 'new' && naming.parentId === p.folder.id && <div className="pt-3">{nameForm()}</div>}
                </section>
              );
            })}
          </div>
        )}
      </Arrive>

      <ConfirmDialog
        open={deleting !== null}
        variant="danger"
        focusCancel
        title={deleting?.kind === 'folder' ? `Eliminare la cartella «${deleting.placed.folder.name}»?` : 'Eliminare il segnalibro?'}
        message={deleting?.kind === 'folder'
          ? folderDeletionMessage(inside, held)
          : `${deleting ? labelOf(deleting.bookmark) : ''}: le note e le evidenziazioni sull’articolo restano. Non avrai più l’avviso se il testo cambia.`}
        confirmLabel="Elimina"
        onConfirm={confirmDeletion}
        onCancel={() => setDeleting(null)}
        origin={deleting?.origin ?? null}
        focusBack={() => listRef.current}
      />

      <Toast
        message={feedback?.message ?? ''}
        type={feedback?.type ?? 'success'}
        isVisible={feedback !== null}
        onClose={() => setFeedback(null)}
        duration={feedback?.type === 'error' ? 4000 : 2000}
      />
    </PageFrame>
  );
}

function Heading({ count, icon = false, children }: { count: number; icon?: boolean; children: ReactNode }) {
  return (
    <h2 className="flex min-w-0 flex-1 items-center gap-2 py-1.5 text-sm font-semibold text-slate-700 dark:text-slate-300">
      {icon && <FolderIcon size={16} aria-hidden className="shrink-0 text-slate-400 dark:text-slate-500" />}
      <span className="min-w-0 truncate">{children}</span>
      <span className="shrink-0 font-normal text-slate-500 dark:text-slate-400">· {count}</span>
    </h2>
  );
}

/** A folder's name, in the page: Enter saves, Esc leaves. */
function NameForm({ initial, onSave, onCancel }: { initial: string; onSave: (name: string) => Promise<void>; onCancel: () => void }) {
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const trimmed = name.trim();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!trimmed || busy) return;
    if (trimmed === initial) { onCancel(); return; }
    setBusy(true);
    await onSave(trimmed);
    setBusy(false);
  };
  return (
    <form className="flex flex-wrap items-center gap-2 py-2" onSubmit={(e) => void submit(e)}>
      <Input
        type="text"
        aria-label="Nome della cartella"
        placeholder="Nome della cartella"
        autoFocus
        maxLength={NAME_MAX}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onCancel(); } }}
        className="min-w-0 flex-1"
      />
      <Button type="submit" size="sm" disabled={!trimmed} loading={busy}>Salva</Button>
      <Button type="button" size="sm" variant="quiet" onClick={onCancel}>Annulla</Button>
    </form>
  );
}

/** One saved article, as a row of the Cronologia: the citation, its act, «⋯». */
function BookmarkRow({ bookmark, items, onOpen }: { bookmark: Bookmark; items: MenuItem[]; onOpen: () => void }) {
  const label = labelOf(bookmark);
  const look = 'flex min-h-[44px] min-w-0 flex-1 items-center gap-x-3 py-2 text-left md:min-h-10';
  const body = (
    <>
      <FileText aria-hidden size={14} className="shrink-0 text-slate-400 dark:text-slate-500" />
      <span className="min-w-0 flex-1 truncate font-serif text-[17px] text-slate-900 dark:text-slate-50">{label}</span>
      {isReadable(bookmark) && (
        <span className="max-w-[40%] shrink-0 truncate text-sm text-slate-500 dark:text-slate-400">{actHeading(bookmark.normaData)}</span>
      )}
    </>
  );
  return (
    <li className="flex items-center gap-2 border-t border-slate-200 transition-colors hover:bg-slate-100/60 dark:border-slate-800 dark:hover:bg-slate-900/60">
      {isReadable(bookmark) ? (
        // bare-button: a row of the list that is a whole entry, as the Cronologia's.
        <button type="button" onClick={onOpen} className={cn(look, 'focus-visible:outline-none')}>{body}</button>
      ) : (
        <div className={look}>{body}</div>
      )}
      <MenuButton label={`Altre azioni su ${label}`} title="Altre azioni" items={items} placement="auto" menuClassName="max-h-80 w-64" triggerClassName={MENU_TRIGGER}>
        <MoreHorizontal size={16} aria-hidden />
      </MenuButton>
    </li>
  );
}
