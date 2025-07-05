// Core services organized by responsibility
export * from './orchestration';
export * from './generation';
export * from './editing';
export * from './composition';

// Legacy exports for backward compatibility during migration
// TODO: Remove these once all consumers are updated
export { generateSitePlan } from './generation/sitePlanningService';
export { generatePagePlan, generateSection } from './generation/pageGenerationService';
export { identifyEditTargets, regenerateSection, executeEditPlan } from './editing/siteEditService';
export {
  composeSite,
  convertToStorageFormat,
  convertFromStorageFormat,
  getPageFileName,
  createSiteZipStructure,
} from './composition';
export { generateSharedNavbar, generateSharedFooter } from './generation/sharedComponentService';
export { SiteEditOrchestrator, SiteGenerationOrchestrator } from './orchestration';
