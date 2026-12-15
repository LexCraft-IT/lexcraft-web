import { CODE_TEXT } from './workStyles';

/** A practice, proceeding or event code (`P-001`, `P-001-A`, `E-0001`), set the same everywhere. */
export function WorkCode({ code }: { code: string }) {
  return <code className={CODE_TEXT}>{code}</code>;
}
