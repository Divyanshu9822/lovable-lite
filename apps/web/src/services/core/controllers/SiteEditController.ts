import { SiteMap, MultiPageFiles, EditPlan } from '@/types';
import { identifyEditTargets, executeEditPlan } from '@/services/core/editing/siteEditService';
import { validatePrompt, validateSiteMap } from '@/services/infrastructure/validation';
import { unwrapSectionCode } from '@/utils/sectionPlaceholders';

export interface SiteEditResult {
  affectedPages: string[];
  changeDescription: string;
}

export interface EditProgressTracker {
  setEditing: (isEditing: boolean) => void;
  setEditProgress: (
    progress: Partial<{
      current: number;
      total: number;
      currentSection?: string;
      affectedPages?: Array<{
        id: string;
        title: string;
        sections: Array<{
          id: string;
          name: string;
          status: 'pending' | 'editing' | 'completed';
        }>;
      }>;
    }>
  ) => void;
  setSiteMap: (siteMap: SiteMap) => void;
  setSiteFiles: (files: MultiPageFiles) => void;
}

export interface SiteEditStorageService {
  getComposedSiteFiles: (siteMap: SiteMap) => Promise<MultiPageFiles>;
  saveProjectToStorage: () => Promise<void>;
}

/**
 * Centralized controller for AI-powered site editing.
 * Encapsulates the complete site editing workflow from prompt to final updates.
 */
export class SiteEditController {
  constructor(
    private progressTracker: EditProgressTracker,
    private storageService: SiteEditStorageService
  ) {}

  /**
   * Main site editing flow
   * @param prompt - User's edit prompt
   * @param siteMap - Current site map to edit
   * @returns Edit result with affected pages and change description
   */
  async editSite(prompt: string, siteMap: SiteMap): Promise<SiteEditResult> {
    try {
      validatePrompt(prompt);
      validateSiteMap(siteMap);

      this.progressTracker.setEditing(true);
      this.progressTracker.setEditProgress({
        current: 0,
        total: 0,
        currentSection: 'Planning site edits...',
        affectedPages: [],
      });

      // Step 1: Plan which pages and sections to edit
      const editPlan = await this.planEdits(prompt, siteMap);

      // Step 2: Prepare affected pages structure for progress tracking
      const affectedPagesStructure = this.buildAffectedPagesStructure(editPlan, siteMap);

      // Step 3: Mark sections for editing and update progress
      const preparedSiteMap = this.prepareSiteMapForEditing(
        siteMap,
        editPlan,
        affectedPagesStructure
      );

      // Step 4: Execute the edits
      const editResults = await this.executeEdits(
        editPlan,
        preparedSiteMap,
        prompt,
        affectedPagesStructure
      );

      // Step 5: Apply edits to site map
      const updatedSiteMap = await this.updateSiteMap(preparedSiteMap, editResults);

      // Step 6: Finalize edits
      await this.finalizeEdits(updatedSiteMap, editPlan);

      return {
        affectedPages: Array.from(
          new Set(
            editPlan.sections.map((s) => {
              // Find which page contains this section
              for (const page of siteMap.pages) {
                if (page.sections?.some((section) => section.id === s.sectionId)) {
                  return page.id;
                }
              }
              return 'shared'; // For shared components
            })
          )
        ),
        changeDescription: editPlan.summary,
      };
    } catch (error) {
      console.error('Site edit controller error:', error);
      this.progressTracker.setEditing(false);
      this.progressTracker.setEditProgress({
        current: 0,
        total: 0,
        affectedPages: [],
      });
      throw error;
    }
  }

  /**
   * Step 1: Plan which sections need editing
   */
  private async planEdits(prompt: string, siteMap: SiteMap): Promise<EditPlan> {
    const editPlan = await identifyEditTargets(prompt, siteMap);

    if (editPlan.sections.length === 0) {
      throw new Error('Could not identify any sections to edit. Please be more specific.');
    }

    return editPlan;
  }

