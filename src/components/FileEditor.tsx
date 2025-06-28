import React, { memo, useCallback, useMemo } from 'react';
import Editor from '@monaco-editor/react';
import { EditorFile } from '../types';
import { FileText, Palette, Code } from 'lucide-react';
import { debounce } from '../utils/performance';

interface FileEditorProps {
  files: EditorFile[];
  activeFile: string;
  onFileChange: (fileName: string, content: string) => void;
  onActiveFileChange: (fileName: string) => void;
}

const FILE_ICONS = {
  'index.html': FileText,
  'style.css': Palette,
  'script.js': Code
} as const;

const FILE_COLORS = {
  'index.html': 'text-orange-400',
  'style.css': 'text-blue-400',
  'script.js': 'text-yellow-400'
} as const;

// Memoized file tab component
const FileTab = memo(({ 
  file, 
  isActive, 
  onSelect 
}: { 
  file: EditorFile; 
  isActive: boolean; 
  onSelect: (fileName: string) => void;
}) => {
  const Icon = FILE_ICONS[file.name as keyof typeof FILE_ICONS];
  const colorClass = FILE_COLORS[file.name as keyof typeof FILE_COLORS];
  
  const handleClick = useCallback(() => {
    onSelect(file.name);
  }, [file.name, onSelect]);

  return (
    <button
      onClick={handleClick}
      className={`flex items-center gap-2 px-4 py-2 text-sm font-mono transition-colors border-r border-gray-700 ${
        isActive
          ? 'bg-gray-900 text-white border-t-2 border-blue-500'
          : 'bg-gray-800 text-gray-400 hover:text-gray-300 hover:bg-gray-750'
      }`}
    >
      <Icon className={`w-3 h-3 ${isActive ? colorClass : 'text-gray-500'}`} />
      <span>{file.name}</span>
      {isActive && <span className="w-2 h-2 rounded-full bg-orange-400 ml-1"></span>}
    </button>
  );
});

FileTab.displayName = 'FileTab';

export const FileEditor = memo(function FileEditor({ files, activeFile, onFileChange, onActiveFileChange }: FileEditorProps) {
  const currentFile = useMemo(() => files.find(f => f.name === activeFile), [files, activeFile]);

  // Debounced file change handler to prevent excessive updates
  const debouncedFileChange = useMemo(
    () => debounce((fileName: unknown, content: unknown) => {
      if (typeof fileName === 'string' && typeof content === 'string') {
        onFileChange(fileName, content);
      }
    }, 300),
    [onFileChange]
  );

  const handleEditorChange = useCallback((value: string | undefined) => {
    if (currentFile) {
      debouncedFileChange(currentFile.name, value || '');
    }
  }, [currentFile, debouncedFileChange]);

  // Memoized editor options to prevent unnecessary re-renders
  const editorOptions = useMemo(() => ({
    minimap: { enabled: false },
    fontSize: 14,
    lineNumbers: 'on' as const,
    roundedSelection: false,
    scrollBeyondLastLine: false,
    automaticLayout: true,
    tabSize: 2,
    insertSpaces: true,
    wordWrap: 'on' as const,
    folding: true,
    lineDecorationsWidth: 10,
    lineNumbersMinChars: 3,
    fontFamily: 'Monaco, Menlo, "Ubuntu Mono", monospace',
    fontLigatures: true,
  }), []);

  return (
    <div className="h-full flex flex-col bg-gray-900">
      {/* File Tabs */}
      <div className="flex bg-gray-800 border-b border-gray-700 overflow-x-auto">
        {files.map((file) => (
          <FileTab
            key={file.name}
            file={file}
            isActive={activeFile === file.name}
            onSelect={onActiveFileChange}
          />
        ))}
      </div>

      {/* Editor */}
      <div className="flex-1 bg-gray-900">
        {currentFile ? (
          <Editor
            height="100%"
            language={currentFile.language}
            value={currentFile.content}
            onChange={handleEditorChange}
            theme="vs-dark"
            options={editorOptions}
          />
        ) : (
          <div className="h-full flex items-center justify-center text-gray-500 font-mono">
            <div className="text-center">
              <div className="text-4xl mb-4">📄</div>
              <p className="text-sm">No file selected</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});