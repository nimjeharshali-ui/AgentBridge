import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Loader2,
  MinusCircle,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { AgentPermissionRequest, UserTask } from '../types/agentBridge';

type StageState = 'done' | 'active' | 'pending' | 'blocked' | 'skipped';

interface TimelineStage {
  id: string;
  title: string;
  stateLabel: string;
  detail: string;
  state: StageState;
}

interface CollaborationTimelineProps {
  task: UserTask;
  permissionRequests: AgentPermissionRequest[];
}

function StageIcon({ state }: { state: StageState }) {
  if (state === 'done') {
    return <CheckCircle2 className="h-3.5 w-3.5 text-[#244D3A]" strokeWidth={2} />;
  }
  if (state === 'active') {
    return <Loader2 className="h-3.5 w-3.5 text-[#244D3A] animate-spin" strokeWidth={2} />;
  }
  if (state === 'blocked') {
    return <XCircle className="h-3.5 w-3.5 text-[#6B3A3A]" strokeWidth={2} />;
  }
  if (state === 'skipped') {
    return <MinusCircle className="h-3.5 w-3.5 text-[#687D72]" strokeWidth={1.85} />;
  }
  return <Clock3 className="h-3.5 w-3.5 text-[#687D72]" strokeWidth={1.85} />;
}

