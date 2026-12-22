/**
 * «Informativa privacy» (`/privacy`, T196): the notice of art. 13 GDPR, public — read without signing in, from the
 * sign-in page's foot, the sign-up form, the user menu and the settings — and drawn from `content/privacy` alone,
 * every character of the approved text. Every section is an anchor (`/privacy#sezione-6`, the cookies). The frame is
 * the credits' (`CreditsPage`): the logo back to the app, the title, the text at a reading measure. A table is a table
 * from 768 px and a list of cards below, so a 390 px phone reads it without scrolling sideways: the first column
 * titles each card, the others are its labelled lines.
 */
import { Fragment, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LexCraftLogo } from '../components/ui/LexCraftLogo';
import { FOCUS_RING } from '../constants/interactions';
import { cn } from '../lib/utils';
import { PageFrame } from '../components/layout/PageFrame';
import { PAGE_FRAME } from '../components/layout/frame';
import { NOTICE_BLOCKS, noticeTitle, noticeVersion, parseInline, type Block } from '../content/privacy/privacyNotice';

function Text({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((part, index) =>
        part.kind === 'bold' ? (
          <strong key={index} className="font-semibold text-slate-900 dark:text-slate-50">
            {part.text}
          </strong>
        ) : part.kind === 'code' ? (
          <code key={index} className="rounded bg-slate-100 px-1 font-mono text-[0.9em] dark:bg-slate-800">
            {part.text}
          </code>
        ) : (
          <Fragment key={index}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}

function NoticeTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <>
      {/* `overflow-wrap: anywhere`, the article's, lets a table count any letter as a place to break: its columns shrank to a
          letter or two and cut «Account» in half (Guglielmo on 1.83.1). In a table a word breaks only when it is longer
          than the whole column (`break-word`), and the first column is as wide as its longest word. */}
      <table className="mt-4 hidden w-full border-collapse text-left text-[15px] leading-relaxed [overflow-wrap:break-word] md:table">
        <thead>
          <tr>
            {head.map((cell) => (
              <th key={cell} scope="col" className="border-b border-slate-300 px-3 py-2 align-bottom text-sm font-medium text-slate-600 first:w-px first:pl-0 last:pr-0 dark:border-slate-700 dark:text-slate-400">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className="border-b border-slate-200 dark:border-slate-800">
              {row.map((cell, c) => (
                <td key={c} className="px-3 py-2 align-top text-slate-800 first:pl-0 last:pr-0 dark:text-slate-200">
                  <Text text={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="mt-4 space-y-3 md:hidden">
        {rows.map((row, r) => (
          <li key={r} className="rounded-xl border border-slate-200 bg-card p-4 [overflow-wrap:break-word] dark:border-slate-800 dark:bg-slate-900">
            {/* The first column names the card; the others are its labelled lines. */}
            <h3 data-card-title="" className="font-medium text-slate-900 dark:text-slate-50">
              <Text text={row[0]} />
            </h3>
            <dl className="mt-2 space-y-2 text-[15px] leading-relaxed">
              {row.slice(1).map((cell, i) => (
                <div key={i + 1}>
                  <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">{head[i + 1]}</dt>
                  <dd className="text-slate-800 dark:text-slate-200">
                    <Text text={cell} />
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

function NoticeBlock({ block }: { block: Block }) {
  switch (block.kind) {
    case 'section':
      return (
        <h2 id={block.id} tabIndex={-1} className="mt-10 scroll-mt-6 font-sans text-2xl font-medium text-slate-900 dark:text-slate-50">
          {block.text}
        </h2>
      );
    case 'paragraph':
      return (
        <p className="mt-4 text-slate-800 dark:text-slate-200">
          <Text text={block.text} />
        </p>
      );
    case 'list':
      return (
        <ul className="mt-4 list-disc space-y-2 pl-6 text-slate-800 marker:text-slate-400 dark:text-slate-200">
          {block.items.map((item, index) => (
            <li key={index}>
              <Text text={item} />
            </li>
          ))}
        </ul>
      );
    case 'table':
      return <NoticeTable head={block.head} rows={block.rows} />;
  }
}

export function PrivacyPage() {
  const { hash, key } = useLocation();

  // The router renders after the browser looked for the fragment: the section is reached here, focus follows.
  useEffect(() => {
    if (!hash) return;
    let id: string;
    try {
      id = decodeURIComponent(hash.slice(1));
    } catch {
      return;
    }
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ block: 'start' });
    target.focus({ preventScroll: true });
  }, [hash, key]);

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950">
      <div className={cn(PAGE_FRAME, 'max-w-frame pt-4 pb-16 md:pt-8')}>
        <header>
          <Link to="/" className={cn('-ml-2 inline-flex min-h-[44px] items-center gap-2 rounded-md px-2 text-slate-700 dark:text-slate-300', FOCUS_RING)}>
            <LexCraftLogo className="block h-auto w-[140px]" />
          </Link>
        </header>

        <main className="mt-8">
          <PageFrame title={noticeTitle()}>
            <article className="max-w-measure font-serif text-[17px] leading-relaxed [overflow-wrap:anywhere]">
              <p className="text-sm text-slate-600 dark:text-slate-400">{noticeVersion()}</p>
              {NOTICE_BLOCKS.map((block, index) => (
                <NoticeBlock key={index} block={block} />
              ))}
            </article>
          </PageFrame>
        </main>
      </div>
    </div>
  );
}
