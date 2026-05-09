import { useMemo, useState } from 'react';
import {
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Clock,
  Code,
  FileText,
  Globe,
  Loader2,
  Save,
} from 'lucide-react';
import type {
  EntityStatus,
  GenerationPhase,
  MultiPageGenerationProgress,
  PageProgress,
  SectionProgress,
} from '@/types';

interface SiteGenerationProgressProps {
  progress: MultiPageGenerationProgress;
  siteName?: string;
}

export function SiteGenerationProgress({ progress, siteName }: SiteGenerationProgressProps) {
  const [expandedPages, setExpandedPages] = useState<Set<string>>(new Set());

  // Sorted page list — keep insertion order so the UI doesn't jump around.
  const pages = useMemo(() => Object.values(progress.pages), [progress.pages]);

  const pagesPlanned = pages.filter((p) => p.planningStatus === 'done').length;
  const pagesCompleted = pages.filter((p) => isPageDone(p)).length;

  if (progress.phase === 'idle' || progress.phase === 'complete') return null;

  return (
    <div className="bg-onyx-surface p-4 rounded-2xl rounded-tl-md shadow-sm border border-onyx-border w-full">
      <div className="space-y-4">
        <PhaseHeader phase={progress.phase} siteName={siteName} />

        {progress.phase === 'page-planning' && progress.totalPages > 0 && (
          <ProgressBar
            label={`Pages planned: ${pagesPlanned} / ${progress.totalPages}`}
            current={pagesPlanned}
            total={progress.totalPages}
          />
        )}

        {progress.phase === 'sections' && progress.totalPages > 0 && (
          <ProgressBar
            label={`Pages completed: ${pagesCompleted} / ${progress.totalPages}`}
            current={pagesCompleted}
            total={progress.totalPages}
          />
        )}

        {(progress.phase === 'page-planning' || progress.phase === 'sections') &&
          pages.length > 0 && (
            <div className="space-y-2">
              {pages.map((page) => (
                <PageRow
                  key={page.id}
                  page={page}
                  expanded={expandedPages.has(page.id)}
                  onToggle={() =>
                    setExpandedPages((prev) => {
                      const next = new Set(prev);
                      if (next.has(page.id)) next.delete(page.id);
                      else next.add(page.id);
                      return next;
                    })
                  }
                />
              ))}
            </div>
          )}
      </div>
    </div>
  );
}

// ============================================================================
// Subcomponents
// ============================================================================

interface PhaseInfo {
  title: string;
  description: string;
  icon: React.ReactNode;
}

function phaseInfo(phase: GenerationPhase, siteName?: string): PhaseInfo {
  const spinner = <Loader2 className="w-5 h-5 text-onyx-primary animate-spin" />;
  switch (phase) {
    case 'planning':
      return {
        title: 'Designing site structure and shared components',
        description: 'Drafting your site map, navigation, and footer',
        icon: spinner,
      };
    case 'page-planning':
      return {
        title: 'Planning each page',
        description: 'Defining sections for every page',
        icon: <FileText className="w-5 h-5 text-onyx-primary" />,
      };
    case 'sections':
      return {
        title: 'Generating sections',
        description: 'Building HTML/CSS/JS for every section',
        icon: <Code className="w-5 h-5 text-onyx-primary" />,
      };
    case 'finalizing':
      return {
        title: 'Saving your site',
        description: 'Composing files and persisting the new version',
        icon: <Save className="w-5 h-5 text-onyx-primary animate-pulse" />,
      };
    case 'complete':
      return {
        title: 'Site generation complete',
        description: `${siteName ?? 'Your site'} is ready`,
        icon: <CheckCircle className="w-5 h-5 text-onyx-accent" />,
      };
    default:
      return {
        title: 'Processing...',
        description: 'Please wait',
        icon: <Globe className="w-5 h-5 text-onyx-text-disabled" />,
      };
  }
}

function PhaseHeader({ phase, siteName }: { phase: GenerationPhase; siteName?: string }) {
  const info = phaseInfo(phase, siteName);
  return (
    <div className="flex items-center gap-3">
      {info.icon}
      <div>
        <p className="text-sm font-medium text-onyx-text-primary">{info.title}</p>
        <p className="text-xs text-onyx-text-secondary">{info.description}</p>
      </div>
    </div>
  );
}

