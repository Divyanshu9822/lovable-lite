import { StateCreator } from 'zustand';
import { PagePlan, Section, SectionPlan, SiteMap, MultiPageGenerationProgress, MultiPageFiles } from '../../types';
import { generatePagePlan, generateSection } from '../../services/pageGenService';
import { generateSitePlan, generatePagePlanForSite, generateSectionForSite, shouldGenerateMultiPageSite } from '../../services/siteGenService';
import { composePage } from '../../services/pageComposer';
import { identifyEditTargets, executeEditPlan } from '../../services/pageEditService';
import { parseSectionsFromFiles, hasPlaceholders, unwrapSectionCode } from '../../utils/sectionPlaceholders';
import { composeMultiPageSite } from '../../utils/multiPageUtils';
import { MAX_PARALLEL_LLM_REQUESTS } from '../../config/constants';

export interface GenerationState {
  // Single-page state
  plan?: PagePlan;
  sections: Section[];
  composedFiles: { html: string; css: string; js: string } | null;
  
  // Multi-page state
  siteMap: SiteMap | null;
  multiPageFiles: MultiPageFiles | null;
  isGeneratingMultiPage: boolean;
  multiPageProgress: MultiPageGenerationProgress;
  selectedFile: { type: 'html' | 'css' | 'js' | 'global-css' | 'global-js'; pageId?: string } | null;
  
  // Status flags
  isPlanning: boolean;
  isGenerating: boolean;
  isEditing: boolean;
  
  // Progress tracking
  generationProgress: {
    current: number;
    total: number;
    currentSection?: string;
  };
  
  // Actions
  generatePage: (prompt: string) => Promise<void>;
  generateMultiPageSite: (prompt: string) => Promise<void>;
  regenerateSection: (sectionId: string, originalPrompt: string) => Promise<void>;
  editSectionByPrompt: (userPrompt: string) => Promise<{ sectionId: string; sectionName: string; changeDescription: string }>;
  updateSection: (sectionId: string, updates: Partial<Section>) => void;
  getComposedPage: () => Promise<{ html: string; css: string; js: string }>;
  getComposedMultiPageFiles: () => Promise<MultiPageFiles>;
  setComposedFiles: (files: { html: string; css: string; js: string } | null) => void;
  setMultiPageFiles: (files: MultiPageFiles | null) => void;
  setSelectedFile: (type: string, pageId?: string) => void;
  hasGeneratedPage: () => boolean;
  isMultiPageProject: () => boolean;
  shouldUseMultiPageFlow: (prompt: string) => boolean;
  restorePageStateFromFiles: (files: { html: string; css: string; js: string }, pagePlan?: PagePlan | SiteMap) => void;
  resetGenerationState: () => void;
  
  // Internal helper (not exposed publicly)
  generateSectionsInParallel: (sectionPlans: SectionPlan[], plan: PagePlan, originalPrompt: string) => Promise<{ results: { [key: string]: { html: string; css: string; js: string } }; errors: { [key: string]: Error } }>;
}

