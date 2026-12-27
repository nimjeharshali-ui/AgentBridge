import type { Agent } from '../types/agentBridge';

export interface AgentProfileMeta {
  whyConnect: string;
  limitations: string[];
  taskKeywords: string[];
  publisherSummary: string;
}

const META_BY_ID: Record<string, AgentProfileMeta> = {
  'travel-agent': {
    whyConnect:
      'Connect Travel Agent when you want a realistic daily trip outline without spending hours grouping landmarks, cafés, and neighborhoods yourself.',
    limitations: [
      'Uses demo sample ideas only — does not check live opening hours, seasonal closures, or weather.',
      'Does not purchase tickets, reserve tours, or modify any external travel accounts.',
      'Estimates travel pacing rather than verified walking times or real-time traffic.',
    ],
    taskKeywords: ['trip', 'vacation', 'holiday', 'itinerary', 'sightseeing', 'weekend', 'tour', 'destination'],
    publisherSummary:
      'Listed as a demo profile attributed to Horizon Planners. Publisher identity has not been independently verified.',
  },
  'hotel-agent': {
    whyConnect:
      'Connect Hotel Agent when you want side-by-side stay suggestions near the neighborhoods you plan to visit before booking on a hotel site yourself.',
    limitations: [
      'Shows sample accommodation profiles — live room availability and nightly prices are not checked.',
      'Never reserves rooms, collects payment details, or contacts hotels automatically.',
      'Cancellation notes are illustrative examples only; confirm actual terms with the property.',
    ],
    taskKeywords: ['hotel', 'stay', 'accommodation', 'guesthouse', 'room', 'booking', 'lodge', 'resort'],
    publisherSummary:
      'Listed as a demo profile attributed to Staywell Guides. Publisher identity has not been independently verified.',
  },
  'transport-agent': {
    whyConnect:
      'Connect Transport Agent to compare trains, flights, and local transit options in one calm summary instead of bouncing across multiple route sites.',
    limitations: [
      'Does not fetch live fares, seat availability, delays, or real-time timetables.',
      'Does not buy tickets or access loyalty accounts.',
      'Route durations and transit pass notes are illustrative demo estimates.',
    ],
    taskKeywords: ['flight', 'train', 'bus', 'transport', 'route', 'transfer', 'airport', 'commute'],
    publisherSummary:
      'Listed as a demo profile attributed to Wayfarer Routes. Publisher identity has not been independently verified.',
  },
  'research-agent': {
    whyConnect:
      'Connect Research Agent when you have long notes or complex questions and want a short, structured brief highlighting what matters most.',
    limitations: [
      'Works only with text you provide inside this demo — does not verify live web sources or citations.',
      'May miss nuanced domain details; always review important facts before making decisions.',
      'Does not access private folders, cloud drives, or browser history.',
    ],
    taskKeywords: ['research', 'summarize', 'brief', 'compare', 'notes', 'study', 'explain', 'overview'],
    publisherSummary:
      'Listed as a demo profile attributed to Fieldwork Labs. Publisher identity has not been independently verified.',
  },
  'writing-agent': {
    whyConnect:
      'Connect Writing Agent when you have rough bullet points and want a clear, polite email, memo, or update ready to review and send yourself.',
    limitations: [
      'Creates editable drafts only — never sends emails or posts messages on your behalf.',
      'Does not read your inbox or past message threads.',
      'You should review tone, names, and dates before sending any draft.',
    ],
    taskKeywords: ['write', 'email', 'draft', 'memo', 'letter', 'message', 'update', 'polish', 'rewrite'],
    publisherSummary:
      'Listed as a demo profile attributed to Plaintext Co. Publisher identity has not been independently verified.',
  },
  'schedule-agent': {
    whyConnect:
      'Connect Schedule Agent to turn an overwhelming goal or event into a calm, step-by-step checklist grouped by week or deadline.',
    limitations: [
      'Does not connect to or edit Google Calendar, Outlook, or personal reminder apps.',
      'Creates planning drafts inside My Tasks only — sends no calendar invites.',
      'Timelines are suggestions and do not check attendee availability.',
    ],
    taskKeywords: ['schedule', 'plan', 'checklist', 'timeline', 'agenda', 'event', 'workshop', 'deadline'],
    publisherSummary:
      'Listed as a demo profile attributed to Calmstack Studio. Publisher identity has not been independently verified.',
  },
  'budget-agent': {
    whyConnect:
      'Connect Budget Agent when you want expected costs organized into clear categories with a buffer—without sharing bank logins or credit cards.',
    limitations: [
      'Produces planning estimates only — not financial, tax, or investment advice.',
      'Never checks live exchange rates, taxes, or bank account balances.',
      'Never connects to payment providers or executes transactions.',
    ],
    taskKeywords: ['budget', 'cost', 'expense', 'money', 'price', 'spend', 'finance', 'estimate'],
    publisherSummary:
      'Listed as a demo profile attributed to Northbook Systems. Publisher identity has not been independently verified.',
  },
  'support-agent': {
    whyConnect:
      'Connect Support Agent when you answer similar customer or guest questions and want warm, consistent draft replies ready for your final check.',
    limitations: [
      'Does not access your email inbox, helpdesk, or customer records automatically.',
      'Always requires human review before sending any reply.',
      'Cannot look up live order statuses, refunds, or reservation systems.',
    ],
    taskKeywords: ['support', 'reply', 'customer', 'guest', 'faq', 'answer', 'help', 'question'],
    publisherSummary:
      'Listed as a demo profile attributed to Kindred Tools. Publisher identity has not been independently verified.',
  },
  'document-agent': {
    whyConnect:
      'Connect Document Helper to turn dense contracts, cancellation policies, or long guides into plain English so you spot important rules quickly.',
    limitations: [
      'Does not provide legal advice or replace review by a qualified professional.',
      'Only reads the text excerpt you explicitly paste into your task.',
      'Always verify key deadlines and clauses against the original signed document.',
    ],
    taskKeywords: ['document', 'policy', 'contract', 'terms', 'refund', 'cancel', 'agreement', 'guide'],
    publisherSummary:
      'Listed as a demo profile attributed to CivicDesk AI. Publisher identity has not been independently verified.',
  },
};

