import React, { memo } from 'react';

export const EmptyState = memo(function EmptyState() {
  return (
    <div className="h-full flex items-center justify-center">
      <div className="text-center text-onyx-text-secondary">
        <div className="w-16 h-16 bg-onyx-bg-primary rounded-xl mx-auto mb-4 flex items-center justify-center border border-onyx-border">
          <span className="text-2xl">⚡</span>
        </div>
        <p className="text-lg font-medium mb-2 text-onyx-text-primary">Ready to generate</p>
        <p className="text-sm">Your code and preview will appear here</p>
      </div>
    </div>
  );
});
