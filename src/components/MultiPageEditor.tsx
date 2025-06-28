import React, { useCallback, useMemo } from 'react';
import { FileExplorer } from './FileExplorer';
import { MultiPagePreview } from './MultiPagePreview';
import { CodeEditor } from './CodeEditor';
import { useAppStore } from '../store';
import { SiteMap } from '../types/multipage';

interface MultiPageEditorProps {
  siteMap: SiteMap;
}

export function MultiPageEditor({ siteMap }: MultiPageEditorProps) {
  const {
    currentPageId,
    selectedFile,
    viewMode,
    setCurrentPage,
    setSelectedFile,
    updateGlobalStyles,
    updateGlobalScripts,
    setViewMode
  } = useAppStore();

  const handleFileSelect = useCallback((fileType: string, pageId?: string) => {
    setSelectedFile(fileType, pageId);
    if (pageId && pageId !== currentPageId) {
      setCurrentPage(pageId);
    }
  }, [setSelectedFile, setCurrentPage, currentPageId]);

  const handleCodeUpdate = useCallback((newCode: string) => {
    if (!selectedFile) return;

    if (selectedFile.type === 'global-css') {
      updateGlobalStyles(newCode);
    } else if (selectedFile.type === 'global-js') {
      updateGlobalScripts(newCode);
    } else if (selectedFile.pageId) {
      // For now, we'll handle page-specific updates through the existing section system
      // In a full implementation, you'd want to update specific sections or page content
      console.log('Page-specific code update:', selectedFile, newCode);
    }
  }, [selectedFile, updateGlobalStyles, updateGlobalScripts]);

  const editorContent = useMemo(() => {
    if (!selectedFile) return '';

    if (selectedFile.type === 'global-css') {
      return siteMap.globalStyles || '';
    } else if (selectedFile.type === 'global-js') {
      return siteMap.globalScripts || '';
    } else if (selectedFile.pageId) {
      const page = siteMap.pages.find(p => p.id === selectedFile.pageId);
      if (page && page.sections) {
        if (selectedFile.type === 'html') {
          return page.sections.map(s => s.html).join('\n\n');
        } else if (selectedFile.type === 'css') {
          return page.sections.map(s => s.css || '').join('\n\n');
        } else if (selectedFile.type === 'js') {
          return page.sections.map(s => s.js || '').join('\n\n');
        }
      }
    }
    return '';
  }, [selectedFile, siteMap]);

  const editorLanguage = useMemo(() => {
    if (!selectedFile) return 'text';
    
    if (selectedFile.type.includes('css')) return 'css';
    if (selectedFile.type.includes('js')) return 'javascript';
    if (selectedFile.type === 'html') return 'html';
    return 'text';
  }, [selectedFile]);

  const fileName = useMemo(() => {
    if (!selectedFile) return 'untitled';

    if (selectedFile.type === 'global-css') return 'styles.css';
    if (selectedFile.type === 'global-js') return 'scripts.js';
    
    if (selectedFile.pageId) {
      const page = siteMap.pages.find(p => p.id === selectedFile.pageId);
      if (page) {
        const baseName = page.url === '/' ? 'index' : page.url.replace('/', '');
        if (selectedFile.type === 'html') return `${baseName}.html`;
        if (selectedFile.type === 'css') return `${baseName}.css`;
        if (selectedFile.type === 'js') return `${baseName}.js`;
      }
    }
    
    return 'untitled';
  }, [selectedFile, siteMap]);

  return (
    <div className="h-full flex">
      {/* File Explorer */}
      <FileExplorer
        siteMap={siteMap}
        onFileSelect={handleFileSelect}
        selectedFile={selectedFile}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* View Mode Toggle */}
        <div className="bg-onyx-surface border-b border-onyx-border px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-onyx-bg-secondary rounded-md p-0.5">
              <button
                onClick={() => setViewMode('code')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-all ${
                  viewMode === 'code'
                    ? 'bg-onyx-surface text-onyx-text-primary shadow-sm'
                    : 'text-onyx-text-secondary hover:text-onyx-text-primary'
                }`}
              >
                Code
              </button>
              <button
                onClick={() => setViewMode('preview')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-all ${
                  viewMode === 'preview'
                    ? 'bg-onyx-surface text-onyx-text-primary shadow-sm'
                    : 'text-onyx-text-secondary hover:text-onyx-text-primary'
                }`}
              >
                Preview
              </button>
            </div>
          </div>

          {selectedFile && (
            <div className="text-sm text-onyx-text-secondary">
              {fileName}
            </div>
          )}
        </div>

        {/* Content Area */}
        <div className="flex-1">
          {viewMode === 'code' ? (
            <CodeEditor
              language={editorLanguage}
              value={editorContent}
              onChange={handleCodeUpdate}
            />
          ) : (
            <MultiPagePreview siteMap={siteMap} />
          )}
        </div>
      </div>
    </div>
  );
}