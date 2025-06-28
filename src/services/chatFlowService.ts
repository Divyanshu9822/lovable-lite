import { useAppStore } from '../store';
import { Message, GeneratedFiles } from '../types';

export class ChatFlowService {
  /**
   * Orchestrates the complete page generation flow.
   * Manages planning, generation, and completion phases with proper state management.
   * @param prompt - The user prompt to generate the page from
   */
  static async executeGenerationFlow(prompt: string): Promise<void> {
    const store = useAppStore.getState();
    
    try {
      await store.generatePage(prompt);
      
      await this.waitForPlanningCompletion();
      
      const planCompleteMessage: Message = {
        id: 'plan-complete-' + Date.now().toString(),
        type: 'assistant',
        content: 'Plan created! Generating sections...',
        timestamp: new Date(),
      };
      store.addMessage(planCompleteMessage);
      
      await this.savePlanToDatabase();
      
      await this.waitForGenerationCompletion();
      
      await this.handleGenerationCompletion();
      
    } catch (error) {
      console.error('Generation flow error:', error);
      throw error;
    }
  }

  /**
   * Orchestrates the complete page generation flow with single message updates.
   * Similar to executeGenerationFlow but updates a single message throughout the process.
   * @param prompt - The user prompt to generate the page from
   * @param messageId - The ID of the message to update with progress
   */
  static async executeGenerationFlowWithUpdates(prompt: string, messageId: string): Promise<void> {
    const store = useAppStore.getState();
    
    try {
      await store.generatePage(prompt);
      
      await this.waitForPlanningCompletion();
      
      store.updateMessage(messageId, {
        content: 'Plan created! Generating sections...',
        timestamp: new Date()
      });
      
      await this.savePlanToDatabase();
      
      await this.waitForGenerationCompletion();
      
      const composedPage = await this.handleGenerationCompletion();
      const successMessage = this.createGenerationSuccessMessage(composedPage);
      
      store.updateMessage(messageId, {
        content: successMessage.content,
        generatedFiles: successMessage.generatedFiles,
        pagePlan: successMessage.pagePlan,
        timestamp: new Date()
      });
      
    } catch (error) {
      console.error('Generation flow error:', error);
      throw error;
    }
  }

  /**
   * Orchestrates the edit flow for modifying existing page sections.
   * Handles section editing, completion waiting, and result processing.
   * @param prompt - The edit prompt describing the changes to make
   * @returns Object containing edit result details
   */
  static async executeEditFlow(prompt: string): Promise<{ sectionId: string; sectionName: string; changeDescription: string }> {
    const store = useAppStore.getState();
    
    try {
      const editResult = await store.editSectionByPrompt(prompt);
      
      await this.waitForEditCompletion();
      
      await this.handleEditCompletion();
      
      return editResult;
    } catch (error) {
      console.error('Edit flow error:', error);
      throw error;
    }
  }

