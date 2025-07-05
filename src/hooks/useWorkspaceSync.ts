import { useEffect } from 'react';
import { useAppStore } from '../store';

/**
 * Hook to handle workspace synchronization for multi-page sites.
 * Manages site files fetching and project state restoration.
 * @returns Object containing workspace synchronization state
 */
export function useWorkspaceSync() {
  const { messages, siteMap, getComposedSiteFiles, setSiteFiles } = useAppStore();

  const hasMessages = messages.length > 0;
  const latestMessage = messages[messages.length - 1];
  const hasSiteMap = latestMessage?.type === 'assistant' && latestMessage.siteMap;
  const hasGeneratedSite = siteMap !== null;

  useEffect(() => {
    if ((hasSiteMap || hasGeneratedSite) && getComposedSiteFiles && siteMap) {
      const fetchComposedSiteFiles = async () => {
        try {
          const files = await getComposedSiteFiles(siteMap);
          setSiteFiles(files);
        } catch (error) {
          console.error('Error fetching composed site files:', error);
        }
      };

      fetchComposedSiteFiles();
    }
  }, [hasSiteMap, hasGeneratedSite, getComposedSiteFiles, setSiteFiles, siteMap]);

  return {
    hasGeneratedSite,
    hasMessages,
  };
}
