import React from 'react';
import { CheckCircle, AlertCircle, Copy } from 'lucide-react';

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
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-onyx-surface rounded-xl p-6 max-w-md w-full mx-4 shadow-2xl border border-onyx-border">
        <div className="flex items-center gap-3 mb-4">
          {result.success ? (
            <CheckCircle className="w-6 h-6 text-onyx-accent" />
          ) : (
            <AlertCircle className="w-6 h-6 text-onyx-warning" />
          )}
          <h3 className="text-lg font-semibold text-onyx-text-primary">
            {result.success ? 'Deployment Successful!' : 'Deployment Failed'}
          </h3>
        </div>
        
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
                  <button
                    onClick={() => copyToClipboard(result.deployUrl!)}
                    className="p-1 hover:bg-onyx-bg-secondary rounded text-onyx-text-secondary"
                    title="Copy URL"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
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
        
        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 text-onyx-text-secondary hover:text-onyx-text-primary transition-colors"
          >
            Close
          </button>
          {result.success && result.deployUrl && (
            <a
              href={result.deployUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 bg-onyx-primary text-white rounded-lg hover:bg-onyx-primary-hover transition-colors"
            >
              Visit Site
            </a>
          )}
        </div>
      </div>
    </div>
  );
}