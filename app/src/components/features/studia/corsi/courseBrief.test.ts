import { beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_BRIEF, coursePrompt, daysLeft, forgetCourseBrief, missingAnswers, readCourseBrief, saveCourseBrief, suggestedModules, type CourseBrief } from './courseBrief';

const TODAY = '2026-12-22';
const FULL: CourseBrief = {
  materia: 'PROPRIETA_INTELLETTUALE', argomento: 'Il marchio di fatto', obiettivo: 'ESAME_MATERIA', obiettivoNota: 'Risolvere un caso',
  scadenza: '2027-01-26', senzaScadenza: false, livello: 'basi', minuti: '40', giorni: '5', materiali: '- Dispensa cap. 3\n\n• Appunti.docx', diritto: true, preferenze: 'Casi pratici',
};

describe('the guided request of a course', () => {
  beforeEach(forgetCourseBrief);

  it('names everything an empty form lacks, in the form’s order', () => {
    expect(missingAnswers(EMPTY_BRIEF, TODAY).map((m) => m.field)).toEqual(['materia', 'argomento', 'obiettivo', 'scadenza', 'livello', 'minuti', 'giorni', 'materiali', 'diritto']);
    expect(missingAnswers(FULL, TODAY)).toEqual([]);
  });

  it('counts the days to a deadline after today, and none without one', () => {
    expect(daysLeft(FULL, TODAY)).toBe(35);
    expect(daysLeft({ ...FULL, scadenza: TODAY }, TODAY)).toBeNull();
    expect(daysLeft({ ...FULL, senzaScadenza: true }, TODAY)).toBeNull();
    expect(missingAnswers({ ...FULL, scadenza: '2026-12-01' }, TODAY).map((m) => m.field)).toEqual(['scadenza']);
    expect(missingAnswers({ ...FULL, scadenza: '', senzaScadenza: true }, TODAY)).toEqual([]);
  });

  it('suggests a module a study day, a fifth of them left for the reviews, within the server’s 40', () => {
    expect(suggestedModules(FULL, TODAY)).toBe(20);
    expect(suggestedModules({ ...FULL, scadenza: '2026-12-23', giorni: '1' }, TODAY)).toBe(1);
    expect(suggestedModules({ ...FULL, scadenza: '2027-12-22' }, TODAY)).toBe(40);
    expect(suggestedModules({ ...FULL, senzaScadenza: true }, TODAY)).toBeNull();
  });

  it('writes every answer in the request, with the subject’s code and the user’s yes before writing', () => {
    const prompt = coursePrompt(FULL, TODAY);
    for (const words of [
      'Proprietà intellettuale e industriale (codice PROPRIETA_INTELLETTUALE)', 'Il marchio di fatto', 'Risolvere un caso', '26 gennaio 2027 (mancano 35 giorni', 'conosco le basi',
      '40 minuti al giorno, 5 giorni a settimana', 'al massimo 20', '  - Dispensa cap. 3\n  - Appunti.docx', 'Casi pratici', 'lexcraft_schema_card', 'Aspetta il mio sì prima di scrivere',
    ]) expect(prompt).toContain(words);
    expect(prompt).not.toContain('Chiedimi quello che manca');
  });

  it('has the assistant ask for what is missing, and guesses nothing', () => {
    const prompt = coursePrompt({ ...EMPTY_BRIEF, materia: 'DIRITTO_CIVILE' }, TODAY);
    expect(prompt).toContain('Chiedimi quello che manca qui sopra: l’argomento, l’obiettivo, la scadenza');
    expect(prompt).not.toMatch(/Scadenza:|Tempo:|undefined|null|NaN/);
  });

  it('keeps a module’s length within what the server takes', () => {
    expect(coursePrompt({ ...FULL, minuti: '240' }, TODAY)).toContain('circa 120 minuti');
    expect(missingAnswers({ ...FULL, minuti: '0' }, TODAY).map((m) => m.field)).toEqual(['minuti']);
  });

  it('keeps the draft on the device, drops what it does not know, and forgets it', () => {
    saveCourseBrief(FULL);
    expect(readCourseBrief()).toEqual(FULL);
    localStorage.setItem('visualex.studia.percorsi.richiesta', JSON.stringify({ ...FULL, materia: 'DIRITTO_ALIENO', minuti: 3, extra: 'x' }));
    expect(readCourseBrief()).toEqual({ ...FULL, materia: '', minuti: '' });
    forgetCourseBrief();
    expect(readCourseBrief()).toEqual(EMPTY_BRIEF);
  });
});
