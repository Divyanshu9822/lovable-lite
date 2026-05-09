import React, { memo, useCallback } from 'react';
import { EditorAndPreviewPanel } from '@/components/workspace/EditorAndPreviewPanel';
import { ChatToggle } from '@/components/workspace/ChatToggle';
import { ViewModeToggle } from '@/components/workspace/ViewModeToggle';
import { EmptyState } from '@/components/workspace/EmptyState';
import { useAppStore } from '@/store';
import { useEditorToolbar } from '@/hooks/useEditorToolbar';

interface WorkspacePanelProps {
  isCodeEditorCollapsed: boolean;
  isDeploying: boolean;
  hasGeneratedSite: boolean;
  onToggleCodeEditor: () => void;
  onDeploy: () => void;
}

export const WorkspacePanel = memo(function WorkspacePanel({
  isCodeEditorCollapsed,
  hasGeneratedSite,
  onToggleCodeEditor,
  onDeploy,
}: WorkspacePanelProps) {
  const { isFullscreen, setFullscreen, siteMap } = useAppStore();
  const { handleDownloadFiles, handlePopOutPreview } = useEditorToolbar();

  const handleDeployToNetlify = useCallback(() => {
    if (onDeploy) {
      onDeploy();
    }
  }, [onDeploy]);

  const handleFullscreenToggle = useCallback(
    () => setFullscreen(!isFullscreen),
    [isFullscreen, setFullscreen]
  );

  return (
    <div
      className={`${
        isCodeEditorCollapsed ? 'w-full' : 'w-3/5'
      } transition-all duration-300 ease-in-out overflow-hidden bg-onyx-bg-secondary absolute right-0 top-0 bottom-0`}
    >
      {hasGeneratedSite && siteMap ? (
        <div
          className={`h-full flex flex-col ${isFullscreen ? 'fixed inset-0 z-50 bg-onyx-bg-primary' : ''}`}
        >
          {/* Header with controls */}
          <div className="bg-onyx-surface border-b border-onyx-border px-4 py-2 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-4">
              <ChatToggle
                isCodeEditorCollapsed={isCodeEditorCollapsed}
                isFullscreen={isFullscreen}
                onToggleCodeEditor={onToggleCodeEditor}
              />
              <ViewModeToggle />
            </div>
          </div>

          {/* Content Area */}
          <div className="flex-1 min-h-0 overflow-hidden">
            <EditorAndPreviewPanel
              siteMap={siteMap}
              onPopOut={handlePopOutPreview}
              onDownload={handleDownloadFiles}
              onDeploy={handleDeployToNetlify}
              onFullscreen={handleFullscreenToggle}
            />
          </div>
        </div>
      ) : (
        <EmptyState />
      )}
    </div>
  );
});
