import { useEffect, useRef, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { appStore } from '../../../store/useAppStore';
import type { Annotation, Highlight } from '../../../types';
import type { MenuItem } from '../../ui/MenuButton';
import { fetchOriginalPdf } from '../../../services/decisionPdfService';
import type { DecisionIdentity, FoundDecision } from '../../../types/decisions';
import { todayInRome } from '../../../utils/dateUtils';
import { decisionKey } from '../../../utils/decisionLinks';
import { hasDecisionText } from '../../../utils/decisionText';
import { saveBlob } from '../../../utils/saveBlob';
import { decisionFileName, decisionPdfModel, writeDecisionPdf } from './decisionPdf';

// A decision's anchors are stored under its key with no article (as the reading surface does).
const NO_ARTICLE = '';

/**
 * The decision's downloads, as entries of its «Altre azioni» (R6): a PDF of ours, the same with the reader's highlights
 * and notes, and, for the Cassazione, the court's own PDF through our route.
 */
export function useDecisionDownloads(answer: FoundDecision, identity: DecisionIdentity) {
  const key = decisionKey(identity);
  const [busy, setBusy] = useState(false);
  // Ours waits for jsPDF the first time: the menu's trigger says so with its spinner.
  const [writing, setWriting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // A reader that leaves the decision while jsPDF loads cancels the download.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const downloadOurs = async (marks: boolean) => {
    setMessage(null);
    setWriting(true);
    try {
      let annotations: { highlights: Highlight[]; notes: Annotation[] } | undefined;
      if (marks) {
        // The reader's marks read first (the reading surface may not have loaded them), then taken from the store.
        const store = appStore.getState();
        await Promise.all([store.loadHighlightsForArticle(key, NO_ARTICLE), store.loadAnnotationsForArticle(key, NO_ARTICLE)]);
        const { highlights, annotations: notes } = appStore.getState();
        annotations = {
          highlights: highlights.filter((h) => h.normaKey === key && h.articleId === NO_ARTICLE),
          notes: notes.filter((n) => n.normaKey === key && n.articleId === NO_ARTICLE),
        };
      }
      const model = decisionPdfModel(answer, { consultedOn: todayInRome(), annotations });
      const doc = await writeDecisionPdf(model);
      if (mounted.current) doc.save(model.fileName);
    } catch (error) {
      console.error('the decision PDF could not be written', error);
      setMessage('Download non riuscito: riprova.');
    } finally {
      setWriting(false);
    }
  };

  const downloadOriginal = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await fetchOriginalPdf(identity);
      if (result instanceof Blob) {
        saveBlob(result, decisionFileName(identity, answer.attributi));
      } else {
        setMessage(result.esito === 'non_disponibile'
          ? 'Il PDF originale non è disponibile per questa decisione.'
          : 'Download non riuscito: riprova.');
      }
    } catch (error) {
      console.error('the original PDF could not be downloaded', error);
      setMessage('Download non riuscito: riprova.');
    } finally {
      setBusy(false);
    }
  };

  const hasText = hasDecisionText(answer.testo);
  /** The same downloads as entries of a menu («Altre azioni», R6): the option's box becomes an entry of its own. */
  const items: MenuItem[] = [
    ...(hasText ? [
      { label: 'Scarica PDF', icon: Download, disabled: writing, onSelect: () => { void downloadOurs(false); } },
      { label: 'Scarica PDF con le mie evidenziazioni e note', icon: Download, disabled: writing, onSelect: () => { void downloadOurs(true); } },
    ] : []),
    ...(identity.corte === 'cassazione'
      ? [{ label: 'PDF originale della Corte', icon: FileText, disabled: busy, onSelect: () => { void downloadOriginal(); } }]
      : []),
  ];
  return { items, message, busy, writing };
}
