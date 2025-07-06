import React from 'react';
import { Github } from 'lucide-react';
import { useAppStore } from '@/store';
import { BaseModal } from '@/components/modals/BaseModal';
import { Button } from '@/components/ui/Button';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const { signInWithGitHub, isCreatingProject, setCreatingProject } = useAppStore();

  const handleGitHubSignIn = async () => {
    try {
      setCreatingProject(true);
      await signInWithGitHub();
      // Modal will close automatically when auth state changes
    } catch (error) {
      console.error('Sign-in failed:', error);
      setCreatingProject(false);
    }
  };

  return (
    <BaseModal isOpen={isOpen} onClose={onClose} title="Sign in to Onyx">
      <div className="space-y-6">
        {/* Description */}
        <div className="text-center">
          <p className="text-onyx-text-secondary">Create beautiful landing pages with AI</p>
        </div>

        {/* GitHub Sign In Button */}
        <Button
          onClick={handleGitHubSignIn}
          disabled={isCreatingProject}
          isLoading={isCreatingProject}
          leftIcon={!isCreatingProject ? <Github className="w-5 h-5" /> : undefined}
          className="w-full bg-gray-900 hover:bg-gray-800 text-white py-4"
          size="lg"
        >
          {isCreatingProject ? 'Signing in...' : 'Sign in with GitHub'}
        </Button>

        {/* Footer */}
        <p className="text-xs text-onyx-text-disabled text-center">
          By signing in, you agree to our terms of service and privacy policy.
        </p>
      </div>
    </BaseModal>
  );
}
