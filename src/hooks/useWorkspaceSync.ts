import { useEffect } from 'react';
import { useAppStore } from '../store';

/**
 * Hook to handle workspace synchronization
 * Manages composed files fetching and project state restoration
 */
export function useWorkspaceSync() {
  const {
    messages,
    sections,
    getComposedPage,
    setComposedFiles,
  } = useAppStore();

  const hasMessages = messages.length > 0;
  const latestMessage = messages[messages.length - 1];
  const hasGeneratedFiles = latestMessage?.type === 'assistant' && latestMessage.generatedFiles;


  // Fetch composed page when needed or when sections are available
  useEffect(() => {
    if ((hasGeneratedFiles || (sections.length > 0 && sections.some(s => s.isGenerated))) && getComposedPage) {
      const fetchComposedPage = async () => {
        try {
          const files = await getComposedPage();
          setComposedFiles(files);
        } catch (error) {
          console.error('Error fetching composed page:', error);
        }
      };

      fetchComposedPage();
    }
  }, [hasGeneratedFiles, sections, getComposedPage, setComposedFiles]);

  return {
    hasGeneratedFiles,
    hasMessages,
  };
}
