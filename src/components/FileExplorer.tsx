import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Folder, File } from 'lucide-react';
import { SiteMap } from '../types';

interface FileExplorerProps {
  siteMap: SiteMap;
  onFileSelect: (fileType: string, pageId?: string) => void;
  selectedFile: { type: string; pageId?: string } | null;
}

export function FileExplorer({ siteMap, onFileSelect, selectedFile }: FileExplorerProps) {
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    pages: true,
    styles: false,
    scripts: false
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
    <div className="w-64 bg-gray-900 border-r border-gray-700 h-full overflow-y-auto font-mono text-sm">
      {/* Header */}
      <div className="px-3 py-2 border-b border-gray-700 bg-gray-800">
        <h3 className="text-xs font-medium text-gray-300 uppercase tracking-wider">
          Explorer
        </h3>
      </div>
      
      <div className="p-1">
        {/* Pages Folder */}
        <div className="mb-1">
          <button
            onClick={() => toggleFolder('pages')}
            className="flex items-center gap-1 w-full px-2 py-1 text-left hover:bg-gray-800 rounded text-gray-300 transition-colors"
          >
            {expandedFolders.pages ? (
              <ChevronDown className="w-3 h-3 text-gray-500" />
            ) : (
              <ChevronRight className="w-3 h-3 text-gray-500" />
            )}
            <Folder className="w-3 h-3 text-blue-400" />
            <span className="text-xs">pages</span>
          </button>
          
          {expandedFolders.pages && (
            <div className="ml-4 space-y-0.5">
              {siteMap.pages.map(page => (
                <button
                  key={page.id}
                  onClick={() => onFileSelect('html', page.id)}
                  className={`flex items-center gap-1 w-full px-2 py-1 text-left rounded text-xs transition-colors ${
                    isFileSelected('html', page.id)
                      ? 'bg-blue-600 text-white'
                      : 'hover:bg-gray-800 text-gray-300'
                  }`}
                >
                  <File className="w-3 h-3 text-orange-400" />
                  <span>{getPageFileName(page.url)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Global Styles */}
        <div className="mb-1">
          <button
            onClick={() => onFileSelect('global-css')}
            className={`flex items-center gap-1 w-full px-2 py-1 text-left rounded text-xs transition-colors ${
              isFileSelected('global-css')
                ? 'bg-blue-600 text-white'
                : 'hover:bg-gray-800 text-gray-300'
            }`}
          >
            <File className="w-3 h-3 text-blue-400" />
            <span>style.css</span>
          </button>
        </div>

        {/* Global Scripts */}
        <div className="mb-1">
          <button
            onClick={() => onFileSelect('global-js')}
            className={`flex items-center gap-1 w-full px-2 py-1 text-left rounded text-xs transition-colors ${
              isFileSelected('global-js')
                ? 'bg-blue-600 text-white'
                : 'hover:bg-gray-800 text-gray-300'
            }`}
          >
            <File className="w-3 h-3 text-yellow-400" />
            <span>script.js</span>
          </button>
        </div>
      </div>
    </div>
  );
}