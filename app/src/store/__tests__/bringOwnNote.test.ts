import { beforeEach, describe, expect, it, vi } from 'vitest';
import { annotationService } from '../../services/annotationService';
import { appStore } from '../useAppStore';

const wire = 'codice-civile--2043::art::2043';
const row = { id: 'n1', normaKey: wire, content: 'scritta altrove', createdAt: '2026-12-25T09:00:00.000Z' };
const unsaved = { id: 'temp', normaKey: 'codice-civile--2043', articleId: '2043', text: 'non ancora salvata', createdAt: '' };

describe('bringOwnNote', () => {
  const read = vi.spyOn(annotationService, 'getByNormaKey');
  beforeEach(() => {
    read.mockReset().mockResolvedValue([row] as never);
    appStore.setState({ annotations: [unsaved], loadedAnnotationKeys: { 'codice-civile--2043::2043': true } });
  });

  it('adds a note written elsewhere after the article was read, and keeps one not saved yet', async () => {
    await appStore.getState().bringOwnNote('note', wire, 'n1');
    expect(appStore.getState().annotations.map((a) => a.id)).toEqual(['temp', 'n1']);
    await appStore.getState().bringOwnNote('note', wire, 'n1');
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('asks nothing for an article not read yet: its reader reads them all', async () => {
    appStore.setState({ loadedAnnotationKeys: {} });
    await appStore.getState().bringOwnNote('note', wire, 'n1');
    expect(read).not.toHaveBeenCalled();
  });
});