  /**
   * Wait for planning phase to complete using store subscription.
   * Polls the store state until planning is finished or times out.
   * @returns Promise that resolves when planning completes
   */
  private static waitForPlanningCompletion(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Planning timeout'));
      }, 60000);

      const checkPlanning = () => {
        const state = useAppStore.getState();
        if (!state.isPlanning && state.plan) {
          clearTimeout(timeout);
          resolve();
        } else if (!state.isPlanning && !state.plan) {
          clearTimeout(timeout);
          reject(new Error('Planning failed'));
        } else {
          setTimeout(checkPlanning, 100);
        }
      };
      
      checkPlanning();
    });
  }

  /**
   * Wait for generation to complete.
   * Polls the store state until generation is finished or times out.
   * @returns Promise that resolves when generation completes
   */
  private static waitForGenerationCompletion(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Generation timeout'));
      }, 300000);

      const checkGeneration = () => {
        const state = useAppStore.getState();
        if (!state.isPlanning && !state.isGenerating) {
          clearTimeout(timeout);
          resolve();
        } else {
          setTimeout(checkGeneration, 500);
        }
      };
      
      checkGeneration();
    });
  }

  /**
   * Wait for edit to complete.
   * Polls the store state until editing is finished or times out.
   * @returns Promise that resolves when edit completes
   */
  private static waitForEditCompletion(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Edit timeout'));
      }, 180000);

      const checkEdit = () => {
        const state = useAppStore.getState();
        if (!state.isEditing && !state.sections.some(s => s.isGenerating)) {
          clearTimeout(timeout);
          resolve();
        } else {
          setTimeout(checkEdit, 500);
        }
      };
      
      checkEdit();
    });
  }

  /**
   * Save plan to database after planning completes.
   * Updates the current project with the generated plan.
   */
  private static async savePlanToDatabase(): Promise<void> {
    const state = useAppStore.getState();
    
    if (state.currentProject && state.plan) {
      try {
        await state.updateProject({ html: '', css: '', js: '' }, state.plan);
        console.log('Plan saved to database after planning phase');
      } catch (error) {
        console.warn('Failed to save plan after planning:', error);
      }
    }
  }

  /**
   * Handle generation completion - compose page and save to database.
   * Composes the final page from generated sections and updates the project.
   * @returns The composed page files
   */
  private static async handleGenerationCompletion(): Promise<GeneratedFiles> {
    const state = useAppStore.getState();
    
    const composedPage = await state.getComposedPage();
    
    if (state.currentProject) {
      await state.updateProject(composedPage, state.plan);
    }
    
    return composedPage;
  }

  /**
   * Handle edit completion - compose page and save to database.
   * Composes the updated page from edited sections and updates the project.
   * @returns The composed page files
   */
  private static async handleEditCompletion(): Promise<GeneratedFiles> {
    const state = useAppStore.getState();
    
    const composedPage = await state.getComposedPage();
    
    if (state.currentProject) {
      await state.updateProject(composedPage, state.plan);
      console.log('Project updated in database after edit completion');
    }
    
    return composedPage;
  }

  /**
   * Create success message for generation.
   * Builds a formatted success message with section details and any failures.
   * @param composedPage - The generated page files
   * @returns Formatted success message object
   */
  static createGenerationSuccessMessage(composedPage: GeneratedFiles): Message {
    const state = useAppStore.getState();
    const generatedSections = state.sections.filter(s => s.isGenerated);
    const failedSections = state.sections.filter(s => !s.isGenerated);
    
    let successMessage = `✅ Page generated successfully!\n`;
    successMessage += `Sections created: ${generatedSections.map(s => s.name).join(', ')}.\n`;
    
    if (failedSections.length > 0) {
      successMessage += `\n⚠️ Some sections failed to generate: ${failedSections.map(s => s.name).join(', ')}.\n`;
      successMessage += `You can try regenerating these sections individually.`;
    }
    
    return {
      id: (Date.now() + 1).toString(),
      type: 'assistant',
      content: successMessage,
      timestamp: new Date(),
      generatedFiles: composedPage,
      pagePlan: state.plan,
    };
  }

  /**
   * Create success message for edit.
   * Builds a formatted success message for edit operations with change details.
   * @param editResult - The result of the edit operation
   * @param composedPage - The updated page files
   * @returns Formatted edit success message object
   */
  static createEditSuccessMessage(
    editResult: { sectionId: string; sectionName: string; changeDescription: string },
    composedPage: GeneratedFiles
  ): Message {
    const state = useAppStore.getState();
    
    const updatedSections = state.sections
      .filter(section => section.isInEditPlan)
      .map(section => ({
        id: section.id,
        name: section.name
      }));
    
    let editSuccessMessage = `✅ Changes applied successfully!\n`;
    editSuccessMessage += `Updated the "${editResult.sectionName}" section based on your request: "${editResult.changeDescription}".\n`;
    editSuccessMessage += `The changes are now visible in the preview.`;
    
    return {
      id: (Date.now() + 1).toString(),
      type: 'assistant',
      content: editSuccessMessage,
      timestamp: new Date(),
      generatedFiles: composedPage,
      editResult: {
        ...editResult,
        updatedSections: updatedSections
      },
    };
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
