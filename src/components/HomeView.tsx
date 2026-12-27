import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Compass,
  ListChecks,
  Loader2,
  MessageSquareText,
  Network,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type {
  Agent,
  NavPage,
  SmartTaskCategory,
  SmartTaskDetails,
  TaskCreationPayload,
  TravelTaskDetails,
  UserTask,
} from '../types/agentBridge';
import type { CurrencyCode } from '../utils/currencies';
import {
  PRODUCTIVITY_OUTPUT_OPTIONS,
  RESEARCH_DEPTH_OPTIONS,
  RESEARCH_SOURCE_OPTIONS,
  SMART_TASK_CATEGORIES,
  TASK_SUGGESTIONS,
  WRITING_LENGTH_OPTIONS,
  WRITING_TONE_OPTIONS,
  WRITING_TYPE_OPTIONS,
  classifyTaskCategory,
  extractTopicHint,
  getCategoryDescription,
  getSuggestedWritingType,
  mapSmartCategoryToAgentCategory,
} from '../utils/smartTaskClassifier';
import {
  estimateBudgetForTier,
  extractDestinationHint,
  formatShortDate,
} from '../utils/travelDetect';
import { AgentCard } from './AgentCard';
import { SmartTaskDetailsForm } from './SmartTaskDetailsForm';
import {
  TravelDetailsSection,
  type TravelValidationErrors,
} from './TravelDetailsSection';
import { TripRequestSummary } from './TripRequestSummary';

interface HomeViewProps {
  agents: Agent[];
  tasks: UserTask[];
  defaultCurrency: CurrencyCode;
  initialDraft?: TaskCreationPayload | null;
  onConsumeDraft?: () => void;
  onFindAgentsForTask: (prompt: string, payload?: TaskCreationPayload) => void;
  onSelectAgent: (agent: Agent) => void;
  onNavigate: (page: NavPage) => void;
  onOpenTask: (taskId: string) => void;
}

type ComposerStep = 'compose' | 'details' | 'trip-summary';

const HOW_IT_WORKS_STEPS = [
  {
    step: '1',
    title: 'Describe your task',
    description: 'Write what you need in plain English.',
    icon: MessageSquareText,
  },
  {
    step: '2',
    title: 'Review smart details',
    description: 'Only relevant follow-up fields appear.',
    icon: Compass,
  },
  {
    step: '3',
    title: 'Review data sharing',
    description: 'Explicitly consent before sending task details to the Gemini model.',
    icon: ShieldCheck,
  },
  {
    step: '4',
    title: 'Generate a response',
    description: 'The model runtime responds; published agent listings are not contacted.',
    icon: Network,
  },
  {
    step: '5',
    title: 'Get your result',
    description: 'Review one combined outcome in My Tasks.',
    icon: CheckCircle2,
  },
];

function createDefaultTravelDetails(
  currency: CurrencyCode,
  destinationHint = ''
): TravelTaskDetails {
  const est = estimateBudgetForTier('standard', 2, '', '', currency);
  return {
    startingCity: '',
    destination: destinationHint,
    departureDate: '',
    returnDate: '',
    travellers: 2,
    budgetTier: 'standard',
    isEstimatedBudget: true,
    totalBudget: String(est.total),
    budgetPerPerson: String(est.perPerson),
    currency,
    preferredTransport: 'Any',
    accommodationPreference: 'No preference',
    interests: [],
  };
}

function createDefaultSmartDetails(
  category: SmartTaskCategory,
  prompt: string,
  currency: CurrencyCode
): SmartTaskDetails {
  const topicHint = extractTopicHint(prompt);
  return {
    category,
    research: {
      topic: topicHint,
      depth: RESEARCH_DEPTH_OPTIONS[1],
      preferredSources: RESEARCH_SOURCE_OPTIONS[0],
    },
    writing: {
      contentType: getSuggestedWritingType(prompt),
      topic: topicHint,
      tone: WRITING_TONE_OPTIONS[0],
      length: WRITING_LENGTH_OPTIONS[1],
    },
    development: {
      projectDescription: prompt.trim(),
      techPreferences: '',
      requirements: '',
    },
    finance: {
      goal: prompt.trim(),
      budget: '',
      currency,
    },
    projectPlanning: {
      goal: prompt.trim(),
      milestones: '',
      teamSize: '',
    },
    productivity: {
      focusArea: prompt.trim(),
      outputFormat: PRODUCTIVITY_OUTPUT_OPTIONS[0],
    },
    other: {
      extraContext: '',
    },
  };
}

