import { describe, expect, it } from 'vitest';
import { peekLines } from './articlePeekLines';

// GDPR art. 6 as EUR-Lex's markup gives it: the items glued to the words before them (C7, collaudo T166).
const GDPR_6 = "Articolo 6\nLiceità del trattamento\n1.   Il trattamento è lecito solo se e nella misura in cui ricorre almeno una delle seguenti condizioni:a)l'interessato ha espresso il consenso al trattamento dei propri dati personali per una o più specifiche finalità;b)il trattamento è necessario all'esecuzione di un contratto di cui l'interessato è parte;\n2.   Gli Stati membri possono mantenere o introdurre disposizioni più specifiche.";

const CC_1284 = "Art. 1284. \n\n (Saggio degli interessi). \n\n Il saggio degli interessi legali è determinato in misura pari al 5 per cento in ragione d'anno. \n\n Allo stesso saggio si computano gli interessi convenzionali. \n\n---------------\nAGGIORNAMENTO (129a)\n\n Il Decreto 10 dicembre 1998 ha disposto la modifica.";

describe('peekLines', () => {
  it('draws a list the source glues to the comma as one line per item', () => {
    const lines = peekLines(GDPR_6);
    expect(lines.map((l) => l.kind)).toEqual(['rubrica', 'comma', 'item', 'item', 'comma']);
    expect(lines[2].text.startsWith("a)l'interessato")).toBe(true);
    expect(lines[3].text.startsWith('b)il trattamento')).toBe(true);
  });

  it('changes no letter: the lines joined are the text without its heading, spaces aside', () => {
    const joined = peekLines(GDPR_6, 10_000).map((l) => l.text).join('').replace(/\s/g, '');
    expect(joined).toBe(GDPR_6.replace('Articolo 6', '').replace(/\s/g, ''));
  });

  it('stops at the update notes and leaves the heading to the title', () => {
    const lines = peekLines(CC_1284);
    expect(lines.map((l) => l.text)).toEqual([
      '(Saggio degli interessi).',
      "Il saggio degli interessi legali è determinato in misura pari al 5 per cento in ragione d'anno.",
      'Allo stesso saggio si computano gli interessi convenzionali.',
    ]);
  });

  it('drops Normattiva’s note calls at the end of a comma, in the preview only (C7b)', () => {
    const text = "Art. 1284. \n\n (Saggio degli interessi). \n\n Questo rimane invariato per l'anno successivo. (129a) (140a) (260a)(276) (327)(336a) ((348))\n\n Se le parti non ne hanno determinato la misura, il saggio è pari a quello previsto. (242) \n\n Nel caso di cui al comma 2 (1) si applica.";
    expect(peekLines(text).map((l) => l.text)).toEqual([
      '(Saggio degli interessi).',
      "Questo rimane invariato per l'anno successivo.",
      'Se le parti non ne hanno determinato la misura, il saggio è pari a quello previsto.',
      'Nel caso di cui al comma 2 (1) si applica.',
    ]);
  });

  it('says with an ellipsis that the body goes on after a line that ends at the limit', () => {
    const rubric = '(Saggio degli interessi).';
    const lines = peekLines(CC_1284, rubric.length);
    expect(lines.map((l) => l.text)).toEqual([`${rubric}…`]);
  });

  it('cuts the last line at the limit with an ellipsis', () => {
    const lines = peekLines(CC_1284, 40);
    const shown = lines.map((l) => l.text).join('');
    expect(shown.endsWith('…')).toBe(true);
    expect(shown.length).toBeLessThanOrEqual(42);
  });
});
