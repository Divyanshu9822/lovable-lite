import { useAppStore } from '../store';

export function useEditor() {
  const {
    files,
    activeFile,
    viewMode,
    isFullscreen,
    updateFileContent,
    setActiveFile,
    loadGeneratedFiles,
    getFileContent,
    setViewMode,
    setFullscreen,
    resetEditor
  } = useAppStore();

  return {
    files,
    activeFile,
    viewMode,
    isFullscreen,
    updateFileContent,
    setActiveFile,
    loadGeneratedFiles,
    getFileContent,
    setViewMode,
    setFullscreen,
    resetEditor
  };
}
