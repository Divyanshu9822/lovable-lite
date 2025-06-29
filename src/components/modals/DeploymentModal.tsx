import React from 'react';
import { CheckCircle, AlertCircle, Copy } from 'lucide-react';
import { BaseModal } from './BaseModal';
import { Button } from '../ui/Button';

interface DeployResult {
  success: boolean;
  error?: string;
  deployUrl?: string;
}

interface DeploymentModalProps {
  show: boolean;
  result: DeployResult | null;
  onClose: () => void;
}

export function DeploymentModal({ show, result, onClose }: DeploymentModalProps) {
  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
    }
  };

  if (!show || !result) {
    return null;
  }

  return (
    <BaseModal isOpen={show} onClose={onClose} showCloseButton={false}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          {result.success ? (
            <CheckCircle className="w-6 h-6 text-onyx-accent" />
          ) : (
            <AlertCircle className="w-6 h-6 text-onyx-warning" />
          )}
          <h3 className="text-lg font-semibold text-onyx-text-primary">
            {result.success ? 'Deployment Successful!' : 'Deployment Failed'}
          </h3>
        </div>
        
        {/* Content */}
        {result.success ? (
          <div className="space-y-4">
            <p className="text-onyx-text-secondary">
              Your site has been successfully deployed to Netlify!
            </p>
            
            {result.deployUrl && (
              <div className="space-y-2">
                <label className="text-sm font-medium text-onyx-text-primary">Live URL:</label>
                <div className="flex items-center gap-2 p-3 bg-onyx-bg-primary rounded-lg border border-onyx-border">
                  <a
                    href={result.deployUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-onyx-link hover:text-onyx-highlight text-sm flex-1 truncate"
                  >
                    {result.deployUrl}
                  </a>
                  <Button
                    onClick={() => copyToClipboard(result.deployUrl!)}
                    variant="ghost"
                    size="sm"
                    className="p-1"
                    title="Copy URL"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-onyx-warning text-sm">
              {result.error}
            </p>
            {result.error?.includes('token') && (
              <div className="p-3 bg-onyx-accent/10 border border-onyx-accent/30 rounded-lg">
                <p className="text-sm text-onyx-text-primary">
                  💡 <strong>Need a Netlify token?</strong> Get one from{' '}
                  <a
                    href="https://app.netlify.com/user/applications#personal-access-tokens"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-onyx-link hover:text-onyx-highlight underline"
                  >
                    your Netlify account
                  </a>{' '}
                  and add it to your .env file.
                </p>
              </div>
            )}
          </div>
        )}
        
        {/* Footer */}
        <div className="flex justify-end gap-3">
          <Button
            onClick={onClose}
            variant="ghost"
          >
            Close
          </Button>
          {result.success && result.deployUrl && (
            <Button
              onClick={() => window.open(result.deployUrl, '_blank')}
              variant="primary"
            >
              Visit Site
            </Button>
          )}
        </div>
      </div>
    </BaseModal>
  );
}
