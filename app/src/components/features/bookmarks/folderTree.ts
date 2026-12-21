import type { Folder } from '../../../types/api';

/** A folder where it stands: how deep, and its whole address («Contratti / Locazione»). */
export interface PlacedFolder {
  folder: Folder;
  depth: number;
  path: string;
}

const byName = (a: Folder, b: Folder) => a.name.localeCompare(b.name, 'it', { numeric: true });

/** The folders in reading order, each followed by its own, by name: read from the top, so a loop is never walked. */
export function placeFolders(folders: Folder[]): PlacedFolder[] {
  const known = new Set(folders.map((f) => f.id));
  const under = (parentId: string | null) =>
    folders.filter((f) => (f.parentId && known.has(f.parentId) ? f.parentId : null) === parentId).sort(byName);
  const walk = (parentId: string | null, depth: number, above: string): PlacedFolder[] =>
    under(parentId).flatMap((folder) => {
      const path = above ? `${above} / ${folder.name}` : folder.name;
      return [{ folder, depth, path }, ...walk(folder.id, depth + 1, path)];
    });
  return walk(null, 0, '');
}

/** The folders inside one, at any depth: those that go with it. */
export function foldersInside(placed: PlacedFolder[], id: string): PlacedFolder[] {
  const at = placed.findIndex((p) => p.folder.id === id);
  if (at < 0) return [];
  const after = placed.slice(at + 1);
  const end = after.findIndex((p) => p.depth <= placed[at].depth);
  return end < 0 ? after : after.slice(0, end);
}

/** What deleting a folder takes away and what it leaves, in words: the confirmation's. */
export function folderDeletionMessage(inside: PlacedFolder[], bookmarks: number): string {
  const names = inside.map((p) => `«${p.folder.name}»`);
  const folders = names.length === 0 ? ''
    : names.length === 1 ? `Sparisce anche la sottocartella ${names[0]}. `
      : `Spariscono anche le ${names.length} sottocartelle: ${names.join(', ')}. `;
  const kept = bookmarks === 0
    ? `${names.length === 0 ? 'La cartella è vuota' : 'Non contengono segnalibri'}: nessun segnalibro va perso.`
    : bookmarks === 1 ? 'Il segnalibro che contiene resta, senza cartella.'
      : `I ${bookmarks} segnalibri che contiene restano, senza cartella.`;
  return folders + (names.length > 0 && bookmarks > 0 ? kept.replace('contiene', 'contengono') : kept);
}
