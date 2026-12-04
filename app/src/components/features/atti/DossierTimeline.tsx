import { useMemo, useState, type FormEvent } from 'react';
import type { DossierItem } from '../../../types';
import { workService } from '../../../services/workService';
import type { DiaryKind } from '../../../types/work';
import { formatDateItalianLong } from '../../../utils/dateUtils';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Select } from '../../ui/Select';
import { Textarea } from '../../ui/Textarea';
import { buildChronology, type ChronologyEntry } from '../dossier/chronology';
import { ROW, ROW_LINE, ROW_TITLE, SECTION_COUNT, SECTION_HEADING } from '../dossier/dossierStyles';
import { ReadError, ReadSkeleton, WriteError } from '../work/WorkRegisterParts';
import { useWorkRead, useWorkWrite } from '../work/WorkRegisterRead';

const DIARY_KIND: Record<DiaryKind, string> = { note: 'Nota', outcome: 'Esito', rule_validation: 'Regola validata' };
const FACT_KIND = { nota: 'Nota', sentenza: 'Sentenza' } as const;

type Row =
  | { type: 'diary'; key: string; date: string; kind: DiaryKind; author: string | null; text: string }
  | { type: 'fact'; key: string; date: string; entry: ChronologyEntry };

interface Props {
  items: DossierItem[];
  /** The Work practice's code, where there is one: its diary joins the line and can be written to. */
  practiceCode: string | null;
  /** The dossier's dated facts (notes that start with a date, decisions by their filing): a pratica di lavoro only. */
  showFacts: boolean;
  /** Shows the fact in «Fonti». */
  onOpenFact: (entry: ChronologyEntry) => void;
  headingClass: string;
}

/**
 * «Linea del tempo» of the «Atti» tab: what the old «Diario» and «Cronologia» tabs held, in one list by date. The practice's
 * diary (notes and outcomes, Work) and the dossier's dated facts, under the year they belong to; a fact opens in «Fonti».
 */
