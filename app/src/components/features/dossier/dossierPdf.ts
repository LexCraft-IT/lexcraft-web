import type { jsPDF } from 'jspdf';
import { loadJsPdf } from '../../../utils/loadJsPdf';
import type { Annotation, DossierItem, Highlight } from '../../../types';
import type { FoundDecision } from '../../../types/decisions';
import { resolveAnchors } from '../../../utils/articleAnnotations';
import { fetchArticleForNorma } from '../../../utils/articleFetchCache';
import { getRubricText, parseArticleStructure } from '../../../utils/articleStructure';
import { todayInRome } from '../../../utils/dateUtils';
import { fetchDecisionCached } from '../../../utils/decisionFetchCache';
import { identityOf } from '../../../utils/decisionLinks';
import { isAnchoredNote } from '../../../utils/decisionRender';
import { describeVersion, historicalItemLabel } from '../../../utils/versionDisplay';
import { articleLabel, countsLine, layoutDossier } from './dossierLayout';
import { decisionCitationOf } from './dossierUtils';
import {
  BODY as DECISION_BODY, LEADING as DECISION_LEADING,
  decisionPdfModel, decisionTextBetween, drawDecisionBlocks, drawDecisionHead, drawDecisionTail, drawMarkedText,
  type DecisionPdfModel, type TextStyle,
} from '../decisions/decisionPdf';
import { PDF_MARGIN, createPdfWriter, type PdfWriter } from '../../../utils/pdfWriter';
import { claudeMarkSentence } from '../../ui/claudeMarkSentence';
import { notePlainText } from './noteMarkdown';
import { EXCERPT_GAP, articleTextBetween, excerptParts, markLines, markedArticle, type ExcerptPart, type MarkedArticle } from './pdfExcerpts';

/**
 * The dossier's PDF as the page is (spec §9): the notes, then each act named
 * once with its articles beneath it. Each article carries the text the reader
 * shows, fetched through the session cache — a stored `article_text` is never
 * used, because items added through MCP or «Importa da norma» have none.
 *
 * Two things were added on 13 Oct 2026 (spec 2026-10-13-dossier-pdf-decisions-design.md): the
 * selected decisions as «Giurisprudenza» after the acts, and «solo le parti evidenziate e annotate»,
 * which prints for each article and decision the passages the reader marked (`pdfExcerpts.ts`). The full
 * text carries the reader's highlights and notes too, an article's as a decision's (25 Dec 2026).
 */

/** The reader's marks the PDF cannot place in the text it prints, listed after it: never left out in silence. */
export interface PdfAside {
  label: string;
  lines: string[];
}

const aside = (label: string, lines: string[]): { aside?: PdfAside } => (lines.length > 0 ? { aside: { label, lines } } : {});

export interface PdfArticle {
  label: string;
  /** The notes about this article, each with who wrote it when an application did. */
  notes: string[];
  rubrica: string | null;
  versionLabel: string | null;
  /** What the source says of this text's time, as the reader says it: «In vigore dal 1° gennaio 2005». */
  status?: string;
  text: string;
  missing: 'none' | 'blocked' | 'unavailable';
  /** The full text with the reader's highlights and notes, when it has some. */
  marked?: Pick<MarkedArticle, 'marks' | 'notes'>;
  aside?: PdfAside;
  /** «Solo le parti»: the marked passages, printed in place of `text` (empty: nothing is marked). */
  excerpt?: ExcerptPart[];
  /** The reader's marks could not be read, so nothing can be said of them; the full text is printed without. */
  marksUnavailable?: boolean;
}

/** A decision of the «Giurisprudenza» section. */
export interface PdfDecision {
  /** The dossier's citation of it, which heads it when its text cannot be read. */
  citation: string;
  /** The decision as its own PDF lays it out; null when it could not be read. */
  model: DecisionPdfModel | null;
  /** «Solo le parti»: the marked passages in place of the text (empty: nothing is marked); null in the full text, or when the decision has no text. */
  excerpt: ExcerptPart[] | null;
  /** The reader's marks could not be read: the text is printed without them, and the PDF says so. */
  marksUnavailable?: boolean;
  aside?: PdfAside;
}

