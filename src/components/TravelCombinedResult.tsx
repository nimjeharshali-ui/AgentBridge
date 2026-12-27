import {
  AlertCircle,
  BedDouble,
  Check,
  CheckCircle2,
  Copy,
  Download,
  PencilLine,
  Plane,
  Plus,
  TrainFront,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Agent, UserTask } from '../types/agentBridge';
import { formatCurrency } from '../utils/currencies';
import {
  buildTripPlainTextSummary,
  buildTripPlanFromTask,
  exportTripPlanToPdf,
} from '../utils/tripPlanBuilder';
import { TripInteractiveMap } from './TripInteractiveMap';

interface TravelCombinedResultProps {
  task: UserTask;
  agents: Agent[];
  onSelectAgent: (agent: Agent) => void;
  onEditPreferences: (task: UserTask) => void;
  onStartNewTask: () => void;
}

const AGENT_ICON_MAP: Record<string, typeof Plane> = {
  'travel-agent': Plane,
  'hotel-agent': BedDouble,
  'transport-agent': TrainFront,
  'budget-agent': Wallet,
};

export function TravelCombinedResult({
  task,
  agents,
  onSelectAgent,
  onEditPreferences,
  onStartNewTask,
}: TravelCombinedResultProps) {
  const plan = useMemo(() => buildTripPlanFromTask(task), [task]);
  const [selectedDay, setSelectedDay] = useState<number | 'all'>('all');
  const [copied, setCopied] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  const visibleDays =
    selectedDay === 'all'
      ? plan.days
      : plan.days.filter((d) => d.dayNumber === selectedDay);

  const handleCopySummary = async () => {
    const text = buildTripPlainTextSummary(plan);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2400);
  };

  const handleDownloadPdf = () => {
    try {
      exportTripPlanToPdf(plan);
      setPdfNotice('Itinerary PDF downloaded.');
      window.setTimeout(() => setPdfNotice(null), 2800);
    } catch {
      setPdfNotice('Could not generate the PDF in this browser.');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. TRIP OVERVIEW */}
      <section
        aria-labelledby="trip-overview-heading"
        className="calm-card rounded-xl border-[#C8D8C4] overflow-hidden"
      >
        <div className="bg-[#244D3A] px-6 py-6 sm:px-7 text-white">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#DDE8DC]">
            <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.85} />
            <span>Combined result ready</span>
            <span aria-hidden="true">·</span>
            <span>Demo data &amp; estimated prices</span>
          </div>
          <h2
            id="trip-overview-heading"
            className="mt-2 font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] leading-tight text-white"
          >
            Trip to {plan.destination}
          </h2>
          <p className="mt-2 max-w-2xl text-[14.5px] leading-[1.6] text-[#E4EEE2]">
            {plan.shortSummary}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-5 bg-white px-6 py-5 sm:grid-cols-4 sm:px-7">
          <div>
            <p className="text-[12px] font-medium text-[#687D72]">Destination</p>
            <p className="mt-1 font-display text-[15.5px] font-semibold text-[#172B22]">
              {plan.startingCity
                ? `${plan.startingCity} → ${plan.destination}`
                : plan.destination}
            </p>
          </div>
          <div>
            <p className="text-[12px] font-medium text-[#687D72]">Travel dates</p>
            <p className="mt-1 text-[14.5px] font-medium text-[#172B22] tabular-nums">
              {plan.dateRangeLabel}
            </p>
          </div>
          <div>
            <p className="text-[12px] font-medium text-[#687D72]">Travellers</p>
            <p className="mt-1 text-[14.5px] font-medium text-[#172B22] tabular-nums">
              {plan.travellers}{' '}
              {plan.travellers === 1 ? 'traveller' : 'travellers'}
            </p>
          </div>
          <div>
            <p className="text-[12px] font-medium text-[#687D72]">
              Estimated budget
            </p>
            <p className="mt-1 font-display text-[16px] font-semibold text-[#244D3A] tabular-nums">
              {formatCurrency(plan.budget.estimatedTotal, plan.budget.currency)}
            </p>
            <p className="text-[12px] text-[#687D72] tabular-nums">
              {formatCurrency(plan.budget.estimatedPerPerson, plan.budget.currency)} / person
            </p>
          </div>
        </div>

        <div className="border-t border-[#EFF3ED] bg-[#FAFBF9] px-6 py-3 sm:px-7 text-[12.5px] text-[#687D72]">
          <strong className="font-medium text-[#172B22]">Estimated prices ({plan.budget.currency}) · 0 verified prices:</strong>{' '}
          Live exchange rates, transport prices, hotel availability, and real navigation data have not been checked or confirmed.
        </div>
      </section>

      {/* 2. DAY-BY-DAY ITINERARY */}
      <section
        aria-labelledby="itinerary-heading"
        className="calm-card rounded-xl p-6 sm:p-7 space-y-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3
              id="itinerary-heading"
              className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[#172B22]"
            >
              Day-by-day itinerary
            </h3>
            <p className="mt-1 text-[13.5px] text-[#687D72]">
              Sample morning, afternoon, and evening schedule with suggested stops.
            </p>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Filter itinerary days"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedDay === 'all'}
              onClick={() => setSelectedDay('all')}
              className={`h-8 rounded-lg border px-3 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                selectedDay === 'all'
                  ? 'border-[#244D3A] bg-[#244D3A] text-white'
                  : 'border-[#DCE5D8] bg-white text-[#496054] hover:border-[#A9BDA6]'
              }`}
            >
              All days
            </button>
            {plan.days.map((day) => (
              <button
                key={day.dayNumber}
                type="button"
                role="tab"
                aria-selected={selectedDay === day.dayNumber}
                onClick={() => setSelectedDay(day.dayNumber)}
                className={`h-8 rounded-lg border px-2.5 text-[12.5px] font-medium tabular-nums transition-colors whitespace-nowrap ${
                  selectedDay === day.dayNumber
                    ? 'border-[#244D3A] bg-[#244D3A] text-white'
                    : 'border-[#DCE5D8] bg-white text-[#496054] hover:border-[#A9BDA6]'
                }`}
              >
                Day {day.dayNumber}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#E7EDE4] border-t border-[#E7EDE4]">
          {visibleDays.map((day) => (
            <article key={day.dayNumber} className="py-6 first:pt-5 last:pb-1 space-y-4">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <h4 className="font-display text-[17px] font-semibold text-[#172B22]">
                  Day {day.dayNumber} — {day.title}
                </h4>
                <span className="text-[12.5px] font-medium text-[#687D72] tabular-nums whitespace-nowrap">
                  {day.dateLabel}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-[13.5px] leading-[1.6]">
                <div>
                  <p className="text-[12px] font-medium text-[#244D3A]">Morning</p>
                  <p className="mt-1 text-[#2F453B]">{day.morning}</p>
                </div>
                <div>
                  <p className="text-[12px] font-medium text-[#244D3A]">Afternoon</p>
                  <p className="mt-1 text-[#2F453B]">{day.afternoon}</p>
                </div>
                <div>
                  <p className="text-[12px] font-medium text-[#244D3A]">Evening</p>
                  <p className="mt-1 text-[#2F453B]">{day.evening}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-[#EFF3ED] pt-3.5 text-[13px] sm:grid-cols-3">
                <div>
                  <span className="text-[#687D72]">Sightseeing: </span>
                  <span className="text-[#172B22]">
                    {day.sightseeing.join(' · ')}
                  </span>
                </div>
                <div>
                  <span className="text-[#687D72]">Travel: </span>
                  <span className="text-[#172B22]">
                    {day.travelBetween.replace(/^Sample local travel:\s*/i, '')}
                  </span>
                </div>
                <div>
                  <span className="text-[#687D72]">Stay: </span>
                  <span className="text-[#172B22]">{day.accommodation}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. INTERACTIVE MAP */}
      <section
        aria-labelledby="trip-map-heading"
        className="calm-card rounded-xl p-6 sm:p-7 space-y-5"
      >
        <div>
          <h3
            id="trip-map-heading"
            className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[#172B22]"
          >
            Interactive destination map
          </h3>
          <p className="mt-1 text-[13.5px] text-[#687D72]">
            Explore sample stays, sightseeing markers, and suggested route connections. Ready for Google Maps, Mapbox, or OpenStreetMap integration.
          </p>
        </div>

        <TripInteractiveMap
          destination={plan.destination}
          markers={plan.markers}
          routes={plan.routes}
          dayCount={plan.durationDays}
          provider="sample"
        />
      </section>

      {/* 4. BUDGET BREAKDOWN */}
      <section
        aria-labelledby="budget-breakdown-heading"
        className="calm-card rounded-xl p-6 sm:p-7 space-y-6"
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <h3
              id="budget-breakdown-heading"
              className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[#172B22]"
            >
              Budget breakdown
            </h3>
            <p className="mt-1 text-[13.5px] text-[#687D72]">
              {plan.budget.tierLabel} · Estimated {plan.budget.currency} costs across {plan.travellers}{' '}
              {plan.travellers === 1 ? 'traveller' : 'travellers'}.
            </p>
          </div>
          <span className="text-[12.5px] text-[#687D72]">
            Demo estimates only · no live FX rates
          </span>
        </div>

        {/* Summary metric cards: User budget, Estimated spending, Remaining / Over */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#E3EAE0] bg-[#FAFBF9] p-4">
            <p className="text-[12px] font-medium text-[#687D72]">User&apos;s budget</p>
            <p className="mt-1 font-display text-[22px] font-semibold text-[#172B22] tabular-nums">
              {formatCurrency(plan.budget.userBudgetTotal, plan.budget.currency)}
            </p>
            <p className="mt-0.5 text-[12.5px] text-[#687D72] tabular-nums">
              {formatCurrency(plan.budget.userBudgetPerPerson, plan.budget.currency)} / person
            </p>
          </div>

          <div className="rounded-xl border border-[#E3EAE0] bg-[#FAFBF9] p-4">
            <p className="text-[12px] font-medium text-[#687D72]">Estimated spending</p>
            <p className="mt-1 font-display text-[22px] font-semibold text-[#244D3A] tabular-nums">
              {formatCurrency(plan.budget.estimatedTotal, plan.budget.currency)}
            </p>
            <p className="mt-0.5 text-[12.5px] text-[#687D72] tabular-nums">
              {formatCurrency(plan.budget.estimatedPerPerson, plan.budget.currency)} / person
            </p>
          </div>

          <div
            className={`rounded-xl border p-4 ${
              plan.budget.isOverBudget
                ? 'border-[#D8BDBD] bg-[#FBF6F6]'
                : 'border-[#CBD8C7] bg-[#EDF3EB]'
            }`}
          >
            <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#687D72]">
              {plan.budget.isOverBudget && (
                <AlertCircle className="h-3.5 w-3.5 text-[#7A3535]" strokeWidth={1.85} />
              )}
              <span>
                {plan.budget.isOverBudget ? 'Over budget by' : 'Remaining budget'}
              </span>
            </p>
            <p
              className={`mt-1 font-display text-[22px] font-semibold tabular-nums ${
                plan.budget.isOverBudget ? 'text-[#7A3535]' : 'text-[#244D3A]'
              }`}
            >
              {formatCurrency(Math.abs(plan.budget.remainingOrOver), plan.budget.currency)}
            </p>
            <p className="mt-0.5 text-[12.5px] text-[#687D72] tabular-nums">
              {formatCurrency(
                Math.round(Math.abs(plan.budget.remainingOrOver) / plan.travellers),
                plan.budget.currency
              )}{' '}
              / person
            </p>
          </div>
        </div>

        {/* Visual horizontal stacked bar chart */}
        <div className="space-y-2.5">
          <div
            className="flex h-5 w-full overflow-hidden rounded-lg bg-[#EFF3ED]"
            role="img"
            aria-label="Visual distribution of estimated trip budget across six categories"
          >
            {plan.budget.categories.map((cat) => (
              <div
                key={cat.id}
                style={{ width: `${cat.sharePct}%`, backgroundColor: cat.color }}
                title={`${cat.label}: ${formatCurrency(cat.totalUsd, plan.budget.currency)} (${cat.sharePct}%)`}
                className="h-full transition-opacity hover:opacity-85 border-r border-white/60 last:border-r-0"
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-[#496054]">
            {plan.budget.categories.map((cat) => (
              <span key={cat.id} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: cat.color }}
                  aria-hidden="true"
                />
                <span>{cat.label}</span>
                <span className="text-[#687D72] tabular-nums">({cat.sharePct}%)</span>
              </span>
            ))}
          </div>
        </div>

        {/* Readable category table */}
        <div className="overflow-x-auto border-t border-[#E7EDE4]">
          <table className="w-full min-w-[460px] text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-[#E7EDE4] text-[12px] font-medium text-[#687D72]">
                <th className="py-3 pr-4">Category</th>
                <th className="py-3 pr-4">Estimate note</th>
                <th className="py-3 pr-4 text-right">Per person</th>
                <th className="py-3 text-right">Total cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFF3ED]">
              {plan.budget.categories.map((cat) => (
                <tr key={cat.id}>
                  <td className="py-3.5 pr-4 font-medium text-[#172B22]">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                      {cat.label}
                    </span>
                  </td>
                  <td className="py-3.5 pr-4 text-[#687D72]">{cat.note}</td>
                  <td className="py-3.5 pr-4 text-right text-[#496054] tabular-nums">
                    {formatCurrency(cat.perPersonUsd, plan.budget.currency)}
                  </td>
                  <td className="py-3.5 text-right font-medium text-[#172B22] tabular-nums">
                    {formatCurrency(cat.totalUsd, plan.budget.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-[#CFDACA] font-semibold text-[#172B22]">
                <td className="pt-4 pr-4" colSpan={2}>
                  Total estimated cost (Demo estimate)
                </td>
                <td className="pt-4 pr-4 text-right tabular-nums">
                  {formatCurrency(plan.budget.estimatedPerPerson, plan.budget.currency)}
                </td>
                <td className="pt-4 text-right text-[#244D3A] tabular-nums">
                  {formatCurrency(plan.budget.estimatedTotal, plan.budget.currency)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* 5. AGENT CONTRIBUTIONS */}
      <section
        aria-labelledby="agent-contributions-heading"
        className="calm-card rounded-xl p-6 sm:p-7 space-y-5"
      >
        <div>
          <h3
            id="agent-contributions-heading"
            className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[#172B22]"
          >
            Agent contributions
          </h3>
          <p className="mt-1 text-[13.5px] text-[#687D72]">
            What each independent demo agent contributed to this combined trip plan.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {plan.agentContributions.map((contrib) => {
            const Icon = AGENT_ICON_MAP[contrib.agentId] ?? Plane;
            const matchingAgent = agents.find((a) => a.id === contrib.agentId);
            return (
              <div
                key={contrib.agentId}
                className="flex flex-col rounded-xl border border-[#E3EAE0] bg-[#FAFBF9] p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE5D8] bg-[#E8EFE5] text-[#244D3A]">
                      <Icon className="h-4 w-4" strokeWidth={1.7} />
                    </span>
                    <div>
                      <button
                        type="button"
                        onClick={() => matchingAgent && onSelectAgent(matchingAgent)}
                        className="font-display text-[15px] font-semibold text-[#172B22] hover:text-[#244D3A] hover:underline text-left"
                      >
                        {contrib.agentName}
                      </button>
                      <p className="text-[12px] text-[#687D72]">
                        {contrib.role} · {contrib.included ? 'Demo output' : 'Not included'}
                      </p>
                    </div>
                  </div>
                </div>

                {contrib.included ? (
                  <>
                    <p className="mt-3 text-[13.5px] font-medium leading-[1.55] text-[#172B22]">
                      {contrib.summary}
                    </p>
                    <p className="mt-1.5 text-[13px] leading-[1.55] text-[#496054]">
                      {contrib.detail}
                    </p>
                  </>
                ) : (
                  <p className="mt-3 text-[13px] leading-[1.55] text-[#687D72]">
                    You chose not to include this agent for this task. Edit trip preferences or start a new task to add it.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. FINAL ACTIONS */}
      <section
        aria-label="Final trip actions"
        className="calm-card rounded-xl p-6 sm:p-7"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="font-display text-[16px] font-semibold text-[#172B22]">
              Next steps
            </h3>
            <p className="mt-0.5 text-[13px] text-[#687D72]">
              {pdfNotice ??
                'Save or share this demo itinerary, adjust preferences, or plan something new.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#244D3A] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#1B3B2C] whitespace-nowrap"
            >
              <Download className="h-4 w-4" strokeWidth={1.8} />
              <span>Download itinerary as PDF</span>
            </button>

            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#CBD6C7] bg-white px-4 text-[13.5px] font-medium text-[#172B22] transition-colors hover:border-[#A9BDA6] hover:bg-[#F4F7F1] whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[#244D3A]" strokeWidth={2.1} />
                  <span>Copied summary</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" strokeWidth={1.75} />
                  <span>Copy trip summary</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onEditPreferences(task)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCE5D8] bg-white px-4 text-[13.5px] font-medium text-[#2F453B] transition-colors hover:bg-[#F4F7F1] whitespace-nowrap"
            >
              <PencilLine className="h-4 w-4" strokeWidth={1.75} />
              <span>Edit trip preferences</span>
            </button>

            <button
              type="button"
              onClick={onStartNewTask}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-3.5 text-[13.5px] font-medium text-[#244D3A] transition-colors hover:bg-[#E8EFE5] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" strokeWidth={1.9} />
              <span>Start a new task</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
