import React from 'react';
import { CheckCircle, AlertCircle, Settings, Copy } from 'lucide-react';
import { BaseModal } from '@/components/modals/BaseModal';
import { Button } from '@/components/ui/Button';
import type { DeployResult } from '@/services/deployment';

const NETLIFY_TOKEN_DOC_URL = 'https://app.netlify.com/user/applications#personal-access-tokens';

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

  const isTokenMissing = result.errorCode === 'NETLIFY_TOKEN_MISSING';

  return (
    <BaseModal isOpen={show} onClose={onClose} showCloseButton={false}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          {result.success ? (
            <CheckCircle className="w-6 h-6 text-onyx-accent" />
          ) : isTokenMissing ? (
            <Settings className="w-6 h-6 text-onyx-accent" />
          ) : (
            <AlertCircle className="w-6 h-6 text-onyx-warning" />
          )}
          <h3 className="text-lg font-semibold text-onyx-text-primary">
            {result.success
              ? 'Deployment Successful!'
              : isTokenMissing
                ? 'Netlify Not Configured'
                : 'Deployment Failed'}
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
        ) : isTokenMissing ? (
          <div className="space-y-4">
            <p className="text-onyx-text-secondary text-sm">
              Deployments to Netlify need a personal access token. Onyx is otherwise fully usable
              without one — only the Deploy button requires this.
            </p>
            <div className="p-4 bg-onyx-bg-primary border border-onyx-border rounded-lg space-y-3">
              <p className="text-sm font-medium text-onyx-text-primary">To enable deployments:</p>
              <ol className="list-decimal list-inside space-y-1 text-sm text-onyx-text-secondary">
                <li>
                  Generate a token from{' '}
                  <a
                    href={NETLIFY_TOKEN_DOC_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-onyx-link hover:text-onyx-highlight underline"
                  >
                    your Netlify account
                  </a>
                  .
                </li>
                <li>
                  Add{' '}
                  <code className="px-1 py-0.5 bg-onyx-bg-secondary rounded">
                    VITE_NETLIFY_TOKEN=&lt;your-token&gt;
                  </code>{' '}
                  to your <code className="px-1 py-0.5 bg-onyx-bg-secondary rounded">.env</code>{' '}
                  file.
                </li>
                <li>
                  Restart the app (
                  <code className="px-1 py-0.5 bg-onyx-bg-secondary rounded">npm run dev</code> or{' '}
                  <code className="px-1 py-0.5 bg-onyx-bg-secondary rounded">
                    docker compose up --build
                  </code>
                  ) — Vite inlines this value at build time, so a restart is required.
                </li>
              </ol>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-onyx-warning text-sm">{result.error}</p>
          </div>
        )}

        {/* Footer */}
        <div className="flex justify-end gap-3">
          <Button onClick={onClose} variant="ghost">
            Close
          </Button>
          {result.success && result.deployUrl && (
            <Button onClick={() => window.open(result.deployUrl, '_blank')} variant="primary">
              Visit Site
            </Button>
          )}
        </div>
      </div>
    </BaseModal>
  );
}
