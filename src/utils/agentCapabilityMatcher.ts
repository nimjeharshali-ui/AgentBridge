import type { Agent } from '../types/agentBridge';

export interface PublishedAgentMatch {
  agentId: string;
  matchedCapabilities: string[];
  matchedTerms: string[];
  reason: string;
}

const STOP_WORDS = new Set([
  'about',
  'after',
  'and',
  'are',
  'can',
  'for',
  'from',
  'help',
  'how',
  'into',
  'me',
  'need',
  'please',
  'that',
  'the',
  'this',
  'with',
  'would',
  'you',
  'your',
]);

function getTerms(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .match(/[a-z0-9+#.]+/g)
      ?.filter((term) => term.length > 2 && !STOP_WORDS.has(term)) ?? []
  );
}

export function matchPublishedAgentsForTask(
  prompt: string,
  agents: Agent[]
): PublishedAgentMatch[] {
  const taskTerms = getTerms(prompt);
  if (taskTerms.size === 0) return [];

  return agents
    .filter(
      (agent) =>
        agent.listingType === 'published' &&
        Boolean(agent.agenticWeb) &&
        !agent.paused &&
        agent.capabilities.length > 0
    )
    .map((agent) => {
      const matchedTermsSet = new Set<string>();
      const matchedCapabilities = agent.capabilities.filter((capability) => {
        const overlapping = [...getTerms(capability)].filter((term) => taskTerms.has(term));
        if (overlapping.length > 0) {
          overlapping.forEach((term) => matchedTermsSet.add(term));
          return true;
        }
        return false;
      });
      const matchedTerms = [...matchedTermsSet].sort();
      return {
        agentId: agent.id,
        matchedCapabilities,
        matchedTerms,
        reason:
          matchedCapabilities.length > 0
            ? `Matched declared capabilities (${matchedCapabilities.join('; ')}) via terms: ${matchedTerms.join(', ')}.`
            : '',
      };
    })
    .filter((match) => match.matchedCapabilities.length > 0)
    .sort(
      (left, right) =>
        right.matchedCapabilities.length - left.matchedCapabilities.length ||
        left.agentId.localeCompare(right.agentId)
    );
}
