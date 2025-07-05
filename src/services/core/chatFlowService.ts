import { useAppStore } from '../../store';
import { Message } from '../../types';

export class ChatFlowService {
  /**
   * Orchestrates the complete site edit flow.
   * Manages site-wide editing with proper state management and progress tracking.
   * @param prompt - The user prompt to edit the site
   */
  static async executeSiteEditFlow(
    prompt: string
  ): Promise<{ affectedPages: string[]; changeDescription: string }> {
    const store = useAppStore.getState();

    try {
      const editResult = await store.editSiteByPrompt(prompt);

      await this.waitForSiteEditCompletion();

      return editResult;
    } catch (error) {
      console.error('Site edit flow error:', error);
      throw error;
    }
  }

  /**
   * Wait for site edit to complete.
   * Polls the store state until editing is finished or times out.
   * @returns Promise that resolves when edit completes
   */
  private static waitForSiteEditCompletion(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Site edit timeout'));
      }, 300000); // 5 minutes for site edits

      const checkEdit = () => {
        const state = useAppStore.getState();
        if (!state.isEditing) {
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
   * @param editResult - The result of the site edit operation
   * @returns Formatted edit success message object
   */
  static createSiteEditSuccessMessage(editResult: {
    affectedPages: string[];
    changeDescription: string;
  }): Message {
    const state = useAppStore.getState();
    const siteMap = state.siteMap;

    if (!siteMap) {
      throw new Error('No site map available');
    }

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
    siteMap: {
      pages: Array<{
        id: string;
        sections?: Array<{ id: string; name: string; isGenerated?: boolean }>;
      }>;
    }
  ) {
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
   * @param error - The error that occurred
   * @returns Formatted error message object
   */
  static createErrorMessage(error: Error): Message {
    return {
      id: (Date.now() + 1).toString(),
      type: 'assistant',
      content: error.message || 'An error occurred while processing your request.',
      timestamp: new Date(),
    };
  }
}
