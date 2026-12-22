import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { useExternalLinksInApp } from './hooks/useExternalLinksInApp';
import { Layout } from './components/layout/Layout';
import { SearchPage } from './pages/SearchPage';
import { AuthPage } from './pages/AuthPage';
import { ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage } from './components/auth/AccountLinkPages';
import { ConsentProvider } from './features/merlt/consent/ConsentContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { ConnectGate } from './features/connections/ConnectGate';
import { AdminRoute } from './components/auth/AdminRoute';
import { DecisionAddress } from './components/features/decisions/DecisionAddress';
import { PublicSearchPage } from './features/publicSearch/PublicSearchPage';
// In the first chunk, as the dialog it replaces was (LC84): opened from every page, never waited for.
import { SettingsPage } from './components/features/settings/SettingsPage';
import { OldAttoRedirect } from './components/features/atti/OldAttoRedirect';
import { isStudiaEnabled } from './features/studia/featureFlag';
import { DevRoute } from './features/devMode/DevRoute';
import { buttonClassName } from './components/ui/buttonStyles';
import { cn } from './lib/utils';
import { PageBoundary } from './components/layout/RouteBoundary';
import { PAGE_CODE } from './pageCode';

// Lazy load admin page + MERL-T surfaces (route-level code splitting)
import { lazy, Suspense, type ReactNode } from 'react';

// The pages loaded with their route (P1, `pageCode.ts`); Ricerca, the sign-in page, a decision's address and «Pagina
// non trovata» stay in the first chunk. They wait in the layout's `RoutePage`, «Crediti» at the root (below): nothing
// in their place, a failure that keeps the app.
const DossierPage = lazy(() => PAGE_CODE.dossier().then(m => ({ default: m.DossierPage })));
const BulletinBoardPage = lazy(() => PAGE_CODE.forum().then(m => ({ default: m.BulletinBoardPage })));
const HistoryView = lazy(() => PAGE_CODE.history().then(m => ({ default: m.HistoryView })));
const BookmarksPage = lazy(() => PAGE_CODE.bookmarks().then(m => ({ default: m.BookmarksPage })));
const ForumCommunityPage = lazy(() => PAGE_CODE.community().then(m => ({ default: m.ForumCommunityPage })));
const ForumModerationPage = lazy(() => PAGE_CODE.moderation().then(m => ({ default: m.ForumModerationPage })));
const ForumProfilePage = lazy(() => PAGE_CODE.forumProfile().then(m => ({ default: m.ForumProfilePage })));
const ForumPublicProfilePage = lazy(() => PAGE_CODE.forumPublicProfile().then(m => ({ default: m.ForumPublicProfilePage })));
const DocumentReviewPage = lazy(() => PAGE_CODE.documents().then(m => ({ default: m.DocumentReviewPage })));
const DocumentsRoute = lazy(() => PAGE_CODE.documents().then(m => ({ default: m.DocumentsRoute })));
const RassegneSearchPage = lazy(() => PAGE_CODE.rassegne().then(m => ({ default: m.RassegneSearchPage })));
const RassegneVolumesPage = lazy(() => PAGE_CODE.rassegneVolumes().then(m => ({ default: m.RassegneVolumesPage })));
const AuthoritiesPage = lazy(() => PAGE_CODE.measures().then(m => ({ default: m.AuthoritiesPage })));
const MeasurePage = lazy(() => PAGE_CODE.measures().then(m => ({ default: m.MeasurePage })));
const CreditsPage = lazy(() => PAGE_CODE.credits().then(m => ({ default: m.CreditsPage })));
const PrivacyPage = lazy(() => PAGE_CODE.privacy().then(m => ({ default: m.PrivacyPage })));
const ConnectAiAppPage = lazy(() => PAGE_CODE.connectAiApp().then(m => ({ default: m.ConnectAiAppPage })));
const OpusPage = lazy(() => PAGE_CODE.opus().then(([m]) => ({ default: m.OpusPage })));
// Loaded with Opus's frame (`PAGE_CODE.opus`): by the time a view renders, its module is there.
const TodayView = lazy(() => PAGE_CODE.opus().then(([, m]) => ({ default: m.TodayView })));
const UpcomingView = lazy(() => PAGE_CODE.opus().then(([, m]) => ({ default: m.UpcomingView })));
const InboxView = lazy(() => PAGE_CODE.opus().then(([, m]) => ({ default: m.InboxView })));
const TaskTrashView = lazy(() => PAGE_CODE.opus().then(([, m]) => ({ default: m.TaskTrashView })));
// Work's gestionale (Pietra 2, v4.1): the views travel in one chunk, behind `WorkRoute`'s gate (the desktop app).
const workViews = () => import('./components/features/work/workViews');
const WorkPage = lazy(() => import('./components/features/work/WorkPage').then(m => ({ default: m.WorkPage })));
const WorkRoute = lazy(() => workViews().then(m => ({ default: m.WorkRoute })));
const WorkQuadroView = lazy(() => workViews().then(m => ({ default: m.WorkQuadroView })));
const WorkRegisterView = lazy(() => workViews().then(m => ({ default: m.WorkRegisterView })));
const WorkPracticePage = lazy(() => workViews().then(m => ({ default: m.WorkPracticePage })));
const AgendaMonthView = lazy(() => workViews().then(m => ({ default: m.AgendaMonthView })));
const WorkActsView = lazy(() => workViews().then(m => ({ default: m.WorkActsView })));
const WorkRubricaView = lazy(() => workViews().then(m => ({ default: m.WorkRubricaView })));
const WorkContabilitaView = lazy(() => workViews().then(m => ({ default: m.WorkContabilitaView })));
const PersonRedirect = lazy(() => workViews().then(m => ({ default: m.PersonRedirect })));
const AreaRedirect = lazy(() => workViews().then(m => ({ default: m.AreaRedirect })));
const WorkSettingsRedirect = lazy(() => workViews().then(m => ({ default: m.WorkSettingsRedirect })));
const AdminPage = lazy(() => import('./pages/AdminPage').then(m => ({ default: m.AdminPage })));
const MerltHubPage = lazy(() =>
  import('./pages/MerltHubPage').then(m => ({ default: m.MerltHubPage })),
);
const GraphExplorerPage = lazy(() =>
  import('./features/merlt/graph/page/GraphExplorerPage').then(m => ({ default: m.GraphExplorerPage })),
);
const ContribPage = lazy(() =>
  import('./features/merlt/contrib/ContribPage').then(m => ({ default: m.ContribPage })),
);
const ValidationPage = lazy(() =>
  import('./features/merlt/validate/ValidationPage').then(m => ({ default: m.ValidationPage })),
);

