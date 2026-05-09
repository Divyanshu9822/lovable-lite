/**
 * File management for site generation
 * Tracks and updates site/page file structures and selected files
 */

import { StateCreator } from 'zustand';
import { SiteMap, MultiPageFiles } from '@/types';
import { composeSite } from '@/services/core/composition';
import { StaticSiteService } from '@/services/core/generation';

export interface FilesState {
  // File state
  siteFiles: MultiPageFiles | null;
  selectedFile: {
    type: 'html' | 'css' | 'js' | 'global-css' | 'global-js';
    pageId?: string;
  } | null;

  // Actions
  setSiteFiles: (files: MultiPageFiles | null) => void;
  setSelectedFile: (type: string, pageId?: string) => void;
  getComposedSiteFiles: (siteMap: SiteMap) => Promise<MultiPageFiles>;
  hasGeneratedFiles: () => boolean;
  clearFiles: () => void;
  syncToPreviewServer: (siteMap: SiteMap) => Promise<void>;

  // File utilities
  getSelectedFileContent: () => string | null;
  getFilesByPage: (pageId: string) => { html: string; css: string; js: string } | null;
  getGlobalFiles: () => { css: string; js: string };
}

export const createFilesSlice: StateCreator<FilesState> = (set, get) => ({
  siteFiles: null,
  selectedFile: null,

  setSiteFiles: (files: MultiPageFiles | null) => {
    set({ siteFiles: files });
  },

  setSelectedFile: (type: string, pageId?: string) => {
    set({
      selectedFile: {
        type: type as 'html' | 'css' | 'js' | 'global-css' | 'global-js',
        pageId,
      },
    });
  },

  getComposedSiteFiles: async (siteMap: SiteMap) => {
    if (!siteMap) {
      throw new Error('No site map available');
    }

    const composedFiles = await composeSite(siteMap);
    set({ siteFiles: composedFiles });

    // Auto-sync to preview server after composing files
    try {
      const { syncToPreviewServer } = get();
      await syncToPreviewServer(siteMap);
    } catch (error) {
      console.warn('Failed to sync to preview server:', error);
      // Don't throw - this shouldn't break the main flow
    }

    return composedFiles;
  },

  syncToPreviewServer: async (siteMap: SiteMap) => {
    const { siteFiles } = get();

    if (!siteFiles || !siteMap) {
      console.warn('Cannot sync to preview server: missing siteFiles or siteMap');
      return;
    }

    try {
      const payload = StaticSiteService.generateSitePayload(siteMap, siteFiles);
      const result = await StaticSiteService.sendToPreviewServer(payload);

      if (result.success) {
        console.log('✅ Preview server synced successfully');
      } else {
        console.warn('⚠️ Preview server sync failed:', result.error);
      }
    } catch (error) {
      console.warn('⚠️ Preview server sync error:', error);
      // Don't throw - preview server might not be running
    }
  },

  hasGeneratedFiles: () => {
    const { siteFiles } = get();
    return siteFiles !== null && Object.keys(siteFiles.pages).length > 0;
  },

  clearFiles: () => {
    set({
      siteFiles: null,
      selectedFile: null,
    });
  },

  getSelectedFileContent: () => {
    const { siteFiles, selectedFile } = get();

    if (!siteFiles || !selectedFile) {
      return null;
    }

    switch (selectedFile.type) {
      case 'global-css':
        return siteFiles.globalStyles;
      case 'global-js':
        return siteFiles.globalScripts;
      case 'html':
      case 'css':
      case 'js': {
        if (!selectedFile.pageId) return null;
        const pageFiles = siteFiles.pages[selectedFile.pageId];
        if (!pageFiles) return null;
        return pageFiles[selectedFile.type];
      }
      default:
        return null;
    }
  },

  getFilesByPage: (pageId: string) => {
    const { siteFiles } = get();

    if (!siteFiles) {
      return null;
    }

    return siteFiles.pages[pageId] || null;
  },

  getGlobalFiles: () => {
    const { siteFiles } = get();

    return {
      css: siteFiles?.globalStyles || '',
      js: siteFiles?.globalScripts || '',
    };
  },
});
