import { AlertCircle } from 'lucide-react';
import type {
  DevelopmentTaskDetails,
  FinanceTaskDetails,
  OtherTaskDetails,
  ProductivityTaskDetails,
  ProjectPlanningTaskDetails,
  ResearchTaskDetails,
  SmartTaskCategory,
  SmartTaskDetails,
  WritingTaskDetails,
} from '../types/agentBridge';
import { CURRENCY_OPTIONS, type CurrencyCode } from '../utils/currencies';
import {
  PRODUCTIVITY_OUTPUT_OPTIONS,
  RESEARCH_DEPTH_OPTIONS,
  RESEARCH_SOURCE_OPTIONS,
  WRITING_LENGTH_OPTIONS,
  WRITING_TONE_OPTIONS,
  WRITING_TYPE_OPTIONS,
} from '../utils/smartTaskClassifier';

interface SmartTaskDetailsFormProps {
  category: Exclude<SmartTaskCategory, 'Travel'>;
  details: SmartTaskDetails;
  deadline: string;
  defaultCurrency: CurrencyCode;
  validationError?: string | null;
  onChange: (next: SmartTaskDetails) => void;
  onDeadlineChange: (value: string) => void;
  onClearError: () => void;
}

const INPUT_CLASS =
  'mt-1.5 h-10 w-full rounded-lg border border-[#E6ECE3] bg-[#F8FAF6] px-3.5 text-[14px] text-[#172B22] placeholder:text-[#7B9084] transition-colors focus:border-[#244D3A]/60 focus:bg-white focus:outline-none';

const TEXTAREA_CLASS =
  'mt-1.5 w-full resize-y rounded-lg border border-[#E6ECE3] bg-[#F8FAF6] px-3.5 py-2.5 text-[14px] leading-relaxed text-[#172B22] placeholder:text-[#7B9084] transition-colors focus:border-[#244D3A]/60 focus:bg-white focus:outline-none';

