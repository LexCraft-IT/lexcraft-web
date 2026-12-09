import { ComingArea } from '../ComingArea';

/**
 * The practice's «Addebiti e incassi»: proforma and invoice (draft, take the entries, issue, reopen), the collections and
 * the practice's accounts (`workService.feeDocuments`, `collections`, `practiceAccounts`…). Mounted by
 * `WorkPracticeSection` for the section `addebiti`. `practice` is the practice's code.
 */
export function WorkAddebitiSection({ practice }: { practice: string }) {
  return <ComingArea title="Addebiti e incassi" level={3}>{`In arrivo: i proforma, le fatture e gli incassi della pratica ${practice}.`}</ComingArea>;
}
