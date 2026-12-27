import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import type { TravelTaskDetails } from '../types/agentBridge';
import { formatCurrency } from '../utils/currencies';
import { formatShortDate, getTripDuration } from '../utils/travelDetect';

interface TripRequestSummaryProps {
  prompt: string;
  deadline: string;
  travelDetails: TravelTaskDetails;
  onEdit: () => void;
  onConfirm: () => void;
}

const TIER_LABELS: Record<TravelTaskDetails['budgetTier'], string> = {
  economy: 'Economy (demo estimate)',
  standard: 'Standard (demo estimate)',
  premium: 'Premium (demo estimate)',
  custom: 'Custom budget',
};

export function TripRequestSummary({
  prompt,
  deadline,
  travelDetails,
  onEdit,
  onConfirm,
}: TripRequestSummaryProps) {
  const duration = getTripDuration(travelDetails.departureDate, travelDetails.returnDate);
  const route = travelDetails.startingCity.trim()
    ? `${travelDetails.startingCity.trim()} → ${travelDetails.destination.trim()}`
    : travelDetails.destination.trim();

  const dateLine =
    travelDetails.departureDate || travelDetails.returnDate
      ? `${formatShortDate(travelDetails.departureDate)} – ${formatShortDate(travelDetails.returnDate)}${
          duration
            ? ` (${duration.days} ${duration.days === 1 ? 'day' : 'days'}${
                duration.nights > 0 ? `, ${duration.nights} ${duration.nights === 1 ? 'night' : 'nights'}` : ''
              })`
            : ''
        }`
      : 'Flexible dates';

  const suggestedAgents = ['Travel Agent', 'Hotel Agent', 'Transport Agent'];
  if (travelDetails.totalBudget || travelDetails.budgetPerPerson) {
    suggestedAgents.push('Budget Agent');
  }

  return (
    <div className="ab-hero-enter calm-card rounded-xl p-6 sm:p-7 space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between border-b border-[#EFF3ED] pb-4">
        <div>
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[#172B22]">
            Trip request summary
          </h2>
          <p className="mt-1 text-[13.5px] text-[#687D72]">
            Review these details before AgentBridge suggests agents. Live prices and availability have not been checked.
          </p>
        </div>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCE5D8] bg-white px-3.5 text-[13px] font-medium text-[#244D3A] transition-colors hover:bg-[#F4F7F1] whitespace-nowrap shrink-0 self-start"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.85} />
          <span>Edit details</span>
        </button>
      </div>

      {/* Original prompt */}
      <div>
        <p className="text-[12px] font-medium text-[#687D72]">Task description</p>
        <p className="mt-1 text-[15px] leading-[1.6] text-[#172B22]">{prompt}</p>
      </div>

      {/* Structured summary grid */}
      <dl className="grid grid-cols-1 gap-x-8 gap-y-5 border-t border-[#EFF3ED] pt-5 sm:grid-cols-2 lg:grid-cols-3 text-[14px]">
        <div>
          <dt className="text-[12px] font-medium text-[#687D72]">Route</dt>
          <dd className="mt-1 font-medium text-[#172B22]">{route}</dd>
        </div>

        <div>
          <dt className="text-[12px] font-medium text-[#687D72]">Travel dates</dt>
          <dd className="mt-1 text-[#172B22] tabular-nums">{dateLine}</dd>
        </div>

        <div>
          <dt className="text-[12px] font-medium text-[#687D72]">Travellers</dt>
          <dd className="mt-1 text-[#172B22] tabular-nums">
            {travelDetails.travellers}{' '}
            {travelDetails.travellers === 1 ? 'traveller' : 'travellers'}
          </dd>
        </div>

        <div>
          <dt className="text-[12px] font-medium text-[#687D72]">Budget preference</dt>
          <dd className="mt-1 text-[#172B22]">{TIER_LABELS[travelDetails.budgetTier]}</dd>
        </div>

        <div>
          <dt className="text-[12px] font-medium text-[#687D72]">
            Total budget ({travelDetails.currency}){travelDetails.isEstimatedBudget ? ' · demo' : ''}
          </dt>
          <dd className="mt-1 font-medium text-[#172B22] tabular-nums">
            {formatCurrency(travelDetails.totalBudget, travelDetails.currency)}
          </dd>
        </div>

        <div>
          <dt className="text-[12px] font-medium text-[#687D72]">
            Budget per person ({travelDetails.currency}){travelDetails.isEstimatedBudget ? ' · demo' : ''}
          </dt>
          <dd className="mt-1 text-[#172B22] tabular-nums">
            {formatCurrency(travelDetails.budgetPerPerson, travelDetails.currency)}
          </dd>
        </div>

        <div>
          <dt className="text-[12px] font-medium text-[#687D72]">Preferred transport</dt>
          <dd className="mt-1 text-[#172B22]">{travelDetails.preferredTransport}</dd>
        </div>

        <div>
          <dt className="text-[12px] font-medium text-[#687D72]">Accommodation</dt>
          <dd className="mt-1 text-[#172B22]">{travelDetails.accommodationPreference}</dd>
        </div>

        {deadline && (
          <div>
            <dt className="text-[12px] font-medium text-[#687D72]">Decision deadline</dt>
            <dd className="mt-1 text-[#172B22] tabular-nums">{formatShortDate(deadline)}</dd>
          </div>
        )}

        <div className="sm:col-span-2 lg:col-span-3">
          <dt className="text-[12px] font-medium text-[#687D72]">Travel interests</dt>
          <dd className="mt-1 text-[#172B22]">
            {travelDetails.interests.length > 0
              ? travelDetails.interests.join(' · ')
              : 'No specific interests selected'}
          </dd>
        </div>
      </dl>

      {/* Next step note & actions */}
      <div className="flex flex-col gap-4 border-t border-[#EFF3ED] pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="flex items-center gap-2 text-[13px] font-medium text-[#172B22]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#244D3A]" strokeWidth={1.75} />
            <span>Next: review agent requests ({suggestedAgents.join(', ')})</span>
          </p>
          <p className="pl-6 text-[12.5px] text-[#687D72]">
            Nothing connects or books until you approve access in Trust Center.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#244D3A] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#1B3B2C] whitespace-nowrap"
          >
            <span>Continue to Find Agents</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.85} />
          </button>
        </div>
      </div>
    </div>
  );
}
