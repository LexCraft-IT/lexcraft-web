/**
 * The subjects of Learn, the traces, the glosse and the communities: a copy of the core's one table
 * (`apps/server/src/lingo/subjects.ts`), checked against `conventions/contract/pins.json` (`study_subjects`) by
 * `utils/__tests__/subjects.pins.test.ts`. Nothing else in the web lists the subjects.
 */
export const SUBJECT_AREAS = {
  PRIVATO: 'Diritto privato',
  PUBBLICO: 'Diritto pubblico',
  PENALE: 'Diritto penale',
  PROCESSO: 'Processo e professione',
  EUROPEO_INTERNAZIONALE: 'Diritto europeo e internazionale',
  TECNOLOGIE: 'Innovazione e tecnologie',
  FONDAMENTI: 'Storia, teoria e altro',
} as const;

export type SubjectArea = keyof typeof SUBJECT_AREAS;

export const SUBJECTS = [
  { id: 'DIRITTO_CIVILE', label: 'Diritto civile', area: 'PRIVATO' },
  { id: 'DIRITTO_FAMIGLIA_SUCCESSIONI', label: 'Famiglia, minori e successioni', area: 'PRIVATO' },
  { id: 'DIRITTO_COMMERCIALE', label: 'Diritto commerciale e societario', area: 'PRIVATO' },
  { id: 'DIRITTO_CRISI_IMPRESA', label: 'Crisi d’impresa e insolvenza', area: 'PRIVATO' },
  { id: 'DIRITTO_BANCARIO_FINANZIARIO', label: 'Diritto bancario, finanziario e assicurativo', area: 'PRIVATO' },
  { id: 'DIRITTO_LAVORO', label: 'Lavoro e previdenza sociale', area: 'PRIVATO' },
  { id: 'DIRITTO_AGRARIO', label: 'Diritto agrario e alimentare', area: 'PRIVATO' },
  { id: 'DIRITTO_NAVIGAZIONE_TRASPORTI', label: 'Navigazione e trasporti', area: 'PRIVATO' },
  { id: 'DIRITTO_SPORTIVO', label: 'Diritto sportivo', area: 'PRIVATO' },
  { id: 'DIRITTO_AMMINISTRATIVO', label: 'Diritto amministrativo', area: 'PUBBLICO' },
  { id: 'DIRITTO_COSTITUZIONALE', label: 'Diritto costituzionale', area: 'PUBBLICO' },
  { id: 'DIRITTO_TRIBUTARIO', label: 'Diritto tributario', area: 'PUBBLICO' },
  { id: 'DIRITTO_AMBIENTE_URBANISTICA', label: 'Ambiente, urbanistica ed edilizia', area: 'PUBBLICO' },
  { id: 'DIRITTO_IMMIGRAZIONE', label: 'Immigrazione, asilo e cittadinanza', area: 'PUBBLICO' },
  { id: 'DIRITTO_SANITARIO', label: 'Diritto sanitario e biodiritto', area: 'PUBBLICO' },
  { id: 'DIRITTO_ECCLESIASTICO_CANONICO', label: 'Diritto ecclesiastico e canonico', area: 'PUBBLICO' },
  { id: 'DIRITTO_PENALE', label: 'Diritto penale', area: 'PENALE' },
  { id: 'DIRITTO_PROCESSUALE_CIVILE', label: 'Diritto processuale civile', area: 'PROCESSO' },
  { id: 'DIRITTO_PROCESSUALE_PENALE', label: 'Diritto processuale penale', area: 'PROCESSO' },
  { id: 'ORDINAMENTO_DEONTOLOGIA_FORENSE', label: 'Ordinamento e deontologia forense', area: 'PROCESSO' },
  { id: 'DIRITTO_UNIONE_EUROPEA', label: 'Diritto dell’Unione europea', area: 'EUROPEO_INTERNAZIONALE' },
  { id: 'DIRITTO_INTERNAZIONALE', label: 'Diritto internazionale pubblico', area: 'EUROPEO_INTERNAZIONALE' },
  { id: 'DIRITTO_INTERNAZIONALE_PRIVATO', label: 'Diritto internazionale privato', area: 'EUROPEO_INTERNAZIONALE' },
  { id: 'DIRITTO_COMPARATO', label: 'Diritto comparato', area: 'EUROPEO_INTERNAZIONALE' },
  { id: 'PROPRIETA_INTELLETTUALE', label: 'Proprietà intellettuale e industriale', area: 'TECNOLOGIE' },
  { id: 'DATI_PERSONALI_TECNOLOGIE', label: 'Protezione dei dati e diritto delle tecnologie', area: 'TECNOLOGIE' },
  { id: 'STORIA_DEL_DIRITTO', label: 'Diritto romano e storia del diritto', area: 'FONDAMENTI' },
  { id: 'TEORIA_DEL_DIRITTO', label: 'Filosofia e teoria del diritto', area: 'FONDAMENTI' },
  { id: 'ALTRA_MATERIA', label: 'Altra materia', area: 'FONDAMENTI' },
] as const satisfies readonly { id: string; label: string; area: SubjectArea }[];

export type SubjectId = (typeof SUBJECTS)[number]['id'];

export const SUBJECT_IDS = SUBJECTS.map((subject) => subject.id) as readonly SubjectId[];

/** The bar exam's subjects: shown even with no card, where the others wait for their first one. */
export const CORE_SUBJECTS: readonly SubjectId[] = [
  'DIRITTO_CIVILE',
  'DIRITTO_PENALE',
  'DIRITTO_AMMINISTRATIVO',
  'DIRITTO_PROCESSUALE_CIVILE',
  'DIRITTO_PROCESSUALE_PENALE',
];

/** The subjects under their areas, for the lists that offer them all. */
export const SUBJECTS_BY_AREA = (Object.keys(SUBJECT_AREAS) as SubjectArea[]).map((area) => ({
  area,
  label: SUBJECT_AREAS[area],
  subjects: SUBJECTS.filter((subject) => subject.area === area),
}));

const AREA_OF = Object.fromEntries(SUBJECTS.map((subject) => [subject.id, subject.area])) as Record<SubjectId, SubjectArea>;
export const areaOf = (subject: SubjectId): SubjectArea => AREA_OF[subject];
