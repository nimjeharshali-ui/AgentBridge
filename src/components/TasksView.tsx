import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import type {
  Agent,
  AgentPermissionRequest,
  NavPage,
  TaskAgentStep,
  UserTask,
} from '../types/agentBridge';
import { AgentIcon } from './AgentIcon';
import { getAgentSourceKind } from '../services/agenticWebService';
import { matchPublishedAgentsForTask } from '../utils/agentCapabilityMatcher';
import { AgenticWebRuntimePanel } from './AgenticWebRuntimePanel';
import { CollaborationTimeline } from './CollaborationTimeline';
import { HelpTip } from './HelpTip';

interface TasksViewProps {
  tasks: UserTask[];
  activeTaskId: string | null;
  agents: Agent[];
  permissionRequests: AgentPermissionRequest[];
  pendingRequestCountForActive: number;
  isRunning: boolean;
  onSelectTask: (id: string) => void;
  onToggleStepApproval: (taskId: string, stepId: string) => void;
  onSetTaskDataSharingConsent: (taskId: string, consent: boolean) => void;
  onApproveAndRun: (taskId: string) => void;
  onCancelTask: (taskId: string) => void;
  onRetryTask: (taskId: string) => void;
  onViewResults: (taskId: string) => void;
  onSelectAgent: (agent: Agent) => void;
  onNavigate: (page: NavPage) => void;
}

const STATUS_LABEL: Record<UserTask['status'], string> = {
  awaiting_approval: 'Pending',
  running: 'Running',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

function TaskStatusText({ status }: { status: UserTask['status'] }) {
  if (status === 'completed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#244D3A] whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
        {STATUS_LABEL[status]}
      </span>
    );
  }
  if (status === 'running') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#315E45] whitespace-nowrap">
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" strokeWidth={1.85} />
        {STATUS_LABEL[status]}
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#6B3A3A] whitespace-nowrap">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
        {STATUS_LABEL[status]}
      </span>
    );
  }
  if (status === 'cancelled') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#687D72] whitespace-nowrap">
        <XCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
        {STATUS_LABEL[status]}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#496054] whitespace-nowrap">
      <Clock3 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
      {STATUS_LABEL[status]}
    </span>
  );
}

function StepStatus({ status }: { status: TaskAgentStep['status'] }) {
  if (status === 'done') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#244D3A] whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.85} />
        Done
      </span>
    );
  }
  if (status === 'working') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#244D3A] whitespace-nowrap">
        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.85} />
        Working
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[#687D72] whitespace-nowrap">
      <Clock3 className="h-3.5 w-3.5" strokeWidth={1.75} />
      Waiting
    </span>
  );
}