  /**
   * Step 2: Build affected pages structure for progress tracking
   */
  private buildAffectedPagesStructure(
    editPlan: EditPlan,
    siteMap: SiteMap
  ): Array<{
    id: string;
    title: string;
    sections: Array<{
      id: string;
      name: string;
      status: 'pending' | 'editing' | 'completed';
    }>;
  }> {
    const affectedPagesMap = new Map<
      string,
      {
        id: string;
        title: string;
        sections: Array<{
          id: string;
          name: string;
          status: 'pending' | 'editing' | 'completed';
        }>;
      }
    >();

    editPlan.sections.forEach((planSection) => {
      // Handle shared components
      if (planSection.sectionId === siteMap.sharedNavbar?.id) {
        if (!affectedPagesMap.has('shared-navbar')) {
          affectedPagesMap.set('shared-navbar', {
            id: 'shared-navbar',
            title: 'Shared Navigation',
            sections: [],
          });
        }
        affectedPagesMap.get('shared-navbar')!.sections.push({
          id: siteMap.sharedNavbar.id,
          name: siteMap.sharedNavbar.name,
          status: 'pending',
        });
        return;
      }

      if (planSection.sectionId === siteMap.sharedFooter?.id) {
        if (!affectedPagesMap.has('shared-footer')) {
          affectedPagesMap.set('shared-footer', {
            id: 'shared-footer',
            title: 'Shared Footer',
            sections: [],
          });
        }
        affectedPagesMap.get('shared-footer')!.sections.push({
          id: siteMap.sharedFooter.id,
          name: siteMap.sharedFooter.name,
          status: 'pending',
        });
        return;
      }

      // Handle regular page sections
      for (const page of siteMap.pages) {
        const section = page.sections?.find((s) => s.id === planSection.sectionId);
        if (section) {
          if (!affectedPagesMap.has(page.id)) {
            affectedPagesMap.set(page.id, {
              id: page.id,
              title: page.title,
              sections: [],
            });
          }
          affectedPagesMap.get(page.id)!.sections.push({
            id: section.id,
            name: section.name,
            status: 'pending',
          });
          break;
        }
      }
    });

    return Array.from(affectedPagesMap.values());
  }

  /**
   * Step 3: Prepare site map for editing
   */
  private prepareSiteMapForEditing(
    siteMap: SiteMap,
    editPlan: EditPlan,
    affectedPages: Array<{
      id: string;
      title: string;
      sections: Array<{
        id: string;
        name: string;
        status: 'pending' | 'editing' | 'completed';
      }>;
    }>
  ): SiteMap {
    const updatedSiteMap = {
      ...siteMap,
      pages: siteMap.pages.map((page) => {
        const updatedSections =
          page.sections?.map((section) => {
            const isInEditPlan = editPlan.sections.some((es) => es.sectionId === section.id);
            return {
              ...section,
              isInEditPlan: isInEditPlan,
              isGenerating: false,
              isGenerated: isInEditPlan ? false : section.isGenerated,
            };
          }) || [];

        return {
          ...page,
          sections: updatedSections,
        };
      }),
    };

    this.progressTracker.setSiteMap(updatedSiteMap);
    this.progressTracker.setEditProgress({
      current: 0,
      total: editPlan.sections.length,
      currentSection: 'Planning complete',
      affectedPages: affectedPages,
    });

    return updatedSiteMap;
  }

