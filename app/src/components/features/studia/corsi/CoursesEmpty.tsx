import { Link } from 'react-router-dom';
import { cn } from '../../../../lib/utils';
import { buttonClassName } from '../../../ui/buttonStyles';
import { BLOCK_HEADING, TILE } from '../progress/tokens';
import { CoursesConnection } from './CoursesConnection';
import { NEW_COURSE_PATH } from './corsiLabels';

/**
 * «Percorsi» with no course (courses spec §6.3): what a course is, how the assistant creates one from the user's
 * material, and the way to the guided request (`NewCoursePage`) and to «Collega la tua IA». No file is uploaded to
 * LexCraft, and the page says so.
 */
export function CoursesEmpty() {
  return (
    <section aria-labelledby="corsi-vuoto" className={cn(TILE, 'grid grid-cols-1 gap-4 p-5 md:p-6')}>
      <h2 id="corsi-vuoto" className={BLOCK_HEADING}>
        Non hai ancora percorsi
      </h2>
      <div className="grid max-w-measure grid-cols-1 gap-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <p>
          Un percorso è un corso costruito dal tuo materiale: appunti, dispense, ricerche. Lezioni in ordine, un modulo al
          giorno, domande di verifica, schede da ripassare e un esame finale, con le competenze che promette e il momento in
          cui le hai acquisite.
        </p>
        <p>
          Lo crea il tuo assistente AI collegato a LexCraft: dai a lui i file e digli l’obiettivo. Ti propone un programma, tu
          lo correggi e lo confermi, e lui scrive qui il percorso e la sua pratica di studio.
        </p>
        <p>
          In LexCraft non si carica nessun file: i materiali li legge il fornitore del tuo assistente, alle sue condizioni.
          LexCraft conserva solo ciò che l’assistente scrive nel percorso, visibile solo a te.
        </p>
      </div>
      <Link to={NEW_COURSE_PATH} className={cn(buttonClassName('primary', 'lg'), 'justify-self-start')}>
        Prepara la richiesta
      </Link>
      <CoursesConnection />
    </section>
  );
}