const MyCardsView = lazy(() =>
  import('./components/features/studia/MyCardsView').then(m => ({ default: m.MyCardsView })),
);
const CommunityView = lazy(() =>
  import('./components/features/studia/CommunityView').then(m => ({ default: m.CommunityView })),
);
const ValidationQueueView = lazy(() =>
  import('./components/features/studia/ValidationQueueView').then(m => ({ default: m.ValidationQueueView })),
);
const RecitalsPage = lazy(() =>
  import('./components/features/recitals/RecitalsPage').then(m => ({ default: m.RecitalsPage })),
);
const ReviewHome = lazy(() => PAGE_CODE.learn().then(m => ({ default: m.ReviewHome })));
const CoursesView = lazy(() =>
  import('./components/features/studia/corsi/CoursesView').then(m => ({ default: m.CoursesView })),
);
const NewCoursePage = lazy(() =>
  import('./components/features/studia/corsi/NewCoursePage').then(m => ({ default: m.NewCoursePage })),
);
const CoursePage = lazy(() =>
  import('./components/features/studia/corsi/CoursePage').then(m => ({ default: m.CoursePage })),
);
const ModuleSession = lazy(() =>
  import('./components/features/studia/corsi/ModuleSession').then(m => ({ default: m.ModuleSession })),
);
const ExamSession = lazy(() =>
  import('./components/features/studia/corsi/ExamSession').then(m => ({ default: m.ExamSession })),
);
const TracesView = lazy(() =>
  import('./components/features/studia/tracce/TracesView').then(m => ({ default: m.TracesView })),
);
const TracePage = lazy(() =>
  import('./components/features/studia/tracce/TracePage').then(m => ({ default: m.TracePage })),
);
const ProgressPage = lazy(() =>
  import('./components/features/studia/progress/ProgressPage').then(m => ({ default: m.ProgressPage })),
);
const SimulationPage = lazy(() =>
  import('./components/features/studia/simulazione/SimulationPage').then(m => ({ default: m.SimulationPage })),
);
// Small and eager: what the lesson's frame shows while the session's code loads.
import { LessonLoading } from './components/features/studia/LessonFrame';
// Learn's frame is in the first chunk (LC133): its title is there with the page's first frame, and only the view
// under it waits for its code. A lazy page suspends at its first draw even with its code already fetched, and React then
// holds the content back up to 300 ms after the fallback (its `FALLBACK_THROTTLE_MS`): «Oggi» came 155–300 ms late.
import { StudiaPage } from './components/features/studia/StudiaPage';
const ReviewSession = lazy(() =>
  import('./components/features/studia/ReviewSession').then(m => ({ default: m.ReviewSession })),
);
const LessonSession = lazy(() =>
  import('./components/features/studia/lezione/LessonSession').then(m => ({ default: m.LessonSession })),
);