export function CollaborationTimeline({
  task,
  permissionRequests,
}: CollaborationTimelineProps) {
  const taskReqs = permissionRequests.filter((r) => r.taskId === task.id);
  const pendingReqs = taskReqs.filter((r) => r.status === 'pending');
  const approvedReqs = taskReqs.filter((r) => r.status === 'approved');
  const rejectedReqs = taskReqs.filter(
    (r) => r.status === 'rejected' || r.status === 'revoked'
  );
  const selectedSteps = task.steps.filter((s) => s.approved);
  const completedSteps = selectedSteps.filter((s) => s.status === 'done');
  const workingSteps = selectedSteps.filter((s) => s.status === 'working');

  const isCancelled = task.status === 'cancelled';
  const isFailed = task.status === 'failed';
  const isRunning = task.status === 'running';
  const isCompleted = task.status === 'completed';

  const isRealRuntime = !task.isDemo;
  const formattedDuration =
    typeof task.executionDurationMs === 'number' && Number.isFinite(task.executionDurationMs)
      ? task.executionDurationMs < 1000
        ? `${task.executionDurationMs} ms`
        : `${(task.executionDurationMs / 1000).toFixed(1)} s`
      : null;

  // Stage 3: User permission / consent requested
  const reqStage: TimelineStage = isRealRuntime
    ? {
        id: 'perm-req',
        title: 'Data-sharing consent',
        stateLabel: task.dataSharingConsent ? 'Granted' : 'Required',
        detail: task.dataSharingConsent
          ? 'You granted explicit consent to send this task prompt and details to the server-side Gemini runtime.'
          : 'Explicit consent is required before sending task details to the server-side Gemini runtime.',
        state: task.dataSharingConsent ? 'done' : 'pending',
      }
    : taskReqs.length > 0
      ? {
          id: 'perm-req',
          title: 'User permission requested',
          stateLabel: `${taskReqs.length} ${taskReqs.length === 1 ? 'request' : 'requests'}`,
          detail: `Sent ${taskReqs.length} cross-agent sharing ${taskReqs.length === 1 ? 'request' : 'requests'} to Trust Center before sharing details.`,
          state: 'done',
        }
      : {
          id: 'perm-req',
          title: 'User permission requested',
          stateLabel: task.steps.length <= 1 ? 'Direct step' : 'Not required',
          detail:
            task.steps.length <= 1
              ? 'Only one agent is matched for this task, so no cross-agent handoff was needed.'
              : 'Review selected agents directly before starting the preview.',
          state: 'done',
        };

  // Stage 4: Permission approved or rejected
  let decisionStage: TimelineStage;
  if (isCancelled) {
    decisionStage = {
      id: 'perm-decision',
      title: 'Permission approved or rejected',
      stateLabel: 'Cancelled',
      detail: 'You cancelled this task before execution finished.',
      state: 'skipped',
    };
  } else if (isRealRuntime) {
    decisionStage =
      isCompleted || isRunning
        ? {
            id: 'perm-decision',
            title: 'Execution approved',
            stateLabel: 'Approved',
            detail: 'Approved to run via the AgentBridge server-side Gemini runtime. No external agents were granted access.',
            state: 'done',
          }
        : isFailed
          ? {
              id: 'perm-decision',
              title: 'Execution approved',
              stateLabel: 'Attempted',
              detail: 'Consent was approved before the runtime request failed.',
              state: 'done',
            }
          : {
              id: 'perm-decision',
              title: 'Execution approval',
              stateLabel: 'Waiting',
              detail: 'Waiting for you to grant consent and start execution.',
              state: 'pending',
            };
  } else if (taskReqs.length > 0) {
    if (pendingReqs.length > 0) {
      decisionStage = {
        id: 'perm-decision',
        title: 'Permission approved or rejected',
        stateLabel: 'Waiting',
        detail: `${pendingReqs.length} ${pendingReqs.length === 1 ? 'request is' : 'requests are'} still waiting in Trust Center. Nothing is approved automatically.`,
        state: 'pending',
      };
    } else if (approvedReqs.length === 0 && rejectedReqs.length > 0) {
      decisionStage = {
        id: 'perm-decision',
        title: 'Permission approved or rejected',
        stateLabel: 'Rejected',
        detail: 'You rejected or revoked cross-agent sharing for this task.',
        state: 'blocked',
      };
    } else if (rejectedReqs.length > 0) {
      decisionStage = {
        id: 'perm-decision',
        title: 'Permission approved or rejected',
        stateLabel: 'Partially approved',
        detail: `${approvedReqs.length} approved · ${rejectedReqs.length} rejected or revoked.`,
        state: 'done',
      };
    } else {
      decisionStage = {
        id: 'perm-decision',
        title: 'Permission approved or rejected',
        stateLabel: 'Approved',
        detail: `You explicitly approved ${approvedReqs.length} cross-agent ${approvedReqs.length === 1 ? 'request' : 'requests'}.`,
        state: 'done',
      };
    }
  } else if (selectedSteps.length === 0) {
    decisionStage = {
      id: 'perm-decision',
      title: 'Permission approved or rejected',
      stateLabel: 'All rejected',
      detail: 'All suggested agents are currently rejected. Select at least one to run.',
      state: 'blocked',
    };
  } else if (isCompleted || isRunning) {
    decisionStage = {
      id: 'perm-decision',
      title: 'Permission approved or rejected',
      stateLabel: 'Approved',
      detail: `Approved ${selectedSteps.length} ${selectedSteps.length === 1 ? 'agent' : 'agents'} directly from My Tasks.`,
      state: 'done',
    };
  } else {
    decisionStage = {
      id: 'perm-decision',
      title: 'Permission approved or rejected',
      stateLabel: 'Waiting',
      detail: 'Waiting for you to confirm your selected agents and start the task.',
      state: 'pending',
    };
  }

  // Stage 5: Execution / Agent collaboration (honest — never claims live external A2A calls)
  let collabStage: TimelineStage;
  if (isCompleted) {
    collabStage = isRealRuntime
      ? {
          id: 'collab',
          title: 'Model execution',
          stateLabel: formattedDuration ? `Completed · ${formattedDuration}` : 'Completed',
          detail: `Executed with ${task.modelUsed ?? 'server-configured Gemini model'}. No external agents participated in this request.`,
          state: 'done',
        }
      : {
          id: 'collab',
          title: 'Agent collaboration',
          stateLabel: 'Demo completed',
          detail: `Simulated demo handoffs finished for ${completedSteps.length} of ${selectedSteps.length} approved ${selectedSteps.length === 1 ? 'agent' : 'agents'}. Live independent agent-to-agent networking is not connected yet.`,
          state: 'done',
        };
  } else if (isRunning) {
    collabStage = isRealRuntime
      ? {
          id: 'collab',
          title: 'Model execution',
          stateLabel: 'Running',
          detail: 'Waiting for the server-side Gemini runtime to return a response.',
          state: 'active',
        }
      : {
          id: 'collab',
          title: 'Agent collaboration',
          stateLabel: 'Running preview',
          detail:
            workingSteps.length > 0
              ? `Simulating step: ${workingSteps.map((s) => s.agentName).join(', ')} (${completedSteps.length}/${selectedSteps.length} done).`
              : `Running local demo sequence (${completedSteps.length}/${selectedSteps.length} done).`,
          state: 'active',
        };
  } else if (isFailed) {
    collabStage = {
      id: 'collab',
      title: isRealRuntime ? 'Model execution' : 'Agent collaboration',
      stateLabel: 'Failed',
      detail:
        task.failureReason ??
        'The task stopped before completing. You can retry to review and run again.',
      state: 'blocked',
    };
  } else if (isCancelled) {
    collabStage = {
      id: 'collab',
      title: isRealRuntime ? 'Model execution' : 'Agent collaboration',
      stateLabel: 'Cancelled',
      detail: 'Task was cancelled before execution finished. No external agents were contacted.',
      state: 'skipped',
    };
  } else {
    collabStage = {
      id: 'collab',
      title: isRealRuntime ? 'Model execution' : 'Agent collaboration',
      stateLabel: 'Not started',
      detail: isRealRuntime
        ? 'The Gemini runtime has not been called yet. Execution starts only after your consent.'
        : 'No agents have been contacted or run yet. Collaboration starts only after your approval.',
      state: 'pending',
    };
  }

  // Stage 6: Result generated
  let resultStage: TimelineStage;
  if (isCompleted) {
    resultStage = isRealRuntime
      ? {
          id: 'result',
          title: 'Result generated',
          stateLabel: 'Ready',
          detail: 'AI-generated response is saved and available in Task Details & Results.',
          state: 'done',
        }
      : {
          id: 'result',
          title: 'Result generated',
          stateLabel: 'Ready (demo)',
          detail: 'Combined demo result is organized on the Results page for your review.',
          state: 'done',
        };
  } else if (isFailed) {
    resultStage = {
      id: 'result',
      title: 'Result generated',
      stateLabel: 'Not generated',
      detail: 'No final result was created because the task failed.',
      state: 'blocked',
    };
  } else if (isCancelled) {
    resultStage = {
      id: 'result',
      title: 'Result generated',
      stateLabel: 'Cancelled',
      detail: 'No final result was created because the task was cancelled.',
      state: 'skipped',
    };
  } else {
    resultStage = {
      id: 'result',
      title: 'Result generated',
      stateLabel: 'Waiting',
      detail: 'Result will appear once execution completes.',
      state: 'pending',
    };
  }

  const stages: TimelineStage[] = [
    {
      id: 'received',
      title: 'Task received',
      stateLabel: task.createdAt,
      detail: isRealRuntime
        ? `Created under ${task.smartCategory ?? task.category ?? 'General'}.`
        : `Saved locally in this browser under ${task.smartCategory ?? task.category ?? 'General'}.`,
      state: 'done',
    },
    isRealRuntime
      ? {
          id: 'discovered',
          title: 'Execution route',
          stateLabel: task.externalAgentsContacted ? 'External agents' : 'Gemini runtime',
          detail:
            task.matchedAgentIds && task.matchedAgentIds.length > 0
              ? `Matched ${task.matchedAgentIds.length} published manifest${task.matchedAgentIds.length === 1 ? '' : 's'} for reference only. Prompts are not sent to discovered listings.`
              : 'No external agents participated. Configured to run through the server-side Gemini runtime.',
          state: 'done',
        }
      : {
          id: 'discovered',
          title: 'Agents discovered',
          stateLabel: `${task.steps.length} matched`,
          detail:
            task.steps.length > 0
              ? `Matched demo catalog profiles: ${task.steps.map((s) => s.agentName).join(', ')}.`
              : 'No matching agents found yet.',
          state: task.steps.length > 0 ? 'done' : 'pending',
        },
    reqStage,
    decisionStage,
    collabStage,
    resultStage,
  ];

  return (
    <section
      aria-label="Execution timeline"
      className="space-y-4 rounded-xl border border-[#E6ECE3] bg-[#FAFBF9] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#244D3A]" strokeWidth={1.8} />
          <h3 className="font-display text-[14.5px] font-semibold text-[#172B22]">
            Execution timeline
          </h3>
        </div>
        <span className="text-[12px] text-[#687D72]">
          {isRealRuntime ? 'Actual runtime execution state' : 'Actual local preview state'}
        </span>
      </div>

      <ol className="relative space-y-3 pl-6">
        <span
          aria-hidden="true"
          className="absolute bottom-2.5 left-[9px] top-2.5 w-px bg-[#D8E2D5]"
        />
        {stages.map((stage) => (
          <li key={stage.id} className="relative">
            <span
              aria-hidden="true"
              className={`absolute -left-6 top-0.5 flex h-5 w-5 items-center justify-center rounded-full border bg-white ${
                stage.state === 'blocked'
                  ? 'border-[#D8BDBD]'
                  : stage.state === 'done' || stage.state === 'active'
                    ? 'border-[#B8CCB3]'
                    : 'border-[#DCE5D8]'
              }`}
            >
              <StageIcon state={stage.state} />
            </span>

            <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
              <p
                className={`text-[13.5px] font-medium ${
                  stage.state === 'blocked'
                    ? 'text-[#6B3A3A]'
                    : stage.state === 'skipped'
                      ? 'text-[#687D72]'
                      : 'text-[#172B22]'
                }`}
              >
                {stage.title}
              </p>
              <span
                className={`text-[12px] font-medium whitespace-nowrap ${
                  stage.state === 'blocked'
                    ? 'text-[#6B3A3A]'
                    : stage.state === 'done' || stage.state === 'active'
                      ? 'text-[#244D3A]'
                      : 'text-[#687D72]'
                }`}
              >
                {stage.stateLabel}
              </span>
            </div>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#496054]">
              {stage.detail}
            </p>
          </li>
        ))}
      </ol>

      <div className="flex items-start gap-2 border-t border-[#E6ECE3] pt-3 text-[12px] leading-relaxed text-[#687D72]">
        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#687D72]" strokeWidth={1.75} />
        <span>
          {isRealRuntime
            ? 'Honest status: Results are generated by the configured server-side Gemini model. No external agents are contacted unless explicitly connected through the Open Agentic Web runtime.'
            : 'Honest status: Live external agent-to-agent messaging is not connected yet. Only steps marked approved and run here execute as a local demo preview.'}
        </span>
      </div>
    </section>
  );
}
