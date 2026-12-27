import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock3,
  Code2,
  Copy,
  Download,
  FileText,
  Info,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  Agent,
  AgentPermissionRequest,
  NavPage,
  SmartTaskCategory,
  UserTask,
} from '../types/agentBridge';
import { getAgentSourceKind } from '../services/agenticWebService';
import { formatCurrency, type CurrencyCode } from '../utils/currencies';
import { isTravelTask } from '../utils/travelDetect';
import { CollaborationTimeline } from './CollaborationTimeline';
import { TravelCombinedResult } from './TravelCombinedResult';

interface UniversalResultsViewProps {
  tasks: UserTask[];
  taskId: string | null;
  tasksLoading?: boolean;
  agents: Agent[];
  permissionRequests: AgentPermissionRequest[];
  defaultCurrency: CurrencyCode;
  onSelectTask: (taskId: string) => void;
  onSelectAgent: (agent: Agent) => void;
  onEditTripPreferences: (task: UserTask) => void;
  onCancelTask: (taskId: string) => void;
  onRetryTask: (taskId: string) => void;
  onBackToTasks: () => void;
  onNavigate: (page: NavPage) => void;
}

const TASK_STATUS_LABEL: Record<UserTask['status'], string> = {
  awaiting_approval: 'Pending approval',
  running: 'Running',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

function formatExecutionDuration(durationMs?: number): string {
  if (typeof durationMs !== 'number' || !Number.isFinite(durationMs)) return 'Not recorded';
  if (durationMs < 1000) return `${Math.round(durationMs)} ms`;
  return `${(durationMs / 1000).toFixed(2)} s`;
}

function formatExecutedAt(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function ResultStatusBadge({ status }: { status: UserTask['status'] }) {
  if (status === 'completed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B8CCB3] bg-[#EDF3EB] px-2.5 py-0.5 text-[12px] font-medium text-[#244D3A]">
        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.85} />
        {TASK_STATUS_LABEL[status]}
      </span>
    );
  }
  if (status === 'running') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CBD8C7] bg-[#F4F7F1] px-2.5 py-0.5 text-[12px] font-medium text-[#315E45]">
        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.85} />
        {TASK_STATUS_LABEL[status]}
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7D2D2] bg-[#FBF6F6] px-2.5 py-0.5 text-[12px] font-medium text-[#6B3A3A]">
        <AlertCircle className="h-3.5 w-3.5" strokeWidth={1.85} />
        {TASK_STATUS_LABEL[status]}
      </span>
    );
  }
  if (status === 'cancelled') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5D8] bg-[#FAFBF9] px-2.5 py-0.5 text-[12px] font-medium text-[#687D72]">
        <XCircle className="h-3.5 w-3.5" strokeWidth={1.85} />
        {TASK_STATUS_LABEL[status]}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5D8] bg-[#FAFBF9] px-2.5 py-0.5 text-[12px] font-medium text-[#496054]">
      <Clock3 className="h-3.5 w-3.5" strokeWidth={1.85} />
      {TASK_STATUS_LABEL[status]}
    </span>
  );
}

function getEffectiveCategory(task: UserTask): SmartTaskCategory {
  if (task.smartCategory) return task.smartCategory;
  if (
    task.category === 'Travel' ||
    Boolean(task.travelDetails) ||
    isTravelTask(task.prompt, 'Auto')
  ) {
    return 'Travel';
  }
  if (task.category === 'Research') return 'Research';
  if (task.category === 'Writing') return 'Writing';
  if (task.category === 'Finance') return 'Finance';
  if (task.category === 'Planning') return 'Project Planning';
  return 'Other';
}

function copyTextSafe(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  }
  fallbackCopy(text);
  return Promise.resolve();
}

function fallbackCopy(text: string): void {
  const el = document.createElement('textarea');
  el.value = text;
  el.style.position = 'fixed';
  el.style.opacity = '0';
  document.body.appendChild(el);
  el.select();
  document.execCommand('copy');
  document.body.removeChild(el);
}

