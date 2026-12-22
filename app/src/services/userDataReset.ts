/**
 * The in-memory state of a person, reset whenever a session ends (`forgetUserData` in `sessionEnd.ts`): the
 * store's user data, the caches of decisions, case law and cards, the consent read, Gymnasium's marks and the
 * assistant's proposals, Work's and the subtasks the planner read for the lists of a page. Registered once, on
 * import; `useAuth` imports it, so it is in place before any request can end a session.
 */
import { appStore } from '../store/useAppStore';
import { resetAssistantProposals } from '../store/assistantProposals';
import { clearDecisionCache } from '../utils/decisionFetchCache';
import { clearDecisionSearchCache } from '../utils/decisionSearchCache';
import { forgetCaseLawPreviews } from '../components/features/search/caseLaw/caseLawPreviewMemory';
import { clearEuCaseLawCache } from '../utils/euCaseLawCache';
import { clearCorteCostMassimeCache } from '../utils/corteCostMassimeCache';
import { clearArticleCardsCache } from '../utils/articleCardsCache';
import { clearRassegneCache } from '../components/features/rassegne/useRassegne';
import { clearConsentRead } from '../features/merlt/consent/consentRead';
import { forgetSeenProgress } from '../components/features/studia/progress/seenProgress';
import { forgetCourseBrief } from '../components/features/studia/corsi/courseBrief';
import { forgetModuleSessions } from '../components/features/studia/corsi/moduleSteps';
import { resetWork } from '../components/features/work/workStore';
import { forgetSubtaskReads } from '../components/features/planner/useMissingSubtasks';
import { onSessionEnd, onWorkRestored } from './sessionEnd';

export function resetUserState(): void {
  appStore.getState().clearUserData();
  clearDecisionCache();
  clearDecisionSearchCache();
  forgetCaseLawPreviews();
  clearEuCaseLawCache();
  clearCorteCostMassimeCache();
  clearRassegneCache();
  clearArticleCardsCache();
  clearConsentRead();
  forgetSeenProgress();
  forgetModuleSessions();
  forgetCourseBrief();
  resetAssistantProposals();
  resetWork();
  forgetSubtaskReads();
}

onSessionEnd(resetUserState);

// Work given back to its owner at sign-in: the store reads its saved value again (and checks it, `sanitizePractices`).
onWorkRestored(() => {
  void appStore.persist.rehydrate();
});
