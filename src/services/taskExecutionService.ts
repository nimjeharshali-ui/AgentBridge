import type { UserTask } from '../types/agentBridge';
import { supabase } from '../utils/supabase';

export interface TaskExecutionResponse {
  answer: string;
  model: string;
  executionDurationMs: number;
  executedAt: string;
  liveSourcesQueried: boolean;
  externalAgentsContacted: boolean;
  persisted: boolean;
}

export async function executeTaskWithConsent(task: UserTask): Promise<TaskExecutionResponse> {
  if (!task.dataSharingConsent) {
    throw new Error('Consent is required before sending task details to the model provider.');
  }
  if (!supabase) {
    throw new Error('Supabase is not configured. Sign-in is required to run a task.');
  }

  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error(`Could not verify your session: ${error.message}`);
  const accessToken = data.session?.access_token;
  if (!accessToken) {
    throw new Error('Sign in with your Supabase account before running a task.');
  }

  const startedAt = Date.now();
  const response = await fetch('/api/tasks/execute', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      taskId: task.id,
      consent: true,
      prompt: task.prompt,
      category: task.smartCategory ?? task.category ?? 'Other',
      details: {
        smartDetails: task.smartDetails,
        travelDetails: task.travelDetails,
        deadline: task.deadline,
      },
    }),
  });

  const body = (await response.json().catch(() => null)) as
    | {
        answer?: unknown;
        model?: unknown;
        executionDurationMs?: unknown;
        executedAt?: unknown;
        liveSourcesQueried?: unknown;
        externalAgentsContacted?: unknown;
        persisted?: unknown;
        error?: unknown;
      }
    | null;
  if (!response.ok) {
    const message =
      typeof body?.error === 'string'
        ? body.error
        : `Task request failed with status ${response.status}.`;
    throw new Error(message);
  }
  if (typeof body?.answer !== 'string' || !body.answer.trim()) {
    throw new Error('The task runtime returned an empty or invalid response.');
  }

  const duration =
    typeof body.executionDurationMs === 'number' && Number.isFinite(body.executionDurationMs)
      ? body.executionDurationMs
      : Date.now() - startedAt;

  return {
    answer: body.answer.trim(),
    model: typeof body.model === 'string' && body.model.trim() ? body.model.trim() : 'gemini',
    executionDurationMs: Math.max(0, Math.round(duration)),
    executedAt:
      typeof body.executedAt === 'string' && body.executedAt.trim()
        ? body.executedAt
        : new Date().toISOString(),
    liveSourcesQueried: body.liveSourcesQueried === true,
    externalAgentsContacted: body.externalAgentsContacted === true,
    persisted: body.persisted === true,
  };
}
