/**
 * File management for site generation
 * Tracks and updates site/page file structures and selected files
 */

import { StateCreator } from 'zustand';
import { SiteMap, MultiPageFiles } from '../../../types';
import { composeSite } from '../../../services/core/composition';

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
    return composedFiles;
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
