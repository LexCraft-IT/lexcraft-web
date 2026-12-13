// The views of Work in three levels, in one module so `OpusViews` carries them in Opus's chunk (`pageCode.ts`): the
// shared pieces are imported from their own files.
export { WorkQuadroView } from './WorkQuadroView';
export { WorkRegisterView } from './WorkRegisterView';
export { WorkPracticePage } from './WorkPracticePage';
export { AgendaMonthView } from './AgendaMonthView';
export { WorkActsView } from './WorkActsView';
export { PersonRedirect, AreaRedirect } from './WorkLegacyRedirects';
export { WorkSettingsSection } from './WorkSettingsSection';
export { WorkSettingsRedirect } from './WorkSettingsRedirect';
export { WorkRoute } from './WorkRoute';
export { WorkRubricaView } from './rubrica';
export { WorkOreView } from './tempo';
export { WorkDaFatturareView, WorkCompensiView } from './addebiti';
