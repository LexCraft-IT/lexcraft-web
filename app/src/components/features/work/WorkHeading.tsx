/** A Work view's heading and, until its agent fills it, a placeholder line. Real heading (`h2`, under the page's `h1`). */
export function WorkHeading({ title, line = 'In preparazione.' }: { title: string; line?: string }) {
  return (
    <section aria-labelledby="work-view-heading" className="grid gap-2">
      <h2 id="work-view-heading" tabIndex={-1} data-focus-fallback className="font-serif text-xl font-medium text-ink-900 dark:text-ink-50">{title}</h2>
      <p className="text-sm text-slate-600 dark:text-slate-400">{line}</p>
    </section>
  );
}