function TaskStatusLabel({ status }: { status: UserTask['status'] }) {
  if (status === 'completed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#244D3A] whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
        Completed
      </span>
    );
  }
  if (status === 'running') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#315E45] whitespace-nowrap">
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" strokeWidth={1.85} />
        Running
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6B3A3A] whitespace-nowrap">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
        Failed
      </span>
    );
  }
  if (status === 'cancelled') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#687D72] whitespace-nowrap">
        <Clock3 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
        Cancelled
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#496054] whitespace-nowrap">
      <Clock3 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
      Pending
    </span>
  );
}

export function HomeView({
  agents,
  tasks,
  defaultCurrency,
  initialDraft,
  onConsumeDraft,
  onFindAgentsForTask,
  onSelectAgent,
  onNavigate,
  onOpenTask,
}: HomeViewProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const [step, setStep] = useState<ComposerStep>('compose');
  const [prompt, setPrompt] = useState('');
  const [deadline, setDeadline] = useState('');
  const [detectedCategory, setDetectedCategory] = useState<SmartTaskCategory>('Other');
  const [smartDetails, setSmartDetails] = useState<SmartTaskDetails>(() =>
    createDefaultSmartDetails('Other', '', defaultCurrency)
  );
  const [travelDetails, setTravelDetails] = useState<TravelTaskDetails>(() =>
    createDefaultTravelDetails(defaultCurrency)
  );

  const [promptError, setPromptError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [travelErrors, setTravelErrors] = useState<TravelValidationErrors>({});

  useEffect(() => {
    if (!initialDraft) return;
    const incomingPrompt = initialDraft.prompt;
    setPrompt(incomingPrompt);
    setDeadline(initialDraft.deadline ?? '');

    if (initialDraft.travelDetails) {
      setDetectedCategory('Travel');
      setTravelDetails(initialDraft.travelDetails);
      setSmartDetails(createDefaultSmartDetails('Travel', incomingPrompt, defaultCurrency));
      setStep('details');
    } else if (initialDraft.smartCategory) {
      setDetectedCategory(initialDraft.smartCategory);
      setSmartDetails(
        initialDraft.smartDetails ??
          createDefaultSmartDetails(initialDraft.smartCategory, incomingPrompt, defaultCurrency)
      );
      setStep('details');
    } else {
      // Load prompt into compose box only — never auto-submit.
      setStep('compose');
    }

    setPromptError(null);
    setDetailError(null);
    setTravelErrors({});
    onConsumeDraft?.();
  }, [initialDraft, onConsumeDraft, defaultCurrency]);

  const featuredAgents = agents.filter((a) => a.featuredOnHome).slice(0, 3);
  const recentTasks = tasks.slice(0, 4);
  const pendingCount = tasks.filter((t) => t.status === 'awaiting_approval').length;

  const resetComposer = () => {
    setStep('compose');
    setPrompt('');
    setDeadline('');
    setDetectedCategory('Other');
    setSmartDetails(createDefaultSmartDetails('Other', '', defaultCurrency));
    setTravelDetails(createDefaultTravelDetails(defaultCurrency));
    setPromptError(null);
    setDetailError(null);
    setTravelErrors({});
  };

  // Example suggestions strictly prefill the input and NEVER auto-create or auto-submit a task.
  const handleSuggestionClick = (starterPrompt: string) => {
    setPrompt(starterPrompt);
    setPromptError(null);
    setStep('compose');
    window.requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        const len = starterPrompt.length;
        inputRef.current.setSelectionRange(len, len);
      }
    });
  };

  const handleInitialSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) {
      setPromptError('Please describe what you would like to accomplish before submitting.');
      inputRef.current?.focus();
      return;
    }
    if (trimmed.length < 6) {
      setPromptError('Add a few more words so AgentBridge can identify the right category.');
      inputRef.current?.focus();
      return;
    }

    const category = classifyTaskCategory(trimmed);
    setPromptError(null);
    setDetailError(null);
    setTravelErrors({});
    setDetectedCategory(category);

    if (category === 'Travel') {
      const hint = extractDestinationHint(trimmed);
      setTravelDetails(createDefaultTravelDetails(defaultCurrency, hint));
    } else {
      setSmartDetails(createDefaultSmartDetails(category, trimmed, defaultCurrency));
    }

    setStep('details');
  };

  const handleCategoryOverride = (nextCategory: SmartTaskCategory) => {
    setDetectedCategory(nextCategory);
    setDetailError(null);
    setTravelErrors({});
    if (nextCategory === 'Travel') {
      setTravelDetails((prev) =>
        prev.destination
          ? prev
          : createDefaultTravelDetails(defaultCurrency, extractDestinationHint(prompt))
      );
    } else {
      setSmartDetails((prev) => ({
        ...createDefaultSmartDetails(nextCategory, prompt, defaultCurrency),
        ...prev,
        category: nextCategory,
      }));
    }
  };

  const submitSmartTask = (skipValidation = false) => {
    const trimmed = prompt.trim();

    if (detectedCategory === 'Travel') {
      if (skipValidation) {
        onFindAgentsForTask(trimmed, {
          prompt: trimmed,
          category: 'Travel',
          smartCategory: 'Travel',
          deadline: deadline || undefined,
          travelDetails: {
            ...travelDetails,
            destination: travelDetails.destination.trim() || extractDestinationHint(trimmed) || 'Flexible',
          },
        });
        resetComposer();
        return;
      }

      const nextErrors: TravelValidationErrors = {};
      const resolvedDestination =
        travelDetails.destination.trim() || extractDestinationHint(trimmed);

      if (!resolvedDestination) {
        nextErrors.destination = 'Enter a destination so travel agents know where to plan.';
      }
      if (
        travelDetails.departureDate &&
        travelDetails.returnDate &&
        travelDetails.returnDate < travelDetails.departureDate
      ) {
        nextErrors.dates = 'Return date must be on or after your departure date.';
      }
      if (
        !Number.isFinite(travelDetails.travellers) ||
        travelDetails.travellers < 1 ||
        travelDetails.travellers > 20
      ) {
        nextErrors.travellers = 'Enter between 1 and 20 travellers.';
      }
      const totalNum = Number(travelDetails.totalBudget);
      const perPersonNum = Number(travelDetails.budgetPerPerson);
      if (
        (travelDetails.totalBudget !== '' && (!Number.isFinite(totalNum) || totalNum <= 0)) ||
        (travelDetails.budgetPerPerson !== '' &&
          (!Number.isFinite(perPersonNum) || perPersonNum <= 0))
      ) {
        nextErrors.budget = 'Budget amount must be greater than zero.';
      }

      if (Object.keys(nextErrors).length > 0) {
        setTravelErrors(nextErrors);
        return;
      }

      if (!travelDetails.destination.trim() && resolvedDestination) {
        setTravelDetails((prev) => ({ ...prev, destination: resolvedDestination }));
      }
      setTravelErrors({});
      setStep('trip-summary');
      return;
    }

    if (!skipValidation) {
      if (detectedCategory === 'Research' && !smartDetails.research?.topic?.trim()) {
        setDetailError('Please enter a research topic before continuing.');
        return;
      }
      if (detectedCategory === 'Writing' && !smartDetails.writing?.topic?.trim()) {
        setDetailError('Please enter the topic you want to write about.');
        return;
      }
      if (
        detectedCategory === 'Development' &&
        !smartDetails.development?.projectDescription?.trim()
      ) {
        setDetailError('Please add a brief project description.');
        return;
      }
      if (detectedCategory === 'Finance' && !smartDetails.finance?.goal?.trim()) {
        setDetailError('Please enter your financial goal.');
        return;
      }
      if (
        detectedCategory === 'Project Planning' &&
        !smartDetails.projectPlanning?.goal?.trim()
      ) {
        setDetailError('Please enter a short project or business goal.');
        return;
      }
    }

    onFindAgentsForTask(trimmed, {
      prompt: trimmed,
      category: mapSmartCategoryToAgentCategory(detectedCategory),
      smartCategory: detectedCategory,
      smartDetails: {
        ...smartDetails,
        category: detectedCategory,
      },
      deadline: deadline || undefined,
    });
    resetComposer();
  };

  const handleConfirmTripSummary = () => {
    const trimmed = prompt.trim();
    const cleanedTravel: TravelTaskDetails = {
      ...travelDetails,
      startingCity: travelDetails.startingCity.trim(),
      destination: travelDetails.destination.trim() || extractDestinationHint(trimmed),
    };
    onFindAgentsForTask(trimmed, {
      prompt: trimmed,
      category: 'Travel',
      smartCategory: 'Travel',
      deadline: deadline || undefined,
      travelDetails: cleanedTravel,
    });
    resetComposer();
  };

  return (
    <div className="mx-auto max-w-[1040px] space-y-14 pb-16">
      {/* Main Task Submission Hero */}
      <section className="space-y-6 pt-2">
        <div className="max-w-[660px]">
          <h1 className="font-display text-[32px] sm:text-[40px] font-semibold tracking-[-0.028em] leading-[1.12] text-[#172B22]">
            What would you like to accomplish today?
          </h1>
          <p className="mt-3 text-[15.5px] leading-[1.6] text-[#496054]">
            Tell AgentBridge in plain language. We&apos;ll identify the right category and ask only for missing details that matter.
          </p>
        </div>

        {step === 'trip-summary' && detectedCategory === 'Travel' ? (
          <TripRequestSummary
            prompt={prompt.trim()}
            deadline={deadline}
            travelDetails={travelDetails}
            onEdit={() => setStep('details')}
            onConfirm={handleConfirmTripSummary}
          />
        ) : step === 'details' ? (
          <div className="ab-hero-enter calm-card rounded-xl p-6 sm:p-7 space-y-6">
            {/* Detected category header */}
            <div className="flex flex-col gap-4 border-b border-[#EFF3ED] pb-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1.5">
                <p className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#244D3A]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                  <span>Detected category: {detectedCategory}</span>
                </p>
                <p className="text-[15.5px] font-medium leading-[1.5] text-[#172B22]">
                  &ldquo;{prompt.trim()}&rdquo;
                </p>
                <p className="text-[13.5px] text-[#687D72]">
                  {getCategoryDescription(detectedCategory)}
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:items-end shrink-0">
                <label
                  htmlFor="detected-category-select"
                  className="text-[12px] font-medium text-[#687D72]"
                >
                  Change category
                </label>
                <select
                  id="detected-category-select"
                  value={detectedCategory}
                  onChange={(e) => handleCategoryOverride(e.target.value as SmartTaskCategory)}
                  className="h-9 rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3 text-[13px] font-medium text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
                >
                  {SMART_TASK_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category-specific fields only */}
            {detectedCategory === 'Travel' ? (
              <TravelDetailsSection
                details={travelDetails}
                defaultCurrency={defaultCurrency}
                embedded
                errors={travelErrors}
                onChange={setTravelDetails}
                onClearError={(field) =>
                  setTravelErrors((prev) => ({ ...prev, [field]: undefined }))
                }
              />
            ) : (
              <SmartTaskDetailsForm
                category={detectedCategory}
                details={smartDetails}
                deadline={deadline}
                defaultCurrency={defaultCurrency}
                validationError={detailError}
                onChange={setSmartDetails}
                onDeadlineChange={setDeadline}
                onClearError={() => setDetailError(null)}
              />
            )}

            {/* Action bar */}
            <div className="flex flex-col-reverse gap-3 border-t border-[#EFF3ED] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => {
                  setStep('compose');
                  setDetailError(null);
                  setTravelErrors({});
                }}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#DCE5D8] bg-white px-4 text-[13.5px] font-medium text-[#496054] transition-colors hover:bg-[#F4F7F1] hover:text-[#172B22] sm:justify-start"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
                <span>Edit task</span>
              </button>

              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => submitSmartTask(true)}
                  className="h-10 rounded-lg px-4 text-[13.5px] font-medium text-[#496054] transition-colors hover:bg-[#E8EFE5] hover:text-[#172B22]"
                >
                  Skip details &amp; continue
                </button>
                <button
                  type="button"
                  onClick={() => submitSmartTask(false)}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#244D3A] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#1B3B2C] whitespace-nowrap"
                >
                  <span>
                    {detectedCategory === 'Travel' ? 'Review Summary' : 'Find Agents'}
                  </span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.85} />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleInitialSubmit}
            noValidate
            className="calm-card rounded-xl p-6 sm:p-7 focus-within:border-[#8BA388]"
          >
            <div>
              <label htmlFor="home-task-input" className="sr-only">
                Describe your task
              </label>
              <textarea
                ref={inputRef}
                id="home-task-input"
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  if (promptError) setPromptError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    handleInitialSubmit(e as unknown as FormEvent);
                  }
                }}
                rows={4}
                aria-invalid={Boolean(promptError)}
                aria-describedby={promptError ? 'home-task-error' : undefined}
                placeholder="Describe any task: research, shopping, career, education, software development, travel, or more..."
                className={`w-full resize-y rounded-lg border bg-[#F8FAF6] px-4 py-3.5 text-[15.5px] leading-[1.6] text-[#172B22] placeholder:text-[#7B9084] transition-colors focus:border-[#244D3A]/60 focus:bg-white focus:outline-none ${
                  promptError ? 'border-[#C28D8D]' : 'border-[#E6ECE3]'
                }`}
              />
              {promptError && (
                <p
                  id="home-task-error"
                  className="mt-2 flex items-center gap-1.5 text-[13px] text-[#7A3535]"
                  role="alert"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.85} />
                  <span>{promptError}</span>
                </p>
              )}
            </div>

            {/* Optional Starter Suggestions — fill input only, NEVER auto-submit */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[12.5px] text-[#687D72]">Suggestions:</span>
              {TASK_SUGGESTIONS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleSuggestionClick(item.starterPrompt)}
                  className="inline-flex h-8 items-center rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3 text-[13px] font-medium text-[#315E45] transition-colors hover:border-[#A9BDA6] hover:bg-[#E8EFE5] hover:text-[#172B22]"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Submit Row */}
            <div className="mt-6 flex flex-col gap-3 border-t border-[#EFF3ED] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-2 text-[13px] text-[#687D72]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#244D3A]" strokeWidth={1.65} />
                <span>Submitting does not contact agents. A Gemini request waits for your separate consent.</span>
              </p>

              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#244D3A] px-6 text-[14.5px] font-medium text-white transition-colors hover:bg-[#1B3B2C] whitespace-nowrap shrink-0"
              >
                <span>Submit Task</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.85} />
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Honest Empty Workspace State OR Recent Tasks */}
      {recentTasks.length === 0 ? (
        <section aria-label="Workspace ready">
          <div className="calm-card rounded-xl px-6 py-10 text-center sm:py-12">
            <p className="font-display text-[17px] font-semibold text-[#172B22]">
              Your workspace is ready. What would you like to accomplish today?
            </p>
            <p className="mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-[#687D72]">
              No tasks, connections, activity, or budgets have been created yet. Submit a task above whenever you&apos;re ready to start.
            </p>
          </div>
        </section>
      ) : (
        <section className="space-y-6" aria-labelledby="recent-tasks-heading">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="recent-tasks-heading"
                className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#172B22]"
              >
                Recent tasks
              </h2>
              <p className="mt-1.5 text-[14.5px] text-[#687D72]">
                Requests you have started in this workspace and their current status.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="group inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#244D3A] hover:text-[#315E45] whitespace-nowrap shrink-0"
            >
              Open My Tasks
              <ArrowRight
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                strokeWidth={1.75}
              />
            </button>
          </div>

          <div className="calm-card overflow-hidden rounded-xl">
            <ul className="divide-y divide-[#EFF3ED]">
              {recentTasks.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => onOpenTask(task.id)}
                    className="group flex w-full flex-col gap-2.5 px-6 py-5 text-left transition-colors hover:bg-[#FAFBF9] sm:flex-row sm:items-center sm:justify-between sm:gap-8"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-[15px] font-medium text-[#172B22] transition-colors group-hover:text-[#244D3A]">
                        {task.title}
                      </p>
                      <p className="mt-1 text-[13px] text-[#687D72]">
                        {task.smartCategory ?? task.category
                          ? `${task.smartCategory ?? task.category} · `
                          : ''}
                        {task.steps.map((s) => s.agentName).join(' · ')}
                        {task.deadline ? ` · Due ${formatShortDate(task.deadline)}` : ''}
                        {task.isDemo ? ' · Demo data' : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1">
                      <TaskStatusLabel status={task.status} />
                      <span className="text-[12px] text-[#687D72] tabular-nums whitespace-nowrap">
                        {task.createdAt}
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Quick Actions */}
      <section aria-label="Quick actions" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onNavigate('discover')}
          className="calm-card calm-card-interactive group flex items-start justify-between gap-4 rounded-xl p-6 text-left"
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F1F5EE] text-[#244D3A] border border-[#E2E9DE]">
              <Compass className="h-[18px] w-[18px]" strokeWidth={1.65} />
            </div>
            <div className="min-w-0">
              <p className="font-display text-[15.5px] font-semibold text-[#172B22]">
                Discover Agents
              </p>
              <p className="mt-1 text-[13.5px] text-[#687D72]">
                Browse {agents.length} illustrative demo agent profiles.
              </p>
            </div>
          </div>
          <ArrowRight
            className="mt-1 h-4 w-4 shrink-0 text-[#687D72] transition-transform group-hover:translate-x-0.5 group-hover:text-[#244D3A]"
            strokeWidth={1.75}
          />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="calm-card calm-card-interactive group flex items-start justify-between gap-4 rounded-xl p-6 text-left"
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F1F5EE] text-[#244D3A] border border-[#E2E9DE]">
              <ListChecks className="h-[18px] w-[18px]" strokeWidth={1.65} />
            </div>
            <div className="min-w-0">
              <p className="font-display text-[15.5px] font-semibold text-[#172B22]">
                My Tasks
              </p>
              <p className="mt-1 text-[13.5px] text-[#687D72]">
                {tasks.length === 0
                  ? 'No tasks started yet.'
                  : pendingCount > 0
                    ? `${pendingCount} waiting for approval.`
                    : `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} recorded.`}
              </p>
            </div>
          </div>
          <ArrowRight
            className="mt-1 h-4 w-4 shrink-0 text-[#687D72] transition-transform group-hover:translate-x-0.5 group-hover:text-[#244D3A]"
            strokeWidth={1.75}
          />
        </button>
      </section>

      {/* How it works */}
      <section className="space-y-5" aria-labelledby="how-it-works-heading">
        <h2
          id="how-it-works-heading"
          className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[#172B22]"
        >
          How it works
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5 items-stretch">
          {HOW_IT_WORKS_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="calm-card flex flex-col rounded-xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F1F5EE] text-[#244D3A] border border-[#E2E9DE]">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.65} />
                  </div>
                  <span className="text-[12px] font-medium text-[#687D72] tabular-nums">
                    Step {item.step}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-[15px] font-semibold text-[#172B22] leading-snug">
                  {item.title}
                </h3>
                <p className="mt-1 text-[13px] leading-[1.5] text-[#496054]">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Agents (clearly labelled illustrative profiles) */}
      <section className="space-y-5" aria-labelledby="featured-agents-heading">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2
              id="featured-agents-heading"
              className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[#172B22]"
            >
              Featured demo agents
            </h2>
            <p className="mt-1 text-[13.5px] text-[#687D72]">
              Illustrative sample profiles only — none are connected automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="group inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#244D3A] hover:text-[#315E45] whitespace-nowrap shrink-0"
          >
            View all agents
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              strokeWidth={1.75}
            />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3 items-stretch">
          {featuredAgents.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              onViewDetails={onSelectAgent}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
