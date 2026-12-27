import type { AgentCategory, SmartTaskCategory } from '../types/agentBridge';
import { extractDestinationHint } from './travelDetect';

export const SMART_TASK_CATEGORIES: SmartTaskCategory[] = [
  'Travel',
  'Shopping',
  'Career',
  'Education',
  'Business Research',
  'Relocation',
  'Software Development',
  'General Research',
  'Research',
  'Writing',
  'Project Planning',
  'Development',
  'Finance',
  'Productivity',
  'Other',
];

export const TASK_SUGGESTIONS: { label: string; starterPrompt: string }[] = [
  { label: 'Plan a trip', starterPrompt: 'Plan a trip to ' },
  { label: 'Research a topic', starterPrompt: 'Research the key facts about ' },
  { label: 'Build a project', starterPrompt: 'Build a project for ' },
  { label: 'Create a business plan', starterPrompt: 'Create a business plan for ' },
  { label: 'Write a document', starterPrompt: 'Write a document about ' },
];

export const RESEARCH_DEPTH_OPTIONS = [
  'Quick overview',
  'Balanced brief',
  'Deep dive',
] as const;

export const RESEARCH_SOURCE_OPTIONS = [
  'No preference',
  'Public articles & guides',
  'Official documentation & reports',
  'Academic & research papers',
] as const;

export const WRITING_TYPE_OPTIONS = [
  'Document',
  'Email',
  'Article / Blog post',
  'Business plan',
  'Report',
  'Summary',
  'Proposal',
] as const;

export const WRITING_TONE_OPTIONS = [
  'Professional',
  'Friendly',
  'Concise',
  'Persuasive',
  'Academic',
] as const;

export const WRITING_LENGTH_OPTIONS = [
  'Short (under 300 words)',
  'Medium (300–800 words)',
  'Long (800+ words)',
] as const;

export const PRODUCTIVITY_OUTPUT_OPTIONS = [
  'Action checklist',
  'Weekly schedule',
  'Prioritized plan',
  'Meeting summary',
] as const;

export function classifyTaskCategory(prompt: string): SmartTaskCategory {
  const text = prompt.trim().toLowerCase();
  if (!text) return 'Other';

  const rules: { category: SmartTaskCategory; pattern: RegExp; weight: number }[] = [
    {
      category: 'Travel',
      pattern:
        /\b(trip|travel|travelling|traveling|vacation|holiday|getaway|itinerary|tour|honeymoon|backpacking|road\s*trip|flight|flights|train|trains|hotel|hotels|hostel|stay|stays|accommodation|visit|visiting|days?\s+in|nights?\s+in|lisbon|tokyo|kyoto|paris|rome|london|barcelona|goa|jaipur|mumbai|delhi|bali|dubai|singapore|bangkok)\b/i,
      weight: 3,
    },
    {
      category: 'Shopping',
      pattern: /\b(shop|shopping|buy|purchase|product|products|best\s+(?:phone|laptop|camera|car|device)|price\s+compare|compare\s+prices)\b/i,
      weight: 3.2,
    },
    {
      category: 'Career',
      pattern: /\b(career|job\s+search|job\s+application|interview|resume|résumé|cover\s+letter|salary\s+negotiation|career\s+change|promotion)\b/i,
      weight: 3.2,
    },
    {
      category: 'Education',
      pattern: /\b(education|learn|learning|course|courses|study\s+plan|curriculum|scholarship|college|university|exam\s+prep|tutor)\b/i,
      weight: 3.2,
    },
    {
      category: 'Business Research',
      pattern: /\b(business\s+research|market\s+research|competitor\s+analysis|competitive\s+landscape|industry\s+analysis|customer\s+segments|market\s+size)\b/i,
      weight: 3.4,
    },
    {
      category: 'Relocation',
      pattern: /\b(relocat(?:e|ing|ion)|moving\s+to|move\s+to\b|immigration|expat|settle\s+in\s+a\s+new)\b/i,
      weight: 3.2,
    },
    {
      category: 'Software Development',
      pattern:
        /\b(build|develop|code|coding|app|application|website|web\s*app|api|backend|frontend|database|software|react|next\.?js|typescript|javascript|python|node|mobile\s*app|script|dashboard|feature|bug|deploy|integration)\b/i,
      weight: 2.5,
    },
    {
      category: 'Finance',
      pattern:
        /\b(budget|finance|financial|cost|costs|expense|expenses|invest|investment|savings|tax|taxes|pricing|revenue|cash\s*flow|forecast|roi|funding|loan|invoice|profit|accounting)\b/i,
      weight: 2.5,
    },
    {
      category: 'Project Planning',
      pattern:
        /\b(business\s*plan|project\s*plan|roadmap|milestone|milestones|timeline|launch|event|workshop|wedding|conference|strategy|rollout|proposal\s*plan|campaign|sprint|kickoff|plan\s+a\s+project)\b/i,
      weight: 2.4,
    },
    {
      category: 'General Research',
      pattern:
        /\b(research|investigate|compare|comparison|analyze|analyse|analysis|market\s*study|literature|sources|benchmark|survey|explore|understand|explain|findings|facts\s+about|deep\s*dive|policy|contract|terms|clause)\b/i,
      weight: 2.2,
    },
    {
      category: 'Writing',
      pattern:
        /\b(write|draft|document|article|blog|essay|email|memo|letter|report|copy|newsletter|resume|cover\s*letter|summary|summarize|rewrite|proofread|script\s+for|reply|guest|customer\s*response)\b/i,
      weight: 2.1,
    },
    {
      category: 'Productivity',
      pattern:
        /\b(organize|organise|schedule|checklist|to-?do|habit|routine|time\s*management|prioritize|prioritise|workflow|productivity|calendar|meeting\s*notes|daily\s*plan|weekly\s*plan|automate)\b/i,
      weight: 2.0,
    },
  ];

  // Give crisp priority to multi-word specific phrases
  if (/\bbusiness\s*plan\b/i.test(text)) return 'Project Planning';
  if (/\b(business|market)\s+research\b/i.test(text)) return 'Business Research';
  if (/\b(relocat(?:e|ing|ion)|moving\s+to|move\s+to\b|immigration|expat)\b/i.test(text)) return 'Relocation';
  if (/\b(job\s+search|career|interview|resume|résumé)\b/i.test(text)) return 'Career';
  if (/\b(shopping|shop\s+for|buy|purchase|compare\s+prices)\b/i.test(text)) return 'Shopping';
  if (/\b(education|course|study\s+plan|curriculum|scholarship|exam\s+prep)\b/i.test(text)) return 'Education';
  if (/\b(software|code|coding|program|programming|developer|development|build\s+(?:an?\s+)?(?:app|website|api))\b/i.test(text)) return 'Software Development';
  if (/\b(write|draft)\s+(a|an|my|the)\s+(document|email|article|blog|report|memo|letter|proposal)\b/i.test(text)) {
    return 'Writing';
  }
  if (/\b(plan\s+a\s+trip|trip\s+to|travel\s+to|itinerary\s+for)\b/i.test(text)) {
    return 'Travel';
  }

  let best: SmartTaskCategory = 'Other';
  let bestScore = 0;

  for (const rule of rules) {
    const matches = text.match(new RegExp(rule.pattern.source, 'gi'));
    if (matches && matches.length > 0) {
      const score = matches.length * rule.weight;
      if (score > bestScore) {
        bestScore = score;
        best = rule.category;
      }
    }
  }

  return best;
}

