import { useEffect, type RefObject } from 'react';
import { useAppStore } from '@/store';
import type { MultiPageFiles, SiteMap } from '@/types';

interface PreviewSyncArgs {
  siteFiles: MultiPageFiles | null;
  siteMap: SiteMap | undefined;
  iframeRef: RefObject<HTMLIFrameElement>;
  iframeSrc: string;
}

/**
 * Pushes the latest siteFiles to the preview server whenever they change so
 * the iframe reflects new content on its next reload.
 */
export function usePreviewSync({ siteFiles, siteMap, iframeRef, iframeSrc }: PreviewSyncArgs) {
  const syncToPreviewServer = useAppStore((s) => s.syncToPreviewServer);

  useEffect(() => {
    if (!siteFiles || !siteMap) return;
    syncToPreviewServer(siteMap).then(() => {
      if (iframeRef.current) iframeRef.current.src = iframeSrc;
    });
  }, [siteFiles, siteMap, iframeSrc, syncToPreviewServer, iframeRef]);
}
