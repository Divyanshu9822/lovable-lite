import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Folder, FileText, Palette, Code } from 'lucide-react';
import { SiteMap } from '../../types';

interface FileExplorerProps {
  siteMap: SiteMap;
  onFileSelect: (fileType: string, pageId?: string) => void;
  selectedFile: { type: string; pageId?: string } | null;
}

const FILE_ICONS = {
  html: FileText,
  css: Palette,
  js: Code
} as const;

const FILE_COLORS = {
  html: 'text-orange-400',
  css: 'text-blue-400', 
  js: 'text-yellow-400'
} as const;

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

  const getFileIcon = (fileName: string) => {
    if (fileName.endsWith('.html')) return FILE_ICONS.html;
    if (fileName.endsWith('.css')) return FILE_ICONS.css;
    if (fileName.endsWith('.js')) return FILE_ICONS.js;
    return FileText;
  };

  const getFileColor = (fileName: string) => {
    if (fileName.endsWith('.html')) return FILE_COLORS.html;
    if (fileName.endsWith('.css')) return FILE_COLORS.css;
    if (fileName.endsWith('.js')) return FILE_COLORS.js;
    return 'text-gray-400';
  };

  return (
    <div className="w-64 bg-[#1e1e1e] border-r border-[#2d2d30] h-full overflow-y-auto font-mono text-[13px] leading-[18px]">
      {/* Header */}
      <div className="px-4 py-2.5 border-b border-[#2d2d30] bg-[#252526]">
        <h3 className="text-[11px] font-medium text-[#cccccc] uppercase tracking-[0.5px]">
          Explorer
        </h3>
      </div>
      
      <div className="py-2">
        {/* Pages Folder */}
        <div className="mb-1">
          <button
            onClick={() => toggleFolder('pages')}
            className="flex items-center gap-2 w-full px-4 py-1 text-left hover:bg-[#2a2d2e] text-[#cccccc] transition-colors duration-150"
          >
            {expandedFolders.pages ? (
              <ChevronDown className="w-3 h-3 text-[#cccccc]" />
            ) : (
              <ChevronRight className="w-3 h-3 text-[#cccccc]" />
            )}
            <Folder className="w-4 h-4 text-[#dcb67a]" />
            <span className="text-[13px]">pages</span>
          </button>
          
          {expandedFolders.pages && (
            <div className="ml-6 space-y-0">
              {siteMap.pages.map(page => {
                const fileName = getPageFileName(page.url);
                const Icon = getFileIcon(fileName);
                const colorClass = getFileColor(fileName);
                const isSelected = isFileSelected('html', page.id);
                
                return (
                  <button
                    key={page.id}
                    onClick={() => onFileSelect('html', page.id)}
                    className={`flex items-center gap-2 w-full px-4 py-1 text-left transition-colors duration-150 ${
                      isSelected
                        ? 'bg-[#094771] text-white'
                        : 'hover:bg-[#2a2d2e] text-[#cccccc]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isSelected ? 'text-white' : colorClass}`} />
                    <span className="text-[13px]">{fileName}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Global Styles */}
        <div className="mb-1">
          <button
            onClick={() => onFileSelect('global-css')}
            className={`flex items-center gap-2 w-full px-4 py-1 text-left transition-colors duration-150 ${
              isFileSelected('global-css')
                ? 'bg-[#094771] text-white'
                : 'hover:bg-[#2a2d2e] text-[#cccccc]'
            }`}
          >
            <Palette className={`w-4 h-4 ${isFileSelected('global-css') ? 'text-white' : 'text-blue-400'}`} />
            <span className="text-[13px]">style.css</span>
          </button>
        </div>

        {/* Global Scripts */}
        <div className="mb-1">
          <button
            onClick={() => onFileSelect('global-js')}
            className={`flex items-center gap-2 w-full px-4 py-1 text-left transition-colors duration-150 ${
              isFileSelected('global-js')
                ? 'bg-[#094771] text-white'
                : 'hover:bg-[#2a2d2e] text-[#cccccc]'
            }`}
          >
            <Code className={`w-4 h-4 ${isFileSelected('global-js') ? 'text-white' : 'text-yellow-400'}`} />
            <span className="text-[13px]">script.js</span>
          </button>
        </div>
      </div>
    </div>
  );
}
