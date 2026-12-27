import type {
  ActivityEvent,
  Agent,
  AgentPermissionRequest,
  TaskAgentStep,
  UserTask,
} from '../types/agentBridge';
import { supabase } from '../utils/supabase';

export interface WorkspaceSnapshotData {
  tasks: UserTask[];
  publishedAgents: Agent[];
  permissionRequests: AgentPermissionRequest[];
  activityEvents: ActivityEvent[];
}

function isUserTask(value: unknown): value is UserTask {
  if (!value || typeof value !== 'object') return false;
  const task = value as Record<string, unknown>;
  return (
    typeof task.id === 'string' &&
    typeof task.title === 'string' &&
    typeof task.prompt === 'string' &&
    Array.isArray(task.steps) &&
    typeof task.isDemo === 'boolean'
  );
}

function isTaskAgentStep(value: unknown): value is TaskAgentStep {
  if (!value || typeof value !== 'object') return false;
  const step = value as Record<string, unknown>;
  return typeof step.id === 'string' && typeof step.agentName === 'string';
}

function isPublishedAgent(value: unknown): value is Agent {
  if (!value || typeof value !== 'object') return false;
  const agent = value as Record<string, unknown>;
  return (
    typeof agent.id === 'string' &&
    typeof agent.name === 'string' &&
    agent.listingType === 'published'
  );
}

function isPermissionRequest(value: unknown): value is AgentPermissionRequest {
  if (!value || typeof value !== 'object') return false;
  const req = value as Record<string, unknown>;
  return (
    typeof req.id === 'string' &&
    typeof req.taskId === 'string' &&
    typeof req.status === 'string'
  );
}

function isActivityEvent(value: unknown): value is ActivityEvent {
  if (!value || typeof value !== 'object') return false;
  const event = value as Record<string, unknown>;
  return (
    typeof event.id === 'string' &&
    typeof event.title === 'string' &&
    typeof event.status === 'string'
  );
}

export function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}

export function filterPersistablePublishedAgents(agents: Agent[]): Agent[] {
  return dedupeById(
    agents
      .filter((agent) => agent.listingType === 'published')
      .map((agent) => ({
        ...agent,
        // Never persist unverified discovered agents as connected.
        connected: false,
        connectionStatus: 'never' as const,
        connectedAt: null,
        lastCommunication: null,
        lastUsed: null,
      }))
  );
}

export function mergeTaskSteps(
  tasks: UserTask[],
  stepRows: Array<{ task_id: string; step_data: TaskAgentStep }>
): UserTask[] {
  const stepsByTaskId = new Map<string, Map<string, TaskAgentStep>>();
  for (const row of stepRows) {
    if (!row?.task_id || !row.step_data?.id) continue;
    let map = stepsByTaskId.get(row.task_id);
    if (!map) {
      map = new Map<string, TaskAgentStep>();
      stepsByTaskId.set(row.task_id, map);
    }
    map.set(row.step_data.id, row.step_data);
  }

  return tasks.map((task) => {
    const storedMap = stepsByTaskId.get(task.id);
    if (!storedMap || storedMap.size === 0) return task;
    const mergedSteps = task.steps.map((step) => {
      const stored = storedMap.get(step.id);
      if (!stored) return step;
      const preferStoredOutput =
        (!step.outputText || !step.outputText.trim()) &&
        typeof stored.outputText === 'string' &&
        stored.outputText.trim().length > 0;
      return {
        ...step,
        status: preferStoredOutput ? stored.status : step.status,
        outputText: preferStoredOutput ? stored.outputText : step.outputText,
      };
    });
    return { ...task, steps: mergedSteps };
  });
}

function requireSupabase() {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
}

async function assertCurrentOwner(userId: string): Promise<void> {
  const client = requireSupabase();
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  if (data.session?.user.id !== userId) {
    throw new Error('The active Supabase account changed. Reload the workspace before syncing data.');
  }
}

export async function loadWorkspaceTasks(userId: string): Promise<UserTask[]> {
  const client = requireSupabase();
  await assertCurrentOwner(userId);
  const { data, error } = await client
    .from('tasks')
    .select('task_data')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;

  const tasks = (data ?? []).map((row) => {
    if (!isUserTask(row.task_data)) {
      throw new Error('A saved task row has an invalid shape. It was not loaded.');
    }
    return row.task_data;
  });

  if (tasks.length === 0) return [];

  const { data: stepData, error: stepError } = await client
    .from('task_steps')
    .select('task_id, step_data')
    .eq('user_id', userId);
  if (stepError) throw stepError;

  const validSteps = (stepData ?? []).filter(
    (row): row is { task_id: string; step_data: TaskAgentStep } =>
      typeof row.task_id === 'string' && isTaskAgentStep(row.step_data)
  );
  return mergeTaskSteps(tasks, validSteps);
}