/** «Ambienti» went into the Forum (spec 2026-10-13-environments-into-forum, D11c, D13): an old address, and its share
 * link's `?import=`, land there. */
function EnvironmentsRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: '/forum', search }} replace />;
}

/** The addresses took their sections' names (D-235): an old one — a bookmark, a shared link, a link the server still
 * writes — lands on the new one, keeping the rest of the path, the query (`?import=`) and the anchor. */
function MovedTo({ from, to }: { from: string; to: string }) {
  const { pathname, search, hash } = useLocation();
  return <Navigate to={{ pathname: to + pathname.slice(from.length), search, hash }} replace />;
}

/** A Work entry «in arrivo» (D-315): a few lines under the frame's title (`OpusPage`, from `pageNames.ts`), no feature. */
function ComingSoon({ children }: { children: ReactNode }) {
  return <div className="flex max-w-measure flex-col gap-2 text-sm text-slate-600 dark:text-slate-400">{children}</div>;
}

// Global 404 rendered inside the authenticated layout so the sidebar stays visible.
function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center h-full min-h-[60vh] gap-3 p-6 text-center">
      {/* The page's title: the phone's bar names no section over it (M1: it said the one the user came from). */}
      <h1 className="font-serif text-[28px] font-medium leading-tight tracking-tight text-slate-900 md:text-3xl dark:text-slate-50">Pagina non trovata</h1>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        L'indirizzo che hai aperto non esiste o non è più disponibile.
      </p>
      {/* The page's one way on, so a button's look and 44 px at every width (Q1); a link still, since it leads elsewhere. */}
      <Link to="/" className={cn(buttonClassName('primary', 'lg', true), 'mt-2')}>
        Torna alla ricerca
      </Link>
    </div>
  );
}