function ProgressBar({ label, current, total }: { label: string; current: number; total: number }) {
  const pct = total > 0 ? Math.round((current / total) * 100) : 0;
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs">
        <span className="text-onyx-text-secondary">{label}</span>
        <span className="text-onyx-text-secondary">{pct}%</span>
      </div>
      <div className="w-full bg-onyx-bg-secondary rounded-full h-2">
        <div
          className="bg-onyx-primary h-2 rounded-full transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function PageRow({
  page,
  expanded,
  onToggle,
}: {
  page: PageProgress;
  expanded: boolean;
  onToggle: () => void;
}) {
  const summary = pageSummary(page);

  return (
    <div className="border border-onyx-border rounded-lg overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-3 bg-onyx-bg-primary hover:bg-onyx-bg-secondary transition-colors"
      >
        <div className="flex items-center gap-3">
          <StatusIcon status={summary.status} size="md" />
          <div className="text-left">
            <span
              className={`text-sm font-medium block ${
                summary.status === 'done'
                  ? 'text-onyx-text-primary'
                  : summary.status === 'in-progress'
                    ? 'text-onyx-primary'
                    : 'text-onyx-text-disabled'
              }`}
            >
              {page.title} {summary.suffix && `(${summary.suffix})`}
            </span>
            {Object.keys(page.sections).length > 0 && (
              <span className="text-xs text-onyx-text-secondary">{summary.detail}</span>
            )}
          </div>
        </div>
        {expanded ? (
          <ChevronDown className="w-4 h-4 text-onyx-text-secondary" />
        ) : (
          <ChevronRight className="w-4 h-4 text-onyx-text-secondary" />
        )}
      </button>

      {expanded && Object.keys(page.sections).length > 0 && (
        <div className="px-3 pb-3 bg-onyx-surface">
          <div className="space-y-1 pt-2">
            {Object.values(page.sections).map((section) => (
              <SectionRow key={section.id} section={section} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SectionRow({ section }: { section: SectionProgress }) {
  return (
    <div className="flex items-center gap-2 text-xs py-1">
      <StatusIcon status={section.status} size="sm" />
      <span
        className={
          section.status === 'done'
            ? 'text-onyx-text-primary'
            : section.status === 'in-progress'
              ? 'text-onyx-primary font-medium'
              : section.status === 'failed'
                ? 'text-red-500'
                : 'text-onyx-text-disabled'
        }
      >
        {section.name}
      </span>
    </div>
  );
}

function StatusIcon({ status, size }: { status: EntityStatus; size: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'w-3 h-3' : 'w-4 h-4';
  switch (status) {
    case 'done':
      return <CheckCircle className={`${dim} text-onyx-accent`} />;
    case 'in-progress':
      return <Loader2 className={`${dim} animate-spin text-onyx-primary`} />;
    case 'failed':
      return <Clock className={`${dim} text-red-500`} />;
    case 'pending':
    default:
      return <Clock className={`${dim} text-onyx-text-disabled`} />;
  }
}

// ============================================================================
// Helpers
// ============================================================================

function isPageDone(page: PageProgress): boolean {
  if (page.planningStatus !== 'done') return false;
  const sections = Object.values(page.sections);
  if (sections.length === 0) return false;
  return sections.every((s) => s.status === 'done');
}

function pageSummary(page: PageProgress): {
  status: EntityStatus;
  suffix?: string;
  detail: string;
} {
  const sections = Object.values(page.sections);
  const total = sections.length;
  const done = sections.filter((s) => s.status === 'done').length;
  const inProgress = sections.filter((s) => s.status === 'in-progress').length;
  const failed = sections.filter((s) => s.status === 'failed').length;

  if (page.planningStatus === 'in-progress') {
    return { status: 'in-progress', suffix: 'Planning', detail: 'Planning page structure...' };
  }
  if (page.planningStatus === 'pending') {
    return { status: 'pending', detail: 'Waiting' };
  }

  // planningStatus is 'done' from here
  if (total === 0) return { status: 'done', detail: 'No sections' };
  if (failed > 0 && done + failed === total)
    return { status: 'failed', detail: `${done}/${total} sections, ${failed} failed` };
  if (done === total) return { status: 'done', detail: `${done}/${total} sections` };
  if (inProgress > 0)
    return {
      status: 'in-progress',
      suffix: 'Generating',
      detail: `${done}/${total} sections`,
    };
  return { status: 'pending', detail: `${done}/${total} sections` };
}
