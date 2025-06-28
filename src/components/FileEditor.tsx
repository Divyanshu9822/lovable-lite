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
  'index.html': 'text-onyx-warning',
  'style.css': 'text-onyx-link',
  'script.js': 'text-onyx-secondary'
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
      className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors ${
        isActive
          ? 'bg-gray-900 text-white border-b-2 border-onyx-accent'
          : 'text-onyx-text-disabled hover:text-white hover:bg-gray-700'
      }`}
    >
      <Icon className={`w-4 h-4 ${isActive ? colorClass : ''}`} />
      {file.name}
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
  }), []);

  return (
    <div className="h-full flex flex-col bg-gray-900">
      {/* File Tabs */}
      <div className="flex bg-onyx-text-primary border-b border-onyx-border">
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
      <div className="flex-1">
        {currentFile && (
          <Editor
            height="100%"
            language={currentFile.language}
            value={currentFile.content}
            onChange={handleEditorChange}
            theme="vs-dark"
            options={editorOptions}
          />
        )}
      </div>
    </div>
  );
});
