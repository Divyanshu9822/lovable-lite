import React, { memo } from 'react';
import { PanelLeftClose, PanelLeft } from 'lucide-react';

interface ChatToggleProps {
  isCodeEditorCollapsed: boolean;
  isFullscreen: boolean;
  onToggleCodeEditor?: () => void;
}

export const ChatToggle = memo(function ChatToggle({
  isCodeEditorCollapsed,
  isFullscreen,
  onToggleCodeEditor,
}: ChatToggleProps) {
  if (!onToggleCodeEditor || isFullscreen) {
    return null;
  }

  return (
    <button
      onClick={onToggleCodeEditor}
      className="p-1.5 text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-secondary rounded transition-colors"
      title={isCodeEditorCollapsed ? 'Show code editor' : 'Hide code editor'}
    >
      {isCodeEditorCollapsed ? (
        <PanelLeft className="w-4 h-4" />
      ) : (
        <PanelLeftClose className="w-4 h-4" />
      )}
    </button>
  );
});
