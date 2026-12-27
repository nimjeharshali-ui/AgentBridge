import type {
  Agent,
  TaskAgentStep,
  TaskCreationPayload,
  UserTask,
} from '../types/agentBridge';
import { matchPublishedAgentsForTask } from './agentCapabilityMatcher';
import { formatCurrency } from './currencies';
import { classifyTaskCategory, mapSmartCategoryToAgentCategory } from './smartTaskClassifier';
import { formatShortDate, getTripDuration } from './travelDetect';

function shortenTitle(prompt: string): string {
  const clean = prompt.trim().replace(/\s+/g, ' ');
  if (clean.length <= 58) return clean;
  return `${clean.slice(0, 55).trim()}...`;
}

function getAgent(agents: Agent[], id: string): Agent | undefined {
  return agents.find((a) => a.id === id);
}

export function createTaskFromPrompt(
  prompt: string,
  agents: Agent[],
  payload?: TaskCreationPayload
): UserTask {
  const trimmed = prompt.trim();
  const lower = trimmed.toLowerCase();
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const explicitCategory = payload?.category;
  const smartCategory = payload?.smartCategory;
  const smartDetails = payload?.smartDetails;
  const travelDetails = payload?.travelDetails;

  const textIsTravel = /trip|travel|vacation|holiday|weekend|lisbon|tokyo|kyoto|paris|rome|london|hotel|stay|flight|train|itinerary|tour|city|visit/.test(
    lower
  );
  const textIsBudget = /budget|cost|expense|price|money|spend|finance|financial|event|wedding|party/.test(
    lower
  );
  const textIsWriting = /email|write|draft|memo|letter|message|note|summarize|summary|report|document/.test(
    lower
  );
  const textIsSupport = /reply|guest|customer|question|faq|support|answer/.test(lower);
  const textIsDoc = /policy|contract|terms|clause|agreement|refund|cancel|research|compare|analyze/.test(
    lower
  );

  const isTravel =
    smartCategory === 'Travel' ||
    explicitCategory === 'Travel' ||
    Boolean(travelDetails) ||
    (!smartCategory && !explicitCategory && textIsTravel);
  const isBudget =
    smartCategory === 'Finance' ||
    smartCategory === 'Project Planning' ||
    smartCategory === 'Productivity' ||
    smartCategory === 'Development' ||
    explicitCategory === 'Finance' ||
    explicitCategory === 'Planning' ||
    (!smartCategory && !explicitCategory && !isTravel && textIsBudget);
  const isSupport =
    explicitCategory === 'Support' ||
    (!smartCategory && !explicitCategory && !isTravel && !isBudget && textIsSupport);
  const isDoc =
    smartCategory === 'Research' ||
    explicitCategory === 'Research' ||
    (!smartCategory && !explicitCategory && !isTravel && !isBudget && !isSupport && textIsDoc);
  const isWriting =
    smartCategory === 'Writing' ||
    explicitCategory === 'Writing' ||
    (!smartCategory && !explicitCategory && !isTravel && !isBudget && !isSupport && !isDoc && textIsWriting);

  const selected: { agent: Agent; role: string; matchReason?: string; outputText: string }[] = [];

  if (isTravel || (!isBudget && !isWriting && !isSupport && !isDoc)) {
    const travel = getAgent(agents, 'travel-agent');
    const hotel = getAgent(agents, 'hotel-agent');
    const transport = getAgent(agents, 'transport-agent');
    const budget = getAgent(agents, 'budget-agent');

    const destLabel = travelDetails?.destination?.trim() || 'your destination';
    const originLabel = travelDetails?.startingCity?.trim();
    const routeLabel = originLabel ? `${originLabel} to ${destLabel}` : destLabel;
    const duration = travelDetails
      ? getTripDuration(travelDetails.departureDate, travelDetails.returnDate)
      : null;
    const dayLabel = duration ? `${duration.days}-day` : 'multi-day';
    const interestsLabel =
      travelDetails && travelDetails.interests.length > 0
        ? ` focusing on ${travelDetails.interests.join(', ').toLowerCase()}`
        : '';
    const stayPref =
      travelDetails && travelDetails.accommodationPreference !== 'No preference'
        ? travelDetails.accommodationPreference.toLowerCase()
        : 'well-located stay';
    const transportPref =
      travelDetails && travelDetails.preferredTransport !== 'Any'
        ? travelDetails.preferredTransport.toLowerCase()
        : 'train or regional flight';

    if (travel) {
      selected.push({
        agent: travel,
        role: 'Plans the itinerary',
        outputText: `Demo itinerary for ${destLabel}: Draft ${dayLabel} outline${interestsLabel}. Includes relaxed neighborhood walks, key landmarks, local meals, and comfortable pacing.`,
      });
    }
    if (hotel) {
      selected.push({
        agent: hotel,
        role: 'Finds accommodation',
        outputText: `Demo stay ideas (${stayPref}, live availability not checked): Two quiet options near central transit in ${destLabel}. Compare sample nightly rates before booking anywhere directly.`,
      });
    }
    if (transport) {
      selected.push({
        agent: transport,
        role: 'Finds travel options',
        outputText: `Demo transport outline (${routeLabel}, preferred: ${transportPref}): Compares direct arrival options and local transit passes. Live fares and timetables are not checked in this demo.`,
      });
    }
    if (
      budget &&
      travelDetails &&
      (travelDetails.totalBudget || travelDetails.budgetPerPerson)
    ) {
      const budgetNote = travelDetails.isEstimatedBudget
        ? 'demo estimate'
        : 'custom target';
      selected.push({
        agent: budget,
        role: 'Organizes trip budget',
        outputText: `Demo budget split (${budgetNote} — ${formatCurrency(travelDetails.totalBudget, travelDetails.currency)} total / ${formatCurrency(travelDetails.budgetPerPerson, travelDetails.currency)} per person for ${travelDetails.travellers}): Suggested allocation keeps lodging around 45%, transport 25%, food & activities 20%, and a 10% buffer.`,
      });
    }
  } else if (isBudget) {
    const budget = getAgent(agents, 'budget-agent');
    const schedule = getAgent(agents, 'schedule-agent');
    const research = getAgent(agents, 'research-agent');
    if (smartCategory === 'Development' && smartDetails?.development) {
      const tech = smartDetails.development.techPreferences.trim() || 'your preferred stack';
      const reqs = smartDetails.development.requirements.trim();
      if (schedule) {
        selected.push({
          agent: schedule,
          role: 'Structures build milestones',
          outputText: `Demo development roadmap (${tech}): Breaks "${smartDetails.development.projectDescription}" into setup, core features, testing, and review phases.${reqs ? ` Key requirements noted: ${reqs}.` : ''}`,
        });
      }
      if (research) {
        selected.push({
          agent: research,
          role: 'Reviews architecture options',
          outputText: `Demo technical notes: Outlines folder structure, data boundaries, and recommended checks for ${tech}. No code repositories were accessed.`,
        });
      }
    } else if (smartCategory === 'Finance' && smartDetails?.finance) {
      const amount = smartDetails.finance.budget
        ? formatCurrency(smartDetails.finance.budget, smartDetails.finance.currency)
        : 'unspecified budget';
      if (budget) {
        selected.push({
          agent: budget,
          role: 'Organizes financial plan',
          outputText: `Demo finance outline (${smartDetails.finance.currency}, target: ${amount}): Structures "${smartDetails.finance.goal}" into clear categories with a buffer note. Live exchange rates and market prices were not checked.`,
        });
      }
      if (schedule) {
        selected.push({
          agent: schedule,
          role: 'Sets review checkpoints',
          outputText: 'Demo checklist: Review income/cost assumptions weekly and adjust targets before committing funds.',
        });
      }
    } else if (smartCategory === 'Project Planning' && smartDetails?.projectPlanning) {
      const team = smartDetails.projectPlanning.teamSize.trim();
      const milestones = smartDetails.projectPlanning.milestones.trim();
      if (schedule) {
        selected.push({
          agent: schedule,
          role: 'Builds project plan',
          outputText: `Demo plan for "${smartDetails.projectPlanning.goal}"${team ? ` (${team})` : ''}: Organizes phases, priorities, and next actions.${milestones ? ` Milestones: ${milestones}.` : ''}`,
        });
      }
      if (budget) {
        selected.push({
          agent: budget,
          role: 'Outlines key resource needs',
          outputText: 'Demo cost checklist: Highlights main expense buckets and a reserve buffer to review before launch.',
        });
      }
    } else {
      if (budget) {
        selected.push({
          agent: budget,
          role: 'Organizes costs',
          outputText:
            'Demo budget breakdown: Suggested split keeps 45% for main essentials, 30% for operations, 15% for tools/supplies, and a 10% buffer so surprises stay manageable.',
        });
      }
      if (schedule) {
        selected.push({
          agent: schedule,
          role: 'Builds checklist',
          outputText: `Demo ${smartDetails?.productivity?.outputFormat?.toLowerCase() ?? 'checklist'}: Organizes steps in priority order with realistic check-in points.`,
        });
      }
    }
  } else if (isSupport) {
    const support = getAgent(agents, 'support-agent');
    const writing = getAgent(agents, 'writing-agent');
    if (support) {
      selected.push({
        agent: support,
        role: 'Drafts clear answers',
        outputText:
          'Demo reply draft: Thank you for reaching out! Check-in opens at 3:00 PM, and we are happy to store bags earlier if needed. Nearby parking is available two minutes from the entrance.',
      });
    }
    if (writing) {
      selected.push({
        agent: writing,
        role: 'Polishes tone',
        outputText:
          'Demo polish: Shortened sentences, removed stiff phrasing, and added a friendly closing invitation to reply with any follow-up questions.',
      });
    }
  } else if (isDoc) {
    const doc = getAgent(agents, 'document-agent');
    const research = getAgent(agents, 'research-agent');
    if (smartCategory === 'Research' && smartDetails?.research) {
      if (research) {
        selected.push({
          agent: research,
          role: 'Prepares research brief',
          outputText: `Demo research brief (${smartDetails.research.depth}, sources: ${smartDetails.research.preferredSources}): Organizes key findings, comparisons, and open questions for "${smartDetails.research.topic}". Live web sources were not queried in this demo.`,
        });
      }
      if (doc) {
        selected.push({
          agent: doc,
          role: 'Summarizes takeaways',
          outputText: 'Demo takeaway guide: Condenses findings into plain-language bullet points ready to share.',
        });
      }
    } else {
      if (doc) {
        selected.push({
          agent: doc,
          role: 'Simplifies wording',
          outputText:
            'Demo plain-English summary: Breaks dense details into clear sections and surfaces key deadlines and open items.',
        });
      }
      if (research) {
        selected.push({
          agent: research,
          role: 'Lists follow-up checks',
          outputText:
            'Demo questions to verify: Highlights assumptions and details worth double-checking before taking action.',
        });
      }
    }
  } else {
    const research = getAgent(agents, 'research-agent');
    const writing = getAgent(agents, 'writing-agent');
    if (smartCategory === 'Writing' && smartDetails?.writing) {
      if (writing) {
        selected.push({
          agent: writing,
          role: `Drafts ${smartDetails.writing.contentType.toLowerCase()}`,
          outputText: `Demo draft (${smartDetails.writing.tone} tone, ${smartDetails.writing.length}): Structured outline and starter text for "${smartDetails.writing.topic}". Edit before sending or publishing.`,
        });
      }
      if (research) {
        selected.push({
          agent: research,
          role: 'Checks key points',
          outputText: 'Demo structure check: Lists supporting points to confirm or expand in the final version.',
        });
      }
    } else {
      if (research) {
        selected.push({
          agent: research,
          role: 'Summarizes key points',
          outputText:
            'Demo summary: Grouped your main ideas into three crisp themes—what is complete, what is coming up next, and one small decision needed this week.',
        });
      }
      if (writing) {
        selected.push({
          agent: writing,
          role: 'Writes clear draft',
          outputText:
            'Demo draft: Organizes your notes into a calm, structured message ready for review.',
        });
      }
    }
  }

  const steps: TaskAgentStep[] = selected.map((item, idx) => {
    const primaryCap = item.agent.capabilities[0]?.toLowerCase() ?? item.role.toLowerCase();
    const taskContext =
      travelDetails?.destination?.trim()
        ? `your trip to ${travelDetails.destination.trim()}`
        : smartCategory && smartCategory !== 'Other'
          ? `your ${smartCategory.toLowerCase()} task`
          : `your ${item.agent.category.toLowerCase()} request`;

    return {
      id: `step-${Date.now()}-${idx}`,
      agentId: item.agent.id,
      agentName: item.agent.name,
      source: 'demo',
      role: item.role,
      matchReason:
        item.matchReason ??
        `Recommended because it can ${primaryCap}, which directly fits ${taskContext}.`,
      infoNeeded: item.agent.infoNeeded,
      resultProvided: item.agent.resultProvided,
      approved: true,
      status: 'waiting',
      outputText: item.outputText,
    };
  });

  const travelSummaryLines = travelDetails
    ? [
        travelDetails.startingCity
          ? `${travelDetails.startingCity} → ${travelDetails.destination}`
          : travelDetails.destination,
        travelDetails.departureDate || travelDetails.returnDate
          ? `${formatShortDate(travelDetails.departureDate)} – ${formatShortDate(travelDetails.returnDate)}`
          : 'Flexible dates',
        `${travelDetails.travellers} ${travelDetails.travellers === 1 ? 'traveller' : 'travellers'}`,
        travelDetails.totalBudget
          ? `${formatCurrency(travelDetails.totalBudget, travelDetails.currency)} total (${travelDetails.isEstimatedBudget ? 'demo estimate' : 'custom budget'})`
          : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : null;

  const combinedResultSections =
    isTravel || (!isBudget && !isWriting && !isSupport && !isDoc)
      ? [
          ...(travelSummaryLines
            ? [
                {
                  heading: 'Your trip request',
                  body: travelSummaryLines,
                },
              ]
            : []),
          ...selected.map((item) => ({
            heading: `${item.agent.name} — ${item.role} (Demo estimate)`,
            body: item.outputText.replace(/^Demo [^:]+:\s*/i, ''),
          })),
        ]
      : selected.map((item) => ({
          heading: `${item.agent.name} — ${item.role} (Demo result)`,
          body: item.outputText.replace(/^Demo [^:]+:\s*/i, ''),
        }));

  const resolvedCategory =
    explicitCategory ?? (isTravel ? 'Travel' : isBudget ? 'Planning' : isSupport ? 'Support' : isDoc ? 'Research' : 'Writing');

  return {
    id: `task-${Date.now()}`,
    title:
      travelDetails && travelDetails.destination
        ? shortenTitle(`Trip to ${travelDetails.destination}: ${trimmed}`)
        : shortenTitle(trimmed),
    prompt: trimmed,
    createdAt: `Today, ${timeStr}`,
    status: 'awaiting_approval',
    category: resolvedCategory,
    smartCategory,
    smartDetails,
    deadline: payload?.deadline,
    travelDetails,
    steps,
    combinedResultTitle: isTravel
      ? 'Combined result (Demo estimate — live prices not checked)'
      : 'Combined result (Demo data)',
    combinedResultSections,
    isDemo: true,
  };
}

export function createTaskRequestFromPrompt(
  prompt: string,
  agents: Agent[],
  payload?: TaskCreationPayload
): UserTask {
  const trimmed = prompt.trim();
  const smartCategory = payload?.smartCategory ?? classifyTaskCategory(trimmed);
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const matches = matchPublishedAgentsForTask(trimmed, agents);

  return {
    id: `task-${Date.now()}`,
    title: shortenTitle(trimmed),
    prompt: trimmed,
    createdAt: `Today, ${timeStr}`,
    status: 'awaiting_approval',
    category: payload?.category ?? mapSmartCategoryToAgentCategory(smartCategory),
    smartCategory,
    smartDetails: payload?.smartDetails,
    deadline: payload?.deadline,
    travelDetails: payload?.travelDetails,
    matchedAgentIds: matches.map((match) => match.agentId),
    dataSharingConsent: false,
    steps: [
      {
        id: `runtime-${Date.now()}`,
        agentId: 'agentbridge-task-runtime',
        agentName: 'AgentBridge task runtime',
        source: 'agentbridge-runtime',
        role: 'Generate a response using the configured server-side Gemini model',
        matchReason: 'This is AgentBridge’s model service, not a discovered or connected agent.',
        infoNeeded: 'Your task prompt and form details, only after you grant consent below.',
        resultProvided: 'A model-generated response; no live web search or external agent call is implied.',
        approved: true,
        status: 'waiting',
        outputText: '',
      },
    ],
    combinedResultTitle: 'Task response',
    combinedResultSections: [],
    isDemo: false,
  };
}

export function createPermissionRequestsForTask(
  task: UserTask,
  agents: Agent[]
): import('../types/agentBridge').AgentPermissionRequest[] {
  if (task.steps.length < 2) return [];
  const primaryStep = task.steps[0];
  const primaryAgent = agents.find((a) => a.id === primaryStep.agentId);
  if (!primaryAgent) return [];

  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return task.steps.slice(1).map((destStep, idx) => {
    const destAgent = agents.find((a) => a.id === destStep.agentId);
    const origin = destAgent?.origin ?? 'partner-agent.example';
    const caps = destAgent?.capabilities.slice(0, 2) ?? [destStep.resultProvided];

    return {
      id: `perm-${Date.now()}-${idx}`,
      taskId: task.id,
      taskTitle: task.title,
      requestingAgentId: primaryAgent.id,
      requestingAgentName: primaryAgent.name,
      destinationAgentId: destStep.agentId,
      destinationAgentName: destStep.agentName,
      destinationOrigin: origin,
      purpose: `Ask ${destStep.agentName} to help with "${destStep.role.toLowerCase()}" so your task result stays coordinated.`,
      usageSummary: `Uses those details solely to generate a draft for "${destStep.role.toLowerCase()}" (${destStep.resultProvided.toLowerCase()}) inside My Tasks. Never books, purchases, or sends messages externally.`,
      requestedCapabilities: caps,
      informationShared: `Only the details needed for this step: ${destStep.infoNeeded.toLowerCase()}. No payment info or unrelated files are shared.`,
      status: 'pending',
      createdAt: `Today, ${timeStr}`,
      isDemo: true,
    };
  });
}
