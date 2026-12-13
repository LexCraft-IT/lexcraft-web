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
import { foundHeading } from '../../../utils/measureDisplay';
import { MeasureView } from './MeasureView';
import { useMeasureAnswer } from './useMeasureAnswer';

const BACK = (
  <Link to="/provvedimenti" className={buttonClassName('link')}>Prassi e autorità</Link>
);

function Reading({ reference }: { reference: MeasureReference }) {
  const { answer, retry } = useMeasureAnswer(reference);
  // The citation once the measure is found; the frame's name until then.
  const title = answer?.esito === 'trovata' ? foundHeading(answer) : 'Provvedimento';
  return (
    <PageFrame title={title} width="reading" line={BACK}>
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
