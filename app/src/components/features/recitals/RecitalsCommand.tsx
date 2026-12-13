import { useNavigate } from 'react-router-dom';
import { Quote } from 'lucide-react';
import { hasRecitals, type RecitalAct } from '../../../utils/sources/recital';
import { Button } from '../../ui/Button';
import { IconButton } from '../../ui/IconButton';
import { recitalsPath } from './recitalsAddress';

interface RecitalsCommandProps {
  act: RecitalAct;
  /** The icon alone (the commands' row over a text, a phone, the index); else with its name beside the act's tools. */
  compact?: 'sm' | 'lg';
  className?: string;
}

/** «Considerando»: from a regulation or a directive of the Union to the page of its recitals; nothing on any other act. */
export function RecitalsCommand({ act, ...rest }: RecitalsCommandProps) {
  return hasRecitals(act) ? <Command act={act} {...rest} /> : null;
}

// Apart, so that an act with no recitals asks nothing of the router.
function Command({ act, compact, className }: RecitalsCommandProps) {
  const navigate = useNavigate();
  const open = () => navigate(recitalsPath(act));
  if (compact) {
    return <IconButton size={compact} onClick={open} aria-label="Considerando dell’atto" title="Considerando dell’atto" icon={<Quote aria-hidden />} className={className} />;
  }
  return (
    <Button type="button" variant="quiet" onClick={open} aria-label="Considerando dell’atto" icon={<Quote size={16} aria-hidden />} className={className}>
      <span className="hidden lg:inline">Considerando</span>
    </Button>
  );
}