export type PdfBlock =
  | { kind: 'notes'; notes: string[] }
  | { kind: 'act'; heading: string; title: string | null; articles: PdfArticle[] }
  | { kind: 'decisions'; heading: string; decisions: PdfDecision[] };

export interface LoadedText {
  text: string | null;
  blockedReason?: string;
  rubrica?: string | null;
  /** The status chip's words (`describeVersion`). */
  status?: string;
  /** A past text takes no marks (gotcha 32): in «solo le parti» it has no passage. */
  readOnly?: boolean;
}

/** A decision read for the PDF: the found answer, or null when it could not be read. */
export type LoadedDecision = FoundDecision | null;

/** The reader's highlights and notes of one text. */
export interface PdfMarks {
  highlights: Highlight[];
  notes: Annotation[];
  /** They could not be read (the server refused or failed): never «nothing marked». */
  unavailable?: boolean;
}

export const PDF_TEXT_UNAVAILABLE = 'Testo non disponibile al momento';
export const PDF_NO_MARKS = 'Nessuna parte evidenziata o annotata';
export const PDF_MARKS_UNAVAILABLE = 'Evidenziazioni e note non disponibili al momento';
export const PDF_MARKS_LOST = 'Non ritrovate nel testo attuale';
export const PDF_MARKS_ASIDE = 'Le tue evidenziazioni e note';
export const PDF_MARKS_ON_CURRENT = 'Le tue evidenziazioni e note, prese sul testo attuale';
export const PDF_DECISIONS_HEADING = 'Giurisprudenza';

// A note as the PDF prints it: its text, then who wrote it when an application did. An application's Markdown is printed
// without its marks (D4): the writer sets one face per line, so bold inside a line is not drawn.
function noteLine(note: DossierItem): string {
  return note.createdBy ? `${notePlainText(String(note.data))} (${claudeMarkSentence(note.createdBy)})` : String(note.data);
}

/** Every article's text, as many at a time as the cache allows; a failure is logged and kept as a gap. */
export async function loadDossierTexts(
  items: DossierItem[],
  onProgress: (done: number, total: number) => void,
): Promise<Map<string, LoadedText>> {
  const norms = items.filter((i): i is Extract<DossierItem, { type: 'norma' }> => i.type === 'norma');
  const texts = new Map<string, LoadedText>();
  let done = 0;
  onProgress(0, norms.length);
  await Promise.all(norms.map(async (item) => {
    try {
      const article = await fetchArticleForNorma(item.data);
      // A text that may not be exported (gotcha 32) says why instead.
      const display = describeVersion(article.validity, item.data);
      const raw = article.article_text || '';
      texts.set(item.id, display.canCopyOrSave
        ? { text: raw, rubrica: raw ? getRubricText(raw, parseArticleStructure(raw)) : null, readOnly: display.readOnly, ...(display.chip ? { status: display.chip.label } : {}) }
        : { text: null, blockedReason: display.copyBlockedReason });
    } catch (err) {
      console.error('PDF: article text unavailable for', item.data.urn ?? item.id, err);
      texts.set(item.id, { text: null });
    } finally {
      done += 1;
      onProgress(done, norms.length);
    }
  }));
  return texts;
}

/** The PDF's line of counts: the page's, with only the decisions chosen for it — the others are not printed. */
export function pdfCountsLine(items: DossierItem[], decisionIds: ReadonlySet<string>): string {
  return countsLine(items.filter((item) => item.type !== 'sentenza' || decisionIds.has(item.id)));
}

const DECISION_FETCHES_AT_ONCE = 3;

/**
 * The chosen decisions' texts, through the session cache the reader uses, a few at a time. A failure
 * (or an answer that is not a found decision) is kept as null: the PDF says the text is unavailable.
 */
