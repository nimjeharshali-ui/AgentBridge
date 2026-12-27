import assert from 'node:assert/strict';
import test from 'node:test';
import type { Agent } from '../types/agentBridge';
import { matchPublishedAgentsForTask } from './agentCapabilityMatcher';

function makeAgent(
  id: string,
  listingType: Agent['listingType'],
  capabilities: string[],
  published = listingType === 'published'
): Agent {
  return {
    id,
    name: id,
    provider: 'Test',
    origin: 'https://agents.example',
    listingType,
    category: 'Research',
    icon: 'compass',
    shortTagline: '',
    whatItDoes: '',
    capabilities,
    infoNeeded: '',
    resultProvided: '',
    fullDescription: '',
    samplePrompt: '',
    featuredOnHome: false,
    pricingLabel: '',
    connected: false,
    paused: false,
    lastUsed: null,
    permissions: [],
    ...(published
      ? {
          agenticWeb: {
            networkName: `network-${id}`,
            networkUrl: 'https://agents.example/network',
            manifestUrl: 'https://agents.example/agent-manifest.json',
            hoconUrl: 'https://agents.example/network.hocon',
            frontMan: 'router',
            peerPolicyMode: 'closed',
            allowedPeers: [],
            actionToolNames: [],
            sampleQueries: [],
            fetchedAt: new Date(0).toISOString(),
          },
        }
      : {}),
  };
}

test('matches only published manifests whose declared capabilities overlap the task', () => {
  const agents = [
    makeAgent('career', 'published', ['Job search coaching', 'Interview practice']),
    makeAgent('demo-career', 'demo', ['Job search coaching']),
    makeAgent('unverified', 'published', ['Job search coaching'], false),
    makeAgent('travel', 'published', ['Trip itinerary planning']),
  ];

  const matches = matchPublishedAgentsForTask('Help me with job search and interview practice', agents);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].agentId, 'career');
  assert.deepEqual(matches[0].matchedCapabilities, ['Job search coaching', 'Interview practice']);
  assert.deepEqual(matches[0].matchedTerms, ['interview', 'job', 'practice', 'search']);
  assert.match(matches[0].reason, /Matched declared capabilities/);
});

test('returns no matches for a task without meaningful capability terms', () => {
  assert.deepEqual(
    matchPublishedAgentsForTask('Please help me with this', [
      makeAgent('career', 'published', ['Job search coaching']),
    ]),
    []
  );
});