export const createGenerationSlice: StateCreator<GenerationState> = (set, get) => ({
  // Initial state
  sections: [],
  composedFiles: null,
  siteMap: null,
  multiPageFiles: null,
  isGeneratingMultiPage: false,
  multiPageProgress: {
    stage: 'planning',
    currentPage: null,
    currentSection: null,
    completedPages: [],
    totalPages: 0,
    currentPageProgress: {
      current: 0,
      total: 0
    }
  },
  selectedFile: null,
  isPlanning: false,
  isGenerating: false,
  isEditing: false,
  generationProgress: {
    current: 0,
    total: 0
  },

  // Helper function to process sections in parallel with concurrency limit
  generateSectionsInParallel: async (
    sectionPlans: SectionPlan[],
    plan: PagePlan,
    originalPrompt: string
  ) => {
    const results: { [key: string]: { html: string; css: string; js: string } } = {};
    const errors: { [key: string]: Error } = {};
    let completedCount = 0;

    // Function to process a single section
    const processSectionBatch = async (batch: SectionPlan[]) => {
      const batchPromises = batch.map(async (sectionPlan) => {
        try {
          // Mark section as generating
          set(state => ({
            sections: state.sections.map(section => 
              section.id === sectionPlan.id 
                ? { ...section, isGenerating: true }
                : section
            ),
            generationProgress: {
              ...state.generationProgress,
              currentSection: sectionPlan.name
            }
          }));

          // Get already generated sections for context
          const currentState = get();
          const generatedSections = currentState.sections.filter(s => s.isGenerated);

          const sectionCode = await generateSection(sectionPlan, plan, originalPrompt, generatedSections);
          results[sectionPlan.id] = sectionCode;
          
          completedCount++;
          
          // Update section with generated code
          set(state => ({
            sections: state.sections.map(section => 
              section.id === sectionPlan.id 
                ? { 
                    ...section, 
                    html: sectionCode.html,
                    css: sectionCode.css,
                    js: sectionCode.js,
                    isGenerated: true,
                    isGenerating: false
                  }
                : section
            ),
            generationProgress: {
              current: completedCount,
              total: sectionPlans.length,
              currentSection: completedCount < sectionPlans.length ? 'Generating...' : undefined
            }
          }));
          
        } catch (error) {
          console.error(`Error generating section ${sectionPlan.name}:`, error);
          errors[sectionPlan.id] = error instanceof Error ? error : new Error('Unknown error');
          completedCount++;
          
          // Mark section as failed but continue with others
          set(state => ({
            sections: state.sections.map(section => 
              section.id === sectionPlan.id 
                ? { 
                    ...section, 
                    html: `<section class="error-section"><h2>Failed to generate ${sectionPlan.name}</h2><p>Please try regenerating this section.</p></section>`,
                    isGenerated: false,
                    isGenerating: false
                  }
                : section
            ),
            generationProgress: {
              current: completedCount,
              total: sectionPlans.length,
              currentSection: completedCount < sectionPlans.length ? 'Generating...' : undefined
            }
          }));
        }
      });

      await Promise.all(batchPromises);
    };

    // Process sections in batches to respect concurrency limit
    for (let i = 0; i < sectionPlans.length; i += MAX_PARALLEL_LLM_REQUESTS) {
      const batch = sectionPlans.slice(i, i + MAX_PARALLEL_LLM_REQUESTS);
      await processSectionBatch(batch);
    }

    return { results, errors };
  },

  generatePage: async (prompt: string) => {
    try {
      // Step 1: Generate plan
      set({
        isPlanning: true,
        sections: [],
        generationProgress: { current: 0, total: 0 }
      });

      const plan = await generatePagePlan(prompt);
      
      // Step 2: Initialize sections and save plan immediately
      const initialSections: Section[] = plan.sections.map(sectionPlan => ({
        id: sectionPlan.id,
        type: sectionPlan.type,
        name: sectionPlan.name,
        html: '',
        css: '',
        js: '',
        isGenerated: false,
        isGenerating: false
      }));

      set({
        plan,
        sections: initialSections,
        isPlanning: false,
        isGenerating: true,
        generationProgress: {
          current: 0,
          total: plan.sections.length
        }
      });

      // Step 3: Generate all sections in parallel with concurrency control
      await get().generateSectionsInParallel(plan.sections, plan, prompt);

      // Step 4: Complete generation
      set({
        isGenerating: false,
        generationProgress: {
          current: plan.sections.length,
          total: plan.sections.length
        }
      });

    } catch (error) {
      console.error('Error in page generation:', error);
      set({
        isPlanning: false,
        isGenerating: false,
        generationProgress: { current: 0, total: 0 }
      });
      throw error;
    }
  },

  generateMultiPageSite: async (prompt: string) => {
    set({
      isGeneratingMultiPage: true,
      multiPageProgress: {
        stage: 'planning',
        currentPage: null,
        currentSection: null,
        completedPages: [],
        totalPages: 0,
        currentPageProgress: { current: 0, total: 0 }
      }
    });

    try {
      // Step 1: Generate site plan
      set({
        multiPageProgress: {
          stage: 'planning',
          currentPage: null,
          currentSection: null,
          completedPages: [],
          totalPages: 0,
          currentPageProgress: { current: 0, total: 0 }
        }
      });

      const siteMap = await generateSitePlan(prompt);
      
      set({
        siteMap,
        multiPageProgress: {
          stage: 'pages',
          currentPage: null,
          currentSection: null,
          completedPages: [],
          totalPages: siteMap.pages.length,
          currentPageProgress: { current: 0, total: 0 }
        }
      });

      // Step 2: Generate each page with sections
      const pagesWithContent = [];
      
      for (const pageInfo of siteMap.pages) {
        set(state => ({
          multiPageProgress: {
            ...state.multiPageProgress,
            stage: 'sections',
            currentPage: pageInfo.title,
            currentSection: null,
            currentPageProgress: { current: 0, total: 0 }
          }
        }));

        // Generate page plan for this specific page
        const pagePlan = await generatePagePlanForSite(pageInfo, siteMap, prompt);
        
        // Initialize sections for this page
        const pageSections: Section[] = [];
        
        set(state => ({
          multiPageProgress: {
            ...state.multiPageProgress,
            currentPageProgress: { current: 0, total: pagePlan.sections.length }
          }
        }));

        // Generate each section for this page
        for (let i = 0; i < pagePlan.sections.length; i++) {
          const sectionPlan = pagePlan.sections[i];
          
          set(state => ({
            multiPageProgress: {
              ...state.multiPageProgress,
              currentSection: sectionPlan.name,
              currentPageProgress: { current: i, total: pagePlan.sections.length }
            }
          }));

          try {
            const sectionContent = await generateSectionForSite(
              sectionPlan,
              pagePlan,
              prompt,
              pageSections,
              siteMap
            );
            
            const section: Section = {
              id: sectionPlan.id,
              type: sectionPlan.type,
              name: sectionPlan.name,
              html: sectionContent.html,
              css: sectionContent.css,
              js: sectionContent.js,
              isGenerated: true,
              isGenerating: false
            };
            
            pageSections.push(section);
          } catch (error) {
            console.error(`Error generating section ${sectionPlan.name}:`, error);
            
            // Add error section
            const errorSection: Section = {
              id: sectionPlan.id,
              type: sectionPlan.type,
              name: sectionPlan.name,
              html: `<section class="error-section"><h2>Failed to generate ${sectionPlan.name}</h2></section>`,
              css: '.error-section { padding: 2rem; text-align: center; color: #e53e3e; }',
              js: '',
              isGenerated: false,
              isGenerating: false
            };
            
            pageSections.push(errorSection);
          }
        }
        
        // Add completed page
        const pageWithSections = {
          ...pageInfo,
          sections: pageSections
        };
        
        pagesWithContent.push(pageWithSections);
        
        // Update completed pages
        set(state => ({
          multiPageProgress: {
            ...state.multiPageProgress,
            completedPages: [...state.multiPageProgress.completedPages, pageInfo.id],
            currentPageProgress: { current: pagePlan.sections.length, total: pagePlan.sections.length }
          }
        }));
      }

      // Step 3: Update site map with generated content
      const completedSiteMap = {
        ...siteMap,
        pages: pagesWithContent
      };

      set({
        siteMap: completedSiteMap,
        selectedFile: { type: 'html', pageId: completedSiteMap.pages[0]?.id },
        multiPageProgress: {
          stage: 'complete',
          currentPage: null,
          currentSection: null,
          completedPages: completedSiteMap.pages.map(p => p.id),
          totalPages: completedSiteMap.pages.length,
          currentPageProgress: { current: 0, total: 0 }
        },
        isGeneratingMultiPage: false
      });

      // Step 4: Compose files for editor and preview
      const composedFiles = await get().getComposedMultiPageFiles();
      set({ multiPageFiles: composedFiles });

    } catch (error) {
      console.error('Error generating multi-page site:', error);
      set({
        isGeneratingMultiPage: false,
        multiPageProgress: {
          stage: 'planning',
          currentPage: null,
          currentSection: null,
          completedPages: [],
          totalPages: 0,
          currentPageProgress: { current: 0, total: 0 }
        }
      });
      throw error;
    }
  },

  regenerateSection: async (sectionId: string, originalPrompt: string) => {
    const { plan } = get();
    if (!plan) return;

    const sectionPlan = plan.sections.find(s => s.id === sectionId);
    if (!sectionPlan) return;

    try {
      // Mark section as generating
      set(state => ({
        sections: state.sections.map(section => 
          section.id === sectionId 
            ? { ...section, isGenerating: true }
            : section
        )
      }));

      // Get already generated sections for context
      const currentState = get();
      const generatedSections = currentState.sections.filter(s => s.isGenerated && s.id !== sectionId);

      const sectionCode = await generateSection(sectionPlan, plan, originalPrompt, generatedSections);
      
      // Update section with new code
      set(state => ({
        sections: state.sections.map(section => 
          section.id === sectionId 
            ? { 
                ...section, 
                html: sectionCode.html,
                css: sectionCode.css,
                js: sectionCode.js,
                isGenerated: true,
                isGenerating: false
              }
            : section
        )
      }));
    } catch (error) {
      console.error(`Error regenerating section:`, error);
      set(state => ({
        sections: state.sections.map(section => 
          section.id === sectionId 
            ? { ...section, isGenerating: false }
            : section
        )
      }));
      throw error;
    }
  },

  editSectionByPrompt: async (userPrompt: string) => {
    const { plan, sections } = get();
    if (!plan || sections.length === 0) {
      throw new Error('No page generated yet. Please generate a page first.');
    }

    try {
      set({
        isEditing: true,
        generationProgress: {
          current: 0,
          total: 0,
          currentSection: 'Planning edits...'
        }
      });

      // Step 1: Plan which sections to edit
      const editPlan = await identifyEditTargets(userPrompt, plan);
      
      if (editPlan.sections.length === 0) {
        throw new Error('Could not identify any sections to edit. Please be more specific.');
      }

      // Step 2: Mark sections that are part of the edit plan
      set(state => ({
        sections: state.sections.map(section => {
          const isInEditPlan = editPlan.sections.some(es => es.sectionId === section.id);
          return {
            ...section,
            isInEditPlan: isInEditPlan,
            isGenerating: false,
            isGenerated: isInEditPlan ? false : section.isGenerated
          };
        }),
        generationProgress: {
          current: 0,
          total: editPlan.sections.length,
          currentSection: 'Planning complete'
        }
      }));

      // Step 3: Create a progress update function
      const updateProgress = (sectionId: string, status: 'editing' | 'updated' | 'failed') => {
        set(state => {
          const completedCount = state.sections.filter(s =>
            s.isInEditPlan && (s.isGenerated || status === 'updated' && s.id === sectionId)
          ).length;
          
          return {
            sections: state.sections.map(section =>
              section.id === sectionId
                ? {
                    ...section,
                    isGenerating: status === 'editing',
                    isGenerated: status === 'updated'
                  }
                : section
            ),
            generationProgress: {
              current: completedCount,
              total: editPlan.sections.length,
              currentSection: status === 'editing' ?
                state.sections.find(s => s.id === sectionId)?.name || 'Editing...' :
                undefined
            }
          };
        });
      };

      // Step 4: Edit all sections in parallel
      const editResults = await executeEditPlan(userPrompt, plan, sections, updateProgress);
      
      // Step 5: Update all sections with edited code (unwrap from placeholders)
      set(state => ({
        sections: state.sections.map(section => {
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
              isGenerated: true
            };
          }
          return {
            ...section,
            isInEditPlan: false
          };
        }),
        isEditing: false,
        generationProgress: {
          current: editPlan.sections.length,
          total: editPlan.sections.length
        }
      }));

      // Return information about the edited sections
      return {
        sectionId: editPlan.sections[0].sectionId,
        sectionName: sections.find(s => s.id === editPlan.sections[0].sectionId)?.name || '',
        changeDescription: editPlan.summary
      };

    } catch (error) {
      console.error('Error editing sections:', error);
      set(state => ({
        isEditing: false,
        sections: state.sections.map(section =>
          ({ ...section, isGenerating: false })
        ),
        generationProgress: {
          current: 0,
          total: 0
        }
      }));
      throw error;
    }
  },

  updateSection: (sectionId: string, updates: Partial<Section>) => {
    set(state => ({
      sections: state.sections.map(section => 
        section.id === sectionId 
          ? { ...section, ...updates }
          : section
      )
    }));
  },

  getComposedPage: async () => {
    const { sections, plan } = get();
    
    // Check if we have a restored project with actual files stored
    const restoredFilesSection = sections.find(s => s.id === 'restored-files');
    if (restoredFilesSection) {
      return {
        html: restoredFilesSection.html,
        css: restoredFilesSection.css || '',
        js: restoredFilesSection.js || ''
      };
    }
    
    // Check if we have a restored project with a single fallback section containing actual files
    if (sections.length === 1 && sections[0].id === 'restored-section') {
      const restoredSection = sections[0];
      return {
        html: restoredSection.html,
        css: restoredSection.css || '',
        js: restoredSection.js || ''
      };
    }
    
    // Filter out the restored-files section for composition
    const sectionsForComposition = sections.filter(s => s.id !== 'restored-files');
    return await composePage(sectionsForComposition, plan);
  },

  getComposedMultiPageFiles: async () => {
    const { siteMap } = get();
    if (!siteMap) {
      throw new Error('No site map available');
    }

    return composeMultiPageSite(siteMap);
  },

  setComposedFiles: (files: { html: string; css: string; js: string } | null) => {
    set({ composedFiles: files });
  },

  setMultiPageFiles: (files: MultiPageFiles | null) => {
    set({ multiPageFiles: files });
  },

  setSelectedFile: (type: string, pageId?: string) => {
    set({
      selectedFile: {
        type: type as 'html' | 'css' | 'js' | 'global-css' | 'global-js',
        pageId
      }
    });
  },

  hasGeneratedPage: () => {
    const { sections, siteMap } = get();
    return (sections.length > 0 && sections.some(s => s.isGenerated)) || (siteMap !== null);
  },

  isMultiPageProject: () => {
    const { siteMap } = get();
    return siteMap !== null;
  },

  shouldUseMultiPageFlow: (prompt: string) => {
    return shouldGenerateMultiPageSite(prompt);
  },

  restorePageStateFromFiles: (files: { html: string; css: string; js: string }, pagePlan?: PagePlan | SiteMap) => {
    const currentState = get();
    
    // Check if this is a SiteMap (multi-page project)
    const isSiteMap = pagePlan && 'siteName' in pagePlan;
    
    if (isSiteMap) {
      // Restore as multi-page project
      set({
        siteMap: pagePlan as SiteMap,
        sections: [],
        plan: undefined,
        selectedFile: { type: 'html', pageId: (pagePlan as SiteMap).pages[0]?.id },
        isPlanning: false,
        isGenerating: false,
        isEditing: false,
        isGeneratingMultiPage: false,
        generationProgress: { current: 0, total: 0 },
        multiPageProgress: {
          stage: 'complete',
          currentPage: null,
          currentSection: null,
          completedPages: [],
          totalPages: (pagePlan as SiteMap).pages.length,
          currentPageProgress: { current: 0, total: 0 }
        }
      });
      
      // Compose multi-page files
      get().getComposedMultiPageFiles().then(composedFiles => {
        set({ multiPageFiles: composedFiles });
      });
      
      console.log('Page state restored as multi-page project');
      return;
    }
    
    // Prevent unnecessary restoration if we already have the same plan
    if (currentState.plan?.id === (pagePlan as PagePlan)?.id && currentState.sections.length > 0) {
      console.log('Skipping restoration - same plan already loaded');
      return;
    }
    
    console.log('Restoring page state from files:', {
      hasFiles: !!(files.html || files.css || files.js),
      pagePlan: !!pagePlan,
      hasPlaceholders: hasPlaceholders(files)
    });
    
    if (files.html || files.css || files.js) {
      let restoredSections: Section[] = [];
      
      // Check if files contain section placeholders
      if (hasPlaceholders(files)) {
        // Parse sections from placeholders
        restoredSections = parseSectionsFromFiles(files, pagePlan as PagePlan);
        console.log('Page state restored from placeholders:', restoredSections.length, 'sections');
      } else if (pagePlan && (pagePlan as PagePlan).sections && (pagePlan as PagePlan).sections.length > 0) {
        // Legacy: When we have a plan but no placeholders, create mock sections
        // But also store the actual files in a special way for getComposedPage to use
        restoredSections = (pagePlan as PagePlan).sections.map(sectionPlan => ({
          id: sectionPlan.id,
          type: sectionPlan.type,
          name: sectionPlan.name,
          html: `<!-- ${sectionPlan.name} section content -->`,
          css: `/* ${sectionPlan.name} styles */`,
          js: `// ${sectionPlan.name} functionality`,
          isGenerated: true,
          isGenerating: false
        }));
        
        // Add a special section to store the actual composed files
        restoredSections.push({
          id: 'restored-files',
          type: 'hero',
          name: 'Restored Files',
          html: files.html || '',
          css: files.css || '',
          js: files.js || '',
          isGenerated: true,
          isGenerating: false
        });
        
        console.log('Page state restored with legacy plan-based sections:', restoredSections.length - 1);
      } else {
        // Fallback: create a single section representing the entire page
        restoredSections = [{
          id: 'restored-section',
          type: 'hero',
          name: 'Restored Content',
          html: files.html || '',
          css: files.css || '',
          js: files.js || '',
          isGenerated: true,
          isGenerating: false
        }];
        
        console.log('Page state restored with fallback mock section');
      }
      
      set({
        sections: restoredSections,
        plan: pagePlan as PagePlan,
        siteMap: null, // Clear multi-page state
        selectedFile: null,
        isPlanning: false,
        isGenerating: false,
        isEditing: false,
        isGeneratingMultiPage: false,
        generationProgress: {
          current: restoredSections.length,
          total: restoredSections.length
        }
      });
    } else {
      // If no files, reset to empty state
      set({
        sections: [],
        plan: pagePlan as PagePlan,
        siteMap: null,
        selectedFile: null,
        isPlanning: false,
        isGenerating: false,
        isEditing: false,
        isGeneratingMultiPage: false,
        generationProgress: {
          current: 0,
          total: 0
        }
      });
    }
  },

  resetGenerationState: () => {
    set({
      plan: undefined,
      sections: [],
      siteMap: null,
      multiPageFiles: null,
      selectedFile: null,
      isPlanning: false,
      isGenerating: false,
      isEditing: false,
      isGeneratingMultiPage: false,
      generationProgress: {
        current: 0,
        total: 0
      },
      multiPageProgress: {
        stage: 'planning',
        currentPage: null,
        currentSection: null,
        completedPages: [],
        totalPages: 0,
        currentPageProgress: { current: 0, total: 0 }
      }
    });
  }
});