export async function loadDossierDecisions(
  items: DossierItem[],
  ids: ReadonlySet<string>,
  onProgress: (done: number, total: number) => void,
): Promise<Map<string, LoadedDecision>> {
  const chosen = items.filter((i): i is Extract<DossierItem, { type: 'sentenza' }> => i.type === 'sentenza' && ids.has(i.id));
  const loaded = new Map<string, LoadedDecision>();
  let done = 0;
  let next = 0;
  onProgress(0, chosen.length);
  const worker = async () => {
    while (next < chosen.length) {
      const item = chosen[next++];
      try {
        const answer = await fetchDecisionCached(identityOf(item.data));
        loaded.set(item.id, answer.esito === 'trovata' ? answer : null);
      } catch (err) {
        console.error('PDF: decision unavailable for', decisionCitationOf(item.data), err);
        loaded.set(item.id, null);
      }
      done += 1;
      onProgress(done, chosen.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(DECISION_FETCHES_AT_ONCE, chosen.length) }, worker));
  return loaded;
}

export interface PdfBuildOptions {
  /** «Solo le parti evidenziate e annotate»: the marked passages in place of the texts. */
  excerpts?: boolean;
  /** The reader's marks by item id: the articles' and the decisions'. */
  marks?: Map<string, PdfMarks>;
  /** The decisions to print, by item id (the dossier's order is kept); none when absent. */
  decisions?: Map<string, LoadedDecision>;
  /** ISO day written in each decision's source line («Fonte: … · consultata il …»); today in Rome by default. */
  consultedOn?: string;
}

/** An article's text and its passages: the face, the size and the line. */
const ARTICLE_TEXT: TextStyle = { font: 'helvetica', size: 9, leading: 12 };
const NO_MARKS: PdfMarks = { highlights: [], notes: [] };

/** An article's marked passages: anchors over `article_text` without its `\n`, the passages cut from the stored text. */
function articleExcerpt(raw: string, marks: PdfMarks): ExcerptPart[] {
  const { length, textBetween } = articleTextBetween(raw);
  // `resolveAnchors` itself passes over a note with no offset or no quoted text.
  const anchors = resolveAnchors(raw.replace(/\n/g, ''), marks.highlights, marks.notes);
  return excerptParts(length, anchors, textBetween);
}

function pdfDecision(item: Extract<DossierItem, { type: 'sentenza' }>, answer: LoadedDecision, options: PdfBuildOptions): PdfDecision {
  const citation = decisionCitationOf(item.data);
  const marks = options.marks?.get(item.id) ?? NO_MARKS;
  if (!answer) {
    return { citation, model: null, excerpt: null, ...aside(PDF_MARKS_ASIDE, markLines(marks.highlights, marks.notes)), ...(marks.unavailable ? { marksUnavailable: true } : {}) };
  }
  const model = decisionPdfModel(answer, {
    consultedOn: options.consultedOn ?? todayInRome(),
    annotations: { highlights: marks.highlights, notes: marks.notes },
  });
  let excerpt: ExcerptPart[] | null = null;
  if (options.excerpts) {
    const { projection, length, textBetween } = decisionTextBetween(answer.testo);
    if (length > 0) {
      const anchors = resolveAnchors(projection, marks.highlights, marks.notes.filter(isAnchoredNote));
      excerpt = excerptParts(length, anchors, textBetween);
    }
  }
  return { citation, model, excerpt, ...(marks.unavailable ? { marksUnavailable: true } : {}) };
}

