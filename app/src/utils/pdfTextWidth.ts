/**
 * How wide a text is in a PDF's standard fonts, in thousandths of its size (Adobe's metrics of Helvetica and Times-Roman).
 * jsPDF's own table is rounded: at the end of a line its measure is half a letter short, and a highlight painted there
 * fell on the letter before. For what is painted under the words; the lines still break where jsPDF breaks them.
 */
import type { PdfFont } from './pdfWriter';

type ByWidth = Record<number, string>;

const HELVETICA: ByWidth = {
  191: '\'',
  222: 'ijl‘’',
  260: '|',
  278: '\u00a0 !,./:;I[\\]ft·ÌÍÎÏìíîï',
  333: '()-`r“”',
  334: '{}',
  350: '•',
  355: '"',
  365: 'º',
  370: 'ª',
  389: '*',
  400: '°',
  469: '^',
  500: 'Jcksvxyzçýÿ',
  556: '#$0123456789?L_abdeghnopqu§«»àáâãäåèéêëñòóôõöùúûü–€',
  584: '+<=>~×',
  611: 'FTZß',
  667: '&ABEKPSVXYÀÁÂÃÄÅÈÉÊËÝŸ',
  722: 'CDHNRUwÇÑÙÚÛÜ',
  737: '©®',
  778: 'GOQÒÓÔÕÖ',
  833: 'Mm',
  834: '¼½¾',
  889: '%',
  944: 'W',
  1000: '—…',
  1015: '@',
};

const TIMES: ByWidth = {
  180: '\'',
  200: '|',
  250: '\u00a0 ,.·',
  276: 'ª',
  278: '/:;\\ijltìíîï',
  310: 'º',
  333: '!()-I[]`frÌÍÎÏ‘’',
  350: '•',
  389: 'Js',
  400: '°',
  408: '"',
  444: '?acezàáâãäåçèéêë“”',
  469: '^',
  480: '{}',
  500: '#$*0123456789_bdghknopquvxy§«»ßñòóôõöùúûüýÿ–€',
  541: '~',
  556: 'FPS',
  564: '+<=>×',
  611: 'ELTZÈÉÊË',
  667: 'BCRÇ',
  722: 'ADGHKNOQUVXYwÀÁÂÃÄÅÑÒÓÔÕÖÙÚÛÜÝŸ',
  750: '¼½¾',
  760: '©®',
  778: '&m',
  833: '%',
  889: 'M',
  921: '@',
  944: 'W',
  1000: '—…',
};

const widths = (table: ByWidth) => new Map(Object.entries(table).flatMap(([width, letters]) => [...letters].map((letter) => [letter, Number(width)] as const)));
const WIDTHS: Record<PdfFont, Map<string, number>> = { helvetica: widths(HELVETICA), times: widths(TIMES) };

/** The width of `text` at `size` points, in the regular face. A letter outside the table counts as a digit. */
export function pdfTextWidth(text: string, font: PdfFont, size: number): number {
  const table = WIDTHS[font];
  let sum = 0;
  for (const letter of text) sum += table.get(letter) ?? table.get('0')!;
  return (sum * size) / 1000;
}