  /**
   * Step 4: Execute the edits
   */
  private async executeEdits(
    editPlan: EditPlan,
    siteMap: SiteMap,
    prompt: string,
    initialAffectedPages: Array<{
      id: string;
      title: string;
      sections: Array<{
        id: string;
        name: string;
        status: 'pending' | 'editing' | 'completed';
      }>;
    }>
  ): Promise<Map<string, { html: string; css: string; js: string }>> {
    let currentSiteMap = siteMap;
    let completedCount = 0;
    let currentAffectedPages = [...initialAffectedPages];

    // Create enhanced progress update function
    const updateProgress = (sectionId: string, status: 'editing' | 'updated' | 'failed') => {
      // Find section name for progress display
      let sectionName = '';
      let currentSection = status === 'editing' ? 'Editing section...' : undefined;

      // Look for section in pages
      for (const page of currentSiteMap.pages) {
        const section = page.sections?.find((s) => s.id === sectionId);
        if (section) {
          sectionName = section.name;
          currentSection = status === 'editing' ? `Editing ${section.name}...` : undefined;
          break;
        }
      }

      // Check shared components
      if (!sectionName) {
        if (currentSiteMap.sharedNavbar?.id === sectionId) {
          sectionName = currentSiteMap.sharedNavbar.name;
          currentSection = status === 'editing' ? `Editing ${sectionName}...` : undefined;
        } else if (currentSiteMap.sharedFooter?.id === sectionId) {
          sectionName = currentSiteMap.sharedFooter.name;
          currentSection = status === 'editing' ? `Editing ${sectionName}...` : undefined;
        }
      }

      // Update site map with section state changes
      const updatedPages = currentSiteMap.pages.map((page) => ({
        ...page,
        sections:
          page.sections?.map((section) => {
            if (section.id === sectionId) {
              return {
                ...section,
                isGenerating: status === 'editing',
                isGenerated: status === 'updated',
              };
            }
            return section;
          }) || [],
      }));

      // Update shared components if they're being edited
      let updatedNavbar = currentSiteMap.sharedNavbar;
      let updatedFooter = currentSiteMap.sharedFooter;

      if (currentSiteMap.sharedNavbar?.id === sectionId) {
        updatedNavbar = {
          ...currentSiteMap.sharedNavbar,
          isGenerating: status === 'editing',
          isGenerated: status === 'updated',
        };
      }

      if (currentSiteMap.sharedFooter?.id === sectionId) {
        updatedFooter = {
          ...currentSiteMap.sharedFooter,
          isGenerating: status === 'editing',
          isGenerated: status === 'updated',
        };
      }

      // Update affected pages structure for EditProgress component
      currentAffectedPages = currentAffectedPages.map((page) => ({
        ...page,
        sections: page.sections.map((section) => {
          if (section.id === sectionId) {
            return {
              ...section,
              status:
                status === 'editing' ? 'editing' : status === 'updated' ? 'completed' : 'pending',
            };
          }
          return section;
        }),
      }));

      if (status === 'updated') {
        completedCount++;
      }

      // Update the current site map
      currentSiteMap = {
        ...currentSiteMap,
        pages: updatedPages,
        sharedNavbar: updatedNavbar,
        sharedFooter: updatedFooter,
      };

      // Update progress tracker with both site map and affected pages
      this.progressTracker.setSiteMap(currentSiteMap);
      this.progressTracker.setEditProgress({
        current: completedCount,
        total: editPlan.sections.length,
        currentSection: currentSection,
        affectedPages: currentAffectedPages,
      });
    };

    return await executeEditPlan(prompt, siteMap, updateProgress);
  }

  /**
   * Step 5: Apply edits to site map
   */
  private async updateSiteMap(
    siteMap: SiteMap,
    editResults: Map<string, { html: string; css: string; js: string }>
  ): Promise<SiteMap> {
    // Check if shared components were edited
    const editedNavbar = editResults.get(siteMap.sharedNavbar?.id || '');
    const editedFooter = editResults.get(siteMap.sharedFooter?.id || '');

    const updatedSiteMap = {
      ...siteMap,
      // Update shared navbar if edited
      sharedNavbar: editedNavbar
        ? {
            ...siteMap.sharedNavbar!,
            html: editedNavbar.html,
            css: editedNavbar.css,
            js: editedNavbar.js,
            isGenerated: true,
            isGenerating: false,
          }
        : siteMap.sharedNavbar,
      // Update shared footer if edited
      sharedFooter: editedFooter
        ? {
            ...siteMap.sharedFooter!,
            html: editedFooter.html,
            css: editedFooter.css,
            js: editedFooter.js,
            isGenerated: true,
            isGenerating: false,
          }
        : siteMap.sharedFooter,
      // Update page sections
      pages: siteMap.pages.map((page) => ({
        ...page,
        sections:
          page.sections?.map((section) => {
            const editedSection = editResults.get(section.id);
            if (editedSection) {
              // Unwrap the section code from placeholders for storage in state
              const unwrappedHtml = unwrapSectionCode(editedSection.html, section.id, 'html');
              const unwrappedCss = unwrapSectionCode(editedSection.css, section.id, 'css');
              const unwrappedJs = unwrapSectionCode(editedSection.js, section.id, 'js');

              return {
                ...section,
                html: unwrappedHtml || editedSection.html,
                css: unwrappedCss || editedSection.css,
                js: unwrappedJs || editedSection.js,
                isGenerating: false,
                isGenerated: true,
                isInEditPlan: false,
              };
            }
            return {
              ...section,
              isInEditPlan: false,
            };
          }) || [],
      })),
    };

    this.progressTracker.setSiteMap(updatedSiteMap);
    return updatedSiteMap;
  }

  /**
   * Step 6: Finalize edits
   */
  private async finalizeEdits(siteMap: SiteMap, editPlan: EditPlan): Promise<void> {
    this.progressTracker.setEditing(false);
    this.progressTracker.setEditProgress({
      current: editPlan.sections.length,
      total: editPlan.sections.length,
      affectedPages: [], // Reset affected pages since we're done
    });

    // Recompose site files after edits
    const composedFiles = await this.storageService.getComposedSiteFiles(siteMap);
    this.progressTracker.setSiteFiles(composedFiles);

    // Save changes to storage
    await this.storageService.saveProjectToStorage();
  }
}