export function DossierTimeline({ items, practiceCode, showFacts, onOpenFact, headingClass }: Props) {
  const [newestFirst, setNewestFirst] = useState(true);
  const diary = useWorkRead(() => (practiceCode ? workService.diary(practiceCode) : Promise.resolve([])), practiceCode ?? '');
  const facts = useMemo(() => (showFacts ? buildChronology(items, false) : { years: [], undatedNotes: 0 }), [items, showFacts]);

  const years = useMemo(() => {
    const rows: Row[] = [
      ...facts.years.flatMap((y) => y.entries).map((entry): Row => ({ type: 'fact', key: `fact-${entry.id}`, date: entry.date, entry })),
      ...(diary.data ?? []).map((e): Row => ({ type: 'diary', key: `diary-${e.id}`, date: e.date, kind: e.kind, author: e.author, text: e.text })),
    ];
    // Same day: the order it was read in (facts, then the diary), whichever way the list runs.
    const sorted = rows.map((row, index) => ({ row, index })).sort((a, b) => a.row.date.localeCompare(b.row.date) || a.index - b.index).map((x) => x.row);
    if (newestFirst) sorted.reverse();
    const byYear: { year: string; rows: Row[] }[] = [];
    for (const row of sorted) {
      const year = row.date.slice(0, 4);
      const last = byYear[byYear.length - 1];
      if (last && last.year === year) last.rows.push(row);
      else byYear.push({ year, rows: [row] });
    }
    return byYear;
  }, [facts, diary.data, newestFirst]);

  const undatedNotes = facts.undatedNotes;
  const waiting = diary.loading && !diary.failed && practiceCode !== null;
  const empty = years.length === 0;

  return (
    <section aria-labelledby="atti-timeline" className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="atti-timeline" className={headingClass}>Linea del tempo</h3>
        {!empty && (
          // It says the order a press gives.
          <Button variant="secondary" size="sm" onClick={() => setNewestFirst((v) => !v)}>
            {newestFirst ? 'Dal più vecchio' : 'Dal più recente'}
          </Button>
        )}
      </div>
      {practiceCode && <DiaryComposer practice={practiceCode} />}
      {diary.failed && <ReadError what="il diario" onRetry={diary.retry} />}
      {waiting && <ReadSkeleton rows={2} />}
      {!waiting && empty && (
        <p className={cn(ROW_TITLE)}>
          {showFacts
            ? 'Le note che iniziano con una data, come 12/03/2025, le sentenze con la data di deposito e, dove c’è il Work, le voci del diario compaiono qui.'
            : 'Non c’è ancora nulla con una data.'}
        </p>
      )}
      {showFacts && undatedNotes > 0 && (
        <p className={ROW_LINE}>
          {undatedNotes === 1 ? '1 nota senza data non compare' : `${undatedNotes} note senza data non compaiono`}: una nota entra nella linea del tempo se inizia con la data, come 12/03/2025.
        </p>
      )}
      {!empty && (
        <Card className="px-3 pb-1 pt-3 md:px-4">
          {years.map(({ year, rows }, i) => (
            <div key={year} className={cn(i > 0 && 'mt-4')}>
              <h4 id={`timeline-${year}`} className={SECTION_HEADING}>
                {year} <span className={SECTION_COUNT}>({rows.length})</span>
              </h4>
              <ol aria-labelledby={`timeline-${year}`} className="mt-1">
                {rows.map((row) =>
                  row.type === 'fact' ? (
                    <li key={row.key} className={cn(ROW, 'py-1')}>
                      <Button
                        variant="quiet"
                        aria-label={`${formatDateItalianLong(row.entry.date)}, ${FACT_KIND[row.entry.source]}: ${row.entry.text || 'Nota senza testo dopo la data'} — apri nella pratica`}
                        className="-mx-2 h-auto w-[calc(100%+1rem)] flex-col items-start justify-start gap-0 px-2 py-1.5 text-left font-normal"
                        onClick={() => onOpenFact(row.entry)}
                      >
                        <span className={cn(ROW_LINE, 'font-medium')}>
                          <time dateTime={row.entry.date}>{formatDateItalianLong(row.entry.date)}</time> · {FACT_KIND[row.entry.source]}
                        </span>
                        <span className={cn(ROW_TITLE, 'mt-0.5 line-clamp-2 break-words')}>{row.entry.text || 'Nota senza testo dopo la data'}</span>
                      </Button>
                    </li>
                  ) : (
                    <li key={row.key} className={cn(ROW, 'py-2')}>
                      <p className={cn(ROW_LINE, 'font-medium')}>
                        <time dateTime={row.date}>{formatDateItalianLong(row.date)}</time> · Diario · {DIARY_KIND[row.kind]}
                        {row.author ? ` · ${row.author}` : ''}
                      </p>
                      <p className={cn(ROW_TITLE, 'mt-0.5 whitespace-pre-wrap break-words')}>{row.text}</p>
                    </li>
                  ),
                )}
              </ol>
            </div>
          ))}
        </Card>
      )}
    </section>
  );
}

/** A note or an outcome for the practice's diary, dated on the server's day. */
function DiaryComposer({ practice }: { practice: string }) {
  const [text, setText] = useState('');
  const [kind, setKind] = useState<'note' | 'outcome'>('note');
  const { busy, error, run } = useWorkWrite();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await run(() => workService.createDiaryEntry({ practice, text: text.trim(), kind }), 'Non riesco ad aggiungere la voce. Riprova.')) setText('');
  };
  return (
    <form onSubmit={submit} className="grid gap-2" aria-label="Nuova voce del diario">
      <Textarea aria-label="Testo della voce" rows={2} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex flex-wrap items-end gap-2">
        {/* `Select` fills its box: the box is what is 10 rem wide, so the button sits beside it. */}
        <div className="w-40">
          <Select size="lg" aria-label="Tipo di voce" value={kind} onChange={(e) => setKind(e.target.value as 'note' | 'outcome')}>
            <option value="note">Nota</option>
            <option value="outcome">Esito</option>
          </Select>
        </div>
        <Button size="lg" type="submit" loading={busy} disabled={text.trim() === ''}>Aggiungi al diario</Button>
      </div>
      <WriteError message={error} />
    </form>
  );
}
