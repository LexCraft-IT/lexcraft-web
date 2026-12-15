import { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Download, FileText } from 'lucide-react';
import { appStore, useAppStore } from '../../../store/useAppStore';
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
 * The decision's two downloads, among its actions: a PDF of ours (optionally with the reader's
 * highlights and notes) and, for the Cassazione, the court's own PDF through our route.
 */
export function useDecisionDownloads(answer: FoundDecision, identity: DecisionIdentity) {
  const { annotations, highlights, loadAnnotationsForArticle, loadHighlightsForArticle } = useAppStore(useShallow((s) => ({
    annotations: s.annotations,
    highlights: s.highlights,
    loadAnnotationsForArticle: s.loadAnnotationsForArticle,
    loadHighlightsForArticle: s.loadHighlightsForArticle,
  })));
  const key = decisionKey(identity);
  const [withMarks, setWithMarks] = useState(false);
  const [busy, setBusy] = useState(false);
  // Ours waits for jsPDF the first time: the button says so with its spinner, its words as they are.
  const [writing, setWriting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // A reader that leaves the decision while jsPDF loads cancels the download.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // The reading surface loads them; a host without it would otherwise export nothing.
  useEffect(() => {
    if (!withMarks) return;
    loadHighlightsForArticle(key, NO_ARTICLE);
    loadAnnotationsForArticle(key, NO_ARTICLE);
  }, [withMarks, key, loadHighlightsForArticle, loadAnnotationsForArticle]);

  const mine = useMemo(() => ({
    highlights: highlights.filter((h) => h.normaKey === key && h.articleId === NO_ARTICLE),
    notes: annotations.filter((a) => a.normaKey === key && a.articleId === NO_ARTICLE),
  }), [annotations, highlights, key]);

  const downloadOurs = async (marks: boolean = withMarks) => {
    setMessage(null);
    setWriting(true);
    try {
      let annotationsOfMine = marks ? mine : undefined;
      if (marks && !withMarks) {
        // Asked from a menu, without the option's box: the reader's marks are read first, then taken from the store.
        await Promise.all([loadHighlightsForArticle(key, NO_ARTICLE), loadAnnotationsForArticle(key, NO_ARTICLE)]);
        const { highlights: h, annotations: a } = appStore.getState();
        annotationsOfMine = {
          highlights: h.filter((x) => x.normaKey === key && x.articleId === NO_ARTICLE),
          notes: a.filter((x) => x.normaKey === key && x.articleId === NO_ARTICLE),
        };
      }
      const model = decisionPdfModel(answer, { consultedOn: todayInRome(), annotations: annotationsOfMine });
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
  return { items, message, withMarks, setWithMarks, busy, writing, downloadOurs, downloadOriginal };
}
