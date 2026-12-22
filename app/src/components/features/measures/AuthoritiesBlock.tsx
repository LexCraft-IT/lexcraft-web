/**
 * «Prassi e autorità» on the Scrivania, beside «Rassegne del Massimario»: the way to the page that searches the
 * independent authorities' measures. A door, not a search: the sites are read when the user asks on the page itself.
 */
import { Link } from 'react-router-dom';
import { buttonClassName } from '../../ui/buttonStyles';

export function AuthoritiesBlock() {
  return (
    <section className="mt-14 max-md:mt-10" aria-labelledby="scrivania-autorita">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id="scrivania-autorita" className="font-serif text-2xl font-medium text-slate-900 max-md:text-xl dark:text-slate-50">Prassi e autorità</h2>
        <Link to="/provvedimenti" className={buttonClassName('link')}>Apri</Link>
      </div>
      <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
        I provvedimenti del Garante privacy e della Consob: cercali per parole, tipo e data, o scrivi la citazione nella barra di ricerca.
      </p>
    </section>
  );
}
