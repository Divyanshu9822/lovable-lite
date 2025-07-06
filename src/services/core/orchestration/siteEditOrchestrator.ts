import { SiteMap, Message } from '@/types';
import { createErrorMessage } from '@/services/infrastructure/errors';
import { validatePrompt, validateSiteMap } from '@/services/infrastructure/validation';

export interface SiteEditDependencies {
  editSiteByPrompt: (
    prompt: string
  ) => Promise<{ affectedPages: string[]; changeDescription: string }>;
  isEditing: boolean;
}

/**
 * Orchestrates the complete site edit flow.
 * Manages site-wide editing with proper state management and progress tracking.
 */
export class SiteEditOrchestrator {
  /**
   * Executes the site edit flow with dependency injection
   * @param prompt - The user prompt to edit the site
   * @param dependencies - Injected dependencies for editing operations
   */
  static async executeSiteEditFlow(
    prompt: string,
    dependencies: SiteEditDependencies
  ): Promise<{ affectedPages: string[]; changeDescription: string }> {
    try {
      validatePrompt(prompt);

      const editResult = await dependencies.editSiteByPrompt(prompt);

      await this.waitForSiteEditCompletion(dependencies);

      return editResult;
    } catch (error) {
      console.error('Site edit flow error:', error);
      throw error;
    }
  }

  /**
   * Wait for site edit to complete.
   * Polls the dependencies state until editing is finished or times out.
   */
  private static waitForSiteEditCompletion(dependencies: SiteEditDependencies): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Site edit timeout'));
      }, 300000); // 5 minutes for site edits

      const checkEdit = () => {
        if (!dependencies.isEditing) {
          clearTimeout(timeout);
          resolve();
        } else {
          setTimeout(checkEdit, 1000);
        }
      };

      checkEdit();
    });
  }

  /**
   * Create success message for site edit.
   * Builds a formatted success message for site edit operations with change details.
   */
  static createSiteEditSuccessMessage(
    editResult: { affectedPages: string[]; changeDescription: string },
    siteMap: SiteMap
  ): Message {
    validateSiteMap(siteMap);

    const affectedPageNames = editResult.affectedPages.map((pageId) => {
      const page = siteMap.pages.find((p) => p.id === pageId);
      return page?.title || pageId;
    });

    let editSuccessMessage = `✅ Site updated successfully!\n\n`;
    editSuccessMessage += `Applied changes across ${editResult.affectedPages.length} page(s): ${affectedPageNames.join(', ')}.\n\n`;
    editSuccessMessage += `Changes made: ${editResult.changeDescription}`;

    return {
      id: (Date.now() + 1).toString(),
      type: 'assistant',
      content: editSuccessMessage,
      timestamp: new Date(),
      siteMap: siteMap,
      editResult: {
        updatedSections: this.getUpdatedSectionsFromPages(editResult.affectedPages, siteMap),
      },
    };
  }

  /**
   * Extract updated sections information from affected pages
   */
  private static getUpdatedSectionsFromPages(
    affectedPageIds: string[],
    siteMap: SiteMap
  ): Array<{ id: string; name: string }> {
    const updatedSections: Array<{ id: string; name: string }> = [];

    affectedPageIds.forEach((pageId) => {
      const page = siteMap.pages.find((p) => p.id === pageId);
      if (page && page.sections) {
        page.sections.forEach((section) => {
          if (section.isGenerated) {
            updatedSections.push({
              id: section.id,
              name: section.name,
            });
          }
        });
      }
    });

    return updatedSections;
  }

  /**
   * Create error message.
   * Builds a formatted error message from an error object.
   */
  static createErrorMessage(error: Error): Message {
    return createErrorMessage(error);
  }
}
