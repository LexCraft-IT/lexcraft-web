import { Link } from 'react-router-dom';
import { cn } from '../../../lib/utils';
import { usePracticeNames } from './usePracticeNames';
import { WORK_PATH } from './workLabels';

/**
 * A practice named as the person knows it (its dossier's title) and linked to its page (the dossier, `?vista=quadro`).
 * The code (`P-001`) is the page's own small label, never here. While the names are not read, or for a practice with no
 * dossier, the name is a plain «Pratica» and no link is drawn.
 */
export function PracticeLink({ code, className, onClick }: { code: string; className?: string; onClick?: () => void }) {
  const { identity } = usePracticeNames();
  const { name, dossierId } = identity(code);
  if (!dossierId) return <span className={cn('min-w-0 truncate', className)}>{name}</span>;
  return (
    <Link to={WORK_PATH.practiceInDossier(dossierId)} onClick={onClick} title={name} className={cn('min-w-0 truncate underline-offset-2 hover:underline', className)}>
      <span className="sr-only">Pratica: </span>
      {name}
    </Link>
  );
}
