import React, { ReactNode } from 'react';
import { X } from 'lucide-react';

interface BaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl';
  showCloseButton?: boolean;
  className?: string;
}

export function BaseModal({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'md',
  showCloseButton = true,
  className = ''
}: BaseModalProps) {
  if (!isOpen) return null;

  const maxWidthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl'
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className={`bg-onyx-surface rounded-xl p-6 ${maxWidthClasses[maxWidth]} w-full mx-4 shadow-2xl border border-onyx-border relative ${className}`}>
        {/* Close button */}
        {showCloseButton && (
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 hover:bg-onyx-bg-secondary rounded-lg transition-colors text-onyx-text-secondary hover:text-onyx-text-primary"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {/* Title */}
        {title && (
          <div className="text-center mb-6">
            <h2 className="text-2xl font-bold text-onyx-text-primary">
              {title}
            </h2>
          </div>
        )}

        {/* Content */}
        {children}
      </div>
    </div>
  );
}
