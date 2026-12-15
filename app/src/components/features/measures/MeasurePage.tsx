/**
 * A measure of an authority, read at `/provvedimenti/…` (design 2026-12-12 §3, §6): the address names a measure (its
 * day, or only its year, or what opens a document with no number) and the route resolves it at the source. The text is
 * shown as the source wrote it, in plain paragraphs: a measure takes no marks yet, so nothing here is anchored to it.
 */
import { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PageFrame } from '../../layout/PageFrame';
import { buttonClassName } from '../../ui/buttonStyles';
import { parseMeasurePath } from '../../../utils/measureLabels';
import type { MeasureReference } from '../../../types/measures';
import { measureFront } from '../../../utils/measureDisplay';
import { MeasureView } from './MeasureView';
import { useMeasureAnswer } from './useMeasureAnswer';

const BACK = (
  <Link to="/provvedimenti" className={buttonClassName('link')}>Prassi e autorità</Link>
);

function Reading({ reference }: { reference: MeasureReference }) {
  const { answer, retry } = useMeasureAnswer(reference);
  // Found, the measure opens on a frontispiece (R6): the authority small over its own name, its day and its web
  // document under it, beside the way back. The whole citation is «Copia citazione»'s. Until then, the frame's name.
  const front = answer?.esito === 'trovata' ? measureFront(answer) : null;
  const title = front ? (
    <>
      <span data-measure-authority className="mb-1 block font-sans text-xs font-semibold uppercase not-italic tracking-wide text-slate-500 md:text-xs md:tracking-wide dark:text-slate-400">{front.over}</span>
      {/* a space between the two, for what reads the title as text (the bar's «… › Provvedimento › …») */}{' '}
      {front.title}
    </>
  ) : 'Provvedimento';
  const line = front && front.after.length > 0 ? (
    <span className="flex flex-wrap items-center gap-x-3">
      <span data-measure-state className="text-sm text-slate-600 dark:text-slate-400">{front.after.join(' · ')}</span>
      {BACK}
    </span>
  ) : BACK;
  return (
    <PageFrame title={title} width="reading" line={line}>
      <MeasureView answer={answer} reference={reference} onRetry={retry} />
    </PageFrame>
  );
}

export function MeasurePage() {
  const { pathname } = useLocation();
  const reference = useMemo(() => parseMeasurePath(pathname), [pathname]);
  if (!reference) {
    return (
      <PageFrame title="Provvedimento" width="reading" line={BACK}>
        <p role="alert" className="text-slate-700 dark:text-slate-300">
          L’indirizzo non indica un provvedimento leggibile. Cerca nella pagina «Prassi e autorità» o scrivi la citazione nella barra di ricerca, per esempio «Garante privacy, provv. n. 112/2023».
        </p>
      </PageFrame>
    );
  }
  // Drawn again for another address: the answer of the earlier one never stays on screen.
  return <Reading key={pathname} reference={reference} />;
}
