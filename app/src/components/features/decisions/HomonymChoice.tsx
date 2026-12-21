import type { DecisionAttributes, DecisionIdentity } from '../../../types/decisions';
import { decisionPath, formatDecisionHeading } from '../../../utils/decisionLinks';
import { howManyWord, splitHomonyms } from './homonyms';

/**
 * More decisions with the same estremi (rifinitura 2, «Più decisioni con gli stessi estremi»): a frontispiece that
 * says the shared parts once and why it asks, then one line each, lettered, with what differs in EB Garamond and its
 * ECLI under it. Not an error: a question, so no alert. The first is the one Enter opens.
 */
export function HomonymChoice({ title, candidates, onChoose }: {
  /** What was asked, as the window names it. */
  title: string;
  candidates: ReadonlyArray<{ identita: DecisionIdentity; attributi: DecisionAttributes }>;
  onChoose: (identity: DecisionIdentity) => void;
}) {
  const single = candidates.length === 1;
  const { common, differing, ecli } = splitHomonyms(candidates.map((c) => formatDecisionHeading(c.identita, c.attributi)));
  return (
    <section aria-label="Decisioni con questi estremi">
      <header className="mb-[18px]">
        {common.length > 0 && !single && (
          <p className="font-sans text-[11px]/4 font-semibold uppercase tracking-[0.08em] text-ink-500 dark:text-ink-400">{common.slice(0, 2).join(' · ')}</p>
        )}
        <h3 className="mb-[0.5em] text-balance font-serif text-[27px]/[1.16] font-medium tracking-[-0.012em] text-ink-900 sm:text-[34px]/[1.14] dark:text-ink-50">{title}</h3>
        <p className="-mt-2 font-sans text-[13.5px]/5 text-ink-600 dark:text-ink-400">
          {/* One candidate (the core's D2: no judgment with this number that year, another kind of decision has it):
              not the same estremi, so it is said as what there is. */}
          {candidates.length === 1
            ? 'Con questo numero e quest’anno c’è solo questa decisione: controlla che sia quella citata.'
            : `${howManyWord(candidates.length)} decisioni hanno questi estremi. Scegli quella citata.`}
        </p>
      </header>
      <ul className="border-t border-ink-300 dark:border-ink-700">
        {candidates.map((c, i) => (
          <li key={decisionPath(c.identita)} className="border-b border-ink-200 dark:border-ink-800">
            <a
              href={decisionPath(c.identita)}
              onClick={(e) => {
                if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                onChoose(c.identita);
              }}
              className="group grid min-h-11 grid-cols-[2rem_minmax(0,1fr)_auto] items-baseline gap-x-3 py-3.5 pr-3 transition-colors duration-(--dur-press) hover:bg-ink-200/60 dark:hover:bg-ink-800/60"
            >
              <span aria-hidden className="text-right font-sans text-xs font-semibold text-ink-500 dark:text-ink-400">{String.fromCharCode(65 + i)}</span>
              <span className="min-w-0">
                <span className="font-serif text-xl/6 font-medium text-ink-900 group-hover:underline group-hover:decoration-ink-300 group-hover:underline-offset-[3px] dark:text-ink-50">
                  {(single ? formatDecisionHeading(c.identita, c.attributi).split(' · ').filter((part) => !part.startsWith('ECLI')).slice(1).join(' · ') : differing[i].join(' · ')) || formatDecisionHeading(c.identita, c.attributi)}
                </span>
                {ecli[i] && <span className="mt-0.5 block font-mono text-xs tracking-[0.01em] text-ink-500 dark:text-ink-400">{ecli[i]}</span>}
              </span>
              <span className="whitespace-nowrap font-sans text-[12.5px] font-medium text-ink-600 group-hover:text-ink-900 dark:text-ink-400 dark:group-hover:text-ink-50">Apri</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