function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function ResearchResultPanel({ task }: { task: UserTask }) {
  const [copied, setCopied] = useState(false);
  const approvedSteps = task.steps.filter((s) => s.approved);
  const researchMeta = task.smartDetails?.research;

  const summaryText = [
    `Research Brief (Demo Preview): ${researchMeta?.topic || task.title}`,
    `Depth: ${researchMeta?.depth ?? 'Standard overview'}`,
    `Preferred sources: ${researchMeta?.preferredSources ?? 'General public references'}`,
    '',
    'Key Findings:',
    ...approvedSteps.map(
      (s) => `- ${s.agentName} (${s.role}): ${s.outputText.replace(/^Demo [^:]+:\s*/i, '')}`
    ),
    '',
    'Note: Live web search and external citations were not queried in this demo preview.',
  ].join('\n');

  const handleCopy = async () => {
    await copyTextSafe(summaryText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className="space-y-6">
      <section className="calm-card rounded-xl p-6 sm:p-7 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE5D8] bg-[#E8EFE5] text-[#244D3A]">
              <BookOpen className="h-5 w-5" strokeWidth={1.7} />
            </span>
            <div>
              <h2 className="font-display text-[20px] font-semibold text-[#172B22]">
                Research summary
              </h2>
              <p className="mt-0.5 text-[13.5px] text-[#687D72]">
                {researchMeta?.depth ?? 'Overview'} · Topic: {researchMeta?.topic || task.title}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCE5D8] bg-white px-3.5 text-[13px] font-medium text-[#172B22] hover:bg-[#F4F7F1]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#244D3A]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy brief'}
            </button>
            <button
              type="button"
              onClick={() => downloadTextFile('agentbridge-research-brief.txt', summaryText)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#244D3A] px-3.5 text-[13px] font-medium text-white hover:bg-[#1B3B2C]"
            >
              <Download className="h-3.5 w-3.5" />
              Download .txt
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#EFF3ED] border-t border-[#EFF3ED]">
          {approvedSteps.map((step) => (
            <div key={step.id} className="py-4 space-y-1">
              <p className="text-[12.5px] font-medium text-[#315E45]">
                {step.agentName} · {step.role}
              </p>
              <p className="text-[14.5px] leading-[1.65] text-[#2F453B]">
                {step.outputText.replace(/^Demo [^:]+:\s*/i, '')}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="calm-card rounded-xl p-6 space-y-3">
        <h3 className="font-display text-[16px] font-semibold text-[#172B22]">
          Sources &amp; verification
        </h3>
        <p className="text-[14px] leading-relaxed text-[#496054]">
          Preferred source type requested:{' '}
          <strong className="font-medium text-[#172B22]">
            {researchMeta?.preferredSources ?? 'Not specified'}
          </strong>
          .
        </p>
        <p className="rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-4 py-3 text-[13px] leading-relaxed text-[#496054]">
          No live web pages, journals, or databases were queried in this preview. Do not treat sample takeaways as verified citations—always check primary sources before sharing or publishing.
        </p>
      </section>
    </div>
  );
}

function WritingResultPanel({ task }: { task: UserTask }) {
  const writingMeta = task.smartDetails?.writing;
  const approvedSteps = task.steps.filter((s) => s.approved);

  const initialDraft = useMemo(() => {
    const contentType = writingMeta?.contentType ?? 'Draft';
    const topic = writingMeta?.topic || task.title;
    const bodyLines = approvedSteps.map(
      (s) => s.outputText.replace(/^Demo [^:]+:\s*/i, '')
    );
    return `${contentType}: ${topic}\n\n${bodyLines.join('\n\n')}\n\n[Edit this draft freely before copying or downloading.]`;
  }, [task.title, writingMeta, approvedSteps]);

  const [draftText, setDraftText] = useState(initialDraft);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setDraftText(initialDraft);
  }, [initialDraft]);

  const wordCount = draftText.trim() ? draftText.trim().split(/\s+/).length : 0;

  const handleCopy = async () => {
    await copyTextSafe(draftText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <section className="calm-card rounded-xl p-6 sm:p-7 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE5D8] bg-[#E8EFE5] text-[#244D3A]">
            <FileText className="h-5 w-5" strokeWidth={1.7} />
          </span>
          <div>
            <h2 className="font-display text-[20px] font-semibold text-[#172B22]">
              Editable draft
            </h2>
            <p className="mt-0.5 text-[13.5px] text-[#687D72]">
              {writingMeta?.contentType ?? 'Document'} · {writingMeta?.tone ?? 'Neutral'} tone ·{' '}
              {writingMeta?.length ?? 'Standard'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDraftText(initialDraft)}
            disabled={draftText === initialDraft}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCE5D8] bg-white px-3 text-[13px] font-medium text-[#496054] hover:bg-[#F4F7F1] disabled:opacity-45"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCE5D8] bg-white px-3.5 text-[13px] font-medium text-[#172B22] hover:bg-[#F4F7F1]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#244D3A]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy draft'}
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile('agentbridge-draft.txt', draftText)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#244D3A] px-3.5 text-[13px] font-medium text-white hover:bg-[#1B3B2C]"
          >
            <Download className="h-3.5 w-3.5" />
            Download .txt
          </button>
        </div>
      </div>

      <div>
        <label htmlFor="writing-draft-editor" className="sr-only">
          Edit generated draft
        </label>
        <textarea
          id="writing-draft-editor"
          rows={11}
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          className="w-full resize-y rounded-xl border border-[#DCE5D8] bg-[#FAFBF9] p-4 text-[14.5px] leading-[1.65] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#687D72]">
          <span className="tabular-nums">
            {wordCount} {wordCount === 1 ? 'word' : 'words'} · {draftText.length} characters
          </span>
          <span>Changes stay locally in this view.</span>
        </div>
      </div>
    </section>
  );
}

function DevelopmentResultPanel({ task }: { task: UserTask }) {
  const devMeta = task.smartDetails?.development;
  const tech = devMeta?.techPreferences?.trim() || 'TypeScript + React';
  const [copiedCode, setCopiedCode] = useState(false);

  const starterScaffold = `// Illustrative starter structure (not generated from a live repo)
// Target stack: ${tech}
// Project: ${devMeta?.projectDescription || task.title}

export interface TaskConfig {
  title: string;
  requirements: string[];
}

export const initialConfig: TaskConfig = {
  title: ${JSON.stringify(task.title)},
  requirements: [
    ${JSON.stringify(devMeta?.requirements?.trim() || 'Core user workflow')}
  ],
};`;

  const handleCopyCode = async () => {
    await copyTextSafe(starterScaffold);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2200);
  };

  return (
    <div className="space-y-6">
      <section className="calm-card rounded-xl p-6 sm:p-7 space-y-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE5D8] bg-[#E8EFE5] text-[#244D3A]">
            <Code2 className="h-5 w-5" strokeWidth={1.7} />
          </span>
          <div>
            <h2 className="font-display text-[20px] font-semibold text-[#172B22]">
              Implementation plan
            </h2>
            <p className="mt-0.5 text-[13.5px] text-[#687D72]">
              Preferred stack: {tech}
            </p>
          </div>
        </div>

        <ol className="space-y-3 border-t border-[#EFF3ED] pt-4 text-[14px] leading-relaxed text-[#2F453B]">
          <li className="flex gap-3">
            <span className="font-semibold text-[#244D3A] tabular-nums">1.</span>
            <span>Set up project structure and typed data models for {devMeta?.projectDescription || task.title}.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-semibold text-[#244D3A] tabular-nums">2.</span>
            <span>Build core workflow screens and validation{devMeta?.requirements ? ` covering: ${devMeta.requirements}` : ''}.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-semibold text-[#244D3A] tabular-nums">3.</span>
            <span>Connect authenticated backend persistence (e.g., Supabase Auth, database, and Row Level Security) when ready.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-semibold text-[#244D3A] tabular-nums">4.</span>
            <span>Run type checks, build checks, and manual responsive testing across mobile and desktop.</span>
          </li>
        </ol>
      </section>

      <section className="calm-card rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFF3ED] bg-[#FAFBF9] px-5 py-3.5">
          <div>
            <h3 className="font-display text-[15px] font-semibold text-[#172B22]">
              Starter code outline (template)
            </h3>
            <p className="text-[12px] text-[#687D72]">
              Illustrative starter snippet only — no repositories were modified.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DCE5D8] bg-white px-3 text-[12.5px] font-medium text-[#172B22] hover:bg-[#F4F7F1]"
          >
            {copiedCode ? <Check className="h-3.5 w-3.5 text-[#244D3A]" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedCode ? 'Copied' : 'Copy snippet'}
          </button>
        </div>
        <pre className="overflow-x-auto bg-[#172B22] p-5 text-[13px] leading-relaxed text-[#E8EFE5]">
          <code>{starterScaffold}</code>
        </pre>
      </section>

      <section className="calm-card rounded-xl p-6 space-y-2.5">
        <h3 className="font-display text-[16px] font-semibold text-[#172B22]">
          Technical notes from approved agents
        </h3>
        <div className="divide-y divide-[#EFF3ED]">
          {task.steps
            .filter((s) => s.approved)
            .map((step) => (
              <div key={step.id} className="py-3">
                <p className="text-[12.5px] font-medium text-[#315E45]">{step.agentName}</p>
                <p className="mt-0.5 text-[14px] text-[#496054]">
                  {step.outputText.replace(/^Demo [^:]+:\s*/i, '')}
                </p>
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}

function FinanceResultPanel({
  task,
  defaultCurrency,
}: {
  task: UserTask;
  defaultCurrency: CurrencyCode;
}) {
  const finMeta = task.smartDetails?.finance;
  const currency = finMeta?.currency ?? defaultCurrency;
  const numericBudget = Number(finMeta?.budget ?? '');
  const hasUserBudget = Number.isFinite(numericBudget) && numericBudget > 0;

  const allocations = hasUserBudget
    ? [
        { label: 'Core essentials', pct: 45, amount: Math.round(numericBudget * 0.45), color: '#244D3A' },
        { label: 'Operations & commitments', pct: 30, amount: Math.round(numericBudget * 0.3), color: '#3D6F55' },
        { label: 'Tools & flexible spend', pct: 15, amount: Math.round(numericBudget * 0.15), color: '#6E9A7E' },
        {
          label: 'Reserve buffer',
          pct: 10,
          amount: Math.max(
            0,
            Math.round(numericBudget) -
              Math.round(numericBudget * 0.45) -
              Math.round(numericBudget * 0.3) -
              Math.round(numericBudget * 0.15)
          ),
          color: '#A9BDA6',
        },
      ]
    : [];

  return (
    <section className="calm-card rounded-xl p-6 sm:p-7 space-y-6">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE5D8] bg-[#E8EFE5] text-[#244D3A]">
          <Wallet className="h-5 w-5" strokeWidth={1.7} />
        </span>
        <div>
          <h2 className="font-display text-[20px] font-semibold text-[#172B22]">
            Budget breakdown &amp; calculations
          </h2>
          <p className="mt-0.5 text-[13.5px] text-[#687D72]">
            Goal: {finMeta?.goal || task.title} · Currency: {currency}
          </p>
        </div>
      </div>

      {hasUserBudget ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E3EAE0] bg-[#FAFBF9] p-4">
              <p className="text-[12px] font-medium text-[#687D72]">Your entered budget</p>
              <p className="mt-1 font-display text-[22px] font-semibold text-[#172B22] tabular-nums">
                {formatCurrency(Math.round(numericBudget), currency)}
              </p>
            </div>
            <div className="rounded-xl border border-[#E3EAE0] bg-[#FAFBF9] p-4">
              <p className="text-[12px] font-medium text-[#687D72]">Planned allocation (90%)</p>
              <p className="mt-1 font-display text-[22px] font-semibold text-[#244D3A] tabular-nums">
                {formatCurrency(
                  Math.round(numericBudget) - (allocations[3]?.amount ?? 0),
                  currency
                )}
              </p>
            </div>
            <div className="rounded-xl border border-[#CBD8C7] bg-[#EDF3EB] p-4">
              <p className="text-[12px] font-medium text-[#687D72]">Suggested reserve (10%)</p>
              <p className="mt-1 font-display text-[22px] font-semibold text-[#244D3A] tabular-nums">
                {formatCurrency(allocations[3]?.amount ?? 0, currency)}
              </p>
            </div>
          </div>

          <div
            className="flex h-4 w-full overflow-hidden rounded-lg bg-[#EFF3ED]"
            role="img"
            aria-label="Sample budget allocation bar"
          >
            {allocations.map((row) => (
              <div
                key={row.label}
                style={{ width: `${row.pct}%`, backgroundColor: row.color }}
                title={`${row.label}: ${row.pct}%`}
              />
            ))}
          </div>

          <div className="overflow-x-auto border-t border-[#E7EDE4]">
            <table className="w-full min-w-[380px] text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[#E7EDE4] text-[12px] font-medium text-[#687D72]">
                  <th className="py-3 pr-4">Category</th>
                  <th className="py-3 pr-4 text-right">Share</th>
                  <th className="py-3 text-right">Calculated amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF3ED]">
                {allocations.map((row) => (
                  <tr key={row.label}>
                    <td className="py-3.5 pr-4 font-medium text-[#172B22]">{row.label}</td>
                    <td className="py-3.5 pr-4 text-right text-[#687D72] tabular-nums">{row.pct}%</td>
                    <td className="py-3.5 text-right font-medium text-[#172B22] tabular-nums">
                      {formatCurrency(row.amount, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[12.5px] text-[#687D72]">
            Calculations reflect your entered budget split by sample percentages. No live exchange rates, market prices, or financial accounts were accessed.
          </p>
        </>
      ) : (
        <div className="rounded-xl border border-[#DCE5D8] bg-[#FAFBF9] p-5 text-[14px] leading-relaxed text-[#496054]">
          No numeric budget amount was entered when creating this task, so AgentBridge did not invent figures. Create a new Finance task with a budget amount to view a calculated breakdown.
        </div>
      )}
    </section>
  );
}

function GeneralChecklistResultPanel({ task }: { task: UserTask }) {
  const approvedSteps = task.steps.filter((s) => s.approved);
  const initialItems = useMemo(
    () =>
      approvedSteps.map((s) => ({
        id: s.id,
        label: `${s.agentName} — ${s.role}`,
        detail: s.outputText.replace(/^Demo [^:]+:\s*/i, ''),
      })),
    [approvedSteps]
  );
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  const toggle = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <section className="calm-card rounded-xl p-6 sm:p-7 space-y-5">
      <div>
        <h2 className="font-display text-[20px] font-semibold text-[#172B22]">
          Organized action summary
        </h2>
        <p className="mt-1 text-[13.5px] text-[#687D72]">
          Check off items locally as you review this task response.
        </p>
      </div>

      <ul className="divide-y divide-[#EFF3ED] border-t border-[#EFF3ED]">
        {initialItems.map((item) => {
          const isChecked = checkedIds.includes(item.id);
          return (
            <li key={item.id} className="py-4">
              <button
                type="button"
                onClick={() => toggle(item.id)}
                className="flex w-full items-start gap-3 text-left"
              >
                {isChecked ? (
                  <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#244D3A]" strokeWidth={2} />
                ) : (
                  <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#73887D]" strokeWidth={1.8} />
                )}
                <div className="min-w-0">
                  <p
                    className={`font-display text-[14.5px] font-semibold ${
                      isChecked ? 'line-through text-[#687D72]' : 'text-[#172B22]'
                    }`}
                  >
                    {item.label}
                  </p>
                  <p className="mt-1 text-[14px] leading-relaxed text-[#496054]">{item.detail}</p>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function getActualModelResponse(task: UserTask): string {
  const fromSection = task.combinedResultSections[0]?.body?.trim();
  if (fromSection) return fromSection;
  const fromStep = task.steps.find((step) => step.source === 'agentbridge-runtime')?.outputText?.trim();
  if (fromStep) return fromStep;
  return '';
}

function ModelTaskResultPanel({
  task,
  onRetryTask,
}: {
  task: UserTask;
  onRetryTask: (taskId: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const response = getActualModelResponse(task);

  const handleCopy = async () => {
    if (!response) return;
    await copyTextSafe(response);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <section
      aria-labelledby="final-result-heading"
      className="calm-card rounded-xl p-6 sm:p-7 space-y-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="final-result-heading" className="font-display text-[20px] font-semibold text-[#172B22]">
            Final Result
          </h2>
          <p className="mt-1 text-[13px] text-[#687D72]">
            AI-generated by {task.modelUsed ?? 'server-configured Gemini model'} without external agent collaboration.
          </p>
        </div>
        {response && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCE5D8] bg-white px-3.5 text-[13px] font-medium text-[#172B22] hover:bg-[#F4F7F1]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#244D3A]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy Result'}
            </button>
            <button
              type="button"
              onClick={() => downloadTextFile(`agentbridge-${task.id}.txt`, response)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#244D3A] px-3.5 text-[13px] font-medium text-white hover:bg-[#1B3B2C]"
            >
              <Download className="h-3.5 w-3.5" />
              Download .txt
            </button>
          </div>
        )}
      </div>

      {response ? (
        <div className="whitespace-pre-wrap rounded-lg border border-[#E3EAE0] bg-[#FAFBF9] p-5 text-[14.5px] leading-[1.68] text-[#1F352B]">
          {response}
        </div>
      ) : (
        <div className="rounded-lg border border-[#E7D2D2] bg-[#FBF6F6] p-5 space-y-3">
          <p className="text-[14px] text-[#6B3A3A]">
            No response text was stored for this task. Retry execution to generate a fresh result.
          </p>
          <button
            type="button"
            onClick={() => onRetryTask(task.id)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#244D3A] px-4 text-[13px] font-medium text-white hover:bg-[#1B3B2C]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry task
          </button>
        </div>
      )}
    </section>
  );
}

function AgentCollaborationSection({
  task,
  agents,
}: {
  task: UserTask;
  agents: Agent[];
}) {
  const matchedPublished = (task.matchedAgentIds ?? [])
    .map((id) => agents.find((a) => a.id === id))
    .filter((a): a is Agent => Boolean(a && a.listingType === 'published'));
  const externalParticipated = task.externalAgentsContacted === true;

  return (
    <section
      aria-labelledby="agent-collaboration-heading"
      className="calm-card rounded-xl p-6 sm:p-7 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#244D3A]" strokeWidth={1.85} />
          <div>
            <h2 id="agent-collaboration-heading" className="font-display text-[18px] font-semibold text-[#172B22]">
              Agent Collaboration
            </h2>
            <p className="mt-0.5 text-[13px] text-[#687D72]">
              {externalParticipated
                ? 'External agents participated in this task execution.'
                : 'AI-generated without external agent collaboration.'}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center rounded-full border border-[#DCE5D8] bg-[#FAFBF9] px-2.5 py-0.5 text-[12px] font-medium text-[#496054]">
          {externalParticipated ? 'External agents contacted' : 'No external agents contacted'}
        </span>
      </div>

      {!externalParticipated && (
        <p className="rounded-lg border border-[#E3EAE0] bg-[#FAFBF9] px-4 py-3 text-[13.5px] leading-relaxed text-[#496054]">
          This result was generated directly by the server-side Gemini runtime. No external agents, peer networks, or live web sources were contacted.
        </p>
      )}

      {matchedPublished.length > 0 && (
        <div className="space-y-2 pt-1">
          <p className="text-[12.5px] font-medium text-[#496054]">
            Matched published manifests (informational only — no prompt sent):
          </p>
          <ul className="space-y-2">
            {matchedPublished.map((agent) => {
              const sourceKind = getAgentSourceKind(agent);
              return (
                <li
                  key={agent.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E3EAE0] bg-white px-4 py-2.5 text-[13px]"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[#172B22]">{agent.name}</span>
                    <span className="rounded-full border border-[#DCE5D8] px-2 py-0.5 text-[11px] font-medium text-[#244D3A]">
                      {sourceKind}
                    </span>
                  </div>
                  <span className="text-[12px] text-[#687D72]">{agent.origin} · Not contacted</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

function IndividualAgentResponsesSection({ task }: { task: UserTask }) {
  const runtimeSteps = task.steps;

  return (
    <section
      aria-labelledby="individual-responses-heading"
      className="calm-card rounded-xl p-6 sm:p-7 space-y-4"
    >
      <div>
        <h2 id="individual-responses-heading" className="font-display text-[18px] font-semibold text-[#172B22]">
          Individual Agent Responses
        </h2>
        <p className="mt-0.5 text-[13px] text-[#687D72]">
          {task.isDemo
            ? 'Outputs from approved demo steps only.'
            : 'Actual execution outputs recorded for this task.'}
        </p>
      </div>

      {runtimeSteps.length === 0 ? (
        <p className="text-[13.5px] text-[#687D72]">No execution steps are recorded for this task.</p>
      ) : (
        <div className="space-y-3">
          {runtimeSteps.map((step) => {
            const hasOutput = Boolean(step.outputText && step.outputText.trim());
            return (
              <div
                key={step.id}
                className="rounded-xl border border-[#E3EAE0] bg-[#FAFBF9] p-4 sm:p-5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#DCE5D8] bg-[#E8EFE5] text-[#244D3A]">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="text-[14px] font-semibold text-[#172B22]">{step.agentName}</p>
                      <p className="text-[12px] text-[#687D72]">
                        {step.source === 'agentbridge-runtime'
                          ? `Model runtime · ${task.modelUsed ?? 'Gemini'}`
                          : step.role}
                      </p>
                    </div>
                  </div>
                  <span className="text-[12px] font-medium text-[#244D3A]">
                    {step.status === 'done'
                      ? 'Completed'
                      : step.status === 'working'
                        ? 'Running'
                        : 'Waiting'}
                  </span>
                </div>

                {hasOutput ? (
                  <p className="whitespace-pre-wrap rounded-lg border border-[#EBF0E8] bg-white p-3.5 text-[13.5px] leading-relaxed text-[#2F453B]">
                    {step.outputText}
                  </p>
                ) : (
                  <p className="text-[13px] text-[#687D72]">
                    {step.status === 'working'
                      ? 'Waiting for response from the Gemini runtime…'
                      : 'No output recorded for this step.'}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function UniversalResultsView({
  tasks,
  taskId,
  tasksLoading = false,
  agents,
  permissionRequests,
  defaultCurrency,
  onSelectTask,
  onSelectAgent,
  onEditTripPreferences,
  onCancelTask,
  onRetryTask,
  onBackToTasks,
  onNavigate,
}: UniversalResultsViewProps) {
  const activeTask =
    (taskId ? tasks.find((t) => t.id === taskId) : null) ??
    tasks.find((t) => t.status === 'completed') ??
    tasks[0] ??
    null;

  if (tasksLoading && !activeTask) {
    return (
      <div className="mx-auto max-w-[960px] space-y-8 pb-16">
        <div className="pt-2">
          <h1 className="font-display text-[30px] sm:text-[34px] font-semibold tracking-[-0.025em] text-[#172B22]">
            Task Details &amp; Results
          </h1>
        </div>
        <section className="calm-card rounded-xl px-6 py-16 text-center space-y-3">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#244D3A]" />
          <p className="text-[14.5px] font-medium text-[#172B22]">Loading saved task results…</p>
        </section>
      </div>
    );
  }

  if (!activeTask) {
    return (
      <div className="mx-auto max-w-[960px] space-y-8 pb-16">
        <div className="pt-2">
          <h1 className="font-display text-[30px] sm:text-[34px] font-semibold tracking-[-0.025em] text-[#172B22]">
            Task Details &amp; Results
          </h1>
          <p className="mt-2 text-[15px] text-[#496054]">
            Review execution details, model responses, and timelines for every task.
          </p>
        </div>

        <section className="calm-card rounded-xl px-6 py-16 text-center space-y-4">
          <p className="font-display text-[18px] font-semibold text-[#172B22]">
            No results available yet
          </p>
          <p className="mx-auto max-w-md text-[14px] text-[#687D72]">
            Submit a task on Home, grant consent, and run it to view the actual execution result here.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#244D3A] px-5 text-[13.5px] font-medium text-white hover:bg-[#1B3B2C]"
          >
            Start a new task
            <ArrowRight className="h-4 w-4" />
          </button>
        </section>
      </div>
    );
  }

  const category = getEffectiveCategory(activeTask);
  const isCompleted = activeTask.status === 'completed';
  const executedAtLabel = formatExecutedAt(activeTask.executedAt);

  return (
    <div className={`mx-auto space-y-8 pb-16 ${category === 'Travel' ? 'max-w-[1160px]' : 'max-w-[1000px]'}`}>
      {/* Header */}
      <div className="space-y-4 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToTasks}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#496054] transition-colors hover:text-[#172B22]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
            <span>Back to My Tasks</span>
          </button>

          {tasks.length > 1 && (
            <div className="flex items-center gap-2">
              <label htmlFor="results-task-switcher" className="text-[12.5px] text-[#687D72]">
                Task
              </label>
              <select
                id="results-task-switcher"
                value={activeTask.id}
                onChange={(e) => onSelectTask(e.target.value)}
                className="h-9 max-w-[260px] rounded-lg border border-[#DCE5D8] bg-white px-3 text-[13px] text-[#172B22] focus:border-[#244D3A] focus:outline-none"
              >
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <ResultStatusBadge status={activeTask.status} />
            <span className="text-[12.5px] font-medium text-[#244D3A]">{category}</span>
            {!activeTask.isDemo && !activeTask.externalAgentsContacted && (
              <span className="inline-flex items-center rounded-full border border-[#DCE5D8] bg-[#FAFBF9] px-2.5 py-0.5 text-[11.5px] font-medium text-[#496054]">
                AI-generated without external agent collaboration
              </span>
            )}
          </div>
          <h1 className="font-display text-[28px] sm:text-[32px] font-semibold tracking-[-0.025em] leading-tight text-[#172B22]">
            {activeTask.title}
          </h1>
          <p className="text-[14.5px] leading-relaxed text-[#496054]">{activeTask.prompt}</p>
        </div>

        {/* Metadata strip */}
        <dl className="grid grid-cols-1 gap-3 rounded-xl border border-[#E3EAE0] bg-white p-4 sm:grid-cols-4 text-[13px]">
          <div>
            <dt className="text-[11.5px] font-medium text-[#687D72]">Created</dt>
            <dd className="mt-0.5 font-medium text-[#172B22]">{activeTask.createdAt}</dd>
          </div>
          <div>
            <dt className="text-[11.5px] font-medium text-[#687D72]">Execution time</dt>
            <dd className="mt-0.5 font-medium text-[#172B22]">
              {activeTask.executionDurationMs !== undefined
                ? formatExecutionDuration(activeTask.executionDurationMs)
                : activeTask.status === 'running'
                  ? 'Running…'
                  : 'Not executed'}
              {executedAtLabel ? (
                <span className="block text-[11.5px] font-normal text-[#687D72]">{executedAtLabel}</span>
              ) : null}
            </dd>
          </div>
          <div>
            <dt className="text-[11.5px] font-medium text-[#687D72]">AI model</dt>
            <dd className="mt-0.5 font-medium text-[#172B22]">
              {activeTask.isDemo ? 'Local demo template' : activeTask.modelUsed ?? 'Server-configured Gemini'}
            </dd>
          </div>
          <div>
            <dt className="text-[11.5px] font-medium text-[#687D72]">Live sources / agents</dt>
            <dd className="mt-0.5 font-medium text-[#172B22]">
              {activeTask.liveSourcesQueried ? 'Queried' : 'None queried'} ·{' '}
              {activeTask.externalAgentsContacted ? 'Agents contacted' : 'No external agents'}
            </dd>
          </div>
        </dl>

        <div className="rounded-xl border border-[#DCE5D8] bg-[#FAFBF9] px-4 py-3 flex items-start gap-2.5 text-[13px] text-[#496054]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#315E45]" strokeWidth={1.75} />
          {activeTask.isDemo ? (
            <span>
              <strong className="font-medium text-[#172B22]">Demo preview:</strong>{' '}
              Results are generated locally from sample templates. No live agent, external API, price, or availability lookup occurred.
            </span>
          ) : (
            <span>
              <strong className="font-medium text-[#172B22]">Model response:</strong>{' '}
              Generated by the configured Gemini service. No external agent participated and no live sources were queried.
            </span>
          )}
        </div>
      </div>

      {/* Category-adaptive body when completed, or explicit loading/error/pending state */}
      {!isCompleted ? (
        <div className="space-y-6">
          <section className="calm-card rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-display text-[18px] font-semibold text-[#172B22]">
                  {activeTask.status === 'running'
                    ? 'Executing task…'
                    : activeTask.status === 'failed'
                      ? 'Execution failed'
                      : activeTask.status === 'cancelled'
                        ? 'Task cancelled'
                        : 'Waiting to run'}
                </h2>
                <p className="text-[14px] text-[#496054]">
                  {activeTask.status === 'running'
                    ? 'Waiting for Google Gemini to generate the response. This page will update automatically when it finishes.'
                    : activeTask.status === 'failed'
                      ? activeTask.failureReason ?? 'This task failed before generating a result. You can retry it from here.'
                      : activeTask.status === 'cancelled'
                        ? 'This task was cancelled before finishing. Retry it whenever you are ready.'
                        : 'Review consent and start this task in My Tasks to generate the execution result.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(activeTask.status === 'awaiting_approval' || activeTask.status === 'running') && (
                  <button
                    type="button"
                    onClick={() => onCancelTask(activeTask.id)}
                    className="h-9 rounded-lg border border-[#D8BDBD] bg-white px-4 text-[13px] font-medium text-[#6B3A3A] hover:bg-[#FBF6F6]"
                  >
                    Cancel task
                  </button>
                )}
                {(activeTask.status === 'failed' || activeTask.status === 'cancelled') && (
                  <button
                    type="button"
                    onClick={() => onRetryTask(activeTask.id)}
                    className="h-9 rounded-lg bg-[#244D3A] px-4 text-[13px] font-medium text-white hover:bg-[#1B3B2C]"
                  >
                    Retry task
                  </button>
                )}
                <button
                  type="button"
                  onClick={onBackToTasks}
                  className="h-9 rounded-lg border border-[#DCE5D8] bg-white px-4 text-[13px] font-medium text-[#172B22] hover:bg-[#F4F7F1]"
                >
                  Review in My Tasks
                </button>
              </div>
            </div>
            {activeTask.status === 'running' && (
              <div className="flex items-center gap-2 text-[13px] text-[#315E45]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Generating response with server-side Gemini runtime…</span>
              </div>
            )}
            {activeTask.status === 'failed' && activeTask.failureReason && (
              <p role="alert" className="rounded-lg border border-[#E7D2D2] bg-[#FBF6F6] px-4 py-3 text-[13px] text-[#6B3A3A]">
                {activeTask.failureReason}
              </p>
            )}
          </section>

          {!activeTask.isDemo && (
            <>
              <AgentCollaborationSection task={activeTask} agents={agents} />
              <IndividualAgentResponsesSection task={activeTask} />
            </>
          )}

          <CollaborationTimeline task={activeTask} permissionRequests={permissionRequests} />
        </div>
      ) : (
        <div className="space-y-8">
          {!activeTask.isDemo ? (
            <>
              <ModelTaskResultPanel task={activeTask} onRetryTask={onRetryTask} />
              <AgentCollaborationSection task={activeTask} agents={agents} />
              <IndividualAgentResponsesSection task={activeTask} />
            </>
          ) : category === 'Travel' ? (
            <TravelCombinedResult
              task={activeTask}
              agents={agents}
              onSelectAgent={onSelectAgent}
              onEditPreferences={onEditTripPreferences}
              onStartNewTask={() => onNavigate('home')}
            />
          ) : category === 'Research' ||
            category === 'General Research' ||
            category === 'Business Research' ? (
            <ResearchResultPanel task={activeTask} />
          ) : category === 'Writing' ? (
            <WritingResultPanel task={activeTask} />
          ) : category === 'Development' || category === 'Software Development' ? (
            <DevelopmentResultPanel task={activeTask} />
          ) : category === 'Finance' ? (
            <FinanceResultPanel task={activeTask} defaultCurrency={defaultCurrency} />
          ) : (
            <GeneralChecklistResultPanel task={activeTask} />
          )}

          {/* Always include honest execution timeline */}
          <CollaborationTimeline task={activeTask} permissionRequests={permissionRequests} />

          {/* Clean completion footer for non-travel categories */}
          {category !== 'Travel' && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3EAE0] pt-5">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#244D3A]">
                <CheckCircle2 className="h-4 w-4" strokeWidth={1.85} />
                {activeTask.isDemo ? 'Combined demo result ready' : 'Task response ready'}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#244D3A] px-5 text-[13.5px] font-medium text-white hover:bg-[#1B3B2C]"
              >
                Start a new task
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
