import React, { memo } from 'react';
import { EditorAndPreviewPanel } from './EditorAndPreviewPanel';
import { GeneratedFiles, Section } from '../types';

interface WorkspacePanelProps {
  composedFiles: GeneratedFiles | null;
  sections: Section[];
  isCodeEditorCollapsed: boolean;
  isDeploying: boolean;
  hasGeneratedFiles: boolean;
  isMultiPageProject: boolean;
  onToggleCodeEditor: () => void;
  onDeploy: () => void;
}

const EmptyState = memo(() => (
  <div className="h-full flex items-center justify-center">
    <div className="text-center text-onyx-text-secondary">
      <div className="w-16 h-16 bg-onyx-bg-primary rounded-xl mx-auto mb-4 flex items-center justify-center border border-onyx-border">
        <span className="text-2xl">⚡</span>
      </div>
      <p className="text-lg font-medium mb-2 text-onyx-text-primary">Ready to generate</p>
      <p className="text-sm">Your code and preview will appear here</p>
    </div>
  </div>
));

EmptyState.displayName = 'WorkspacePanelEmptyState';

export const WorkspacePanel = memo(function WorkspacePanel({
  composedFiles,
  sections,
  isCodeEditorCollapsed,
  isDeploying,
  hasGeneratedFiles,
  isMultiPageProject,
  onToggleCodeEditor,
  onDeploy
}: WorkspacePanelProps) {
  // Show content if we have either:
  // 1. Single-page project with generated files/sections
  // 2. Multi-page project (regardless of composedFiles)
  const shouldShowContent = isMultiPageProject || (hasGeneratedFiles && composedFiles) || (composedFiles && sections.length > 0);

  return (
    <div
      className={`${isCodeEditorCollapsed ? 'w-full' : 'w-3/5'
        } transition-all duration-300 ease-in-out overflow-hidden bg-onyx-bg-secondary absolute right-0 top-0 bottom-0`}
    >
      {shouldShowContent ? (
        <EditorAndPreviewPanel
          generatedFiles={composedFiles}
          isCodeEditorCollapsed={isCodeEditorCollapsed}
          onToggleCodeEditor={onToggleCodeEditor}
          onDeploy={onDeploy}
          isDeploying={isDeploying}
        />
      ) : (
        <EmptyState />
      )}
    </div>
  );
});