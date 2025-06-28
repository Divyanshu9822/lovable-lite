import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Folder, File } from 'lucide-react';
import { SiteMap } from '../types/multipage';

interface FileExplorerProps {
  siteMap: SiteMap;
  onFileSelect: (fileType: string, pageId?: string) => void;
  selectedFile: { type: string; pageId?: string } | null;
}

export function FileExplorer({ siteMap, onFileSelect, selectedFile }: FileExplorerProps) {
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    pages: true,
    styles: true,
    scripts: true
  });

  const toggleFolder = (folderName: string) => {
    setExpandedFolders(prev => ({
      ...prev,
      [folderName]: !prev[folderName]
    }));
  };

  const isFileSelected = (type: string, pageId?: string) => {
    return selectedFile?.type === type && selectedFile?.pageId === pageId;
  };

  const getPageFileName = (url: string) => {
    return url === '/' ? 'index.html' : `${url.replace('/', '')}.html`;
  };

  return (
    <div className="w-64 bg-onyx-surface border-r border-onyx-border h-full overflow-y-auto">
      <div className="p-4 border-b border-onyx-border">
        <h3 className="text-sm font-semibold text-onyx-text-primary uppercase tracking-wide">
          Project Files
        </h3>
      </div>
      
      <div className="p-2">
        {/* Pages Folder */}
        <div className="mb-2">
          <button
            onClick={() => toggleFolder('pages')}
            className="flex items-center gap-2 w-full p-2 text-left hover:bg-onyx-bg-secondary rounded text-sm font-medium text-onyx-text-primary"
          >
            {expandedFolders.pages ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
            <Folder className="w-4 h-4 text-onyx-secondary" />
            <span>pages</span>
          </button>
          
          {expandedFolders.pages && (
            <div className="ml-6 space-y-1">
              {siteMap.pages.map(page => (
                <button
                  key={page.id}
                  onClick={() => onFileSelect('html', page.id)}
                  className={`flex items-center gap-2 w-full p-2 text-left rounded text-sm transition-colors ${
                    isFileSelected('html', page.id)
                      ? 'bg-onyx-primary/10 text-onyx-primary'
                      : 'hover:bg-onyx-bg-secondary text-onyx-text-secondary'
                  }`}
                >
                  <File className="w-4 h-4" />
                  <span>{getPageFileName(page.url)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Styles Folder */}
        <div className="mb-2">
          <button
            onClick={() => toggleFolder('styles')}
            className="flex items-center gap-2 w-full p-2 text-left hover:bg-onyx-bg-secondary rounded text-sm font-medium text-onyx-text-primary"
          >
            {expandedFolders.styles ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
            <Folder className="w-4 h-4 text-onyx-link" />
            <span>styles</span>
          </button>
          
          {expandedFolders.styles && (
            <div className="ml-6 space-y-1">
              <button
                onClick={() => onFileSelect('global-css')}
                className={`flex items-center gap-2 w-full p-2 text-left rounded text-sm transition-colors ${
                  isFileSelected('global-css')
                    ? 'bg-onyx-primary/10 text-onyx-primary'
                    : 'hover:bg-onyx-bg-secondary text-onyx-text-secondary'
                }`}
              >
                <File className="w-4 h-4" />
                <span>styles.css</span>
              </button>
              
              {siteMap.pages.map(page => (
                <button
                  key={page.id}
                  onClick={() => onFileSelect('css', page.id)}
                  className={`flex items-center gap-2 w-full p-2 text-left rounded text-sm transition-colors ${
                    isFileSelected('css', page.id)
                      ? 'bg-onyx-primary/10 text-onyx-primary'
                      : 'hover:bg-onyx-bg-secondary text-onyx-text-secondary'
                  }`}
                >
                  <File className="w-4 h-4" />
                  <span>{page.url === '/' ? 'index.css' : `${page.url.replace('/', '')}.css`}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Scripts Folder */}
        <div className="mb-2">
          <button
            onClick={() => toggleFolder('scripts')}
            className="flex items-center gap-2 w-full p-2 text-left hover:bg-onyx-bg-secondary rounded text-sm font-medium text-onyx-text-primary"
          >
            {expandedFolders.scripts ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
            <Folder className="w-4 h-4 text-onyx-warning" />
            <span>scripts</span>
          </button>
          
          {expandedFolders.scripts && (
            <div className="ml-6 space-y-1">
              <button
                onClick={() => onFileSelect('global-js')}
                className={`flex items-center gap-2 w-full p-2 text-left rounded text-sm transition-colors ${
                  isFileSelected('global-js')
                    ? 'bg-onyx-primary/10 text-onyx-primary'
                    : 'hover:bg-onyx-bg-secondary text-onyx-text-secondary'
                }`}
              >
                <File className="w-4 h-4" />
                <span>scripts.js</span>
              </button>
              
              {siteMap.pages.map(page => (
                <button
                  key={page.id}
                  onClick={() => onFileSelect('js', page.id)}
                  className={`flex items-center gap-2 w-full p-2 text-left rounded text-sm transition-colors ${
                    isFileSelected('js', page.id)
                      ? 'bg-onyx-primary/10 text-onyx-primary'
                      : 'hover:bg-onyx-bg-secondary text-onyx-text-secondary'
                  }`}
                >
                  <File className="w-4 h-4" />
                  <span>{page.url === '/' ? 'index.js' : `${page.url.replace('/', '')}.js`}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}