export async function loadWorkspaceSnapshot(userId: string): Promise<WorkspaceSnapshotData> {
  const client = requireSupabase();
  await assertCurrentOwner(userId);

  const [tasks, agentsRes, permsRes, eventsRes] = await Promise.all([
    loadWorkspaceTasks(userId),
    client
      .from('agents')
      .select('agent_data')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false }),
    client
      .from('permission_requests')
      .select('request_data')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    client
      .from('activity_events')
      .select('event_data')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  if (agentsRes.error) throw agentsRes.error;
  if (permsRes.error) throw permsRes.error;
  if (eventsRes.error) throw eventsRes.error;

  const publishedAgents = filterPersistablePublishedAgents(
    (agentsRes.data ?? [])
      .map((row) => row.agent_data)
      .filter(isPublishedAgent)
  );
  const permissionRequests = dedupeById(
    (permsRes.data ?? [])
      .map((row) => row.request_data)
      .filter(isPermissionRequest)
  );
  const activityEvents = dedupeById(
    (eventsRes.data ?? [])
      .map((row) => row.event_data)
      .filter(isActivityEvent)
  );

  return {
    tasks,
    publishedAgents,
    permissionRequests,
    activityEvents,
  };
}

async function deleteRows(
  table: 'tasks' | 'task_steps' | 'agents' | 'permission_requests' | 'activity_events',
  userId: string,
  ids: string[]
): Promise<void> {
  if (ids.length === 0) return;
  const client = requireSupabase();
  const { error } = await client
    .from(table)
    .delete()
    .eq('user_id', userId)
    .in('id', ids);
  if (error) throw error;
}

export async function syncWorkspaceTasks(
  userId: string,
  tasks: UserTask[],
  previousTasks: UserTask[]
): Promise<void> {
  const client = requireSupabase();
  await assertCurrentOwner(userId);

  const uniqueTasks = dedupeById(tasks);
  if (uniqueTasks.length > 0) {
    const taskRows = uniqueTasks.map((task) => ({
      user_id: userId,
      id: task.id,
      task_data: task,
    }));
    const { error } = await client
      .from('tasks')
      .upsert(taskRows, { onConflict: 'user_id,id' });
    if (error) throw error;

    const stepRows = dedupeById(
      uniqueTasks.flatMap((task) =>
        task.steps.map((step) => ({
          user_id: userId,
          id: step.id,
          task_id: task.id,
          step_data: step,
        }))
      )
    );
    if (stepRows.length > 0) {
      const { error: stepError } = await client
        .from('task_steps')
        .upsert(stepRows, { onConflict: 'user_id,id' });
      if (stepError) throw stepError;
    }
  }

  const taskIds = new Set(uniqueTasks.map((task) => task.id));
  const removedTaskIds = previousTasks
    .map((task) => task.id)
    .filter((id) => !taskIds.has(id));
  await deleteRows('tasks', userId, removedTaskIds);

  const stepIds = new Set(uniqueTasks.flatMap((task) => task.steps.map((step) => step.id)));
  const removedStepIds = previousTasks
    .flatMap((task) => task.steps.map((step) => step.id))
    .filter((id) => !stepIds.has(id));
  await deleteRows('task_steps', userId, removedStepIds);
}

export async function syncWorkspaceAgents(
  userId: string,
  agents: Agent[],
  previousAgents: Agent[]
): Promise<void> {
  const client = requireSupabase();
  await assertCurrentOwner(userId);

  const published = filterPersistablePublishedAgents(agents);
  const previousPublished = filterPersistablePublishedAgents(previousAgents);

  if (published.length > 0) {
    const rows = published.map((agent) => ({
      user_id: userId,
      id: agent.id,
      agent_data: agent,
    }));
    const { error } = await client
      .from('agents')
      .upsert(rows, { onConflict: 'user_id,id' });
    if (error) throw error;
  }

  const currentIds = new Set(published.map((agent) => agent.id));
  const removedIds = previousPublished
    .map((agent) => agent.id)
    .filter((id) => !currentIds.has(id));
  await deleteRows('agents', userId, removedIds);
}

export async function syncWorkspacePermissionRequests(
  userId: string,
  requests: AgentPermissionRequest[],
  previousRequests: AgentPermissionRequest[]
): Promise<void> {
  const client = requireSupabase();
  await assertCurrentOwner(userId);

  const uniqueRequests = dedupeById(requests);
  if (uniqueRequests.length > 0) {
    const rows = uniqueRequests.map((req) => ({
      user_id: userId,
      id: req.id,
      task_id: req.taskId || null,
      request_data: req,
    }));
    const { error } = await client
      .from('permission_requests')
      .upsert(rows, { onConflict: 'user_id,id' });
    if (error) throw error;
  }

  const currentIds = new Set(uniqueRequests.map((req) => req.id));
  const removedIds = previousRequests
    .map((req) => req.id)
    .filter((id) => !currentIds.has(id));
  await deleteRows('permission_requests', userId, removedIds);
}

export async function syncWorkspaceActivityEvents(
  userId: string,
  events: ActivityEvent[],
  previousEvents: ActivityEvent[]
): Promise<void> {
  const client = requireSupabase();
  await assertCurrentOwner(userId);

  const uniqueEvents = dedupeById(events).slice(0, 200);
  if (uniqueEvents.length > 0) {
    const rows = uniqueEvents.map((event) => ({
      user_id: userId,
      id: event.id,
      event_data: event,
    }));
    const { error } = await client
      .from('activity_events')
      .upsert(rows, { onConflict: 'user_id,id' });
    if (error) throw error;
  }

  const currentIds = new Set(uniqueEvents.map((event) => event.id));
  const removedIds = previousEvents
    .map((event) => event.id)
    .filter((id) => !currentIds.has(id));
  await deleteRows('activity_events', userId, removedIds);
}
