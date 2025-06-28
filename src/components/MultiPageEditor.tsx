import React, { useCallback, useMemo } from 'react';
import { FileExplorer } from './FileExplorer';
import { MultiPagePreview } from './MultiPagePreview';
import { CodeEditor } from './CodeEditor';
import { useAppStore } from '../store';
import { SiteMap } from '../types';

interface MultiPageEditorProps {
  siteMap: SiteMap;
  onPopOut?: () => void;
  onDownload?: () => void;
  onDeploy?: () => void;
  onFullscreen?: () => void;
}

export function MultiPageEditor({ 
  siteMap, 
  onPopOut, 
  onDownload, 
  onDeploy, 
  onFullscreen 
}: MultiPageEditorProps) {
  const {
    selectedFile,
    viewMode,
    setSelectedFile
  } = useAppStore();

  const handleFileSelect = useCallback((fileType: string, pageId?: string) => {
    setSelectedFile(fileType, pageId);
  }, [setSelectedFile]);

  const handleCodeUpdate = useCallback((newCode: string) => {
    if (!selectedFile) return;

    // For now, we'll handle updates through the store
    // In a full implementation, you'd want to update specific sections or page content
    console.log('Code update for multi-page:', selectedFile, newCode);
  }, [selectedFile]);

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

    if (selectedFile.type === 'global-css') return 'style.css';
    if (selectedFile.type === 'global-js') return 'script.js';
    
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

  // Render based on view mode
  if (viewMode === 'preview') {
    // Preview Mode - Only show the preview, no file explorer
    return (
      <div className="h-full">
        <MultiPagePreview 
          siteMap={siteMap} 
          onPopOut={onPopOut}
          onDownload={onDownload}
          onDeploy={onDeploy}
          onFullscreen={onFullscreen}
        />
      </div>
    );
  }

  // Code Mode - Show file explorer and code editor side by side
  return (
    <div className="h-full flex bg-gray-900">
      {/* File Explorer */}
      <FileExplorer
        siteMap={siteMap}
        onFileSelect={handleFileSelect}
        selectedFile={selectedFile}
      />

      {/* Code Editor Area */}
      <div className="flex-1 flex flex-col bg-gray-900">
        {/* File Tab */}
        {selectedFile && (
          <div className="bg-gray-800 border-b border-gray-700 px-4 py-2 flex items-center">
            <div className="flex items-center gap-2 px-3 py-1 bg-gray-900 rounded-t text-sm font-mono text-gray-300 border-t-2 border-blue-500">
              <span className="w-2 h-2 rounded-full bg-orange-400"></span>
              <span>{fileName}</span>
            </div>
          </div>
        )}

        {/* Code Editor */}
        <div className="flex-1 bg-gray-900">
          {selectedFile ? (
            <CodeEditor
              language={editorLanguage}
              value={editorContent}
              onChange={handleCodeUpdate}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-gray-500 font-mono">
              <div className="text-center">
                <div className="text-4xl mb-4">📁</div>
                <p className="text-sm">Select a file to start editing</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}