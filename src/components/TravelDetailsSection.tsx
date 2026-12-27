import { AlertCircle, Check, Info } from 'lucide-react';
import type { BudgetTier, TravelTaskDetails } from '../types/agentBridge';
import {
  CURRENCY_OPTIONS,
  DEFAULT_CURRENCY,
  formatCurrency,
  type CurrencyCode,
} from '../utils/currencies';
import {
  ACCOMMODATION_OPTIONS,
  DEMO_BUDGET_TIERS,
  TRANSPORT_OPTIONS,
  TRAVEL_INTEREST_OPTIONS,
  estimateBudgetForTier,
  getTripDuration,
} from '../utils/travelDetect';

export interface TravelValidationErrors {
  destination?: string;
  dates?: string;
  travellers?: string;
  budget?: string;
}

interface TravelDetailsSectionProps {
  details: TravelTaskDetails;
  defaultCurrency?: CurrencyCode;
  embedded?: boolean;
  errors: TravelValidationErrors;
  onChange: (next: TravelTaskDetails) => void;
  onClearError: (field: keyof TravelValidationErrors) => void;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-[#7A3535]" role="alert">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
      <span>{message}</span>
    </p>
  );
}

export function TravelDetailsSection({
  details,
  defaultCurrency = DEFAULT_CURRENCY,
  embedded = false,
  errors,
  onChange,
  onClearError,
}: TravelDetailsSectionProps) {
  const duration = getTripDuration(details.departureDate, details.returnDate);
  const safeDays = duration ? Math.max(1, duration.days) : 4;
  const activeCurrency: CurrencyCode = details.currency || defaultCurrency;
  const isCurrencyOverridden = activeCurrency !== defaultCurrency;

  const update = (patch: Partial<TravelTaskDetails>) => {
    onChange({ ...details, ...patch });
  };

  const handleCurrencyChange = (nextCurrency: CurrencyCode) => {
    if (details.isEstimatedBudget && details.budgetTier !== 'custom') {
      const est = estimateBudgetForTier(
        details.budgetTier,
        details.travellers || 1,
        details.departureDate,
        details.returnDate,
        nextCurrency
      );
      update({
        currency: nextCurrency,
        totalBudget: String(est.total),
        budgetPerPerson: String(est.perPerson),
      });
      return;
    }
    update({ currency: nextCurrency });
  };

  const handleTravellersChange = (raw: string) => {
    const parsed = raw === '' ? 0 : Math.floor(Number(raw));
    const safeCount = parsed > 0 ? parsed : 0;
    onClearError('travellers');

    // Keep total/per-person synced cleanly when a valid positive budget exists.
    if (safeCount > 0 && details.isEstimatedBudget && details.budgetTier !== 'custom') {
      const est = estimateBudgetForTier(
        details.budgetTier,
        safeCount,
        details.departureDate,
        details.returnDate,
        activeCurrency
      );
      update({
        travellers: safeCount,
        totalBudget: String(est.total),
        budgetPerPerson: String(est.perPerson),
      });
      return;
    }

    if (safeCount > 0 && details.budgetPerPerson && Number(details.budgetPerPerson) > 0) {
      update({
        travellers: safeCount,
        totalBudget: String(Math.round(Number(details.budgetPerPerson) * safeCount)),
      });
      return;
    }

    if (safeCount > 0 && details.totalBudget && Number(details.totalBudget) > 0) {
      update({
        travellers: safeCount,
        budgetPerPerson: String(Math.round(Number(details.totalBudget) / safeCount)),
      });
      return;
    }

    update({ travellers: safeCount });
  };

  const handleDateChange = (field: 'departureDate' | 'returnDate', value: string) => {
    onClearError('dates');
    const nextDeparture = field === 'departureDate' ? value : details.departureDate;
    const nextReturn = field === 'returnDate' ? value : details.returnDate;

    if (details.isEstimatedBudget && details.budgetTier !== 'custom') {
      const est = estimateBudgetForTier(
        details.budgetTier,
        details.travellers || 1,
        nextDeparture,
        nextReturn,
        activeCurrency
      );
      update({
        [field]: value,
        totalBudget: String(est.total),
        budgetPerPerson: String(est.perPerson),
      });
      return;
    }

    update({ [field]: value });
  };

  const handleSelectTier = (tierId: Exclude<BudgetTier, 'custom'>) => {
    onClearError('budget');
    const est = estimateBudgetForTier(
      tierId,
      details.travellers || 1,
      details.departureDate,
      details.returnDate,
      activeCurrency
    );
    update({
      budgetTier: tierId,
      isEstimatedBudget: true,
      currency: activeCurrency,
      totalBudget: String(est.total),
      budgetPerPerson: String(est.perPerson),
    });
  };

  const handleTotalBudgetChange = (raw: string) => {
    onClearError('budget');
    const travellers = Math.max(1, details.travellers || 1);
    const num = Number(raw);
    update({
      budgetTier: 'custom',
      isEstimatedBudget: false,
      totalBudget: raw,
      budgetPerPerson: raw && Number.isFinite(num) && num >= 0 ? String(Math.round(num / travellers)) : '',
    });
  };

  const handlePerPersonBudgetChange = (raw: string) => {
    onClearError('budget');
    const travellers = Math.max(1, details.travellers || 1);
    const num = Number(raw);
    update({
      budgetTier: 'custom',
      isEstimatedBudget: false,
      budgetPerPerson: raw,
      totalBudget: raw && Number.isFinite(num) && num >= 0 ? String(Math.round(num * travellers)) : '',
    });
  };

  const toggleInterest = (interest: string) => {
    const exists = details.interests.includes(interest);
    update({
      interests: exists
        ? details.interests.filter((item) => item !== interest)
        : [...details.interests, interest],
    });
  };

  const inputBase =
    'mt-1.5 h-10 w-full rounded-lg border bg-[#F8FAF6] px-3.5 text-[14px] text-[#172B22] placeholder:text-[#7B9084] transition-colors focus:border-[#244D3A]/60 focus:bg-white focus:outline-none';

  return (
    <div
      className={
        embedded
          ? 'ab-hero-enter space-y-6'
          : 'ab-hero-enter mt-6 space-y-6 border-t border-[#E3EAE0] pt-6'
      }
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <div>
          <h2 className="font-display text-[16px] font-semibold text-[#172B22]">
            Travel details
          </h2>
          <p className="mt-0.5 text-[13px] text-[#687D72]">
            Shown because this looks like a travel task. Add what helps agents plan accurately.
          </p>
        </div>
        {duration && (
          <p className="text-[12.5px] font-medium text-[#244D3A] tabular-nums whitespace-nowrap">
            {duration.days} {duration.days === 1 ? 'day' : 'days'}
            {duration.nights > 0 ? ` · ${duration.nights} ${duration.nights === 1 ? 'night' : 'nights'}` : ''}
          </p>
        )}
      </div>

      {/* Cities, Dates & Travellers */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label
            htmlFor="travel-starting-city"
            className="text-[13px] font-medium text-[#2F453B]"
          >
            Starting city
          </label>
          <input
            id="travel-starting-city"
            type="text"
            value={details.startingCity}
            onChange={(e) => update({ startingCity: e.target.value })}
            placeholder="e.g. Mumbai"
            className={`${inputBase} border-[#E6ECE3]`}
          />
        </div>

        <div>
          <label
            htmlFor="travel-destination"
            className="text-[13px] font-medium text-[#2F453B]"
          >
            Destination <span className="text-[#7A3535]">*</span>
          </label>
          <input
            id="travel-destination"
            type="text"
            value={details.destination}
            onChange={(e) => {
              onClearError('destination');
              update({ destination: e.target.value });
            }}
            placeholder="e.g. Lisbon"
            aria-invalid={Boolean(errors.destination)}
            className={`${inputBase} ${errors.destination ? 'border-[#C28D8D]' : 'border-[#E6ECE3]'}`}
          />
          <FieldError message={errors.destination} />
        </div>

        <div>
          <label
            htmlFor="travel-travellers"
            className="text-[13px] font-medium text-[#2F453B]"
          >
            Number of travellers
          </label>
          <input
            id="travel-travellers"
            type="number"
            min={1}
            max={20}
            value={details.travellers === 0 ? '' : details.travellers}
            onChange={(e) => handleTravellersChange(e.target.value)}
            aria-invalid={Boolean(errors.travellers)}
            className={`${inputBase} tabular-nums ${errors.travellers ? 'border-[#C28D8D]' : 'border-[#E6ECE3]'}`}
          />
          <FieldError message={errors.travellers} />
        </div>

        <div>
          <label
            htmlFor="travel-departure-date"
            className="text-[13px] font-medium text-[#2F453B]"
          >
            Departure date
          </label>
          <input
            id="travel-departure-date"
            type="date"
            value={details.departureDate}
            onChange={(e) => handleDateChange('departureDate', e.target.value)}
            aria-invalid={Boolean(errors.dates)}
            className={`${inputBase} tabular-nums ${errors.dates ? 'border-[#C28D8D]' : 'border-[#E6ECE3]'}`}
          />
        </div>

        <div>
          <label
            htmlFor="travel-return-date"
            className="text-[13px] font-medium text-[#2F453B]"
          >
            Return date
          </label>
          <input
            id="travel-return-date"
            type="date"
            value={details.returnDate}
            min={details.departureDate || undefined}
            onChange={(e) => handleDateChange('returnDate', e.target.value)}
            aria-invalid={Boolean(errors.dates)}
            className={`${inputBase} tabular-nums ${errors.dates ? 'border-[#C28D8D]' : 'border-[#E6ECE3]'}`}
          />
          <FieldError message={errors.dates} />
        </div>

        <div>
          <label
            htmlFor="travel-transport"
            className="text-[13px] font-medium text-[#2F453B]"
          >
            Preferred transport
          </label>
          <select
            id="travel-transport"
            value={details.preferredTransport}
            onChange={(e) => update({ preferredTransport: e.target.value })}
            className={`${inputBase} border-[#E6ECE3]`}
          >
            {TRANSPORT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2 lg:col-span-1">
          <label
            htmlFor="travel-accommodation"
            className="text-[13px] font-medium text-[#2F453B]"
          >
            Accommodation preference
          </label>
          <select
            id="travel-accommodation"
            value={details.accommodationPreference}
            onChange={(e) => update({ accommodationPreference: e.target.value })}
            className={`${inputBase} border-[#E6ECE3]`}
          >
            {ACCOMMODATION_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Travel interests */}
      <div>
        <p className="text-[13px] font-medium text-[#2F453B]">
          Travel interests <span className="font-normal text-[#687D72]">(optional)</span>
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {TRAVEL_INTEREST_OPTIONS.map((interest) => {
            const selected = details.interests.includes(interest);
            return (
              <button
                key={interest}
                type="button"
                onClick={() => toggleInterest(interest)}
                aria-pressed={selected}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors whitespace-nowrap ${
                  selected
                    ? 'border-[#244D3A] bg-[#E8EFE5] text-[#172B22]'
                    : 'border-[#DCE5D8] bg-white text-[#496054] hover:border-[#A9BDA6] hover:text-[#172B22]'
                }`}
              >
                {selected && <Check className="h-3.5 w-3.5 text-[#244D3A]" strokeWidth={2.2} />}
                <span>{interest}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Budget Preferences */}
      <div className="space-y-4 border-t border-[#EFF3ED] pt-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h3 className="font-display text-[15px] font-semibold text-[#172B22]">
            Budget preferences
          </h3>
          <span className="text-[12.5px] text-[#687D72]">
            {details.budgetTier === 'custom'
              ? 'Custom budget set by you'
              : 'Sample demo estimate'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {DEMO_BUDGET_TIERS.map((tier) => {
            const active = details.budgetTier === tier.id;
            const est = estimateBudgetForTier(
              tier.id,
              details.travellers || 1,
              details.departureDate,
              details.returnDate,
              activeCurrency
            );
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => handleSelectTier(tier.id)}
                aria-pressed={active}
                className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-[#244D3A] bg-[#E8EFE5]/70'
                    : 'border-[#E3EAE0] bg-[#FAFBF9] hover:border-[#A9BDA6] hover:bg-white'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-display text-[14.5px] font-semibold text-[#172B22]">
                    {tier.label}
                  </span>
                  {active && (
                    <Check className="h-4 w-4 text-[#244D3A]" strokeWidth={2.2} />
                  )}
                </div>
                <p className="mt-1 text-[13px] font-medium text-[#244D3A] tabular-nums">
                  {formatCurrency(est.perPerson, activeCurrency)} / person · {safeDays}d
                </p>
                <p className="mt-1 text-[12px] leading-[1.45] text-[#687D72]">
                  {tier.summary}
                </p>
              </button>
            );
          })}
        </div>

        {/* Currency Override + Custom Total & Per-Person Budget Inputs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="travel-currency"
                className="text-[13px] font-medium text-[#2F453B]"
              >
                Task currency
              </label>
              {isCurrencyOverridden && (
                <button
                  type="button"
                  onClick={() => handleCurrencyChange(defaultCurrency)}
                  className="text-[12px] font-medium text-[#244D3A] hover:underline"
                >
                  Use {defaultCurrency}
                </button>
              )}
            </div>
            <select
              id="travel-currency"
              value={activeCurrency}
              onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
              className={`${inputBase} border-[#E6ECE3]`}
            >
              {CURRENCY_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.code} ({opt.symbol}) — {opt.label}
                </option>
              ))}
            </select>
            {isCurrencyOverridden && (
              <p className="mt-1 text-[11.5px] text-[#687D72]">
                Overrides your {defaultCurrency} default for this task only.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="travel-total-budget"
              className="text-[13px] font-medium text-[#2F453B]"
            >
              Total budget ({activeCurrency})
            </label>
            <input
              id="travel-total-budget"
              type="number"
              min={1}
              step="10"
              value={details.totalBudget}
              onChange={(e) => handleTotalBudgetChange(e.target.value)}
              placeholder="e.g. 50000"
              aria-invalid={Boolean(errors.budget)}
              className={`${inputBase} tabular-nums ${errors.budget ? 'border-[#C28D8D]' : 'border-[#E6ECE3]'}`}
            />
          </div>

          <div>
            <label
              htmlFor="travel-per-person-budget"
              className="text-[13px] font-medium text-[#2F453B]"
            >
              Budget per person ({activeCurrency})
            </label>
            <input
              id="travel-per-person-budget"
              type="number"
              min={1}
              step="10"
              value={details.budgetPerPerson}
              onChange={(e) => handlePerPersonBudgetChange(e.target.value)}
              placeholder="e.g. 25000"
              aria-invalid={Boolean(errors.budget)}
              className={`${inputBase} tabular-nums ${errors.budget ? 'border-[#C28D8D]' : 'border-[#E6ECE3]'}`}
            />
          </div>
        </div>
        <FieldError message={errors.budget} />

        <p className="flex items-start gap-2 text-[12.5px] leading-[1.5] text-[#687D72]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#315E45]" strokeWidth={1.75} />
          <span>
            Tier figures are sample planning estimates only. Live prices, taxes, availability, and live exchange rates have not been checked.
          </span>
        </p>
      </div>
    </div>
  );
}