/** The PDF's sections; `titles` maps an act's key to its title (none for a code). */
export function buildPdfBlocks(
  items: DossierItem[],
  texts: Map<string, LoadedText>,
  titles: Map<string, string | null>,
  options: PdfBuildOptions = {},
): PdfBlock[] {
  const layout = layoutDossier(items);
  const blocks: PdfBlock[] = [];
  if (layout.notes.length > 0) blocks.push({ kind: 'notes', notes: layout.notes.map(noteLine) });
  for (const act of layout.acts) {
    blocks.push({
      kind: 'act',
      heading: act.heading,
      title: titles.get(act.key) ?? null,
      articles: act.articles.map((item): PdfArticle => {
        const loaded = texts.get(item.id);
        const base = {
          label: articleLabel(item.data),
          notes: (layout.attached.get(item.id) ?? []).map(noteLine),
          rubrica: loaded?.rubrica ?? null,
          versionLabel: historicalItemLabel(item.data),
        };
        const marks = options.marks?.get(item.id) ?? NO_MARKS;
        const unread = marks.unavailable ? { marksUnavailable: true } : {};
        const all = markLines(marks.highlights, marks.notes);
        if (loaded?.text) {
          const status = loaded.status ? { status: loaded.status } : {};
          // The marks are on the text in force: on a past one (gotcha 32) they are listed, never placed.
          const placeable = loaded.readOnly ? NO_MARKS : marks;
          const { text, unmatched, ...marked } = markedArticle(loaded.text, placeable.highlights, placeable.notes);
          return {
            ...base, ...status, ...unread, text, missing: 'none',
            ...(options.excerpts ? { excerpt: articleExcerpt(loaded.text, placeable) } : marked.marks.length + marked.notes.length > 0 ? { marked } : {}),
            ...(loaded.readOnly ? aside(PDF_MARKS_ON_CURRENT, all) : aside(PDF_MARKS_LOST, unmatched)),
          };
        }
        if (loaded?.blockedReason) return { ...base, ...unread, text: loaded.blockedReason, missing: 'blocked', ...aside(PDF_MARKS_ON_CURRENT, all) };
        return { ...base, ...unread, text: PDF_TEXT_UNAVAILABLE, missing: 'unavailable', ...aside(PDF_MARKS_ASIDE, all) };
      }),
    });
  }
  const chosen = layout.decisions.filter((item) => options.decisions?.has(item.id));
  if (chosen.length > 0) {
    blocks.push({
      kind: 'decisions',
      heading: PDF_DECISIONS_HEADING,
      decisions: chosen.map((item) => pdfDecision(item, options.decisions?.get(item.id) ?? null, options)),
    });
  }
  return blocks;
}

/** How many texts' highlights and notes the PDF could not read (printed as «non disponibili»), for the toast. */
export function countMarksUnavailable(blocks: PdfBlock[]): number {
  return blocks.reduce((n, b) => {
    if (b.kind === 'act') return n + b.articles.filter((a) => a.marksUnavailable).length;
    if (b.kind === 'decisions') return n + b.decisions.filter((d) => d.marksUnavailable).length;
    return n;
  }, 0);
}

/** How many texts the PDF could not print (an article or a decision), for the toast. */
export function countUnavailable(blocks: PdfBlock[]): number {
  return blocks.reduce((n, b) => {
    if (b.kind === 'act') return n + b.articles.filter((a) => a.missing === 'unavailable').length;
    if (b.kind === 'decisions') return n + b.decisions.filter((d) => d.model === null).length;
    return n;
  }, 0);
}

export interface DossierPdfHeader {
  title: string;
  description?: string;
  tags?: string[];
  /** «3 norme · 1 sentenza»: what the page says under the title. */
  countsLine: string;
  /** The day of the export, already written for the page. */
  exportedOn: string;
}

/**
 * The passages of «solo le parti»: each passage's text as it is (a `\n` inside it breaks the line),
 * then the notes anchored in it, and «[…]» where text was left out. A text with no passage says so.
 */
function drawExcerpt(w: PdfWriter, parts: ExcerptPart[], style: TextStyle, listed = false): void {
  if (parts.length === 0) {
    if (listed) return; // marked, but not in this text: they are listed after it
    w.write(PDF_NO_MARKS, 9, 'italic', 12, true);
    return;
  }
  for (const part of parts) {
    if (part.kind === 'gap') {
      w.write(EXCERPT_GAP, style.size, 'normal', style.leading, true, style.font);
      continue;
    }
    w.write(part.text, style.size, 'normal', style.leading, false, style.font);
    part.notes.forEach((text) => w.write(`Nota: ${text}`, 9, 'italic', 12, true));
    w.y += 4;
  }
}

function drawPdfDecision(w: PdfWriter, decision: PdfDecision): void {
  const { model, excerpt } = decision;
  if (!model) {
    w.write(decision.citation, 13, 'bold', 18);
    w.write(PDF_TEXT_UNAVAILABLE, 10, 'italic', 14, true);
    if (decision.marksUnavailable) w.write(PDF_MARKS_UNAVAILABLE, 9, 'italic', 12, true);
    drawAside(w, decision.aside);
    return;
  }
  drawDecisionHead(w, model);
  // Its source and the day it was read, which its own PDF carries in the page footer.
  w.write(model.footer, 8, 'normal', 11, true);
  w.y += 4;
  if (decision.marksUnavailable) w.write(PDF_MARKS_UNAVAILABLE, 9, 'italic', 12, true);
  if (excerpt && !decision.marksUnavailable) drawExcerpt(w, excerpt, { font: 'times', size: DECISION_BODY, leading: DECISION_LEADING });
  else if (!excerpt) drawDecisionBlocks(w, model);
  drawDecisionTail(w, model);
}