export function mapSmartCategoryToAgentCategory(smart: SmartTaskCategory): AgentCategory {
  switch (smart) {
    case 'Travel':
      return 'Travel';
    case 'Research':
    case 'General Research':
    case 'Business Research':
    case 'Shopping':
    case 'Career':
    case 'Education':
    case 'Relocation':
      return 'Research';
    case 'Writing':
      return 'Writing';
    case 'Finance':
      return 'Finance';
    case 'Project Planning':
    case 'Development':
    case 'Software Development':
    case 'Productivity':
      return 'Planning';
    case 'Other':
    default:
      return 'Research';
  }
}

export function extractTopicHint(prompt: string): string {
  const cleaned = prompt
    .trim()
    .replace(
      /^(please\s+)?(research|write|draft|create|build|plan|organize|organise|explain|summarize|compare)\s+(a|an|the|my|some)?\s*(document|article|blog|report|brief|project|business\s+plan|key\s+facts)?\s*(about|on|for|of)?\s*/i,
      ''
    )
    .trim();
  return cleaned.length >= 3 && cleaned.length <= 120 ? cleaned : '';
}

export function getSuggestedWritingType(prompt: string): string {
  const lower = prompt.toLowerCase();
  if (lower.includes('email') || lower.includes('reply')) return 'Email';
  if (lower.includes('business plan')) return 'Business plan';
  if (lower.includes('blog') || lower.includes('article')) return 'Article / Blog post';
  if (lower.includes('report')) return 'Report';
  if (lower.includes('proposal')) return 'Proposal';
  if (lower.includes('summary') || lower.includes('summarize')) return 'Summary';
  return 'Document';
}

export function getDetectedHints(prompt: string, category: SmartTaskCategory): string[] {
  const hints: string[] = [];
  if (category === 'Travel') {
    const dest = extractDestinationHint(prompt);
    if (dest) hints.push(`Destination: ${dest}`);
    const dayMatch = prompt.match(/\b(\d{1,2})\s*-?\s*day/i);
    if (dayMatch) hints.push(`Duration: ${dayMatch[1]} days`);
  } else if (category === 'Research' || category === 'Writing') {
    const topic = extractTopicHint(prompt);
    if (topic) hints.push(`Topic detected`);
  }
  return hints;
}

export function getCategoryDescription(category: SmartTaskCategory): string {
  switch (category) {
    case 'Travel':
      return 'Add only the trip details that help agents shape your itinerary and budget.';
    case 'Research':
    case 'General Research':
    case 'Business Research':
      return 'Choose how deep the research should go and which sources to prefer.';
    case 'Shopping':
      return 'Describe what you are comparing and any budget or requirements.';
    case 'Career':
      return 'Add your target role, experience, and career constraints to tailor guidance.';
    case 'Education':
      return 'Share your learning goal, current level, and preferred study format.';
    case 'Relocation':
      return 'Add the origin, destination, timing, and constraints that shape a move.';
    case 'Writing':
      return 'Pick the format, tone, and approximate length for your draft.';
    case 'Development':
    case 'Software Development':
      return 'Share your tech preferences and any must-have requirements.';
    case 'Finance':
      return 'Add your goal, target budget, and preferred currency.';
    case 'Project Planning':
      return 'Clarify the goal, target timeline, and any key milestones.';
    case 'Productivity':
      return 'Choose the output format and optional deadline that works best.';
    case 'Other':
    default:
      return 'Add any helpful context or deadline before matching agents.';
  }
}
