import { useAppStore } from '../store';
import { Message, GeneratedFiles } from '../types';

export class ChatFlowService {
  /**
   * Orchestrates the complete page generation flow
   */
  static async executeGenerationFlow(prompt: string): Promise<void> {
    const store = useAppStore.getState();
    
    try {
      // Start generation
      await store.generatePage(prompt);
      
      // Wait for planning to complete using store subscription
      await this.waitForPlanningCompletion();
      
      // Add system message after planning completes
      const planCompleteMessage: Message = {
        id: 'plan-complete-' + Date.now().toString(),
        type: 'assistant',
        content: 'Plan created! Generating sections...',
        timestamp: new Date(),
      };
      store.addMessage(planCompleteMessage);
      
      // Save plan to database immediately after planning
      await this.savePlanToDatabase();
      
      // Wait for generation to complete
      await this.waitForGenerationCompletion();
      
      // Handle completion
      await this.handleGenerationCompletion();
      
    } catch (error) {
      console.error('Generation flow error:', error);
      throw error;
    }
  }

  /**
   * Orchestrates the complete page generation flow with single message updates
   */
  static async executeGenerationFlowWithUpdates(prompt: string, messageId: string): Promise<void> {
    const store = useAppStore.getState();
    
    try {
      // Start generation
      await store.generatePage(prompt);
      
      // Wait for planning to complete using store subscription
      await this.waitForPlanningCompletion();
      
      // Update message after planning completes
      store.updateMessage(messageId, {
        content: 'Plan created! Generating sections...',
        timestamp: new Date()
      });
      
      // Save plan to database immediately after planning
      await this.savePlanToDatabase();
      
      // Wait for generation to complete
      await this.waitForGenerationCompletion();
      
      // Handle completion and update final message
      const composedPage = await this.handleGenerationCompletion();
      const successMessage = this.createGenerationSuccessMessage(composedPage);
      
      // Update the message with final success content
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
   * Orchestrates the edit flow
   */
  static async executeEditFlow(prompt: string): Promise<{ sectionId: string; sectionName: string; changeDescription: string }> {
    const store = useAppStore.getState();
    
    try {
      // Execute edit
      const editResult = await store.editSectionByPrompt(prompt);
      
      // Wait for edit completion
      await this.waitForEditCompletion();
      
      // Handle edit completion
      await this.handleEditCompletion();
      
      return editResult;
    } catch (error) {
      console.error('Edit flow error:', error);
      throw error;
    }
  }

  /**
   * Wait for planning phase to complete using store subscription
   */
  private static waitForPlanningCompletion(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Planning timeout'));
      }, 60000); // 1 minute timeout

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
   * Wait for generation to complete
   */
  private static waitForGenerationCompletion(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Generation timeout'));
      }, 300000); // 5 minute timeout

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
   * Wait for edit to complete
   */
  private static waitForEditCompletion(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Edit timeout'));
      }, 180000); // 3 minute timeout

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
   * Save plan to database after planning completes
   */
  private static async savePlanToDatabase(): Promise<void> {
    const state = useAppStore.getState();
    
    if (state.currentProject && state.plan) {
      try {
        await state.updateProject({ html: '', css: '', js: '' }, state.plan);
        console.log('Plan saved to database after planning phase');
      } catch (error) {
        console.warn('Failed to save plan after planning:', error);
        // Continue even if plan save fails
      }
    }
  }

  /**
   * Handle generation completion - compose page and save to database
   */
  private static async handleGenerationCompletion(): Promise<GeneratedFiles> {
    const state = useAppStore.getState();
    
    // Get composed page
    const composedPage = await state.getComposedPage();
    
    // Update project in database
    if (state.currentProject) {
      await state.updateProject(composedPage, state.plan);
    }
    
    return composedPage;
  }

  /**
   * Handle edit completion - compose page and save to database
   */
  private static async handleEditCompletion(): Promise<GeneratedFiles> {
    const state = useAppStore.getState();
    
    // Get composed page
    const composedPage = await state.getComposedPage();
    
    // Update project in database
    if (state.currentProject) {
      await state.updateProject(composedPage, state.plan);
      console.log('Project updated in database after edit completion');
    }
    
    return composedPage;
  }

  /**
   * Create success message for generation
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
   * Create success message for edit
   */
  static createEditSuccessMessage(
    editResult: { sectionId: string; sectionName: string; changeDescription: string },
    composedPage: GeneratedFiles
  ): Message {
    const state = useAppStore.getState();
    
    // Get the sections that were updated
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
   * Create error message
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
