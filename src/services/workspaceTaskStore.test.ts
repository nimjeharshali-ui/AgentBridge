import assert from 'node:assert/strict';
import test from 'node:test';
import type { Agent, TaskAgentStep, UserTask } from '../types/agentBridge';
import {
  dedupeById,
  filterPersistablePublishedAgents,
  mergeTaskSteps,
} from './workspaceTaskStore';

function makeAgent(overrides: Partial<Agent>): Agent {
  return {
    id: 'agent-1',
    name: 'Test Agent',
    provider: 'Test Provider',
    origin: 'example.com',
    listingType: 'published',
    category: 'Research',
    icon: 'compass',
    shortTagline: 'Tagline',
    whatItDoes: 'Does research',
    capabilities: ['Research'],
    infoNeeded: 'Prompt',
    resultProvided: 'Summary',
    fullDescription: 'Full description',
    samplePrompt: 'Sample prompt',
    featuredOnHome: false,
    pricingLabel: 'BYOK',
    connected: true,
    connectionStatus: 'connected',
    paused: false,
    lastUsed: 'Today',
    connectedAt: 'Today',
    lastCommunication: 'Today',
    permissions: [],
    ...overrides,
  };
}

function makeTask(steps: TaskAgentStep[]): UserTask {
  return {
    id: 'task-1',
    title: 'Sample Task',
    prompt: 'Analyze something',
    createdAt: 'Today, 10:00 AM',
    status: 'completed',
    steps,
    combinedResultTitle: 'Gemini response',
    combinedResultSections: [],
    isDemo: false,
  };
}

test('dedupeById keeps first occurrence per id', () => {
  const result = dedupeById([
    { id: 'a', value: 1 },
    { id: 'b', value: 2 },
    { id: 'a', value: 3 },
  ]);
  assert.deepEqual(result, [
    { id: 'a', value: 1 },
    { id: 'b', value: 2 },
  ]);
});

test('filterPersistablePublishedAgents excludes demo agents and resets unverified connection state', () => {
  const result = filterPersistablePublishedAgents([
    makeAgent({ id: 'demo-1', listingType: 'demo' }),
    makeAgent({ id: 'pub-1', listingType: 'published', connected: true, connectionStatus: 'connected' }),
    makeAgent({ id: 'pub-1', listingType: 'published', connected: true, connectionStatus: 'connected' }),
  ]);

  assert.equal(result.length, 1);
  assert.equal(result[0].id, 'pub-1');
  assert.equal(result[0].connected, false);
  assert.equal(result[0].connectionStatus, 'never');
  assert.equal(result[0].connectedAt, null);
  assert.equal(result[0].lastCommunication, null);
  assert.equal(result[0].lastUsed, null);
});

test('mergeTaskSteps restores non-empty step output from task_steps rows', () => {
  const task = makeTask([
    {
      id: 'step-1',
      agentId: 'agentbridge-task-runtime',
      agentName: 'AgentBridge task runtime',
      source: 'agentbridge-runtime',
      role: 'Generate response',
      infoNeeded: 'Prompt',
      resultProvided: 'Answer',
      approved: true,
      status: 'waiting',
      outputText: '',
    },
  ]);

  const merged = mergeTaskSteps([task], [
    {
      task_id: 'task-1',
      step_data: {
        ...task.steps[0],
        status: 'done',
        outputText: 'Real Gemini output restored from task_steps.',
      },
    },
  ]);

  assert.equal(merged[0].steps[0].status, 'done');
  assert.equal(
    merged[0].steps[0].outputText,
    'Real Gemini output restored from task_steps.'
  );
});
