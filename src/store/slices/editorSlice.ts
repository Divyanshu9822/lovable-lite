import { StateCreator } from 'zustand';
import { EditorFile, GeneratedFiles } from '../../types';
import { prepareFilesForPreview } from '../../utils/previewUtils';

const DEFAULT_FILES: EditorFile[] = [
  {
    name: 'index.html',
    content: `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Generated Website</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <h1>Welcome to your generated website!</h1>
    <p>Submit a prompt to generate your custom web application.</p>
    <script src="script.js"></script>
</body>
</html>`,
    language: 'html'
  },
  {
    name: 'style.css',
    content: `body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    margin: 0;
    padding: 40px;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
}

h1 {
    font-size: 2.5rem;
    margin-bottom: 1rem;
    text-shadow: 0 2px 4px rgba(0,0,0,0.3);
}

p {
    font-size: 1.2rem;
    opacity: 0.9;
}`,
    language: 'css'
  },
  {
    name: 'script.js',
    content: `// Welcome to your JavaScript file!
console.log('Website loaded successfully!');

// Add your interactive functionality here
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM is ready!');
});`,
    language: 'javascript'
  }
];

export interface EditorState {
  // Editor state
  files: EditorFile[];
  activeFile: string;
  
  // View state
  viewMode: 'preview' | 'code';
  isFullscreen: boolean;
  
  // Actions
  updateFileContent: (fileName: string, content: string) => void;
  setActiveFile: (fileName: string) => void;
  loadGeneratedFiles: (generatedFiles: GeneratedFiles) => void;
  getFileContent: (fileName: string) => string;
  setViewMode: (mode: 'preview' | 'code') => void;
  setFullscreen: (fullscreen: boolean) => void;
  resetEditor: () => void;
}

export const createEditorSlice: StateCreator<EditorState> = (set, get) => ({
  // Initial state
  files: DEFAULT_FILES,
  activeFile: 'index.html',
  viewMode: 'preview',
  isFullscreen: false,

  updateFileContent: (fileName: string, content: string) => {
    set(state => ({
      files: state.files.map(file => 
        file.name === fileName ? { ...file, content } : file
      )
    }));
  },

  setActiveFile: (fileName: string) => {
    set({ activeFile: fileName });
  },

  loadGeneratedFiles: (generatedFiles: GeneratedFiles) => {
    // Prepare files for editing (remove placeholders for clean editing experience)
    const cleanFiles = prepareFilesForPreview(generatedFiles);
    
    set({
      files: [
        { name: 'index.html', content: cleanFiles.html, language: 'html' },
        { name: 'style.css', content: cleanFiles.css, language: 'css' },
        { name: 'script.js', content: cleanFiles.js, language: 'javascript' }
      ]
    });
  },

  getFileContent: (fileName: string) => {
    const { files } = get();
    const file = files.find(f => f.name === fileName);
    return file ? file.content : '';
  },

  setViewMode: (mode: 'preview' | 'code') => {
    set({ viewMode: mode });
  },

  setFullscreen: (fullscreen: boolean) => {
    set({ isFullscreen: fullscreen });
  },

  resetEditor: () => {
    set({
      files: DEFAULT_FILES,
      activeFile: 'index.html',
      viewMode: 'preview',
      isFullscreen: false
    });
  }
});