export function SmartTaskDetailsForm({
  category,
  details,
  deadline,
  defaultCurrency,
  validationError,
  onChange,
  onDeadlineChange,
  onClearError,
}: SmartTaskDetailsFormProps) {
  const updateResearch = (patch: Partial<ResearchTaskDetails>) => {
    onClearError();
    onChange({
      ...details,
      category: 'Research',
      research: {
        topic: details.research?.topic ?? '',
        depth: details.research?.depth ?? RESEARCH_DEPTH_OPTIONS[1],
        preferredSources: details.research?.preferredSources ?? RESEARCH_SOURCE_OPTIONS[0],
        ...patch,
      },
    });
  };

  const updateWriting = (patch: Partial<WritingTaskDetails>) => {
    onClearError();
    onChange({
      ...details,
      category: 'Writing',
      writing: {
        contentType: details.writing?.contentType ?? WRITING_TYPE_OPTIONS[0],
        topic: details.writing?.topic ?? '',
        tone: details.writing?.tone ?? WRITING_TONE_OPTIONS[0],
        length: details.writing?.length ?? WRITING_LENGTH_OPTIONS[1],
        ...patch,
      },
    });
  };

  const updateDevelopment = (patch: Partial<DevelopmentTaskDetails>) => {
    onClearError();
    onChange({
      ...details,
      category: 'Development',
      development: {
        projectDescription: details.development?.projectDescription ?? '',
        techPreferences: details.development?.techPreferences ?? '',
        requirements: details.development?.requirements ?? '',
        ...patch,
      },
    });
  };

  const updateFinance = (patch: Partial<FinanceTaskDetails>) => {
    onClearError();
    onChange({
      ...details,
      category: 'Finance',
      finance: {
        goal: details.finance?.goal ?? '',
        budget: details.finance?.budget ?? '',
        currency: details.finance?.currency ?? defaultCurrency,
        ...patch,
      },
    });
  };

  const updatePlanning = (patch: Partial<ProjectPlanningTaskDetails>) => {
    onClearError();
    onChange({
      ...details,
      category: 'Project Planning',
      projectPlanning: {
        goal: details.projectPlanning?.goal ?? '',
        milestones: details.projectPlanning?.milestones ?? '',
        teamSize: details.projectPlanning?.teamSize ?? '',
        ...patch,
      },
    });
  };

  const updateProductivity = (patch: Partial<ProductivityTaskDetails>) => {
    onClearError();
    onChange({
      ...details,
      category: 'Productivity',
      productivity: {
        focusArea: details.productivity?.focusArea ?? '',
        outputFormat: details.productivity?.outputFormat ?? PRODUCTIVITY_OUTPUT_OPTIONS[0],
        ...patch,
      },
    });
  };

  const updateOther = (patch: Partial<OtherTaskDetails>) => {
    onClearError();
    onChange({
      ...details,
      category: 'Other',
      other: {
        extraContext: details.other?.extraContext ?? '',
        ...patch,
      },
    });
  };

  return (
    <div className="space-y-4">
      {(category === 'Research' ||
        category === 'General Research' ||
        category === 'Business Research') && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="smart-research-topic" className="text-[13px] font-medium text-[#2F453B]">
              Research topic <span className="text-[#7A3535]">*</span>
            </label>
            <input
              id="smart-research-topic"
              type="text"
              value={details.research?.topic ?? ''}
              onChange={(e) => updateResearch({ topic: e.target.value })}
              placeholder="e.g. Electric vehicle charging trends in India"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="smart-research-depth" className="text-[13px] font-medium text-[#2F453B]">
              Research depth
            </label>
            <select
              id="smart-research-depth"
              value={details.research?.depth ?? RESEARCH_DEPTH_OPTIONS[1]}
              onChange={(e) => updateResearch({ depth: e.target.value })}
              className={INPUT_CLASS}
            >
              {RESEARCH_DEPTH_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="smart-research-sources" className="text-[13px] font-medium text-[#2F453B]">
              Preferred sources
            </label>
            <select
              id="smart-research-sources"
              value={details.research?.preferredSources ?? RESEARCH_SOURCE_OPTIONS[0]}
              onChange={(e) => updateResearch({ preferredSources: e.target.value })}
              className={INPUT_CLASS}
            >
              {RESEARCH_SOURCE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {category === 'Writing' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="smart-writing-type" className="text-[13px] font-medium text-[#2F453B]">
              Content type
            </label>
            <select
              id="smart-writing-type"
              value={details.writing?.contentType ?? WRITING_TYPE_OPTIONS[0]}
              onChange={(e) => updateWriting({ contentType: e.target.value })}
              className={INPUT_CLASS}
            >
              {WRITING_TYPE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="smart-writing-tone" className="text-[13px] font-medium text-[#2F453B]">
              Tone
            </label>
            <select
              id="smart-writing-tone"
              value={details.writing?.tone ?? WRITING_TONE_OPTIONS[0]}
              onChange={(e) => updateWriting({ tone: e.target.value })}
              className={INPUT_CLASS}
            >
              {WRITING_TONE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="smart-writing-topic" className="text-[13px] font-medium text-[#2F453B]">
              Topic <span className="text-[#7A3535]">*</span>
            </label>
            <input
              id="smart-writing-topic"
              type="text"
              value={details.writing?.topic ?? ''}
              onChange={(e) => updateWriting({ topic: e.target.value })}
              placeholder="e.g. Quarterly team progress update"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="smart-writing-length" className="text-[13px] font-medium text-[#2F453B]">
              Length
            </label>
            <select
              id="smart-writing-length"
              value={details.writing?.length ?? WRITING_LENGTH_OPTIONS[1]}
              onChange={(e) => updateWriting({ length: e.target.value })}
              className={INPUT_CLASS}
            >
              {WRITING_LENGTH_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="smart-deadline-writing" className="text-[13px] font-medium text-[#2F453B]">
              Deadline <span className="font-normal text-[#687D72]">(optional)</span>
            </label>
            <input
              id="smart-deadline-writing"
              type="date"
              value={deadline}
              onChange={(e) => onDeadlineChange(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
        </div>
      )}

      {(category === 'Development' || category === 'Software Development') && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="smart-dev-desc" className="text-[13px] font-medium text-[#2F453B]">
              Project description <span className="text-[#7A3535]">*</span>
            </label>
            <textarea
              id="smart-dev-desc"
              rows={2}
              value={details.development?.projectDescription ?? ''}
              onChange={(e) => updateDevelopment({ projectDescription: e.target.value })}
              placeholder="Briefly describe what you want to build"
              className={TEXTAREA_CLASS}
            />
          </div>
          <div>
            <label htmlFor="smart-dev-tech" className="text-[13px] font-medium text-[#2F453B]">
              Technology preferences <span className="font-normal text-[#687D72]">(optional)</span>
            </label>
            <input
              id="smart-dev-tech"
              type="text"
              value={details.development?.techPreferences ?? ''}
              onChange={(e) => updateDevelopment({ techPreferences: e.target.value })}
              placeholder="e.g. React, TypeScript, Node.js"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="smart-deadline-dev" className="text-[13px] font-medium text-[#2F453B]">
              Target date <span className="font-normal text-[#687D72]">(optional)</span>
            </label>
            <input
              id="smart-deadline-dev"
              type="date"
              value={deadline}
              onChange={(e) => onDeadlineChange(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="smart-dev-reqs" className="text-[13px] font-medium text-[#2F453B]">
              Key requirements <span className="font-normal text-[#687D72]">(optional)</span>
            </label>
            <textarea
              id="smart-dev-reqs"
              rows={2}
              value={details.development?.requirements ?? ''}
              onChange={(e) => updateDevelopment({ requirements: e.target.value })}
              placeholder="e.g. User login, mobile-friendly design, CSV export"
              className={TEXTAREA_CLASS}
            />
          </div>
        </div>
      )}

      {category === 'Finance' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <label htmlFor="smart-finance-goal" className="text-[13px] font-medium text-[#2F453B]">
              Financial goal <span className="text-[#7A3535]">*</span>
            </label>
            <input
              id="smart-finance-goal"
              type="text"
              value={details.finance?.goal ?? ''}
              onChange={(e) => updateFinance({ goal: e.target.value })}
              placeholder="e.g. Plan a monthly household budget or launch cost estimate"
              className={INPUT_CLASS}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="smart-finance-budget" className="text-[13px] font-medium text-[#2F453B]">
              Budget amount ({details.finance?.currency ?? defaultCurrency}){' '}
              <span className="font-normal text-[#687D72]">(optional)</span>
            </label>
            <input
              id="smart-finance-budget"
              type="number"
              min={1}
              step="10"
              value={details.finance?.budget ?? ''}
              onChange={(e) => updateFinance({ budget: e.target.value })}
              placeholder="e.g. 50000"
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="smart-finance-currency" className="text-[13px] font-medium text-[#2F453B]">
              Currency
            </label>
            <select
              id="smart-finance-currency"
              value={details.finance?.currency ?? defaultCurrency}
              onChange={(e) => updateFinance({ currency: e.target.value as CurrencyCode })}
              className={INPUT_CLASS}
            >
              {CURRENCY_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.code} ({opt.symbol})
                </option>
              ))}
            </select>
          </div>
          <p className="sm:col-span-3 text-[12px] text-[#687D72]">
            Planning numbers stay in your chosen currency. Live exchange rates are not applied.
          </p>
        </div>
      )}

      {category === 'Project Planning' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="smart-plan-goal" className="text-[13px] font-medium text-[#2F453B]">
              Project or business goal <span className="text-[#7A3535]">*</span>
            </label>
            <input
              id="smart-plan-goal"
              type="text"
              value={details.projectPlanning?.goal ?? ''}
              onChange={(e) => updatePlanning({ goal: e.target.value })}
              placeholder="e.g. Launch a small coffee subscription service"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="smart-plan-team" className="text-[13px] font-medium text-[#2F453B]">
              Team size <span className="font-normal text-[#687D72]">(optional)</span>
            </label>
            <input
              id="smart-plan-team"
              type="text"
              value={details.projectPlanning?.teamSize ?? ''}
              onChange={(e) => updatePlanning({ teamSize: e.target.value })}
              placeholder="e.g. Solo founder, 3 people"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="smart-deadline-plan" className="text-[13px] font-medium text-[#2F453B]">
              Target deadline <span className="font-normal text-[#687D72]">(optional)</span>
            </label>
            <input
              id="smart-deadline-plan"
              type="date"
              value={deadline}
              onChange={(e) => onDeadlineChange(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="smart-plan-milestones" className="text-[13px] font-medium text-[#2F453B]">
              Key milestones <span className="font-normal text-[#687D72]">(optional)</span>
            </label>
            <input
              id="smart-plan-milestones"
              type="text"
              value={details.projectPlanning?.milestones ?? ''}
              onChange={(e) => updatePlanning({ milestones: e.target.value })}
              placeholder="e.g. Market research, prototype, beta launch"
              className={INPUT_CLASS}
            />
          </div>
        </div>
      )}

      {category === 'Productivity' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="smart-prod-focus" className="text-[13px] font-medium text-[#2F453B]">
              What would you like to organize?
            </label>
            <input
              id="smart-prod-focus"
              type="text"
              value={details.productivity?.focusArea ?? ''}
              onChange={(e) => updateProductivity({ focusArea: e.target.value })}
              placeholder="e.g. Weekly study schedule or project follow-ups"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="smart-prod-format" className="text-[13px] font-medium text-[#2F453B]">
              Preferred output
            </label>
            <select
              id="smart-prod-format"
              value={details.productivity?.outputFormat ?? PRODUCTIVITY_OUTPUT_OPTIONS[0]}
              onChange={(e) => updateProductivity({ outputFormat: e.target.value })}
              className={INPUT_CLASS}
            >
              {PRODUCTIVITY_OUTPUT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="smart-deadline-prod" className="text-[13px] font-medium text-[#2F453B]">
              Target date <span className="font-normal text-[#687D72]">(optional)</span>
            </label>
            <input
              id="smart-deadline-prod"
              type="date"
              value={deadline}
              onChange={(e) => onDeadlineChange(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
        </div>
      )}

      {category !== 'Research' &&
        category !== 'General Research' &&
        category !== 'Business Research' &&
        category !== 'Writing' &&
        category !== 'Development' &&
        category !== 'Software Development' &&
        category !== 'Finance' &&
        category !== 'Project Planning' &&
        category !== 'Productivity' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="smart-other-context" className="text-[13px] font-medium text-[#2F453B]">
              Extra context <span className="font-normal text-[#687D72]">(optional)</span>
            </label>
            <textarea
              id="smart-other-context"
              rows={2}
              value={details.other?.extraContext ?? ''}
              onChange={(e) => updateOther({ extraContext: e.target.value })}
              placeholder="Share any useful details or constraints"
              className={TEXTAREA_CLASS}
            />
          </div>
          <div>
            <label htmlFor="smart-deadline-other" className="text-[13px] font-medium text-[#2F453B]">
              Deadline <span className="font-normal text-[#687D72]">(optional)</span>
            </label>
            <input
              id="smart-deadline-other"
              type="date"
              value={deadline}
              onChange={(e) => onDeadlineChange(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
        </div>
      )}

      {validationError && (
        <p className="flex items-center gap-1.5 text-[13px] text-[#7A3535]" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.85} />
          <span>{validationError}</span>
        </p>
      )}
    </div>
  );
}