/** An article's full text; with marks, the highlights painted, then the notes. */
function drawArticleText(w: PdfWriter, article: PdfArticle): void {
  const { marked } = article;
  const read = article.missing === 'none';
  if (read && marked) drawMarkedText(w, article.text, marked.marks, ARTICLE_TEXT);
  else w.write(article.text, 9, read ? 'normal' : 'italic', 12, !read);
  marked?.notes.forEach((text) => w.write(text, 9, 'italic', 12, true));
}

/** What could not be placed in the text above, under its label. */
function drawAside(w: PdfWriter, list: PdfAside | undefined): void {
  if (!list) return;
  w.write(list.label, 9, 'bold', 12);
  list.lines.forEach((text) => w.write(text, 9, 'italic', 12, true));
}

/** Draws the dossier's PDF: the header, then the sections `buildPdfBlocks` made. jsPDF is loaded here, on the export. */
export async function writeDossierPdf(header: DossierPdfHeader, blocks: PdfBlock[]): Promise<jsPDF> {
  const JsPdf = await loadJsPdf();
  const doc = new JsPdf({ unit: 'pt', format: 'a4' });
  const w = createPdfWriter(doc, { footerLeft: `${header.title} · LexCraft` });
  const { ensureSpace, write } = w;

  // Pietra's toga, the app's action colour (`--color-primary-600`, oklch(28.5% 0.004 84.6)): the old blue band was not Pietra (#445).
  doc.setFillColor(43, 42, 40);
  doc.rect(0, 0, 595, 12, 'F');
  write(header.title, 22, 'bold', 28);
  write(`Fascicolo normativo · ${header.countsLine} · Esportato il ${header.exportedOn}`, 9, 'normal', 18, true);
  if (header.description) {
    write(header.description, 11, 'italic', 14);
    w.y += 6;
  }
  if (header.tags?.length) write(`Tag: ${header.tags.join(' · ')}`, 9, 'normal', 13, true);
  doc.setDrawColor(190);
  doc.line(PDF_MARGIN, w.y + 4, 551, w.y + 4);
  w.y += 22;

  blocks.forEach((block) => {
    if (block.kind === 'decisions') {
      ensureSpace(48);
      write(block.heading, 14, 'bold', 18);
      w.y += 6;
      block.decisions.forEach((decision) => {
        ensureSpace(48);
        drawPdfDecision(w, decision);
        w.y += 10;
      });
      w.y += 8;
      return;
    }
    if (block.kind === 'notes') {
      ensureSpace(32);
      write('Note', 14, 'bold', 18);
      block.notes.forEach((text) => { write(text, 10, 'normal', 13); w.y += 6; });
      w.y += 10;
      return;
    }
    ensureSpace(48);
    write(block.heading, 14, 'bold', 18);
    if (block.title) write(block.title, 10, 'italic', 13, true);
    w.y += 6;
    block.articles.forEach((article) => {
      ensureSpace(32);
      const head = `${article.label}${article.rubrica ? ` · ${article.rubrica}` : ''}${article.versionLabel ? ` · ${article.versionLabel}` : ''}`;
      write(head, 11, 'bold', 15);
      if (article.status) write(article.status, 9, 'normal', 12, true);
      article.notes.forEach((text) => write(`Nota: ${text}`, 9, 'italic', 12));
      if (article.marksUnavailable) write(PDF_MARKS_UNAVAILABLE, 9, 'italic', 12, true);
      if (article.excerpt && !article.marksUnavailable) drawExcerpt(w, article.excerpt, ARTICLE_TEXT, article.aside !== undefined);
      else if (!article.excerpt) drawArticleText(w, article);
      drawAside(w, article.aside);
      w.y += 10;
    });
    w.y += 8;
  });

  w.footer();
  return doc;
}