export function getAgentProfileMeta(agent: Agent): AgentProfileMeta {
  return (
    META_BY_ID[agent.id] ?? {
      whyConnect: `Connect ${agent.name} when you need help with ${agent.shortTagline.toLowerCase()} inside your approved AgentBridge tasks.`,
      limitations: [
        'Listed as a sample profile — external live data is not checked in this preview.',
        'Does not take external actions, spend money, or send messages automatically.',
      ],
      taskKeywords: [agent.category.toLowerCase()],
      publisherSummary: `Listed as a ${
        agent.listingType === 'published' ? 'Published Agent' : 'Demo Agent'
      } attributed to ${agent.provider}. Independent identity verification has not been performed.`,
    }
  );
}

export function getAgentConnectionLabel(agent: Agent): string {
  if (agent.connected) return 'Connected';
  if (agent.connectionStatus === 'pending') return 'Pending approval';
  if (agent.connectionStatus === 'disconnected') return 'Disconnected';
  return 'Not Connected';
}

export const BEGINNER_GLOSSARY = [
  {
    term: 'Demo Agent',
    meaning:
      'A sample profile stored locally in this preview so you can explore how agents work without sending data to an external website.',
  },
  {
    term: 'Website origin',
    meaning:
      'The web address (domain) where an independent agent is hosted. Addresses ending in .example are safe placeholder demo domains.',
  },
  {
    term: 'Request Connection',
    meaning:
      'Starts a permission request in Trust Center instead of connecting automatically. Nothing is shared until you approve.',
  },
];