function App() {
  // In the desktop app a link to another site in a new tab goes to the system browser (Corte EDU, 17/12).
  useExternalLinksInApp();
  return (
    <BrowserRouter>
      {/* No Suspense around the routes: a page outside the layout loaded with its route («Crediti») suspends the root,
          so opened by its address the splash in `index.html` stays until it is there, and moved to from the app (the
          user menu, the sign-in page) the router's transition keeps the screen it leaves. */}
      <Routes>
        {/* Public routes */}
        {/* Signing in and signing up, one page with two tabs: one parent route, so changing tab
            (which replaces the address) keeps the page mounted and animates. */}
        <Route element={<AuthPage />}>
          <Route path="/login" element={null} />
          <Route path="/register" element={null} />
        </Route>
        {/* The norms read without signing in (G-774): the web's alone (`config/surfaces.ts`, `publicSearch`). */}
        <Route path="/norme" element={<PublicSearchPage />} />
        {/* The pages the self-service mails lead to (spec 2026-12-13-auth-self-service-design): public. */}
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        {/* The sources and their licences: public, so an attribution reads without an account. */}
        <Route path="/crediti" element={<PageBoundary><CreditsPage /></PageBoundary>} />
        {/* The privacy notice (T196): public, so it reads before signing up. */}
        <Route path="/privacy" element={<PageBoundary><PrivacyPage /></PageBoundary>} />
        {/* The OAuth consent page (MCP spike), outside the app layout: signed in, the page; not signed in, the sign-in
            form on the same page and the consent in place (G-659). */}
        <Route path="/connect" element={<ConnectGate />} />

        {/* Protected app routes with layout */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <ConsentProvider>
                <Layout />
              </ConsentProvider>
            </ProtectedRoute>
          }
        >
          <Route index element={<SearchPage />} />
          <Route path="pratiche" element={<DossierPage />} />
          {/* Work's planner (Opus, wave 1): «Scadenziario» is the section's home; «Pratiche» is at /pratiche (LC60). */}
          <Route path="work" element={<OpusPage />}>
            <Route index element={<Navigate to="scadenziario" replace />} />
            <Route path="scadenziario" element={<TodayView />} />
            <Route path="prossimi" element={<UpcomingView />} />
            <Route path="ingresso" element={<InboxView />} />
            {/* The Agenda's month, only where Work is (the desktop app); online it leads back to «Scadenziario». */}
            <Route path="mese" element={<WorkRoute><AgendaMonthView /></WorkRoute>} />
            <Route path="cestino" element={<TaskTrashView />} />
            {/* D-324: the desktop app's; announced in Work (LC47). */}
            <Route path="pseudonimizzatore" element={<ComingSoon>
              <p className="text-xs font-medium">in arrivo</p>
              <p>Arriverà con l'app da scrivania di LexCraft.</p>
              <p>Prima che un atto entri in una pratica, toglierà i nomi di persone e società e li sostituirà con etichette: all'IA arriveranno meno dati personali e meno informazioni riservate.</p>
              <p>Funzionerà tutto sul tuo computer: il documento originale non uscirà mai.</p>
              <p>I dati con le etichette restano dati personali per il GDPR: lo Pseudonimizzatore riduce il rischio, non sostituisce le altre cautele.</p>
            </ComingSoon>} />
            {/* The knowledge graph of the user's practices, the desktop app's too; announced in Work (LC48). */}
            <Route path="grafo-pratiche" element={<ComingSoon>
              <p className="text-xs font-medium">in arrivo</p>
              <p>Arriverà con l'app da scrivania di LexCraft.</p>
              <p>Mostrerà come le tue pratiche si collegano attraverso le norme, le sentenze e le massime che usi: per esempio, in quali pratiche hai già citato un articolo e con quali argomenti.</p>
              <p>Lo vedrai solo tu, e collegherà le pratiche attraverso le fonti, non attraverso i nomi dei clienti.</p>
            </ComingSoon>} />
          </Route>
          {/* Work's gestionale: siblings of the planner's `work` route, under their own frame (`WorkPage`), only while the core answers `/api/work/status`; else the planner. */}
          <Route element={<WorkPage />}>
            <Route path="work/quadro" element={<WorkRoute><WorkQuadroView /></WorkRoute>} />
            <Route path="work/registro" element={<WorkRoute><WorkRegisterView /></WorkRoute>} />
            <Route path="work/registro/:code" element={<WorkRoute><WorkPracticePage /></WorkRoute>} />
            {/* «Atti» (the telematic filings) is at /work/depositi: /work/atti stays LC53's redirect below. */}
            <Route path="work/depositi" element={<WorkRoute><WorkActsView /></WorkRoute>} />
            {/* The address book, the hours, what is to bill and the fees: each an area's folder of `features/work/` (phase 0 of the Work UI plan). */}
            <Route path="work/rubrica" element={<WorkRoute><WorkRubricaView /></WorkRoute>} />
            <Route path="work/contabilita" element={<WorkRoute><WorkContabilitaView /></WorkRoute>} />
          </Route>
          {/* The Agenda took the old Agenda, the Allarmi («Avvisi», a band of the Agenda) and the person's and area's pages (its filters). */}
          <Route path="work/agenda" element={<Navigate to="/work/prossimi" replace />} />
          <Route path="work/allarmi" element={<Navigate to="/work/scadenziario?avvisi=tutti" replace />} />
          <Route path="work/persona/:person" element={<PersonRedirect />} />
          <Route path="work/area/:area" element={<AreaRedirect />} />
          {/* «Regole e liste» left Work's tabs: Impostazioni's «Work» part is where it lives (the gate decides where it leads). */}
          <Route path="work/impostazioni" element={<WorkSettingsRedirect />} />
          {/* LC53: the act editor is gone; its addresses lead to the act's dossier («Atti» tab), else to the dossiers. */}
          <Route path="work/atti" element={<Navigate to="/pratiche" replace />} />
          <Route path="work/atti/:id" element={<OldAttoRedirect />} />
          <Route path="history" element={<HistoryView />} />
          <Route path="segnalibri" element={<BookmarksPage />} />
          <Route path="environments" element={<EnvironmentsRedirect />} />
          {/* The Forum's two areas: «Dossier pubblici» at its old address, «Community» with one discussion at its own. */}
          <Route path="forum" element={<BulletinBoardPage />} />
          <Route path="forum/community" element={<ForumCommunityPage />} />
          <Route path="forum/community/passaggi" element={<ForumCommunityPage view="passages" />} />
          <Route path="forum/community/:threadId" element={<ForumCommunityPage />} />
          {/* The Community's moderation: the page asks the server, which answers its moderators alone. */}
          <Route path="forum/moderazione" element={<ForumModerationPage />} />
          <Route path="forum/moderazione/profili" element={<ForumModerationPage area="profiles" />} />
          <Route path="forum/moderazione/schede" element={<ForumModerationPage area="cards" />} />
          {/* The Forum's profile, behind the server's switch `forum_identity`: off, both go back to the Community. */}
          <Route path="forum/profilo" element={<ForumProfilePage />} />
          <Route path="forum/profili/:profileId" element={<ForumPublicProfilePage />} />
          {/* The app's documents' page (G-792: not the acts'), the analysis one of its tabs; neither is the web's. */}
          <Route path="documents" element={<DocumentsRoute />} />
          <Route path="documents/analizza" element={<DocumentReviewPage />} />
          {/* «Prassi e autorità» and a measure's page: `/provvedimenti/garante-privacy/2023-03-30/112` (golden file, `measures`) */}
          <Route path="provvedimenti" element={<AuthoritiesPage />} />
          <Route path="provvedimenti/*" element={<MeasurePage />} />
          <Route path="rassegne" element={<RassegneSearchPage />} />
          <Route path="rassegne/volumi" element={<RassegneVolumesPage />} />
          <Route path="rassegne/volumi/:volume" element={<RassegneVolumesPage />} />
          <Route path="rassegne/volumi/:volume/:sezione" element={<RassegneVolumesPage />} />
          <Route path="considerando" element={<RecitalsPage />} />
          {/* How to connect an AI application through MCP, and the connected ones (user menu). */}
          <Route path="collega-app" element={<ConnectAiAppPage />} />
          <Route path="impostazioni" element={<SettingsPage />} />
          {/* Amministrazione, a page in the shell like Impostazioni (LC93); the same guard as when it stood alone. */}
          <Route path="admin/*" element={<AdminRoute><AdminPage /></AdminRoute>} />
          {/* The old addresses (D-235): no guard of their own, the new address keeps it. The more specific first:
              /merlt/qa and /merlt/chiedi go to the graph. */}
          <Route path="opus/*" element={<MovedTo from="/opus" to="/work" />} />
          {/* LC48: Work's «Oggi» is «Scadenziario», the «Anonimizzatore» the «Pseudonimizzatore». */}
          <Route path="work/oggi/*" element={<MovedTo from="/work/oggi" to="/work/scadenziario" />} />
          <Route path="work/anonimizzatore/*" element={<MovedTo from="/work/anonimizzatore" to="/work/pseudonimizzatore" />} />
          {/* T169: «Ore», «Da fatturare» and «Compensi» are the tabs of one window, «Contabilità». */}
          <Route path="work/ore" element={<Navigate replace to="/work/contabilita?scheda=voci" />} />
          <Route path="work/da-fatturare" element={<Navigate replace to="/work/contabilita?scheda=da-fatturare" />} />
          <Route path="work/compensi" element={<Navigate replace to="/work/contabilita" />} />
          <Route path="studia/*" element={<MovedTo from="/studia" to="/learn" />} />
          <Route path="merlt/qa" element={<MovedTo from="/merlt/qa" to="/labs/grafo" />} />
          <Route path="merlt/chiedi" element={<MovedTo from="/merlt/chiedi" to="/labs/grafo" />} />
          <Route path="merlt/*" element={<MovedTo from="/merlt" to="/labs" />} />
          <Route path="grafo/*" element={<MovedTo from="/grafo" to="/labs/grafo" />} />
          {/* LC60: «Dossier» is «Pratiche»; a dossier's link keeps its query (`?dossier=`, `vista`) and its anchor. */}
          <Route path="dossier/*" element={<MovedTo from="/dossier" to="/pratiche" />} />
          {/* The MERL-T pages are development addresses (spec D6): without the development mode they
              lead to «/». The server's guards (consent, validators, admins) stay the real barrier. */}
          <Route
            path="labs"
            element={
              <DevRoute>
                <Suspense fallback={<div className="p-6 text-sm text-slate-500">Caricamento…</div>}>
                  <MerltHubPage />
                </Suspense>
              </DevRoute>
            }
          />
          <Route
            path="labs/contribuisci"
            element={
              <DevRoute>
                <Suspense fallback={<div className="p-6 text-sm text-slate-500">Caricamento…</div>}>
                  <ContribPage />
                </Suspense>
              </DevRoute>
            }
          />
          <Route
            path="labs/valida"
            element={
              <DevRoute>
                <Suspense fallback={<div className="p-6 text-sm text-slate-500">Caricamento…</div>}>
                  <ValidationPage />
                </Suspense>
              </DevRoute>
            }
          />
          {/* Slice 4 absorb (Decision A): the Q&A page is gone — the graph is the SOLE deliberation surface; the old
              ask addresses (/merlt/qa, /merlt/chiedi) lead here, above. */}
          <Route
            path="labs/grafo"
            element={
              <DevRoute>
                <Suspense fallback={<div className="p-6 text-sm text-slate-500">Caricamento…</div>}>
                  <GraphExplorerPage />
                </Suspense>
              </DevRoute>
            }
          />
          {/* Learn (VisuaLex Studia): behind VITE_FEATURE_STUDIA; /learn opens the review; percorsi the courses; progressi the data; valida is the validators' queue. */}
          {isStudiaEnabled() && (
            <Route
              path="learn"
              element={<StudiaPage />}
            >
              {/* Learn's views have no Suspense of their own (LC98): a change of view is the router's transition, so the view
                  left stays until the coming one's code is there, and `ViewSlide` slides it in with its content. The lessons
                  keep their frame's `LessonLoading`. */}
              <Route index element={<Navigate to="ripasso" replace />} />
              <Route path="ripasso" element={<ReviewHome />} />
              <Route path="ripasso/sessione" element={<Suspense fallback={<LessonLoading />}><ReviewSession /></Suspense>} />
              {/* The short lesson of a subject (LC63), the lesson's frame as the review's. */}
              <Route path="lezione" element={<Suspense fallback={<LessonLoading />}><LessonSession /></Suspense>} />
              {/* «Percorsi» (courses spec §6): drawn only while the switch `lingo_courses` is on, else back to Oggi. */}
              <Route path="percorsi" element={<CoursesView />} />
              <Route path="percorsi/nuovo" element={<NewCoursePage />} />
              <Route path="percorsi/:id" element={<CoursePage />} />
              {/* A module's session (courses spec §6.5), the lesson's frame as the review's. */}
              <Route path="percorsi/:id/moduli/:moduloId" element={<Suspense fallback={<LessonLoading />}><ModuleSession /></Suspense>} />
              {/* The course's final exam (LC9), in the same frame. */}
              <Route path="percorsi/:id/esami/:esameId" element={<Suspense fallback={<LessonLoading />}><ExamSession /></Suspense>} />
              {/* The exam traces (spec 2026-12-03-learn-exam-traces-design): only while the switch `lingo_traces` is on. */}
              <Route path="tracce" element={<TracesView />} />
              <Route path="tracce/:id" element={<TracePage />} />
              {/* The simulation of the written test on a trace, in the lesson's frame. */}
              <Route path="tracce/:id/simulazione" element={<Suspense fallback={<LessonLoading />}><SimulationPage /></Suspense>} />
              <Route path="progressi" element={<ProgressPage />} />
              <Route path="comunita" element={<CommunityView />} />
              <Route path="comunita/:id" element={<CommunityView />} />
              <Route path="schede" element={<MyCardsView />} />
              <Route path="schede/:id" element={<MyCardsView />} />
              <Route path="valida" element={<ValidationQueueView />} />
            </Route>
          )}
          {/* Learn's own «Attività» (LC130): Work's planner page and views, with the «studio» tasks. */}
          {isStudiaEnabled() && (
            <Route path="learn/attivita" element={<OpusPage />}>
              <Route index element={<Navigate to="scadenziario" replace />} />
              <Route path="scadenziario" element={<TodayView />} />
              <Route path="prossimi" element={<UpcomingView />} />
              <Route path="ingresso" element={<InboxView />} />
              <Route path="cestino" element={<TaskTrashView />} />
            </Route>
          )}
          {/* The Forum's own «Attività» (Luca 27-11): the same page and views, with the «forum» tasks. */}
          <Route path="forum/attivita" element={<OpusPage />}>
            <Route index element={<Navigate to="scadenziario" replace />} />
            <Route path="scadenziario" element={<TodayView />} />
            <Route path="prossimi" element={<UpcomingView />} />
            <Route path="ingresso" element={<InboxView />} />
            <Route path="cestino" element={<TaskTrashView />} />
          </Route>
          <Route path="sentenze" element={<DecisionAddress />} />
          <Route path="sentenze/:corte/:numero/:anno" element={<DecisionAddress />} />
          {/* Global 404 catch-all (inside the layout: sidebar stays visible) */}
          <Route path="*" element={<NotFoundPage />} />
        </Route>

      </Routes>
    </BrowserRouter>
  );
}

export default App;
