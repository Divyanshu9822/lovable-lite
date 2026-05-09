import { useCallback, useMemo, useRef } from 'react';
import { ExternalLink, Download, Globe, Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { SiteMap } from '@/types';
import { useAppStore } from '@/store';
import { SERVER_BASE_URL } from '@/config/constants';

const SERVER_PORT_LABEL = (() => {
  try {
    const url = new URL(SERVER_BASE_URL);
    return url.port || (url.protocol === 'https:' ? '443' : '80');
  } catch {
    return '';
  }
})();
import { usePreviewSync } from '@/hooks/usePreviewSync';
import { useIframeNavigation } from '@/hooks/useIframeNavigation';

interface PreviewPanelProps {
  siteMap: SiteMap;
  onDownload?: () => void;
  onDeploy?: () => void;
  onFullscreen?: () => void;
}

export function PreviewPanel({ siteMap, onDownload, onDeploy, onFullscreen }: PreviewPanelProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const siteFiles = useAppStore((s) => s.siteFiles);
  const isGeneratingSite = useAppStore((s) => s.isGeneratingSite);
  const isEditing = useAppStore((s) => s.isEditing);
  const siteProgress = useAppStore((s) => s.siteProgress);
  const isFullscreen = useAppStore((s) => s.isFullscreen);

  const validUrls = useMemo(() => siteMap.pages.map((p) => p.url), [siteMap.pages]);

  const { currentUrl, inputValue, onInputChange, onInputSubmit } = useIframeNavigation({
    initialUrl: '/',
    validUrls,
    iframeRef,
    iframeSrc: `${SERVER_BASE_URL}/`,
  });

  const iframeSrc = `${SERVER_BASE_URL}${currentUrl}`;

  usePreviewSync({ siteFiles, siteMap, iframeRef, iframeSrc });

  const isOperationInProgress =
    isGeneratingSite ||
    isEditing ||
    (siteProgress.phase !== 'complete' && siteProgress.phase !== 'idle');

  const currentPage = useMemo(
    () => siteMap.pages.find((p) => p.url === currentUrl) ?? siteMap.pages[0],
    [siteMap.pages, currentUrl]
  );

  const handleRefresh = useCallback(() => {
    if (iframeRef.current) iframeRef.current.src = iframeSrc;
  }, [iframeSrc]);

  return (
    <div className="h-full flex flex-col">
      <div className="bg-onyx-bg-secondary border-b border-onyx-border p-3">
        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            className="p-1.5 text-onyx-text-disabled hover:text-onyx-text-secondary transition-colors rounded hover:bg-onyx-bg-primary"
            title="Refresh"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <div className="flex-1 relative">
            <div className="absolute left-2 top-1/2 transform -translate-y-1/2 z-10 flex items-center gap-1.5 bg-green-500 text-white px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm">
              <div className="relative">
                <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                <div className="absolute inset-0 w-1.5 h-1.5 bg-white rounded-full animate-ping opacity-75"></div>
              </div>
              <span>{SERVER_PORT_LABEL}</span>
            </div>

            <input
              type="text"
              value={inputValue}
              onChange={onInputChange}
              onKeyPress={onInputSubmit}
              placeholder="/"
              className="w-full pl-20 pr-4 py-2 bg-white border border-gray-300 rounded-full text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono shadow-sm"
            />
          </div>

          <div className="flex items-center gap-1">
            <a
              href={isOperationInProgress ? undefined : `${SERVER_BASE_URL}/`}
              target="_blank"
              rel="noopener noreferrer"
              className={`p-1.5 transition-colors rounded inline-flex items-center justify-center ${
                isOperationInProgress
                  ? 'text-gray-400 cursor-not-allowed'
                  : 'text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-primary'
              }`}
              title="Open in new tab"
              onClick={isOperationInProgress ? (e) => e.preventDefault() : undefined}
            >
              <ExternalLink className="w-4 h-4" />
            </a>

            <button
              onClick={isOperationInProgress ? undefined : onDownload}
              disabled={isOperationInProgress}
              className={`p-1.5 rounded transition-colors ${
                isOperationInProgress
                  ? 'text-gray-400 cursor-not-allowed'
                  : 'text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-primary'
              }`}
              title="Download Project"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              onClick={isOperationInProgress ? undefined : onDeploy}
              disabled={isOperationInProgress}
              className={`p-1.5 rounded transition-colors ${
                isOperationInProgress
                  ? 'text-gray-400 cursor-not-allowed'
                  : 'text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-primary'
              }`}
              title="Deploy"
            >
              <Globe className="w-4 h-4" />
            </button>

            <button
              onClick={isOperationInProgress ? undefined : onFullscreen}
              disabled={isOperationInProgress}
              className={`p-1.5 rounded transition-colors ${
                isOperationInProgress
                  ? 'text-gray-400 cursor-not-allowed'
                  : 'text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-primary'
              }`}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 bg-white">
        <iframe
          ref={iframeRef}
          src={iframeSrc}
          className="w-full h-full border-0"
          title={`Preview of ${currentPage?.title ?? 'Page'}`}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        />
      </div>
    </div>
  );
}
