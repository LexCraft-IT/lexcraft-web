/** A Work view's heading: a real `h2` under the page's `h1`; `same` (the `h1` already says it) keeps it for screen readers and focus only. */
export function WorkHeading({ title, same = false }: { title: string; same?: boolean }) {
  return (
    <h2 id="work-view-heading" tabIndex={-1} data-focus-fallback className={same ? 'sr-only' : 'font-serif text-xl font-medium text-ink-900 dark:text-ink-50'}>{title}</h2>
  );
}
