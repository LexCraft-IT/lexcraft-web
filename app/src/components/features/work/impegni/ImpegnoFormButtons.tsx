import { Button } from '../../../ui/Button';

/** The buttons of «Nuovo impegno», the same place and order for the four kinds: «Annulla», then «Aggiungi», on the right. */
export function ImpegnoFormButtons({ busy, onCancel }: { busy: boolean; onCancel: () => void }) {
  return (
    <div className="flex w-full justify-end gap-2">
      <Button type="button" variant="secondary" disabled={busy} onClick={onCancel}>Annulla</Button>
      <Button type="submit" disabled={busy}>{busy ? 'Salvo…' : 'Aggiungi'}</Button>
    </div>
  );
}