export function TasksView({
  tasks,
  activeTaskId,
  agents,
  permissionRequests,
  pendingRequestCountForActive,
  isRunning,
  onSelectTask,
  onToggleStepApproval,
  onSetTaskDataSharingConsent,
  onApproveAndRun,
  onCancelTask,
  onRetryTask,
  onViewResults,
  onSelectAgent,
  onNavigate,
}: TasksViewProps) {
  const activeTask = tasks.find((t) => t.id === activeTaskId) ?? tasks[0] ?? null;
  const approvedCount = activeTask
    ? activeTask.steps.filter((s) => s.approved).length
    : 0;
  const matchedListings = activeTask
    ? matchPublishedAgentsForTask(activeTask.prompt, agents).filter((match) =>
        activeTask.matchedAgentIds?.includes(match.agentId)
      )
    : [];

  return (
    <div className="mx-auto max-w-[1080px] space-y-10 pb-16">
      <div className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-[580px]">
          <h1 className="font-display text-[30px] sm:text-[34px] font-semibold tracking-[-0.025em] text-[#172B22]">
            My Tasks
          </h1>
          <p className="mt-2.5 text-[15px] leading-[1.6] text-[#496054]">
            Track tasks you have submitted, inspect capability matches, review consent, and open results.
          </p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-[#687D72]">
            When signed in, tasks are stored in your Supabase workspace. The separate consent below is required before a task prompt is sent to Google Gemini.
          </p>
        </div>

        {tasks.length > 0 && (
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#244D3A] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#1B3B2C] whitespace-nowrap shrink-0"
          >
            Start a new task
          </button>
        )}
      </div>

      {tasks.length === 0 ? (
        <div className="calm-card rounded-xl px-6 py-16 text-center space-y-4">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[#E2E9DE] bg-[#F1F5EE] text-[#244D3A]">
            <Clock3 className="h-5 w-5" strokeWidth={1.65} />
          </div>
          <p className="mx-auto max-w-md font-display text-[17px] font-semibold leading-snug text-[#172B22]">
            You haven&apos;t created any tasks yet. Start by describing what you want to accomplish.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#244D3A] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#1B3B2C] whitespace-nowrap"
            >
              Describe a task
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Task list sidebar */}
          <aside className="calm-card overflow-hidden rounded-xl lg:col-span-4">
            <div className="border-b border-[#EFF3ED] px-5 py-3.5 flex items-center justify-between gap-2">
              <h2 className="font-display text-[14px] font-semibold text-[#172B22]">
                Your tasks
              </h2>
              <span className="text-[12px] text-[#687D72] tabular-nums">
                {tasks.length}
              </span>
            </div>
            <ul className="divide-y divide-[#EFF3ED]">
              {tasks.map((task) => {
                const selected = activeTask && task.id === activeTask.id;
                const catLabel = task.smartCategory ?? task.category ?? 'General';
                const agentNames = task.steps.map((s) => s.agentName).join(', ');
                return (
                  <li key={task.id} className={selected ? 'bg-[#E9F0E6]' : 'hover:bg-[#FAFBF9]'}>
                    <button
                      type="button"
                      onClick={() => onSelectTask(task.id)}
                      aria-current={selected ? 'true' : undefined}
                      className="flex w-full flex-col gap-1.5 px-5 pt-4 pb-2 text-left transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[14px] font-semibold leading-snug text-[#172B22] line-clamp-2">
                          {task.title}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#496054]">
                        {catLabel} · {task.createdAt}
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="truncate text-[12px] text-[#687D72]">
                          {agentNames || 'No agents'}
                        </span>
                        <TaskStatusText status={task.status} />
                      </div>
                    </button>
                    <div className="flex items-center justify-end px-5 pb-3">
                      <button
                        type="button"
                        onClick={() => onViewResults(task.id)}
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-[#244D3A] hover:underline"
                      >
                        <span>View Results</span>
                        <ArrowRight className="h-3 w-3" strokeWidth={2} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </aside>

          {/* Active task details */}
          {activeTask && (
            <section className="space-y-6 lg:col-span-8">
              {/* Overview & actions card */}
              <div className="calm-card rounded-xl overflow-hidden">
                <div className="border-b border-[#EBF0E8] p-6 sm:p-7 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#496054]">
                      <span className="font-medium text-[#244D3A]">
                        {activeTask.smartCategory ?? activeTask.category ?? 'General'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activeTask.createdAt}</span>
                      {activeTask.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#687D72]">Demo preview</span>
                        </>
                      )}
                      {!activeTask.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#687D72]">Model runtime · not a connected agent</span>
                        </>
                      )}
                    </div>
                    <TaskStatusText status={activeTask.status} />
                  </div>

                  <div>
                    <h2 className="font-display text-[22px] font-semibold tracking-tight text-[#172B22]">
                      {activeTask.title}
                    </h2>
                    <p className="mt-2 text-[14.5px] leading-relaxed text-[#496054]">
                      {activeTask.prompt}
                    </p>
                  </div>
                  {activeTask.failureReason && (
                    <p role="alert" className="rounded-lg border border-[#E7D2D2] bg-[#FBF6F6] px-4 py-3 text-[13px] leading-relaxed text-[#6B3A3A]">
                      {activeTask.failureReason}
                    </p>
                  )}

                  {/* Quick task management actions */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => onViewResults(activeTask.id)}
                      className={
                        activeTask.status === 'completed'
                          ? 'inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#244D3A] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#1B3B2C]'
                          : 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCE5D8] bg-white px-3.5 text-[13px] font-medium text-[#172B22] transition-colors hover:bg-[#F4F7F1]'
                      }
                    >
                      <span>View Results</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                    </button>

                    {(activeTask.status === 'awaiting_approval' ||
                      activeTask.status === 'running') && (
                      <button
                        type="button"
                        onClick={() => onCancelTask(activeTask.id)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D8BDBD] bg-white px-3.5 text-[13px] font-medium text-[#6B3A3A] transition-colors hover:bg-[#FBF6F6]"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={2} />
                        <span>Cancel task</span>
                      </button>
                    )}

                    {(activeTask.status === 'failed' ||
                      activeTask.status === 'cancelled') && (
                      <button
                        type="button"
                        onClick={() => onRetryTask(activeTask.id)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#244D3A] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#1B3B2C]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
                        <span>Retry task</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Collaboration Timeline */}
                <div className="border-b border-[#EBF0E8] p-6 sm:p-7">
                  <CollaborationTimeline
                    task={activeTask}
                    permissionRequests={permissionRequests}
                  />
                </div>

                {/* Matched agents & approval */}
                <div className="p-6 sm:p-7 space-y-4">
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-display text-[14.5px] font-semibold text-[#172B22]">
                      {activeTask.isDemo
                        ? activeTask.status === 'awaiting_approval'
                          ? 'Review demo agents'
                          : 'Demo steps'
                        : 'Task runtime'}
                    </h3>
                    <HelpTip
                      label="Why review before starting?"
                      text="Each agent is independent. Reviewing shows what information it needs and lets you select or reject it."
                    />
                  </div>

                  <div className="space-y-3">
                    {activeTask.steps.map((step) => {
                      const agent = agents.find((a) => a.id === step.agentId);
                      const fallbackReason = agent?.capabilities[0]
                        ? `Matched because it can ${agent.capabilities[0].toLowerCase()}.`
                        : `Matched because its ${agent?.category.toLowerCase() ?? 'specialized'} role fits this task.`;
                      const matchReason = step.matchReason ?? fallbackReason;

                      return (
                        <div
                          key={step.id}
                          className={`rounded-xl border p-4 sm:p-5 transition-colors ${
                            step.approved
                              ? 'border-[#C8D8C4] bg-[#FAFBF9]'
                              : 'border-[#EBF0E8] bg-white opacity-75'
                          }`}
                        >
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                            <div className="flex items-start gap-3 min-w-0 flex-1">
                              {agent ? (
                                <AgentIcon icon={agent.icon} size="sm" />
                              ) : (
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE5D8] bg-[#E8EFE5] text-[#244D3A]">
                                  <Sparkles className="h-4 w-4" />
                                </span>
                              )}
                              <div className="min-w-0 space-y-2">
                                <div className="flex flex-wrap items-baseline gap-x-2">
                                  {agent ? (
                                    <button
                                      type="button"
                                      onClick={() => onSelectAgent(agent)}
                                      className="font-display text-[15px] font-semibold text-[#172B22] hover:text-[#244D3A] hover:underline"
                                    >
                                      {step.agentName}
                                    </button>
                                  ) : (
                                    <span className="font-display text-[15px] font-semibold text-[#172B22]">
                                      {step.agentName}
                                    </span>
                                  )}
                                  <span className="text-[12.5px] font-medium text-[#315E45]">
                                    · {step.source === 'agentbridge-runtime' ? 'Model runtime' : agent?.category ?? 'Agent'}
                                  </span>
                                </div>
                                {agent && (
                                  <p className="text-[12px] text-[#687D72]">
                                    {agent.listingType === 'published' ? 'Published listing' : 'Demo agent'}
                                    {agent.connected ? ' · Connected' : ' · Not connected'}
                                  </p>
                                )}

                                <dl className="space-y-1 text-[13px] leading-[1.5]">
                                  <div>
                                    <dt className="inline font-medium text-[#172B22]">Why recommended: </dt>
                                    <dd className="inline text-[#496054]">{matchReason}</dd>
                                  </div>
                                  <div>
                                    <dt className="inline font-medium text-[#172B22]">Handles: </dt>
                                    <dd className="inline text-[#496054]">{step.role}</dd>
                                  </div>
                                  <div>
                                    <dt className="inline font-medium text-[#172B22]">Needs: </dt>
                                    <dd className="inline text-[#496054]">{step.infoNeeded}</dd>
                                  </div>
                                  <div>
                                    <dt className="inline font-medium text-[#172B22]">Provides: </dt>
                                    <dd className="inline text-[#496054]">{step.resultProvided}</dd>
                                  </div>
                                </dl>
                              </div>
                            </div>

                            <div className="shrink-0">
                              {activeTask.status === 'awaiting_approval' ? (
                                <div
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E7DD] bg-white p-1"
                                  role="group"
                                  aria-label={`Select or reject ${step.agentName}`}
                                >
                                  <button
                                    type="button"
                                    aria-pressed={step.approved}
                                    onClick={() => {
                                      if (!step.approved) {
                                        onToggleStepApproval(activeTask.id, step.id);
                                      }
                                    }}
                                    className={`inline-flex h-8 items-center gap-1 rounded-md px-3 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                                      step.approved
                                        ? 'bg-[#244D3A] text-white'
                                        : 'text-[#52695D] hover:bg-[#F4F7F1] hover:text-[#172B22]'
                                    }`}
                                  >
                                    <Check className="h-3.5 w-3.5" strokeWidth={2.25} />
                                    {step.approved ? 'Selected' : 'Select'}
                                  </button>
                                  <button
                                    type="button"
                                    aria-pressed={!step.approved}
                                    onClick={() => {
                                      if (step.approved) {
                                        onToggleStepApproval(activeTask.id, step.id);
                                      }
                                    }}
                                    className={`inline-flex h-8 items-center gap-1 rounded-md px-3 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                                      !step.approved
                                        ? 'bg-[#F7EEEE] text-[#6B3A3A]'
                                        : 'text-[#687D72] hover:bg-[#F7F1F1] hover:text-[#6B3A3A]'
                                    }`}
                                  >
                                    <X className="h-3.5 w-3.5" strokeWidth={2} />
                                    {!step.approved ? 'Rejected' : 'Reject'}
                                  </button>
                                </div>
                              ) : step.approved ? (
                                <StepStatus status={step.status} />
                              ) : (
                                <span className="text-[12.5px] text-[#687D72]">Rejected</span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {!activeTask.isDemo && (
                  <div className="border-t border-[#EBF0E8] px-6 py-5 sm:px-7">
                    <h3 className="font-display text-[14.5px] font-semibold text-[#172B22]">
                      Discovered &amp; matched independent agents
                    </h3>
                    {matchedListings.length === 0 ? (
                      <p className="mt-2 text-[13px] leading-relaxed text-[#687D72]">
                        No matching independent agents were found for this prompt. Demo agents are not presented as real external agents, and this task runs on the Gemini model runtime only.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {matchedListings.map((match) => {
                          const agent = agents.find((item) => item.id === match.agentId);
                          if (!agent) return null;
                          const sourceKind = getAgentSourceKind(agent);
                          return (
                            <div key={agent.id} className="rounded-lg border border-[#E3EAE0] bg-[#FAFBF9] p-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium text-[13.5px] text-[#172B22]">{agent.name}</span>
                                <span className="rounded-full border border-[#DCE5D8] px-2 py-0.5 text-[11px] font-medium text-[#244D3A]">
                                  {sourceKind}
                                </span>
                                <span className="rounded-full border border-[#DCE5D8] px-2 py-0.5 text-[11px] text-[#496054]">
                                  {agent.connected ? 'Connected' : 'Not connected'}
                                </span>
                              </div>
                              <p className="mt-1 text-[12.5px] leading-relaxed text-[#496054]">
                                Why relevant: {match.reason}
                              </p>
                              <p className="mt-1 text-[11.5px] text-[#687D72]">
                                Informational match only — no prompt or task details are sent to this listing unless you connect and approve it inside the Open Agentic Web runtime.
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Primary approval run action */}
                {activeTask.status === 'awaiting_approval' && (
                  <div className="flex flex-col gap-4 border-t border-[#EBF0E8] bg-[#FAFBF9] px-6 py-5">
                    {!activeTask.isDemo && (
                      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#DCE5D8] bg-white p-3.5 text-[12.5px] leading-relaxed text-[#496054]">
                        <input
                          type="checkbox"
                          checked={activeTask.dataSharingConsent === true}
                          onChange={(event) =>
                            onSetTaskDataSharingConsent(activeTask.id, event.target.checked)
                          }
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[#244D3A]"
                        />
                        <span>
                          I consent to sending this task prompt, selected category, and entered details to Google Gemini through the configured AgentBridge server to generate a response. The model service has no live web search or agent-connection tools; no discovered listing will receive my data.
                        </span>
                      </label>
                    )}
                    {activeTask.failureReason && (
                      <p role="alert" className="rounded-lg border border-[#E7D2D2] bg-[#FBF6F6] px-4 py-3 text-[13px] text-[#6B3A3A]">
                        {activeTask.failureReason}
                      </p>
                    )}
                    {pendingRequestCountForActive > 0 && (
                      <div className="flex flex-col gap-2.5 rounded-lg border border-[#D4DFD0] bg-[#EDF3EB] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-[13px] text-[#172B22]">
                          {pendingRequestCountForActive} cross-agent permission{' '}
                          {pendingRequestCountForActive === 1 ? 'request is' : 'requests are'}{' '}
                          waiting in Trust Center. Nothing runs until you approve.
                        </p>
                        <button
                          type="button"
                          onClick={() => onNavigate('trust')}
                          className="inline-flex h-8 items-center gap-1 text-[13px] font-medium text-[#244D3A] hover:underline whitespace-nowrap shrink-0"
                        >
                          Review in Trust Center
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start gap-2.5 max-w-md text-[13px] text-[#496054]">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#244D3A]" strokeWidth={1.65} />
                        <span>
                          {!activeTask.isDemo
                            ? 'Published listings are informational only. The task response comes from the configured model runtime.'
                            : pendingRequestCountForActive > 0
                            ? 'Please review and approve or reject cross-agent requests in Trust Center first.'
                            : 'Ready to run a local demo preview with your selected agents.'}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={
                          approvedCount === 0 ||
                          isRunning ||
                          pendingRequestCountForActive > 0 ||
                          (!activeTask.isDemo && !activeTask.dataSharingConsent)
                        }
                        onClick={() => onApproveAndRun(activeTask.id)}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#244D3A] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#315E45] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
                      >
                        {activeTask.isDemo ? 'Start demo preview' : 'Run with AgentBridge runtime'}
                      </button>
                    </div>
                  </div>
                )}

                {activeTask.status === 'completed' && (
                  <div className="border-t border-[#EBF0E8] bg-[#FAFBF9] px-6 py-5 space-y-3">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-[13px] text-[#496054]">
                        {activeTask.isDemo
                          ? 'Combined demo result is ready in the organized Results view.'
                          : `AI-generated response (${activeTask.modelUsed ?? 'Gemini'}) without external agent collaboration.`}
                      </p>
                      <button
                        type="button"
                        onClick={() => onViewResults(activeTask.id)}
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#244D3A] px-4 text-[13px] font-medium text-white hover:bg-[#1B3B2C] whitespace-nowrap shrink-0"
                      >
                        <span>View Results</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {!activeTask.isDemo &&
                      (activeTask.combinedResultSections[0]?.body ||
                        activeTask.steps.find((s) => s.source === 'agentbridge-runtime')?.outputText) && (
                        <div className="whitespace-pre-wrap rounded-lg border border-[#E3EAE0] bg-white p-4 text-[13.5px] leading-relaxed text-[#2F453B] max-h-60 overflow-y-auto">
                          {activeTask.combinedResultSections[0]?.body ??
                            activeTask.steps.find((s) => s.source === 'agentbridge-runtime')?.outputText}
                        </div>
                      )}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      <AgenticWebRuntimePanel
        agents={agents}
        tasks={tasks}
        permissionRequests={permissionRequests}
      />
    </div>
  );
}
