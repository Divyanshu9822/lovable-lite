import { memo } from 'react';
import Editor from '@monaco-editor/react';

interface CodeEditorProps {
  language: string;
  value: string;
  /** Optional. When omitted, the editor is read-only. */
  onChange?: (value: string) => void;
}

export const CodeEditor = memo(function CodeEditor({ language, value, onChange }: CodeEditorProps) {
  const handleEditorChange = (value: string | undefined) => {
    onChange?.(value ?? '');
  };

  const editorOptions = {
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
    fontFamily: 'Monaco, Menlo, "Cascadia Code", "Roboto Mono", Consolas, "Courier New", monospace',
    fontLigatures: true,
    padding: { top: 16, bottom: 16 },
    scrollbar: {
      vertical: 'auto',
      horizontal: 'auto',
      verticalScrollbarSize: 14,
      horizontalScrollbarSize: 14,
    },
    theme: 'vs-dark',
  };

  return (
    <div className="h-full bg-[#0e0e0e]">
      <Editor
        height="100%"
        language={language}
        value={value}
        onChange={handleEditorChange}
        theme="vs-dark"
        options={editorOptions}
      />
    </div>
  );
});
