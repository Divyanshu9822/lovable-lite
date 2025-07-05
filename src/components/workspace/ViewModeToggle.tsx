import React, { memo, useCallback } from 'react';
import { Eye, Code } from 'lucide-react';
import { useAppStore } from '../../store';

export const ViewModeToggle = memo(function ViewModeToggle() {
  const { viewMode, setViewMode } = useAppStore();

  const handlePreviewMode = useCallback(() => setViewMode('preview'), [setViewMode]);
  const handleCodeMode = useCallback(() => setViewMode('code'), [setViewMode]);

  return (
    <div className="flex items-center bg-onyx-bg-secondary rounded-md p-0.5">
      <button
        onClick={handlePreviewMode}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-all ${
          viewMode === 'preview'
            ? 'bg-onyx-surface text-onyx-text-primary shadow-sm'
            : 'text-onyx-text-secondary hover:text-onyx-text-primary'
        }`}
      >
        <Eye className="w-3.5 h-3.5" />
        Preview
      </button>
      <button
        onClick={handleCodeMode}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-all ${
          viewMode === 'code'
            ? 'bg-onyx-surface text-onyx-text-primary shadow-sm'
            : 'text-onyx-text-secondary hover:text-onyx-text-primary'
        }`}
      >
        <Code className="w-3.5 h-3.5" />
        Code
      </button>
    </div>
  );
});
